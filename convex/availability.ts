import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { blockedBetween, needsProfileSetup, requireViewer, viewer } from "./identity";
import { activities, availabilitySlots, availabilityWindow, flexibleSlot, localDay, localities, matchesTonightSlot } from "../shared/adda";
import { scheduleDeviceAlert } from "./pushSubscriptions";
import { planStatus, visibleHost } from "./addaDetails";

const matchSize = 3;

async function activeMembers(ctx: QueryCtx | MutationCtx, rows: Doc<"availability">[]) {
  const users = await Promise.all(rows.map(({ userId }) => ctx.db.get(userId)));
  return rows.filter((_, index) => {
    const user = users[index];
    return !!user?.passwordAccount && !user.suspended && !user.deleting && !needsProfileSetup(user);
  });
}

function matchKey(day: number, locality: string, activity: string, slot: string) {
  return JSON.stringify([day, locality, activity, slot]);
}

async function localPicks(ctx: QueryCtx | MutationCtx, day: number, locality: string, activity: string) {
  const rows = await ctx.db.query("availability").withIndex("by_area_activity_slot", (q) =>
    q.eq("dayStart", day).eq("locality", locality).eq("activity", activity)).take(300);
  return activeMembers(ctx, rows);
}

async function matchingPlan(ctx: QueryCtx | MutationCtx, key: string, now: number) {
  const rows = await ctx.db.query("posts").withIndex("by_tonight_match", (q) => q.eq("tonightMatchKey", key)).order("desc").take(10);
  for (const row of rows) {
    if (planStatus(row, now) === "open" && await visibleHost(ctx, row, null)) return row;
  }
  return null;
}

export async function prepareTonightPlan(ctx: MutationCtx, host: Doc<"users">, plan: {
  location: string; activity: string; scheduledTime: number; endsAt: number;
}, slot: string, now: number) {
  const day = localDay(now);
  const window = availabilityWindow(day, slot);
  if (!window || plan.scheduledTime < window.start || plan.endsAt > window.end) {
    throw new ConvexError("Keep this Adda inside the matched Tonight window.");
  }
  const key = matchKey(day, plan.location, plan.activity, slot);
  const rows = await localPicks(ctx, day, plan.location, plan.activity);
  const matches = rows.filter((row) => matchesTonightSlot(row.slot, slot));
  if (matches.length < matchSize || !matches.some((row) => row.userId === host._id)) {
    throw new ConvexError("This Tonight match is no longer active. You can still host a regular Adda.");
  }
  if (await matchingPlan(ctx, key, now)) throw new ConvexError("There’s already an Adda for this match. Open Tonight to join it.");
  return { key, alertKey: matchKey(day, plan.location, plan.activity, "published"), matches };
}

export async function notifyTonightPlan(ctx: MutationCtx, plan: Awaited<ReturnType<typeof prepareTonightPlan>>,
  postId: Id<"posts">, hostId: Id<"users">, now: number) {
  const optedIn: Id<"users">[] = [];
  for (const pick of plan.matches) {
    if (!pick.matchAlert || pick.userId === hostId || await blockedBetween(ctx, pick.userId, hostId)) continue;
    optedIn.push(pick.userId);
    const previous = await ctx.db.query("notifications").withIndex("by_user_tonight_match", (q) =>
      q.eq("userId", pick.userId).eq("tonightMatchKey", plan.alertKey)).first();
    if (previous) continue;
    const id = await ctx.db.insert("notifications", { userId: pick.userId, type: "tonight_plan",
      relatedPostId: postId, relatedUserId: hostId, title: "Your Tonight Adda is ready",
      message: "Someone hosted the plan. Open it to request a spot.",
      tonightMatchKey: plan.alertKey, read: false, timestamp: now });
    await scheduleDeviceAlert(ctx, pick.userId, id);
  }
  return optedIn;
}

export const set = mutation({ args: { locality: v.string(), activity: v.string(), slot: v.string(), matchAlert: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireViewer(ctx);
    const now = Date.now();
    const dayStart = localDay(now);
    const hasWindow = availabilitySlots.some(({ label }) => matchesTonightSlot(args.slot, label) &&
      (availabilityWindow(dayStart, label)?.end ?? 0) > now);
    if (!localities.some((item) => item === args.locality) || !activities.some((item) => item === args.activity) ||
        !hasWindow) throw new ConvexError("Choose a locality, activity, and a time window that is still open.");
    const existing = await ctx.db.query("availability").withIndex("by_user_day", (q) =>
      q.eq("userId", user._id).eq("dayStart", dayStart)).first();
    const { locality, activity, slot } = args;
    const samePick = existing?.locality === locality && existing.activity === activity && existing.slot === slot;
    const matchAlert = args.matchAlert ?? existing?.matchAlert ?? false;
    if (samePick && matchAlert === !!existing.matchAlert) return;
    const pick = { locality, activity, slot, matchAlert: matchAlert || undefined };
    if (existing) await ctx.db.patch(existing._id, pick);
    else await ctx.db.insert("availability", { ...pick, userId: user._id, dayStart });
  },
});

export const clear = mutation({ args: {}, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  const row = await ctx.db.query("availability").withIndex("by_user_day", (q) =>
    q.eq("userId", user._id).eq("dayStart", localDay(Date.now()))).first();
  if (row) await ctx.db.delete(row._id);
}});

export const tonight = query({
  args: { now: v.number(), locality: v.optional(v.string()), activity: v.optional(v.string()) },
  handler: async (ctx) => {
    const now = Date.now();
    const dayStart = localDay(now);
    const user = await viewer(ctx);
    const mine = user ? await ctx.db.query("availability").withIndex("by_user_day", (q) =>
      q.eq("userId", user._id).eq("dayStart", dayStart)).first() : null;
    if (!mine) return { mine: null, interest: [] };
    const { locality, activity } = mine;
    const rows = await localPicks(ctx, dayStart, locality, activity);
    const interest = [];
    const openSlots = availabilitySlots.filter(({ label }) => (availabilityWindow(dayStart, label)?.end ?? 0) > now);
    const anyExact = openSlots.some(({ label }) => rows.some((row) => row.slot === label));
    const flexibleWindow = openSlots.find(({ label }) => (availabilityWindow(dayStart, label)?.end ?? 0) >= now + 30 * 60_000)?.label;
    for (const { label: slot } of openSlots) {
      // Flexible picks count toward a window with expressed interest, so they do not create three identical matches.
      if (mine.slot !== flexibleSlot && mine.slot !== slot) continue;
      const exact = rows.some((row) => row.slot === slot) || (!anyExact && flexibleWindow === slot);
      const post = await matchingPlan(ctx, matchKey(dayStart, locality, activity, slot), now);
      if (post && !await visibleHost(ctx, post, user)) continue;
      const count = rows.filter((row) => matchesTonightSlot(row.slot, slot)).length;
      if (post || (exact && count >= matchSize)) interest.push({ locality, activity, slot,
        count: count >= matchSize ? count : null, postId: post?._id ?? null });
    }
    return { mine: { locality: mine.locality, activity: mine.activity, slot: mine.slot, ...(mine.matchAlert ? { matchAlert: true } : {}) },
      interest };
  },
});

export const cleanup = internalMutation({ args: {}, handler: async (ctx) => {
  const rows = await ctx.db.query("availability").withIndex("by_day", (q) => q.lt("dayStart", localDay(Date.now()))).take(250);
  for (const row of rows) await ctx.db.delete(row._id);
  if (rows.length === 250) await ctx.scheduler.runAfter(0, internal.availability.cleanup, {});
}});
