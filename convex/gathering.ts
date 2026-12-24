import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { guestsOf, planStatus, requestFor, visibleHost } from "./addaDetails";
import { requireAdmin, requireViewer } from "./identity";
import { day } from "../shared/adda";

async function groupContext(ctx: QueryCtx | MutationCtx, postId: Id<"posts">) {
  const user = await requireViewer(ctx);
  const post = await ctx.db.get(postId);
  if (!post || !guestsOf(post).has(user._id) || !await visibleHost(ctx, post, user)) return null;
  const isHost = post.authorId === user._id;
  const request = isHost ? null : await requestFor(ctx, postId, user._id);
  if (!isHost && request?.status !== "approved") return null;
  return { post, request, isHost, status: planStatus(post, Date.now()) };
}

export const poll = query({ args: { postId: v.id("posts") }, handler: async (ctx, { postId }) => {
  const group = await groupContext(ctx, postId);
  if (!group?.post.pollOptions || group.status !== "open") return null;
  const requests = await Promise.all([...guestsOf(group.post)].map((id) => requestFor(ctx, postId, id)));
  const votes = requests.filter((request) => request?.status === "approved").map((request) => request?.pollVote);
  return { options: group.post.pollOptions.map((label, index) => ({ label, votes: votes.filter((vote) => vote === index).length })),
    choice: group.request?.pollVote ?? null, canVote: !group.isHost };
}});

export const vote = mutation({ args: { postId: v.id("posts"), choice: v.number() }, handler: async (ctx, { postId, choice }) => {
  const group = await groupContext(ctx, postId);
  if (!group?.request || group.status !== "open" || !Number.isInteger(choice) || !group.post.pollOptions?.[choice]) {
    throw new ConvexError("Approved guests can vote while this Adda is open.");
  }
  await ctx.db.patch(group.request._id, { pollVote: choice });
}});

export const recap = query({ args: { postId: v.id("posts") }, handler: async (ctx, { postId }) => {
  const group = await groupContext(ctx, postId);
  if (!group || group.status !== "completed" || (!group.isHost && !group.request?.attended)) return null;
  const score = await ctx.db.query("gameResults").withIndex("by_adda", (q) => q.eq("postId", postId)).first();
  const responses = await Promise.all([...guestsOf(group.post)].map((id) => requestFor(ctx, postId, id)));
  const votes = responses.filter((request) => request?.status === "approved" && request.attended && request.wouldReturn !== undefined);
  return { attendance: group.post.attendanceCount ?? 0, choice: group.request?.wouldReturn ?? null,
    canRespond: !group.isHost, hasScores: !!score,
    wouldReturn: votes.length >= 3 ? votes.filter((request) => request?.wouldReturn).length : null,
    responses: votes.length >= 3 ? votes.length : null };
}});

export const answerRecap = mutation({ args: { postId: v.id("posts"), wouldReturn: v.boolean() }, handler: async (ctx, args) => {
  const group = await groupContext(ctx, args.postId);
  if (!group?.request?.attended || group.status !== "completed") throw new ConvexError("Confirm attendance to answer the recap.");
  await ctx.db.patch(group.request._id, { wouldReturn: args.wouldReturn });
}});

export const firstWeekAttendance = query({ args: {}, handler: async (ctx) => {
  await requireAdmin(ctx);
  const now = Date.now();
  const recent = await ctx.db.query("users").withIndex("by_creation_time", (q) =>
    q.gte("_creationTime", now - 35 * day).lte("_creationTime", now - 7 * day)).take(501);
  const eligible = recent.slice(0, 500).filter((user) => user.passwordAccount && !user.deleting);
  return { members: eligible.length, attended: eligible.filter((user) => user.firstAttendanceAt !== undefined &&
    user.firstAttendanceAt <= user._creationTime + 7 * day).length, limited: recent.length > 500 };
}});
