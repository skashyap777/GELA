import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { needsProfileSetup, requireViewer, viewer } from "./identity";
import { activities, availabilityWindow, localDay, localities } from "../shared/adda";
import { scheduleDeviceAlert } from "./pushSubscriptions";

const matchSize = 3;

async function activeMembers(ctx: QueryCtx | MutationCtx, rows: Doc<"availability">[]) {
  const users = await Promise.all(rows.map(({ userId }) => ctx.db.get(userId)));
  return rows.filter((_, index) => {
    const user = users[index];
    return !!user?.passwordAccount && !user.suspended && !user.deleting && !needsProfileSetup(user);
  });
}

async function notifyTonightMatch(ctx: MutationCtx, userId: Id<"users">, key: string, now: number) {
  const alreadySent = await ctx.db.query("notifications").withIndex("by_user_tonight_match", (q) =>
    q.eq("userId", userId).eq("tonightMatchKey", key)).first();
  if (alreadySent) return;
  const id = await ctx.db.insert("notifications", {
    userId, type: "tonight_match", title: "People are up for your Tonight pick",
    message: "Open Tonight to see the latest interest.",
    tonightMatchKey: key, read: false, timestamp: now,
  });
  await scheduleDeviceAlert(ctx, userId, id);
}

export const set = mutation({ args: { locality: v.string(), activity: v.string(), slot: v.string(), matchAlert: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireViewer(ctx);
    const now = Date.now();
    const dayStart = localDay(now);
    const selected = availabilityWindow(dayStart, args.slot);
    if (!localities.some((item) => item === args.locality) || !activities.some((item) => item === args.activity) ||
        !selected || selected.end <= now) throw new ConvexError("Choose a locality, activity, and a time window that is still open.");
    const existing = await ctx.db.query("availability").withIndex("by_user_day", (q) =>
      q.eq("userId", user._id).eq("dayStart", dayStart)).first();
    const { locality, activity, slot } = args;
    const samePick = existing?.locality === locality && existing.activity === activity && existing.slot === slot;
    const matchAlert = args.matchAlert ?? existing?.matchAlert ?? false;
    if (samePick && matchAlert === !!existing.matchAlert) return;
    const pick = { locality, activity, slot, matchAlert: matchAlert || undefined };
    if (existing) await ctx.db.patch(existing._id, pick);
    else await ctx.db.insert("availability", { ...pick, userId: user._id, dayStart });
    if (samePick && !matchAlert) return;

    const rows = await ctx.db.query("availability").withIndex("by_area_activity_slot", (q) =>
      q.eq("dayStart", dayStart).eq("locality", locality).eq("activity", activity).eq("slot", slot)).take(300);
    if (rows.length < matchSize) return;
    const matches = await activeMembers(ctx, rows);
    if (matches.length < matchSize) return;
    const key = JSON.stringify([dayStart, locality, activity, slot]);
    // A new match alerts the group. Later arrivals and opt-ins only need their own alert.
    const recipients = !samePick && matches.length === matchSize
      ? matches.filter((row) => row.matchAlert).map((row) => row.userId)
      : matchAlert ? [user._id] : [];
    for (const id of recipients) await notifyTonightMatch(ctx, id, key, now);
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
    const rows = await ctx.db.query("availability").withIndex("by_area_activity_slot", (q) =>
      q.eq("dayStart", dayStart).eq("locality", mine.locality).eq("activity", mine.activity)).take(300);
    const counts = new Map<string, { locality: string; activity: string; slot: string; count: number }>();
    const activeRows = rows.filter(({ slot }) => (availabilityWindow(dayStart, slot)?.end ?? 0) > now);
    for (const { locality, activity, slot } of await activeMembers(ctx, activeRows)) {
      const count = counts.get(slot)?.count ?? 0;
      counts.set(slot, { locality, activity, slot, count: count + 1 });
    }
    return { mine: { locality: mine.locality, activity: mine.activity, slot: mine.slot, ...(mine.matchAlert ? { matchAlert: true } : {}) },
      interest: [...counts.values()].filter(({ count }) => count >= matchSize) };
  },
});

export const cleanup = internalMutation({ args: {}, handler: async (ctx) => {
  const rows = await ctx.db.query("availability").withIndex("by_day", (q) => q.lt("dayStart", localDay(Date.now()))).take(250);
  for (const row of rows) await ctx.db.delete(row._id);
  if (rows.length === 250) await ctx.scheduler.runAfter(0, internal.availability.cleanup, {});
}});
