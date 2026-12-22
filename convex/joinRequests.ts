import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { endOf, guestsOf, planStatus, requestFor, signupsOpen, spotsLeft, visibleHost } from "./addaDetails";
import { blockedBetween, publicProfile, requireViewer } from "./identity";
import { notify } from "./notifications";
import { day, hour } from "../shared/adda";

export const requestToJoin = mutation({ args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(id);
  const now = Date.now();
  if (!post || planStatus(post, now) !== "open" || !await visibleHost(ctx, post, user)) {
    throw new ConvexError("This Adda is unavailable.");
  }
  const previous = await requestFor(ctx, id, user._id);
  if (guestsOf(post).has(user._id)) return "approved" as const;
  if (previous?.status === "pending" || previous?.status === "waitlisted") return previous.status;
  if (!signupsOpen(post, now)) throw new ConvexError("The host has closed signups.");
  if (previous?.status === "rejected") throw new ConvexError("The host declined this request.");
  if (previous && now - previous.timestamp < 60_000) throw new ConvexError("Wait a minute before requesting again.");
  const recent = await ctx.db.query("joinRequests").withIndex("by_user_time", (q) =>
    q.eq("userId", user._id).gte("timestamp", now - hour)).take(12);
  if (recent.length >= 12) throw new ConvexError("You’ve reached the request limit for this hour.");
  const active = await ctx.db.query("joinRequests").withIndex("by_post", (q) => q.eq("postId", id))
    .filter((q) => q.or(q.eq(q.field("status"), "pending"), q.eq(q.field("status"), "waitlisted"))).take(100);
  if (active.length >= 100) throw new ConvexError("This Adda’s request list is full.");
  const status = spotsLeft(post) === 0 ? "waitlisted" as const : "pending" as const;
  if (previous) await ctx.db.patch(previous._id, { status, timestamp: now, respondedAt: undefined, attended: undefined });
  else await ctx.db.insert("joinRequests", { postId: id, userId: user._id, status, timestamp: now });
  await ctx.db.patch(id, {
    joinRequestsCount: (post.joinRequestsCount ?? 0) + (status === "pending" ? 1 : 0),
    requestCount: (post.requestCount ?? 0) + (previous ? 0 : 1),
  });
  await notify(ctx, post.authorId, "join_request", status === "waitlisted" ? "New waitlist request" : "New join request",
    "Someone wants to join your Adda.", id, user._id);
  return status;
}});

export const respondToJoinRequest = mutation({
  args: { requestId: v.id("joinRequests"), response: v.union(v.literal("approved"), v.literal("rejected")) },
  handler: async (ctx, { requestId, response }) => {
    const host = await requireViewer(ctx);
    const request = await ctx.db.get(requestId);
    const post = request ? await ctx.db.get(request.postId) : null;
    if (!request || !post || post.authorId !== host._id) throw new ConvexError("Only the host can respond.");
    if (request.status === response) return;
    const guest = await ctx.db.get(request.userId);
    if (!guest || guest.suspended || await blockedBetween(ctx, host._id, request.userId) ||
        (request.status !== "pending" && request.status !== "waitlisted") || planStatus(post, Date.now()) !== "open" ||
        (await requestFor(ctx, post._id, request.userId))?._id !== requestId) throw new ConvexError("This request is no longer open.");
    const participants = guestsOf(post);
    if (response === "approved" && !participants.has(request.userId) && spotsLeft(post) === 0) {
      throw new ConvexError("This Adda is full. Approve the guest when a spot opens.");
    }
    if (response === "approved") participants.add(request.userId);
    const respondedAt = Date.now();
    const newApproval = response === "approved" && request.approvedAt === undefined;
    await ctx.db.patch(requestId, {
      status: response, respondedAt, approvedAt: newApproval ? respondedAt : request.approvedAt,
    });
    await ctx.db.patch(post._id, {
      participants: [...participants],
      joinRequestsCount: Math.max(0, (post.joinRequestsCount ?? 0) - (request.status === "pending" ? 1 : 0)),
      approvalCount: (post.approvalCount ?? 0) + (newApproval ? 1 : 0),
    });
    await notify(ctx, request.userId, response === "approved" ? "request_approved" : "request_rejected",
      response === "approved" ? "You’re going!" : "Join request declined",
      response === "approved" ? "Open the Adda for meeting details." : "You can find other plans in Discover.", post._id);
  },
});

export const leave = mutation({ args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(id);
  if (!post || post.authorId === user._id || planStatus(post, Date.now()) !== "open") {
    throw new ConvexError("This Adda cannot be left now.");
  }
  const request = await requestFor(ctx, id, user._id);
  const guests = guestsOf(post);
  const freedSeat = guests.delete(user._id);
  if (!freedSeat && request?.status !== "pending" && request?.status !== "waitlisted") return;
  if (request) await ctx.db.patch(request._id, { status: freedSeat ? "left" : "withdrawn", respondedAt: Date.now() });
  await ctx.db.patch(id, {
    participants: [...guests],
    joinRequestsCount: Math.max(0, (post.joinRequestsCount ?? 0) - (request?.status === "pending" ? 1 : 0)),
  });
  if (freedSeat && spotsLeft(post) === 0) {
    const next = await ctx.db.query("joinRequests").withIndex("by_post_and_status", (q) =>
      q.eq("postId", id).eq("status", "waitlisted")).first();
    if (next) {
      await notify(ctx, post.authorId, "seat_available", "A spot opened up", "You can approve a waitlisted request.", id);
      await notify(ctx, next.userId, "seat_available", "A spot opened up", "The host can now review the waitlist.", id);
    }
  }
}});

export const confirmAttendance = mutation({ args: { id: v.id("posts") }, handler: async (ctx, { id }) => {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(id);
  const request = await requestFor(ctx, id, user._id);
  const now = Date.now();
  if (!post || !await visibleHost(ctx, post, user) || post.scheduledTime === undefined || planStatus(post, now) !== "completed" ||
      now >= endOf(post) + 7 * day || request?.status !== "approved" || !guestsOf(post).has(user._id)) {
    throw new ConvexError("Attendance can only be confirmed by guests after their Adda.");
  }
  if (request.attended) return;
  await ctx.db.patch(request._id, { attended: true });
  const returning = user.firstAttendanceAt !== undefined;
  if (!returning) await ctx.db.patch(user._id, { firstAttendanceAt: now });
  await ctx.db.patch(id, {
    attendanceCount: (post.attendanceCount ?? 0) + 1,
    repeatAttendanceCount: (post.repeatAttendanceCount ?? 0) + (returning ? 1 : 0),
  });
}});

export const getPendingRequests = query({ args: { postId: v.id("posts") }, handler: async (ctx, { postId }) => {
  const host = await requireViewer(ctx);
  const post = await ctx.db.get(postId);
  if (!post || post.authorId !== host._id || planStatus(post, Date.now()) !== "open") return [];
  const rows = await ctx.db.query("joinRequests").withIndex("by_post", (q) => q.eq("postId", postId))
    .filter((q) => q.or(q.eq(q.field("status"), "pending"), q.eq(q.field("status"), "waitlisted"))).take(100);
  const items = await Promise.all(rows.map(async (request) => {
    const guest = await ctx.db.get(request.userId);
    if (!guest || guest.suspended || await blockedBetween(ctx, host._id, request.userId) ||
        (await requestFor(ctx, postId, request.userId))?._id !== request._id) return null;
    return { id: request._id, status: request.status, requester: publicProfile(guest) };
  }));
  return items.filter((item) => item !== null);
}});
