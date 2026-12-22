import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { blockedBetween, displayNameFor, isAdmin, requireModerator, requireViewer, viewer } from "./identity";
import { hideAdda } from "./admin";
import { guestsOf, visibleHost } from "./addaDetails";
import type { Id } from "./_generated/dataModel";

export const submitFeedback = mutation({ args: { message: v.string(), contact: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await viewer(ctx);
    if (!user) throw new ConvexError("Sign in to submit feedback.");
    const message = args.message.trim();
    const contact = args.contact?.trim() || undefined;
    if (!message || message.length > 1500 || (contact && (contact.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)))) {
      throw new ConvexError("Enter feedback and, optionally, a valid reply email.");
    }
    const recent = await ctx.db.query("feedback").withIndex("by_user", (q) =>
      q.eq("userId", user._id).gte("_creationTime", Date.now() - 86_400_000)).take(5);
    if (recent.length >= 5) throw new ConvexError("You’ve reached the feedback limit for today.");
    await ctx.db.insert("feedback", { userId: user._id, message, contact });
  },
});

export const report = mutation({ args: { postId: v.id("posts"), category: v.string(), details: v.string(),
  target: v.optional(v.union(v.object({ kind: v.literal("comment"), id: v.id("comments") }),
    v.object({ kind: v.union(v.literal("profile"), v.literal("instagram")), id: v.id("users") }))) },
  handler: async (ctx, { postId, category, details, target }) => {
    const user = await requireViewer(ctx);
    const post = await ctx.db.get(postId);
    if (!post || !await visibleHost(ctx, post, user) || (!target && post.authorId === user._id)) throw new ConvexError("This Adda cannot be reported.");
    if (!["Harassment", "Unsafe meetup", "Spam", "Other"].includes(category) || details.trim().length > 800) {
      throw new ConvexError("Choose a reason and keep details under 800 characters.");
    }
    const recent = await ctx.db.query("reports").withIndex("by_reporter", (q) =>
      q.eq("reporterId", user._id).gte("_creationTime", Date.now() - 86_400_000)).take(10);
    if (recent.length >= 10) throw new ConvexError("You’ve reached today’s reporting limit.");
    let targetUserId: Id<"users"> | undefined;
    let targetCommentId: Id<"comments"> | undefined;
    let reportedHandle: string | undefined;
    if (target?.kind === "comment") {
      const comment = await ctx.db.get(target.id);
      if (!comment || comment.postId !== postId) throw new ConvexError("This comment is unavailable.");
      targetCommentId = comment._id;
      targetUserId = comment.authorId;
    } else if (target) {
      const member = await ctx.db.get(target.id);
      if (!member || member.suspended || !guestsOf(post).has(target.id)) throw new ConvexError("This profile is unavailable.");
      if (target.kind === "instagram") {
        if (!guestsOf(post).has(user._id) || !member.instagramHandle) throw new ConvexError("This handle is unavailable.");
        reportedHandle = member.instagramHandle;
      }
      targetUserId = member._id;
    }
    if (targetUserId && (targetUserId === user._id || await blockedBetween(ctx, user._id, targetUserId))) {
      throw new ConvexError("This report is unavailable.");
    }
    const existing = await ctx.db.query("reports").withIndex("by_reporter_post", (q) =>
      q.eq("reporterId", user._id).eq("postId", postId)).filter((q) => q.and(
      q.eq(q.field("targetKind"), target?.kind), q.eq(q.field("targetUserId"), targetUserId),
      q.eq(q.field("targetCommentId"), targetCommentId), q.eq(q.field("reviewedAt"), undefined),
    )).first();
    if (!existing) await ctx.db.insert("reports", { reporterId: user._id, postId, category, details: details.trim(),
      targetKind: target?.kind, targetUserId, targetCommentId, reportedHandle });
  },
});

export const block = mutation({ args: { id: v.id("users"), blocked: v.boolean() }, handler: async (ctx, { id, blocked }) => {
  const user = await requireViewer(ctx);
  if (id === user._id || !await ctx.db.get(id)) throw new ConvexError("This member cannot be blocked.");
  const existing = await ctx.db.query("blocks").withIndex("by_pair", (q) =>
    q.eq("blockerId", user._id).eq("blockedId", id)).first();
  if (blocked && !existing) await ctx.db.insert("blocks", { blockerId: user._id, blockedId: id });
  if (!blocked && existing) await ctx.db.delete(existing._id);
}});

export const blockedUsers = query({ args: {}, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  const blocks = await ctx.db.query("blocks").withIndex("by_pair", (q) => q.eq("blockerId", user._id)).take(100);
  return await Promise.all(blocks.map(async ({ blockedId }) => ({ id: blockedId, name: displayNameFor(await ctx.db.get(blockedId)) })));
}});

export const queue = query({ args: { state: v.optional(v.union(v.literal("open"), v.literal("in_review"), v.literal("resolved"))) }, handler: async (ctx, { state }) => {
  await requireModerator(ctx);
  const index = ctx.db.query("reports");
  const reports = state === "resolved"
    ? await index.withIndex("by_review", (q) => q.gte("reviewedAt", 0)).order("desc").take(30)
    : await index.withIndex("by_review", (q) => q.eq("reviewedAt", undefined))
      .filter((q) => state === undefined ? true : state === "in_review" ? q.eq(q.field("inReview"), true) : q.neq(q.field("inReview"), true)).take(30);
  const feedback = await ctx.db.query("feedback").withIndex("by_review", (q) => q.eq("reviewedAt", undefined)).take(30);
  return { feedback, reports: await Promise.all(reports.map(async (report) => {
    const post = await ctx.db.get(report.postId);
    const comment = report.targetCommentId ? await ctx.db.get(report.targetCommentId) : null;
    const member = report.targetUserId ? await ctx.db.get(report.targetUserId) : null;
    const preview = report.targetKind === "comment" ? comment?.content ?? "Removed comment"
      : report.targetKind === "instagram" ? `@${report.reportedHandle ?? ""} · ${displayNameFor(member)}`
        : report.targetKind === "profile" ? displayNameFor(member) : post?.content || "Unavailable Adda";
    return { ...report, preview };
  })) };
}});

export const review = mutation({
  args: { id: v.union(v.id("feedback"), v.id("reports")), hide: v.boolean(), reason: v.optional(v.string()), start: v.optional(v.boolean()) },
  handler: async (ctx, { id, hide, reason, start }) => {
    const actor = await requireModerator(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.reviewedAt) return;
    const admin = isAdmin(actor);
    const why = reason?.trim();
    if (start && "postId" in row) {
      await ctx.db.patch(row._id, { inReview: true });
      if (admin) await ctx.db.insert("adminEvents", { adminId: actor._id, target: id, action: "start_report_review" });
      return;
    }
    if (admin && hide && (!why || why.length > 500)) throw new ConvexError("Enter a reason of up to 500 characters.");
    let outcome = hide ? "Content removed" : "Reviewed without removal";
    if (hide && "postId" in row) {
      const post = await ctx.db.get(row.postId);
      if (row.targetKind === "comment") {
        const comment = row.targetCommentId ? await ctx.db.get(row.targetCommentId) : null;
        if (comment) {
          await ctx.db.delete(comment._id);
          if (post) await ctx.db.patch(post._id, { commentCount: Math.max(0, (post.commentCount ?? 1) - 1) });
        }
        outcome = "Comment removed";
      } else if (row.targetKind === "instagram") {
        const member = row.targetUserId ? await ctx.db.get(row.targetUserId) : null;
        if (member && member.instagramHandle === row.reportedHandle) {
          await ctx.db.patch(member._id, { instagramHandle: undefined });
          outcome = "Instagram link removed";
        } else outcome = "Instagram link already changed";
      } else if (row.targetKind === "profile") throw new ConvexError("Use member moderation for profile reports.");
      else if (post) await hideAdda(ctx, post);
    }
    if ("postId" in row) await ctx.db.patch(row._id, { reviewedAt: Date.now(), outcome });
    else await ctx.db.patch(id, { reviewedAt: Date.now() });
    if (admin) await ctx.db.insert("adminEvents", { adminId: actor._id, target: id,
      action: "postId" in row ? (hide ? "resolve_report_hide" : "dismiss_report") : "review_feedback", reason: hide ? why : undefined });
  },
});
