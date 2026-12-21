import { v } from "convex/values";
import { mutation } from "./_generated/server";

export const deletePost = mutation({
  args: { 
    adminUserId: v.id("users"),
    postId: v.id("posts") 
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get(args.adminUserId);
    if (!admin?.isSuperAdmin) {
      throw new Error("Unauthorized: Only superadmin can delete posts");
    }

    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Post not found");

    // Delete comments
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .collect();
    
    for (const comment of comments) {
      await ctx.db.delete(comment._id);
    }
    
    // Delete shares
    const shares = await ctx.db
      .query("shares")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .collect();
    
    for (const share of shares) {
      await ctx.db.delete(share._id);
    }

    // Delete join requests
    const joinRequests = await ctx.db
      .query("joinRequests")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .collect();
    
    for (const request of joinRequests) {
      await ctx.db.delete(request._id);
    }
    
    // Delete the post
    await ctx.db.delete(args.postId);
    
    return { success: true };
  },
});

export const deleteUser = mutation({
  args: { 
    adminUserId: v.id("users"),
    targetUserId: v.id("users") 
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get(args.adminUserId);
    if (!admin?.isSuperAdmin) {
      throw new Error("Unauthorized: Only superadmin can delete users");
    }

    if (args.adminUserId === args.targetUserId) {
      throw new Error("Cannot delete your own account");
    }

    const user = await ctx.db.get(args.targetUserId);
    if (!user) throw new Error("User not found");

    // Delete user's posts
    const userPosts = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", args.targetUserId))
      .collect();
    
    for (const post of userPosts) {
      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const comment of comments) {
        await ctx.db.delete(comment._id);
      }
      
      const shares = await ctx.db
        .query("shares")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const share of shares) {
        await ctx.db.delete(share._id);
      }

      const joinRequests = await ctx.db
        .query("joinRequests")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const request of joinRequests) {
        await ctx.db.delete(request._id);
      }
      
      await ctx.db.delete(post._id);
    }
    
    // Delete user's comments
    const userComments = await ctx.db
      .query("comments")
      .filter((q) => q.eq(q.field("authorId"), args.targetUserId))
      .collect();
    
    for (const comment of userComments) {
      await ctx.db.delete(comment._id);
      const post = await ctx.db.get(comment.postId);
      if (post) {
        await ctx.db.patch(comment.postId, {
          commentCount: Math.max(0, (post.commentCount || 1) - 1),
        });
      }
    }
    
    // Delete user's shares
    const userShares = await ctx.db
      .query("shares")
      .withIndex("by_user", (q) => q.eq("userId", args.targetUserId))
      .collect();
    
    for (const share of userShares) {
      await ctx.db.delete(share._id);
      const post = await ctx.db.get(share.postId);
      if (post) {
        await ctx.db.patch(share.postId, {
          shareCount: Math.max(0, (post.shareCount || 1) - 1),
        });
      }
    }
    
    // Remove from participants
    const allPosts = await ctx.db.query("posts").collect();
    for (const post of allPosts) {
      if (post.participants?.includes(args.targetUserId)) {
        await ctx.db.patch(post._id, {
          participants: post.participants.filter(id => id !== args.targetUserId),
        });
      }
    }
    
    // Delete the user
    await ctx.db.delete(args.targetUserId);
    
    return { success: true };
  },
});
