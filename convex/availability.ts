import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { requireViewer, viewer } from "./identity";
import { activities, availabilitySlots, hour, localDay, localities } from "../shared/adda";

export const set = mutation({ args: { locality: v.string(), activity: v.string(), slot: v.string() },
  handler: async (ctx, args) => {
    const user = await requireViewer(ctx);
    const now = Date.now();
    const selected = availabilitySlots.find((slot) => slot.label === args.slot);
    if (!localities.some((item) => item === args.locality) || !activities.some((item) => item === args.activity) ||
        !selected || localDay(now) + (selected.hour + 2) * hour <= now) throw new ConvexError("Choose a locality, activity, and a time window that is still open.");
    const dayStart = localDay(now);
    const existing = await ctx.db.query("availability").withIndex("by_user_day", (q) =>
      q.eq("userId", user._id).eq("dayStart", dayStart)).first();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert("availability", { ...args, userId: user._id, dayStart });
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
    const members = await Promise.all(rows.map((row) => ctx.db.get(row.userId)));
    for (const [index, { locality, activity, slot }] of rows.entries()) {
      const member = members[index];
      const window = availabilitySlots.find((item) => item.label === slot);
      if (!member || member.suspended || member.deleting || !window || dayStart + (window.hour + 2) * hour <= now) continue;
      const count = counts.get(slot)?.count ?? 0;
      counts.set(slot, { locality, activity, slot, count: count + 1 });
    }
    return { mine: { locality: mine.locality, activity: mine.activity, slot: mine.slot },
      interest: [...counts.values()].filter(({ count }) => count >= 3) };
  },
});

export const cleanup = internalMutation({ args: {}, handler: async (ctx) => {
  const rows = await ctx.db.query("availability").withIndex("by_day", (q) => q.lt("dayStart", localDay(Date.now()))).take(250);
  for (const row of rows) await ctx.db.delete(row._id);
  if (rows.length === 250) await ctx.scheduler.runAfter(0, internal.availability.cleanup, {});
}});
