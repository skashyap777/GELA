import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { blockedBetween, displayNameFor, needsProfileSetup, requireViewer } from "./identity";
import { guestsOf, planStatus, visibleHost } from "./addaDetails";
import { hour } from "../shared/adda";
import { scheduleDeviceAlert } from "./pushSubscriptions";

export async function notify(ctx: MutationCtx, userId: Id<"users">, type: Doc<"notifications">["type"],
  title: string, message: string, postId?: Id<"posts">, relatedUserId?: Id<"users">) {
  const id = await ctx.db.insert("notifications", { userId, type, title, message, relatedPostId: postId, relatedUserId, read: false, timestamp: Date.now() });
  await scheduleDeviceAlert(ctx, userId, id);
}

export const list = query({ args: {}, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  const notices = await ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", user._id)).order("desc").take(30);
  return await Promise.all(notices.map(async ({ _id, type, title, message, relatedPostId, relatedUserId, read }) => {
    if (type === "join_request") {
      const requester = relatedUserId ? await ctx.db.get(relatedUserId) : null;
      message = requester ? `${displayNameFor(requester)} wants to join your Adda.` : "Someone wants to join your Adda.";
    }
    return { _id, type, title, message, relatedPostId, read };
  }));
}});

export const markAsRead = mutation({ args: { id: v.id("notifications") }, handler: async (ctx, { id }) => {
  const user = await requireViewer(ctx);
  if ((await ctx.db.get(id))?.userId === user._id) await ctx.db.patch(id, { read: true });
}});

export async function planChanged(ctx: MutationCtx, post: Doc<"posts">, cancelled: boolean, moderated = false) {
  return notifyPlanGuests(ctx, post, cancelled ? "plan_cancelled" : "plan_updated",
    moderated ? "Adda removed" : cancelled ? "Adda cancelled" : "Adda updated",
    moderated ? "Godhuli moderation removed this Adda." : cancelled ? "The host cancelled this Adda." : "Check the latest plan details.");
}

export async function planEnded(ctx: MutationCtx, post: Doc<"posts">, automatic = false) {
  return notifyPlanGuests(ctx, post, "plan_updated", "Adda ended",
    automatic ? "This Adda reached its scheduled end. Open it for attendance and game results."
      : "The host ended this Adda. Open it for attendance and game results.");
}

export async function planExtended(ctx: MutationCtx, post: Doc<"posts">) {
  return notifyPlanGuests(ctx, post, "plan_updated", "Adda extended", "The host extended this Adda. Open it to see the new end time.");
}

async function notifyPlanGuests(ctx: MutationCtx, post: Doc<"posts">, type: "plan_cancelled" | "plan_updated",
  title: string, message: string) {
  const [pending, waiting] = await Promise.all(["pending", "waitlisted"].map((status) =>
    ctx.db.query("joinRequests").withIndex("by_post_and_status", (q) =>
      q.eq("postId", post._id).eq("status", status as "pending" | "waitlisted")).take(100)));
  const recipients = new Set([...guestsOf(post), ...pending.map((row) => row.userId), ...waiting.map((row) => row.userId)]);
  recipients.delete(post.authorId);
  for (const userId of recipients) await notify(ctx, userId, type, title, message, post._id);
}

export async function scheduleReminder(ctx: MutationCtx, postId: Id<"posts">, start: number) {
  await ctx.scheduler.runAt(Math.max(Date.now(), start - 0.75 * hour), internal.notifications.remindAttendees, { postId, start });
}

export const remindAttendees = internalMutation({
  args: { postId: v.id("posts"), start: v.number() },
  handler: async (ctx, { postId, start }) => {
    const post = await ctx.db.get(postId);
    if (!post || !await visibleHost(ctx, post, null) || post.scheduledTime !== start || post.reminderSentFor === start ||
        planStatus(post, Date.now()) !== "open" || Date.now() >= start) return;
    const guests = guestsOf(post);
    guests.delete(post.authorId);
    for (const id of guests) {
      const guest = await ctx.db.get(id);
      if (guest && !guest.suspended && !guest.deleting && !await blockedBetween(ctx, id, post.authorId)) {
        await notify(ctx, id, "plan_reminder", "Your Adda starts soon", "Open the plan for meeting details.", postId);
      }
    }
    await ctx.db.patch(postId, { reminderSentFor: start });
  },
});

export const sendLocalAlerts = internalMutation({
  args: { postId: v.id("posts"), paginationOpts: paginationOptsValidator, excludeUserIds: v.optional(v.array(v.id("users"))) },
  handler: async (ctx, { postId, paginationOpts, excludeUserIds }) => {
    const post = await ctx.db.get(postId);
    if (!post?.location || !post.activity || !await visibleHost(ctx, post, null) || planStatus(post, Date.now()) !== "open") return;
    const { location, activity } = post;
    const result = await ctx.db.query("users").withIndex("by_alerts", (q) =>
      q.eq("alertLocality", location).eq("alertActivity", activity)).paginate(paginationOpts);
    const excluded = new Set(excludeUserIds);
    for (const user of result.page) {
      if (user._id !== post.authorId && !excluded.has(user._id) && user.passwordAccount && !needsProfileSetup(user) && !user.suspended && !user.deleting &&
          !await blockedBetween(ctx, user._id, post.authorId)) {
        await notify(ctx, user._id, "new_post", "An Adda matches your alerts", `${activity} in ${location}`, postId);
      }
    }
    if (!result.isDone) await ctx.scheduler.runAfter(0, internal.notifications.sendLocalAlerts, {
      postId, paginationOpts: { numItems: 20, cursor: result.continueCursor }, excludeUserIds,
    });
  },
});

export const sendRepeatAlerts = internalMutation({
  args: { postId: v.id("posts"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { postId, paginationOpts }) => {
    const post = await ctx.db.get(postId);
    if (!post?.seriesId || !await visibleHost(ctx, post, null) || planStatus(post, Date.now()) !== "open") return;
    const seriesId = post.seriesId;
    const result = await ctx.db.query("addaFollows").withIndex("by_series", (q) => q.eq("seriesId", seriesId)).paginate(paginationOpts);
    for (const { userId } of result.page) {
      const member = await ctx.db.get(userId);
      if (member && !member.suspended && !member.deleting && !await blockedBetween(ctx, userId, post.authorId)) {
        await notify(ctx, userId, "new_post", "An Adda you follow is back", `${post.activity ?? "Adda"} in ${post.location ?? "Guwahati"}`, postId);
      }
    }
    if (!result.isDone) await ctx.scheduler.runAfter(0, internal.notifications.sendRepeatAlerts, {
      postId, paginationOpts: { numItems: 20, cursor: result.continueCursor },
    });
  },
});
