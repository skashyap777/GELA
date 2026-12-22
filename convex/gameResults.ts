import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { endOf, guestsOf, planStatus, visibleHost } from "./addaDetails";
import { blockedBetween, displayNameFor, isAdmin, needsProfileSetup, requireAdmin, requireViewer, viewer } from "./identity";

async function showRound(ctx: QueryCtx, round: Doc<"gameResults">, member: Doc<"users">) {
  const winners = await Promise.all(round.winnerIds.map(async (id) => {
    const player = await ctx.db.get(id);
    return player && !player.suspended && !player.deleting && !await blockedBetween(ctx, member._id, id)
      ? { id, displayName: displayNameFor(player), avatar: player.avatar } : null;
  }));
  return { id: round._id, postId: round.postId, game: round.game, score: round.score,
    playedAt: round.playedAt, draw: round.winnerIds.length === 0, winners: winners.filter((player) => player !== null) };
}

export const forAdda = query({
  args: { postId: v.id("posts"), ended: v.boolean() },
  handler: async (ctx, { postId }) => {
    const member = await viewer(ctx);
    const post = await ctx.db.get(postId);
    if (!member || needsProfileSetup(member) || !post || post.status === "cancelled" || !await visibleHost(ctx, post, member)) return null;
    const canManage = planStatus(post, Date.now()) === "completed" && (member._id === post.authorId || isAdmin(member));
    const rows = await ctx.db.query("gameResults").withIndex("by_adda", (q) => q.eq("postId", postId)).order("desc").take(20);
    const players = canManage ? await Promise.all([...guestsOf(post)].map(async (id) => {
      const player = await ctx.db.get(id);
      return player && !player.suspended && !player.deleting && !await blockedBetween(ctx, member._id, player._id)
        ? { id, displayName: displayNameFor(player), avatar: player.avatar } : null;
    })) : [];
    return { canManage, players: players.filter((player) => player !== null), rounds: await Promise.all(rows.map((row) => showRound(ctx, row, member))) };
  },
});

export const history = query({
  args: { postId: v.id("posts"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { postId, paginationOpts }) => {
    const member = await viewer(ctx);
    const post = await ctx.db.get(postId);
    if (!member || needsProfileSetup(member) || !post || post.status === "cancelled" || !await visibleHost(ctx, post, member)) {
      return { page: [], continueCursor: "", isDone: true };
    }
    const seriesId = post.seriesId ?? postId;
    const rows = await ctx.db.query("gameResults").withIndex("by_series_played", (q) => q.eq("seriesId", seriesId))
      .filter((q) => q.neq(q.field("postId"), postId)).order("desc").paginate(paginationOpts);
    const result = await Promise.all(rows.page.map(async (round) => {
      const source = await ctx.db.get(round.postId);
      return source && source.status !== "cancelled" && await visibleHost(ctx, source, member)
        ? showRound(ctx, round, member) : null;
    }));
    return { ...rows, page: result.filter((round) => round !== null) };
  },
});

async function managerFor(ctx: MutationCtx, post: Doc<"posts"> | null) {
  const member = await requireViewer(ctx);
  const admin = isAdmin(member);
  if (!post || !await visibleHost(ctx, post, member) || planStatus(post, Date.now()) !== "completed" ||
    (!admin && member._id !== post.authorId)) throw new ConvexError("The host or an admin can manage results after this Adda ends.");
  if (admin) await requireAdmin(ctx);
  return { member, post, admin };
}

export const save = mutation({
  args: { postId: v.id("posts"), resultId: v.optional(v.id("gameResults")), game: v.string(),
    winnerIds: v.array(v.id("users")), draw: v.boolean(), score: v.optional(v.string()) },
  handler: async (ctx, { postId, resultId, game, winnerIds, draw, score }) => {
    const { member, post, admin } = await managerFor(ctx, await ctx.db.get(postId));
    const title = game.trim().replace(/\s+/g, " ");
    const resultScore = score?.trim() || undefined;
    if (!title || title.length > 48 || (resultScore && resultScore.length > 64)) {
      throw new ConvexError("Enter a short game name and an optional score.");
    }
    const players = guestsOf(post);
    const winners = [...new Set(winnerIds)];
    if ((draw ? winners.length !== 0 : winners.length === 0) || winners.length > 25 ||
      winners.length !== winnerIds.length || winners.some((id) => !players.has(id))) {
      throw new ConvexError("Choose the winners from this Adda’s approved players, or mark a draw.");
    }
    for (const id of winners) {
      const player = await ctx.db.get(id);
      if (!player || player.suspended || player.deleting || await blockedBetween(ctx, member._id, id)) {
        throw new ConvexError("A selected player is unavailable.");
      }
    }
    let id = resultId;
    if (id) {
      const previous = await ctx.db.get(id);
      if (previous?.postId !== postId) throw new ConvexError("This result is unavailable.");
      await ctx.db.patch(id, { game: title, winnerIds: winners, score: resultScore });
    } else {
      const rows = await ctx.db.query("gameResults").withIndex("by_adda", (q) => q.eq("postId", postId)).take(20);
      if (rows.length >= 20) throw new ConvexError("This Adda already has 20 rounds.");
      id = await ctx.db.insert("gameResults", { postId, seriesId: post.seriesId ?? postId,
        game: title, winnerIds: winners, score: resultScore, playedAt: post.scheduledTime ?? endOf(post), recordedBy: member._id });
    }
    if (admin) await ctx.db.insert("adminEvents", { adminId: member._id, action: resultId ? "edit_game_result" : "record_game_result", target: postId });
    return id;
  },
});

export const remove = mutation({
  args: { id: v.id("gameResults") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row) return;
    const { admin, member } = await managerFor(ctx, await ctx.db.get(row.postId));
    await ctx.db.delete(id);
    if (admin) await ctx.db.insert("adminEvents", { adminId: member._id, action: "delete_game_result", target: row.postId });
  },
});
