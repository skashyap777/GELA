import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx } from "./_generated/server";
import { day } from "../shared/adda";
import { adminTotpSecret, displayNameFor, isAdmin, requireAdmin, viewer } from "./identity";
import { inviteDigest } from "./invites";
import { planChanged } from "./notifications";
import { endOf, guestsOf, planStatus } from "./addaDetails";
import { Secret, TOTP } from "otpauth";
import { getAuthSessionId } from "@convex-dev/auth/server";

const batchSize = 20;
const postStatus = v.union(v.literal("open"), v.literal("cancelled"), v.literal("completed"), v.literal("removed"));

function reasonText(input: string) {
  const reason = input.trim();
  if (!reason || reason.length > 500) throw new ConvexError("Enter a reason of up to 500 characters.");
  return reason;
}

async function checkAdminCode(ctx: MutationCtx, admin: Doc<"users">, code?: string) {
  const secret = adminTotpSecret();
  if (!secret) return "Set up the admin authenticator before permanently deleting data.";
  const now = Date.now();
  const windowStart = admin.adminOtpWindow ?? 0;
  const inWindow = now - windowStart < 5 * 60_000;
  const failures = inWindow ? admin.adminOtpFailures ?? 0 : 0;
  if (failures >= 5) return "Too many attempts. Wait five minutes.";
  let offset: number | null = null;
  try {
    if (code && /^\d{6}$/.test(code)) {
      offset = new TOTP({ secret: Secret.fromBase32(secret) }).validate({ token: code, timestamp: now, window: 1 });
    }
  } catch { return "Check the deployment’s admin authenticator settings."; }
  const step = offset === null ? null : Math.floor(now / 30_000) + offset;
  if (step === null || step <= (admin.adminOtpLastStep ?? -1)) {
    await ctx.db.patch(admin._id, { adminOtpWindow: inWindow ? windowStart : now, adminOtpFailures: failures + 1 });
    return "Enter a fresh code from your authenticator.";
  }
  await ctx.db.patch(admin._id, { adminOtpWindow: undefined, adminOtpFailures: undefined, adminOtpLastStep: step });
  return null;
}

export const unlock = mutation({ args: { otp: v.string() }, handler: async (ctx, { otp }) => {
  const user = await viewer(ctx);
  const id = await getAuthSessionId(ctx);
  const session = id ? await ctx.db.get(id) : null;
  if (!user || !isAdmin(user) || !id || session?.userId !== user._id) throw new ConvexError("Admin access is required.");
  const error = await checkAdminCode(ctx, user, otp);
  if (error) return { error };
  await ctx.db.patch(user._id, { adminVerifiedSession: id, adminVerifiedUntil: Date.now() + 15 * 60_000 });
  return { error: null };
}});

function memberSummary(user: Doc<"users">) {
  return { id: user._id, displayName: displayNameFor(user), avatar: user.avatar,
    joinedAt: user._creationTime, suspended: Boolean(user.suspended), deleting: Boolean(user.deleting), protected: isAdmin(user) };
}

function addaSummary(post: Doc<"posts">) {
  return { id: post._id, authorId: post.authorId, title: post.title, content: post.content, activity: post.activity,
    location: post.location, scheduledTime: post.scheduledTime, status: planStatus(post, Date.now()), deleting: Boolean(post.deleting),
    canRestore: !post.deleting && post.status === "removed" && post.previousStatus !== undefined };
}

export const members = query({
  args: { text: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { text, paginationOpts }) => {
    await requireAdmin(ctx);
    const term = text.trim().slice(0, 48);
    const rows = !term ? await ctx.db.query("users").order("desc").paginate(paginationOpts)
      : await ctx.db.query("users").withSearchIndex("admin_display_name", (q) => q.search("displayName", term)).paginate(paginationOpts);
    return { ...rows, page: rows.page.map(memberSummary) };
  },
});

export const addas = query({
  args: { text: v.string(), status: v.optional(postStatus), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { text, status, paginationOpts }) => {
    await requireAdmin(ctx);
    const term = text.trim().slice(0, 120);
    const posts = ctx.db.query("posts");
    const rows = term
      ? await posts.withSearchIndex("admin_search", (q) => q.search("content", term)).paginate(paginationOpts)
      : await posts.order("desc").paginate(paginationOpts);
    return { ...rows, page: rows.page.map(addaSummary).filter((post) => !status || post.status === status) };
  },
});

export const adda = query({
  args: { id: v.id("posts") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const post = await ctx.db.get(id);
    if (!post) return null;
    const author = await ctx.db.get(post.authorId);
    const reports = await ctx.db.query("reports").withIndex("by_post", (q) => q.eq("postId", id)).order("desc").take(25);
    return { ...addaSummary(post), host: post.teamPost ? "Godhuli Team" : author ? displayNameFor(author) : "Deleted member",
      cost: post.cost, capacity: post.maxParticipants, attendees: guestsOf(post).size,
      reports: reports.map(({ _id, category, details, reviewedAt }) => ({ id: _id, category, details, reviewedAt })) };
  },
});

export const openMember = mutation({
  args: { id: v.id("users") },
  handler: async (ctx, { id }) => {
    const admin = await requireAdmin(ctx);
    if (!await ctx.db.get(id)) throw new ConvexError("This member no longer exists.");
    return await ctx.db.insert("adminEvents", { adminId: admin._id, target: id, action: "view_member" });
  },
});

export const member = query({
  args: { id: v.id("users"), access: v.id("adminEvents") },
  handler: async (ctx, { id, access }) => {
    const admin = await requireAdmin(ctx);
    const entry = await ctx.db.get(access);
    if (entry?.adminId !== admin._id || entry.target !== id || entry.action !== "view_member") {
      throw new ConvexError("Open the member profile from the admin panel.");
    }
    const user = await ctx.db.get(id);
    if (!user) return null;
    const [hosted, reports] = await Promise.all([
      ctx.db.query("posts").withIndex("by_author", (q) => q.eq("authorId", id)).order("desc").take(25),
      ctx.db.query("reports").withIndex("by_reporter", (q) => q.eq("reporterId", id)).order("desc").take(25),
    ]);
    const reportedAddas = await Promise.all(hosted.map((post) =>
      ctx.db.query("reports").withIndex("by_post", (q) => q.eq("postId", post._id)).order("desc").take(5)));
    const reportSummary = (row: Doc<"reports">) => ({ id: row._id, postId: row.postId, category: row.category, reviewedAt: row.reviewedAt });
    return { ...memberSummary(user), hosted: hosted.map(addaSummary), submittedReports: reports.map(reportSummary),
      reportsOnAddas: reportedAddas.flat().map(reportSummary) };
  },
});

export const events = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const result = await ctx.db.query("adminEvents").order("desc").paginate(paginationOpts);
    const page = await Promise.all(result.page.map(async (event) => {
      const memberId = ctx.db.normalizeId("users", event.target);
      const postId = ctx.db.normalizeId("posts", event.target);
      const [actor, member, post] = await Promise.all([
        ctx.db.get(event.adminId), memberId ? ctx.db.get(memberId) : null, postId ? ctx.db.get(postId) : null,
      ]);
      const targetLabel = memberId ? member ? displayNameFor(member) : "Deleted member"
        : postId ? post ? `${post.activity ?? "Adda"} · ${post.location ?? "Guwahati"}` : "Deleted Adda"
          : undefined;
      return { _id: event._id, _creationTime: event._creationTime, action: event.action, reason: event.reason,
        actorName: actor ? displayNameFor(actor) : "Former admin", targetLabel };
    }));
    return { ...result, page };
  },
});

export const invites = query({ args: {}, handler: async (ctx) => {
  await requireAdmin(ctx);
  const rows = await ctx.db.query("memberInvites").order("desc").take(50);
  return rows.map(({ _id, username, expiresAt }) => ({ id: _id, username, expiresAt }));
}});

export const inviteMember = mutation({ args: { username: v.string() }, handler: async (ctx, args) => {
  const admin = await requireAdmin(ctx);
  const username = args.username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new ConvexError("Use 3 to 24 letters, numbers, or underscores.");
  if (await ctx.db.query("users").withIndex("by_username", (q) => q.eq("username", username)).first()) {
    throw new ConvexError("That username already belongs to a member.");
  }
  const oldInvite = await ctx.db.query("memberInvites").withIndex("by_username", (q) => q.eq("username", username)).unique();
  if (oldInvite && oldInvite.expiresAt > Date.now()) throw new ConvexError("Revoke the active setup code before creating another.");
  const code = crypto.randomUUID();
  const expiresAt = Date.now() + 2 * day;
  const codeDigest = await inviteDigest(code);
  if (oldInvite) await ctx.db.delete(oldInvite._id);
  await ctx.db.insert("memberInvites", { username, codeDigest, expiresAt });
  await ctx.db.insert("adminEvents", { adminId: admin._id, target: username, action: "invite_member" });
  return { username, expiresAt, code };
}});

export const revokeInvite = mutation({ args: { id: v.id("memberInvites") }, handler: async (ctx, { id }) => {
  const admin = await requireAdmin(ctx);
  const invite = await ctx.db.get(id);
  if (!invite || invite.expiresAt === 0) return;
  await ctx.db.patch(id, { expiresAt: 0, codeDigest: "" });
  await ctx.db.insert("adminEvents", { adminId: admin._id, target: invite.username, action: "revoke_invite" });
}});

export const manageMember = mutation({
  args: { id: v.id("users"), operation: v.union(v.literal("suspend"), v.literal("reinstate"), v.literal("delete")),
    reason: v.string(), confirmation: v.optional(v.string()), otp: v.optional(v.string()) },
  handler: async (ctx, { id, operation, reason, confirmation, otp }) => {
    const admin = await requireAdmin(ctx);
    const why = reasonText(reason);
    const user = await ctx.db.get(id);
    if (!user || user.deleting || isAdmin(user)) throw new ConvexError("This member cannot be managed.");
    if (operation === "delete" && confirmation !== "DELETE") throw new ConvexError("Type DELETE to confirm.");
    if (operation === "delete") {
      const error = await checkAdminCode(ctx, admin, otp);
      if (error) return { error };
    }
    const cutoff = Date.now();
    await ctx.db.patch(id, { suspended: operation !== "reinstate", sessionsRevokedAt: cutoff, keptSessionId: undefined,
      ...(operation === "delete" ? { deleting: true } : {}) });
    await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id, cutoff });
    if (operation === "delete") await ctx.scheduler.runAfter(0, internal.admin.purgeMember, { id });
    await ctx.db.insert("adminEvents", { adminId: admin._id, action: operation + "_member", target: id, reason: why });
  },
});

export async function hideAdda(ctx: MutationCtx, post: Doc<"posts">) {
  if (post.status === "removed") return;
  await planChanged(ctx, post, true, true);
  await ctx.db.patch(post._id, { status: "removed", previousStatus: post.status ?? "open" });
}

export const manageAdda = mutation({
  args: { id: v.id("posts"), operation: v.union(v.literal("hide"), v.literal("restore"), v.literal("delete")),
    reason: v.string(), confirmation: v.optional(v.string()), otp: v.optional(v.string()) },
  handler: async (ctx, { id, operation, reason, confirmation, otp }) => {
    const admin = await requireAdmin(ctx);
    const why = reasonText(reason);
    const post = await ctx.db.get(id);
    if (!post || post.deleting) throw new ConvexError("This Adda cannot be managed.");
    if (operation === "delete" && confirmation !== "DELETE") throw new ConvexError("Type DELETE to confirm.");
    if (operation === "delete") {
      const error = await checkAdminCode(ctx, admin, otp);
      if (error) return { error };
    }
    if (operation === "restore") {
      if (post.status !== "removed" || !post.previousStatus) throw new ConvexError("This Adda cannot be restored.");
      const host = await ctx.db.get(post.authorId);
      if (!host || host.suspended) throw new ConvexError("The host account is unavailable.");
      await ctx.db.patch(id, { status: post.previousStatus, previousStatus: undefined });
      if (post.previousStatus === "open" && endOf(post) > Date.now()) {
        const expectedEnd = endOf(post);
        await ctx.scheduler.runAt(expectedEnd, internal.posts.finishScheduled, { id, expectedEnd });
      }
    } else {
      await hideAdda(ctx, post);
      if (operation === "delete") {
        await ctx.db.patch(id, { deleting: true });
        await ctx.scheduler.runAfter(0, internal.admin.purgeAdda, { id });
      }
    }
    await ctx.db.insert("adminEvents", { adminId: admin._id, action: operation + "_adda", target: id, reason: why });
  },
});

export const revokeMemberSessions = internalMutation({
  args: { id: v.id("users"), cutoff: v.number(), keep: v.optional(v.id("authSessions")) }, handler: async (ctx, { id, cutoff, keep }) => {
    const session = await ctx.db.query("authSessions").withIndex("userId", (q) =>
      q.eq("userId", id).lte("_creationTime", cutoff)).filter((q) => q.neq(q.field("_id"), keep)).first();
    if (!session) return;
    const tokens = await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", session._id)).take(batchSize);
    for (const token of tokens) await ctx.db.delete(token._id);
    if (tokens.length < batchSize) await ctx.db.delete(session._id);
    await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id, cutoff, keep });
  },
});

async function purgeAddaBatch(ctx: MutationCtx, id: Id<"posts">) {
  const [comments, requests, shares, reports, notices, saved, results] = await Promise.all([
    ctx.db.query("comments").withIndex("by_post", (q) => q.eq("postId", id)).take(batchSize),
    ctx.db.query("joinRequests").withIndex("by_post", (q) => q.eq("postId", id)).take(batchSize),
    ctx.db.query("shares").withIndex("by_post", (q) => q.eq("postId", id)).take(batchSize),
    ctx.db.query("reports").withIndex("by_post", (q) => q.eq("postId", id)).take(batchSize),
    ctx.db.query("notifications").withIndex("by_post", (q) => q.eq("relatedPostId", id)).take(batchSize),
    ctx.db.query("savedAddas").withIndex("by_post", (q) => q.eq("postId", id)).take(batchSize),
    ctx.db.query("gameResults").withIndex("by_adda", (q) => q.eq("postId", id)).take(batchSize),
  ]);
  for (const row of [...comments, ...requests, ...shares, ...reports, ...saved, ...results]) await ctx.db.delete(row._id);
  for (const notice of notices) {
    if (notice.type === "plan_cancelled") await ctx.db.patch(notice._id, { relatedPostId: undefined });
    else await ctx.db.delete(notice._id);
  }
  const done = [comments, requests, shares, reports, notices, saved, results].every((rows) => rows.length < batchSize);
  if (done) await ctx.db.delete(id);
  return done;
}

export const purgeAdda = internalMutation({
  args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
    if (!(await ctx.db.get(id))?.deleting) return;
    if (!await purgeAddaBatch(ctx, id)) await ctx.scheduler.runAfter(0, internal.admin.purgeAdda, { id });
  },
});

export const purgeMember = internalMutation({
  args: { id: v.id("users") }, handler: async (ctx, { id }) => {
    const user = await ctx.db.get(id);
    if (!user?.deleting) return;
    const hosted = await ctx.db.query("posts").withIndex("by_author", (q) => q.eq("authorId", id)).first();
    if (hosted) {
      await hideAdda(ctx, hosted);
      await ctx.db.patch(hosted._id, { deleting: true });
      await purgeAddaBatch(ctx, hosted._id);
      await ctx.scheduler.runAfter(0, internal.admin.purgeMember, { id });
      return;
    }
    const [comments, requests, shares, reports, accounts, notices, signals, feedback, blocked, blocking, rankings, saved, follows, devices] = await Promise.all([
      ctx.db.query("comments").withIndex("by_author", (q) => q.eq("authorId", id)).take(batchSize),
      ctx.db.query("joinRequests").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("shares").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("reports").withIndex("by_reporter", (q) => q.eq("reporterId", id)).take(batchSize),
      ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("availability").withIndex("by_user_day", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("feedback").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("blocks").withIndex("by_blocked", (q) => q.eq("blockedId", id)).take(batchSize),
      ctx.db.query("blocks").withIndex("by_pair", (q) => q.eq("blockerId", id)).take(batchSize),
      ctx.db.query("monthlyLeaderboard").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("savedAddas").withIndex("by_user_post", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("addaFollows").withIndex("by_user_series", (q) => q.eq("userId", id)).take(batchSize),
      ctx.db.query("pushSubscriptions").withIndex("by_user", (q) => q.eq("userId", id)).take(batchSize),
    ]);
    for (const comment of comments) {
      const post = await ctx.db.get(comment.postId);
      if (post) await ctx.db.patch(post._id, { commentCount: Math.max(0, (post.commentCount ?? 1) - 1) });
    }
    for (const request of requests) {
      const post = await ctx.db.get(request.postId);
      if (post) await ctx.db.patch(post._id, { participants: post.participants?.filter((guest) => guest !== id),
        joinRequestsCount: Math.max(0, (post.joinRequestsCount ?? 0) - Number(request.status === "pending")) });
    }
    const groups = [comments, requests, shares, reports, accounts, notices, signals, feedback, blocked, blocking, rankings, saved, follows, devices];
    const remainingAccounts = new Set<string>();
    for (const account of accounts) {
      const codes = await ctx.db.query("authVerificationCodes").withIndex("accountId", (q) => q.eq("accountId", account._id)).take(batchSize);
      for (const code of codes) await ctx.db.delete(code._id);
      if (codes.length === batchSize) remainingAccounts.add(account._id);
    }
    const records = new Set(groups.flatMap((rows) => rows.map((row) => row._id)));
    for (const record of records) {
      if (!remainingAccounts.has(record)) await ctx.db.delete(record);
    }
    if (remainingAccounts.size || groups.some((rows) => rows.length === batchSize)) {
      await ctx.scheduler.runAfter(0, internal.admin.purgeMember, { id });
    } else {
      await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id, cutoff: Date.now() });
      await ctx.db.delete(id);
    }
  },
});
