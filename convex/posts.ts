import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { day, hour, maxWeeklyOccurrences } from "../shared/adda";
import { canRepeatAdda, endOf, guestsOf, matchesAddaView, planFields, planStatus, presentPlan, requestFor, signupsOpen, validateEndTime, validatePlan, visibleHost } from "./addaDetails";
import { blockedBetween, displayNameFor, isAdmin, isModerator, needsProfileSetup, publicProfile, requireAdmin, requireModerator, requireViewer, viewer } from "./identity";
import { notify, planChanged, planEnded, planExtended, scheduleReminder } from "./notifications";
import { notifyTonightPlan, prepareTonightPlan } from "./availability";

async function hostedPlan(ctx: MutationCtx, id: Id<"posts">) {
  const host = await requireViewer(ctx);
  const post = await ctx.db.get(id);
  if (!post || post.authorId !== host._id) throw new ConvexError("Only the host can manage this Adda.");
  return post;
}

export const createPost = mutation({
  args: { ...planFields, repeatOf: v.optional(v.id("posts")), weeklyOccurrences: v.optional(v.number()), tonightSlot: v.optional(v.string()) },
  handler: async (ctx, { repeatOf, weeklyOccurrences = 1, tonightSlot, ...input }) => {
  const host = await requireViewer(ctx);
  if (isAdmin(host)) await requireAdmin(ctx);
  const now = Date.now();
  if (!Number.isInteger(weeklyOccurrences) || weeklyOccurrences < 1 || weeklyOccurrences > maxWeeklyOccurrences ||
      (tonightSlot && (weeklyOccurrences !== 1 || repeatOf))) throw new ConvexError("Choose one to four weekly dates. Tonight matches use one new date.");
  const recent = await ctx.db.query("posts").withIndex("by_author", (q) =>
    q.eq("authorId", host._id).gte("_creationTime", now - hour)).take(5);
  if (recent.length + weeklyOccurrences > 5) throw new ConvexError("You can publish up to five Addas per hour.");
  const plan = validatePlan(input, now);
  const week = 7 * day;
  if (weeklyOccurrences > 1 && plan.endsAt > plan.scheduledTime + week) throw new ConvexError("Weekly Addas cannot overlap.");
  validateEndTime(plan.endsAt + (weeklyOccurrences - 1) * week, plan.scheduledTime, now);
  const original = repeatOf ? await ctx.db.get(repeatOf) : null;
  if (repeatOf && (!original || !await visibleHost(ctx, original, host) || !canRepeatAdda(original, host, now))) {
    throw new ConvexError("The host, an admin, or an approved member of a completed Adda can host the next round.");
  }
  const matched = tonightSlot ? await prepareTonightPlan(ctx, host, plan, tonightSlot, now) : undefined;
  const seriesId = original?.seriesId ?? original?._id;
  async function publish(scheduledTime: number, endsAt: number, series: Id<"posts"> | undefined) {
    const id = await ctx.db.insert("posts", { ...plan, scheduledTime, endsAt, authorId: host._id, timestamp: now,
      status: "open", seriesId: series, tonightMatchKey: matched?.key, teamPost: isAdmin(host) || undefined,
      participants: [host._id], commentCount: 0, joinRequestsCount: 0, attendanceCount: 0 });
    if (isAdmin(host)) await ctx.db.insert("adminEvents", { adminId: host._id, action: "publish_adda", target: id });
    await scheduleReminder(ctx, id, scheduledTime);
    await scheduleCompletion(ctx, id, endsAt);
    return id;
  }
  const id = await publish(plan.scheduledTime, plan.endsAt, seriesId);
  for (let occurrence = 1; occurrence < weeklyOccurrences; occurrence++) {
    await publish(plan.scheduledTime + occurrence * week, plan.endsAt + occurrence * week, seriesId ?? id);
  }
  const excludeUserIds = matched ? await notifyTonightPlan(ctx, matched, id, host._id, now) : undefined;
  await ctx.scheduler.runAfter(0, internal.notifications.sendLocalAlerts, {
    postId: id, paginationOpts: { numItems: 20, cursor: null }, excludeUserIds,
  });
  if (seriesId) await ctx.scheduler.runAfter(0, internal.notifications.sendRepeatAlerts, { postId: id, paginationOpts: { numItems: 20, cursor: null } });
  return id;
}});

export const edit = mutation({ args: { id: v.id("posts"), ...planFields }, handler: async (ctx, { id, ...input }) => {
  const post = await hostedPlan(ctx, id);
  const now = Date.now();
  if (planStatus(post, now) !== "open") throw new ConvexError("You can edit an upcoming or in-progress Adda.");
  const fixedSchedule = post.scheduledTime !== undefined && post.scheduledTime <= now
    ? { scheduledTime: post.scheduledTime, endsAt: endOf(post) } : undefined;
  const plan = validatePlan({ ...input, title: input.title ?? post.title, pollOptions: input.pollOptions ?? post.pollOptions,
    paymentDetails: input.paymentDetails ?? post.paymentDetails }, now, fixedSchedule);
  if (post.tonightMatchKey && (post.location !== plan.location || post.activity !== plan.activity ||
      post.scheduledTime !== plan.scheduledTime || post.endsAt !== plan.endsAt)) {
    throw new ConvexError("This Tonight match has a fixed activity, area, and schedule. You can extend it once it starts.");
  }
  if (JSON.stringify(post.pollOptions) !== JSON.stringify(plan.pollOptions)) {
    const requests = await Promise.all([...guestsOf(post)].map((id) => requestFor(ctx, post._id, id)));
    if (requests.some((request) => request?.pollVote !== undefined)) throw new ConvexError("Keep the poll choices once voting has started.");
  }
  if (plan.maxParticipants < guestsOf(post).size) throw new ConvexError("Capacity cannot be lower than the current guest count.");
  await ctx.db.patch(id, { ...plan, expiresAt: undefined });
  if (post.scheduledTime !== plan.scheduledTime) await scheduleReminder(ctx, id, plan.scheduledTime);
  if (post.endsAt !== plan.endsAt) await scheduleCompletion(ctx, id, plan.endsAt);
  await planChanged(ctx, post, false);
}});

export const cancel = mutation({ args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
  const post = await hostedPlan(ctx, id);
  if (post.status === "cancelled") return;
  if (planStatus(post, Date.now()) !== "open") throw new ConvexError("This Adda has already closed.");
  await ctx.db.patch(id, { status: "cancelled" });
  await planChanged(ctx, post, true);
}});

export const end = mutation({ args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
  const post = await hostedPlan(ctx, id);
  const now = Date.now();
  const status = planStatus(post, now);
  if (status === "completed") return;
  if (status !== "open" || post.scheduledTime === undefined || post.scheduledTime > now) {
    throw new ConvexError("You can only end an Adda that is in progress.");
  }
  await ctx.db.patch(id, { status: "completed", endsAt: now });
  await planEnded(ctx, post);
}});

export function scheduleCompletion(ctx: MutationCtx, id: Id<"posts">, endsAt: number) {
  return ctx.scheduler.runAt(endsAt, internal.posts.finishScheduled, { id, expectedEnd: endsAt });
}

export const finishScheduled = internalMutation({
  args: { id: v.id("posts"), expectedEnd: v.number() },
  handler: async (ctx, { id, expectedEnd }) => {
    const post = await ctx.db.get(id);
    if (!post || (post.status && post.status !== "open") || post.deleting ||
      endOf(post) !== expectedEnd || Date.now() < expectedEnd) return;
    await ctx.db.patch(id, { status: "completed", endsAt: expectedEnd });
    if (await visibleHost(ctx, post, null)) await planEnded(ctx, post, true);
  },
});

export const setSignups = mutation({ args: { id: v.id("posts"), open: v.boolean() }, handler: async (ctx, { id, open }) => {
  const post = await hostedPlan(ctx, id);
  const now = Date.now();
  if (planStatus(post, now) !== "open") throw new ConvexError("This Adda has ended or is unavailable.");
  if (signupsOpen(post, now) !== open) await ctx.db.patch(id, { signupsClosed: !open });
}});

export const extend = mutation({ args: { id: v.id("posts"), endsAt: v.number() }, handler: async (ctx, { id, endsAt }) => {
  const post = await hostedPlan(ctx, id);
  const now = Date.now();
  if (post.scheduledTime === undefined || post.scheduledTime > now || planStatus(post, now) !== "open") {
    throw new ConvexError("Only an in-progress Adda can be extended.");
  }
  validateEndTime(endsAt, endOf(post), now);
  await ctx.db.patch(id, { endsAt });
  await scheduleCompletion(ctx, id, endsAt);
  await planExtended(ctx, post);
}});

export const getPost = query({ args: { id: v.string(), now: v.number() }, handler: async (ctx, { id }) => {
  const postId = ctx.db.normalizeId("posts", id);
  const post = postId ? await ctx.db.get(postId) : null;
  return post ? await presentPlan(ctx, post, await viewer(ctx), Date.now()) : null;
}});

export const sharePreview = query({ args: { id: v.string() }, handler: async (ctx, { id }) => {
  const postId = ctx.db.normalizeId("posts", id);
  const post = postId ? await ctx.db.get(postId) : null;
  if (!post || !await visibleHost(ctx, post, null)) return null;
  return { title: post.title ?? null, location: post.location ?? "Guwahati", activity: post.activity ?? "Adda",
    scheduledTime: post.scheduledTime ?? null, cost: post.cost ?? null, status: planStatus(post, Date.now()) };
}});

export const nextOpen = query({ args: { now: v.number() }, handler: async (ctx) => {
  const now = Date.now();
  const user = await viewer(ctx);
  const rows = await ctx.db.query("posts").withIndex("by_start", (q) => q.gt("scheduledTime", now)).take(35);
  for (const post of rows) {
    if (!signupsOpen(post, now)) continue;
    const plan = await presentPlan(ctx, post, user, now);
    if (plan) return plan;
  }
  return null;
}});

async function attendeeRoster(ctx: QueryCtx, postId: Id<"posts">) {
  const user = await viewer(ctx);
  if (!user || needsProfileSetup(user)) return [];
  const post = await ctx.db.get(postId);
  if (!post || post.status === "cancelled" || post.status === "removed") return [];
  const host = await visibleHost(ctx, post, user);
  if (!host) return [];
  const participants = guestsOf(post);
  const canSeeHandles = participants.has(user._id);
  const rows = await Promise.all([...participants].map(async (id) => {
    const isHost = id === host._id;
    const person = isHost ? host : await ctx.db.get(id);
    if (!person || person.suspended || person.deleting ||
      (!isHost && await blockedBetween(ctx, user._id, id))) return null;
    const handle = canSeeHandles && person.passwordAccount && !needsProfileSetup(person) ? person.instagramHandle : undefined;
    return { id, displayName: displayNameFor(person), avatar: person.avatar, isHost, ...(handle ? { handle } : {}) };
  }));
  return rows.filter((person) => person !== null);
}

export const getAttendees = query({
  args: { postId: v.id("posts") },
  handler: (ctx, { postId }) => attendeeRoster(ctx, postId),
});

export const getInstagramParticipants = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => (await attendeeRoster(ctx, postId)).filter((person) => person.handle !== undefined),
});

export const getPosts = query({
  args: { from: v.number(), until: v.number(), now: v.number(), locality: v.optional(v.string()),
    activity: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { from, until, locality, activity, paginationOpts }) => {
    const now = Date.now();
    if (from > until || until - from > 32 * day) throw new ConvexError("Choose a shorter discovery window.");
    const posts = ctx.db.query("posts");
    const indexed = locality && activity
      ? posts.withIndex("by_locality_activity_start", (q) => q.eq("location", locality).eq("activity", activity).gte("scheduledTime", from).lt("scheduledTime", until))
      : locality
        ? posts.withIndex("by_locality_start", (q) => q.eq("location", locality).gte("scheduledTime", from).lt("scheduledTime", until))
        : activity
          ? posts.withIndex("by_activity_start", (q) => q.eq("activity", activity).gte("scheduledTime", from).lt("scheduledTime", until))
          : posts.withIndex("by_start", (q) => q.gte("scheduledTime", from).lt("scheduledTime", until));
    const result = await indexed.filter((q) => q.and(
      q.neq(q.field("status"), "cancelled"), q.neq(q.field("status"), "completed"), q.neq(q.field("status"), "removed"),
      q.or(q.eq(q.field("endsAt"), undefined), q.gt(q.field("endsAt"), now)),
    )).paginate(paginationOpts);
    const user = await viewer(ctx);
    const page = await Promise.all(result.page.filter((post) => planStatus(post, now) === "open")
      .map((post) => presentPlan(ctx, post, user, now)));
    return { ...result, page: page.filter((item) => item !== null) };
  },
});

export const getUnscheduled = query({
  args: { now: v.number(), locality: v.optional(v.string()), activity: v.optional(v.string()) },
  handler: async (ctx, { locality, activity }) => {
    const now = Date.now();
    const user = await viewer(ctx);
    const rows = await ctx.db.query("posts").withIndex("by_start", (q) => q.eq("scheduledTime", undefined)).order("desc").take(50);
    const page = await Promise.all(rows.filter((post) => planStatus(post, now) === "open" &&
      (!locality || post.location === locality) && (!activity || (post.activity ?? "Other") === activity))
      .map((post) => presentPlan(ctx, post, user, now)));
    return page.filter((item) => item !== null);
  },
});

const lifecycleView = v.union(v.literal("upcoming"), v.literal("ongoing"), v.literal("past"), v.literal("open"), v.literal("closed"));

export const browseLifecycle = query({
  args: { view: lifecycleView, now: v.number(), from: v.optional(v.number()), until: v.optional(v.number()),
    locality: v.optional(v.string()), activity: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { view, from, until, locality, activity, paginationOpts }) => {
    const now = Date.now();
    const posts = ctx.db.query("posts");
    const indexed = locality && activity
      ? posts.withIndex("by_locality_activity_start", (q) => q.eq("location", locality).eq("activity", activity))
      : locality ? posts.withIndex("by_locality_start", (q) => q.eq("location", locality))
        : activity ? posts.withIndex("by_activity_start", (q) => q.eq("activity", activity)) : posts.withIndex("by_start");
    const result = await indexed.filter((q) => {
      const start = q.field("scheduledTime");
      const end = q.field("endsAt");
      const expires = q.field("expiresAt");
      const status = q.field("status");
      const active = q.or(q.eq(status, undefined), q.eq(status, "open"));
      const ended = q.or(
        q.and(q.neq(end, undefined), q.lte(end, now)),
        q.and(q.eq(end, undefined), q.neq(start, undefined), q.lte(start, now - 2 * hour)),
        q.and(q.eq(end, undefined), q.eq(start, undefined), q.or(
          q.and(q.neq(expires, undefined), q.lte(expires, now)),
          q.and(q.eq(expires, undefined), q.lte(q.field("timestamp"), now - 7 * day)),
        )),
      );
      if (view === "past") return q.or(q.eq(status, "completed"), q.eq(status, "cancelled"), q.and(active, ended));
      const available = q.and(active, q.not(ended));
      if (view === "upcoming") return q.and(available, q.gt(start, now), q.gte(start, from ?? now), until === undefined ? true : q.lt(start, until));
      if (view === "ongoing") return q.and(available, q.neq(start, undefined), q.lte(start, now));
      return q.and(available, view === "closed" ? q.eq(q.field("signupsClosed"), true) : q.neq(q.field("signupsClosed"), true));
    }).order(view === "upcoming" ? "asc" : "desc").paginate(paginationOpts);
    const user = await viewer(ctx);
    const page = await Promise.all(result.page.map((post) => presentPlan(ctx, post, user, now)));
    return { ...result, page: page.filter((item) => item !== null) };
  },
});

export const myHostedLifecycle = query({
  args: { view: lifecycleView, now: v.number(), locality: v.optional(v.string()), activity: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { view, locality, activity, paginationOpts }) => {
    const user = await requireViewer(ctx);
    const now = Date.now();
    const rows = await ctx.db.query("posts").withIndex("by_author", (q) => q.eq("authorId", user._id)).order("desc").paginate(paginationOpts);
    const page = await Promise.all(rows.page.filter((post) => matchesAddaView(post, view, now) &&
      (!locality || post.location === locality) && (!activity || (post.activity ?? "Other") === activity)).map((post) => presentPlan(ctx, post, user, now)));
    return { ...rows, page: page.filter((post) => post !== null) };
  },
});

export const myJoinedLifecycle = query({
  args: { view: lifecycleView, now: v.number(), locality: v.optional(v.string()), activity: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { view, locality, activity, paginationOpts }) => {
    const user = await requireViewer(ctx);
    const now = Date.now();
    const rows = await ctx.db.query("joinRequests").withIndex("by_user", (q) => q.eq("userId", user._id)).order("desc").paginate(paginationOpts);
    const page = await Promise.all(rows.page.map(async (row) => {
      const post = await ctx.db.get(row.postId);
      return post && matchesAddaView(post, view, now) && (!locality || post.location === locality) &&
        (!activity || (post.activity ?? "Other") === activity) ? presentPlan(ctx, post, user, now) : null;
    }));
    return { ...rows, page: page.filter((post) => post !== null) };
  },
});

export const myAddas = query({ args: { now: v.number() }, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  const now = Date.now();
  const [hosted, requests] = await Promise.all([
    ctx.db.query("posts").withIndex("by_author", (q) => q.eq("authorId", user._id)).order("desc").take(100),
    ctx.db.query("joinRequests").withIndex("by_user", (q) => q.eq("userId", user._id)).order("desc").take(100),
  ]);
  const ids = [...new Set(requests.map((request) => request.postId))];
  const guestPlans = await Promise.all(ids.map((id) => ctx.db.get(id)));
  const rows = [...hosted, ...guestPlans.filter((post): post is Doc<"posts"> => post !== null)];
  rows.sort((a, b) => (a.scheduledTime ?? a.timestamp) - (b.scheduledTime ?? b.timestamp));
  const cards = await Promise.all(rows.map((post) => presentPlan(ctx, post, user, now)));
  return cards.filter((post) => post !== null);
}});

export const saved = query({ args: { now: v.number() }, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  const now = Date.now();
  const rows = await ctx.db.query("savedAddas").withIndex("by_user_post", (q) => q.eq("userId", user._id)).take(100);
  const cards = await Promise.all(rows.map(async ({ postId }) => {
    const post = await ctx.db.get(postId);
    return post ? presentPlan(ctx, post, user, now) : null;
  }));
  return cards.filter((card) => card !== null).sort((a, b) => (a.scheduledTime ?? Infinity) - (b.scheduledTime ?? Infinity));
}});

export const preferences = query({ args: { postId: v.id("posts") }, handler: async (ctx, { postId }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(postId);
  if (!post || !await visibleHost(ctx, post, user)) return null;
  const [bookmark, follow] = await Promise.all([
    ctx.db.query("savedAddas").withIndex("by_user_post", (q) => q.eq("userId", user._id).eq("postId", postId)).unique(),
    ctx.db.query("addaFollows").withIndex("by_user_series", (q) => q.eq("userId", user._id).eq("seriesId", post.seriesId ?? postId)).unique(),
  ]);
  return { saved: !!bookmark, following: !!follow };
}});

export const setPreference = mutation({
  args: { postId: v.id("posts"), kind: v.union(v.literal("save"), v.literal("follow")), enabled: v.boolean() },
  handler: async (ctx, { postId, kind, enabled }) => {
    const user = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post || !await visibleHost(ctx, post, user)) throw new ConvexError("This Adda is unavailable.");
    if (kind === "save") {
      const rows = ctx.db.query("savedAddas").withIndex("by_user_post", (q) => q.eq("userId", user._id));
      const row = await ctx.db.query("savedAddas").withIndex("by_user_post", (q) =>
        q.eq("userId", user._id).eq("postId", postId)).unique();
      if (!enabled && row) await ctx.db.delete(row._id);
      if (enabled && !row) {
        if ((await rows.take(100)).length === 100) throw new ConvexError("Your shortlist is full.");
        await ctx.db.insert("savedAddas", { userId: user._id, postId });
      }
      return;
    }
    const seriesId = post.seriesId ?? postId;
    const row = await ctx.db.query("addaFollows").withIndex("by_user_series", (q) => q.eq("userId", user._id).eq("seriesId", seriesId)).unique();
    if (!enabled && row) await ctx.db.delete(row._id);
    if (enabled && !row) {
      if (post.authorId === user._id || !guestsOf(post).has(user._id) || post.status === "cancelled") {
        throw new ConvexError("Join this Adda before following its repeats.");
      }
      await ctx.db.insert("addaFollows", { userId: user._id, seriesId });
    }
  },
});

export const addComment = mutation({ args: { postId: v.id("posts"), content: v.string() }, handler: async (ctx, { postId, content }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(postId);
  if (!post || planStatus(post, Date.now()) !== "open" || !await visibleHost(ctx, post, user)) {
    throw new ConvexError("Comments are closed for this Adda.");
  }
  const body = content.trim();
  if (!body || body.length > 400) throw new ConvexError("Enter 1–400 characters.");
  const recent = await ctx.db.query("comments").withIndex("by_author", (q) =>
    q.eq("authorId", user._id).gte("_creationTime", Date.now() - 60_000)).take(5);
  if (recent.length >= 5) throw new ConvexError("Wait a minute before posting another comment.");
  await ctx.db.insert("comments", { postId, authorId: user._id, content: body, timestamp: Date.now() });
  await ctx.db.patch(postId, { commentCount: (post.commentCount ?? 0) + 1 });
  const guests = guestsOf(post);
  const recipients = guests.has(user._id) ? guests : [post.authorId];
  for (const recipient of recipients) {
    if (recipient === user._id || await blockedBetween(ctx, user._id, recipient)) continue;
    const member = await ctx.db.get(recipient);
    if (member && member.passwordAccount && !member.suspended && !member.deleting && !needsProfileSetup(member)) {
      await notify(ctx, recipient, "new_comment", "New comment on an Adda", "Open the Adda to read it.", postId, user._id);
    }
  }
}});

export const getComments = query({ args: { postId: v.id("posts") }, handler: async (ctx, { postId }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(postId);
  if (!post || !await visibleHost(ctx, post, user)) return [];
  const rows = await ctx.db.query("comments").withIndex("by_post", (q) => q.eq("postId", postId)).order("desc").take(30);
  const items = await Promise.all(rows.map(async (row) => {
    const author = await ctx.db.get(row.authorId);
    if (author?.suspended || await blockedBetween(ctx, user._id, row.authorId)) return null;
    return { ...row, author: publicProfile(author), canRemove: user._id === row.authorId || user._id === post.authorId || isModerator(user) };
  }));
  return items.filter((row) => row !== null);
}});

export const removeComment = mutation({ args: { id: v.id("comments") }, handler: async (ctx, { id }) => {
  const user = await requireViewer(ctx);
  const comment = await ctx.db.get(id);
  if (!comment) return;
  const post = await ctx.db.get(comment.postId);
  if (comment.authorId !== user._id && post?.authorId !== user._id) {
    if (!isModerator(user)) throw new ConvexError("You cannot remove this comment.");
    await requireModerator(ctx);
  }
  await ctx.db.delete(id);
  if (post) await ctx.db.patch(post._id, { commentCount: Math.max(0, (post.commentCount ?? 1) - 1) });
}});
