import { getAuthSessionId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { blockedBetween, needsProfileSetup, requireViewer } from "./identity";
import { visibleHost } from "./addaDetails";
import { supportedPushEndpoint, vapidDetails } from "./pushConfig";
import { availabilitySlots, availabilityWindow, localDay, matchesTonightSlot } from "../shared/adda";

const maxDevices = 10;
const defaultPreferences = { updates: true, comments: false, tonight: true };

async function validSession(ctx: QueryCtx | MutationCtx, id: Id<"authSessions">, user: Doc<"users">, now: number) {
  const session = await ctx.db.get(id);
  return !!session && session.userId === user._id && session.expirationTime > now &&
    (user.sessionsRevokedAt === undefined || session._creationTime > user.sessionsRevokedAt || id === user.keptSessionId);
}

async function findEndpoint(ctx: QueryCtx | MutationCtx, endpoint: string) {
  return ctx.db.query("pushSubscriptions").withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint)).unique();
}

export const settings = query({ args: { endpoint: v.optional(v.string()) }, handler: async (ctx, { endpoint }) => {
  const user = await requireViewer(ctx);
  const publicKey = vapidDetails()?.publicKey ?? null;
  const sessionId = await getAuthSessionId(ctx);
  const row = endpoint && supportedPushEndpoint(endpoint) ? await findEndpoint(ctx, endpoint) : null;
  return { publicKey, enabled: !!sessionId && row?.userId === user._id && row.sessionId === sessionId,
    preferences: user.pushPreferences ?? defaultPreferences };
}});

export const setPreferences = mutation({
  args: { updates: v.boolean(), comments: v.boolean(), tonight: v.boolean() },
  handler: async (ctx, preferences) => {
    const user = await requireViewer(ctx);
    await ctx.db.patch(user._id, { pushPreferences: preferences });
  },
});

export const enable = mutation({
  args: { endpoint: v.string(), p256dh: v.string(), auth: v.string() },
  handler: async (ctx, args) => {
    const user = await requireViewer(ctx);
    const sessionId = await getAuthSessionId(ctx);
    const now = Date.now();
    if (!sessionId || !await validSession(ctx, sessionId, user, now)) throw new ConvexError("Sign in again to turn on device alerts.");
    if (!vapidDetails()) throw new ConvexError("Device alerts aren’t configured yet.");
    if (!supportedPushEndpoint(args.endpoint) || !/^[\w-]{87}$/.test(args.p256dh) || !/^[\w-]{22}$/.test(args.auth)) {
      throw new ConvexError("This browser’s push subscription is unsupported.");
    }
    const existing = await findEndpoint(ctx, args.endpoint);
    if (existing && existing.userId !== user._id && (existing.p256dh !== args.p256dh || existing.auth !== args.auth)) {
      throw new ConvexError("Turn off this browser’s notifications and subscribe again.");
    }
    if (existing?.userId !== user._id) {
      const rows = await ctx.db.query("pushSubscriptions").withIndex("by_user", (q) => q.eq("userId", user._id)).take(maxDevices);
      const active = await Promise.all(rows.map((row) => validSession(ctx, row.sessionId, user, now)));
      if (active.filter(Boolean).length >= maxDevices) throw new ConvexError("Turn off device alerts on another device first.");
      for (const [index, row] of rows.entries()) if (!active[index]) await ctx.db.delete(row._id);
    }
    const record = { ...args, userId: user._id, sessionId, updatedAt: now };
    if (existing) await ctx.db.patch(existing._id, record);
    else await ctx.db.insert("pushSubscriptions", record);
  },
});

export const disable = mutation({ args: { endpoint: v.string() }, handler: async (ctx, { endpoint }) => {
  const user = await requireViewer(ctx);
  const row = supportedPushEndpoint(endpoint) ? await findEndpoint(ctx, endpoint) : null;
  if (row?.userId === user._id && row.sessionId === await getAuthSessionId(ctx)) await ctx.db.delete(row._id);
}});

export async function scheduleDeviceAlert(ctx: MutationCtx, userId: Id<"users">, notificationId: Id<"notifications">) {
  const device = await ctx.db.query("pushSubscriptions").withIndex("by_user", (q) => q.eq("userId", userId)).first();
  if (device) await ctx.scheduler.runAfter(0, internal.pushDelivery.send, { notificationId });
}

export const targets = internalQuery({ args: { notificationId: v.id("notifications") }, handler: async (ctx, { notificationId }) => {
  const notice = await ctx.db.get(notificationId);
  const now = Date.now();
  if (!notice || notice.read || now - notice.timestamp > 15 * 60_000) return null;
  const user = await ctx.db.get(notice.userId);
  if (!user?.passwordAccount || user.suspended || user.deleting || needsProfileSetup(user)) return null;
  const category = notice.type === "new_comment" ? "comments"
    : notice.type === "tonight_match" || notice.type === "tonight_plan" ? "tonight" : "updates";
  if (!(user.pushPreferences ?? defaultPreferences)[category]) return null;
  if (notice.relatedUserId && await blockedBetween(ctx, notice.userId, notice.relatedUserId)) return null;
  const post = notice.relatedPostId ? await ctx.db.get(notice.relatedPostId) : null;
  const canOpenPost = post && await visibleHost(ctx, post, user);
  if (notice.type !== "plan_cancelled" && notice.relatedPostId && !canOpenPost) return null;

  let destination = post && canOpenPost ? `?adda=${encodeURIComponent(post._id)}${notice.type === "new_comment" ? "&tab=comments" : ""}` : "?notifications=1";
  let expiresAt = notice.timestamp + 15 * 60_000;
  if (notice.type === "tonight_match") {
    const day = localDay(now);
    const pick = await ctx.db.query("availability").withIndex("by_user_day", (q) => q.eq("userId", user._id).eq("dayStart", day)).first();
    if (!pick?.matchAlert || JSON.stringify([day, pick.locality, pick.activity, pick.slot]) !== notice.tonightMatchKey) return null;
    const window = availabilityWindow(day, pick.slot);
    if (!window || window.end <= now) return null;
    expiresAt = Math.min(expiresAt, window.end);
    destination = "?tonight=1";
  }
  if (notice.type === "tonight_plan") {
    const day = localDay(now);
    const pick = await ctx.db.query("availability").withIndex("by_user_day", (q) => q.eq("userId", user._id).eq("dayStart", day)).first();
    if (!pick?.matchAlert || !post || !post.tonightMatchKey || post.signupsClosed || post.scheduledTime === undefined || post.scheduledTime <= now) return null;
    if (!availabilitySlots.some(({ label }) => matchesTonightSlot(pick.slot, label) &&
      JSON.stringify([day, pick.locality, pick.activity, label]) === post.tonightMatchKey)) return null;
    expiresAt = Math.min(expiresAt, post.scheduledTime);
  }
  const rows = await ctx.db.query("pushSubscriptions").withIndex("by_user", (q) => q.eq("userId", user._id)).take(maxDevices);
  const valid = await Promise.all(rows.map((row) => validSession(ctx, row.sessionId, user, now)));
  return {
    body: notice.type === "tonight_match" ? "Check Tonight for the latest interest." : notice.title,
    destination, expiresAt, devices: rows.filter((row, index) => valid[index] && supportedPushEndpoint(row.endpoint)),
  };
}});

export const removeExpired = internalMutation({
  args: { id: v.id("pushSubscriptions"), updatedAt: v.number() },
  handler: async (ctx, { id, updatedAt }) => {
    if ((await ctx.db.get(id))?.updatedAt === updatedAt) await ctx.db.delete(id);
  },
});
