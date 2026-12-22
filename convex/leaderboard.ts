import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireModerator } from "./identity";
import { day } from "../shared/adda";
import { endOf } from "./addaDetails";

export const engagement = query({ args: { now: v.number() }, handler: async (ctx, { now }) => {
  await requireModerator(ctx);
  const plans = await ctx.db.query("posts").withIndex("by_start", (q) =>
    q.gte("scheduledTime", now - 7 * day).lte("scheduledTime", now)).take(501);
  const ended = plans.slice(0, 500).filter((post) => endOf(post) < now && post.status !== "cancelled" && post.status !== "removed");
  return {
    ended: ended.length,
    held: ended.filter((post) => (post.attendanceCount ?? 0) > 0).length,
    requests: ended.reduce((total, post) => total + (post.requestCount ?? 0), 0),
    approvals: ended.reduce((total, post) => total + (post.approvalCount ?? 0), 0),
    confirmations: ended.reduce((total, post) => total + (post.attendanceCount ?? 0), 0),
    returning: ended.reduce((total, post) => total + (post.repeatAttendanceCount ?? 0), 0),
    truncated: plans.length > 500,
  };
}});
