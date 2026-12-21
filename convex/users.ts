import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const checkUsername = query({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .unique();
    
    return { available: !existingUser };
  },
});

export const createUser = mutation({
  args: {
    username: v.string(),
    displayName: v.string(),
    avatar: v.string(),
  },
  handler: async (ctx, args) => {
    // Check if username already exists
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .unique();
    
    if (existingUser) {
      throw new Error("Username already taken");
    }

    // Check if this is the superadmin username
    const isSuperAdmin = args.username === "DEADLYPRIEST21/01/1999";

    // Create new user
    const userId = await ctx.db.insert("users", {
      username: args.username,
      displayName: args.displayName,
      avatar: args.avatar,
      lastActive: Date.now(),
      isSuperAdmin: isSuperAdmin,
    });

    return { userId, username: args.username, displayName: args.displayName, avatar: args.avatar, isSuperAdmin };
  },
});

export const loginUser = mutation({
  args: { username: v.string() },
  handler: async (ctx, args) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", args.username))
      .unique();
    
    if (!user) {
      throw new Error("Username not found");
    }

    // Update last active
    await ctx.db.patch(user._id, {
      lastActive: Date.now(),
    });

    return { 
      userId: user._id, 
      username: user.username, 
      displayName: user.displayName,
      avatar: user.avatar || "boy1",
      isSuperAdmin: user.isSuperAdmin || false
    };
  },
});

export const getCurrentUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});

export const updateProfile = mutation({
  args: {
    userId: v.id("users"),
    displayName: v.string(),
    avatar: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, {
      displayName: args.displayName,
      avatar: args.avatar,
    });
    
    return { success: true };
  },
});

export const deleteAccount = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    // Delete user's posts
    const userPosts = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", args.userId))
      .collect();
    
    for (const post of userPosts) {
      // Delete comments on this post
      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const comment of comments) {
        await ctx.db.delete(comment._id);
      }
      
      // Delete shares of this post
      const shares = await ctx.db
        .query("shares")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const share of shares) {
        await ctx.db.delete(share._id);
      }
      
      await ctx.db.delete(post._id);
    }
    
    // Delete user's comments on other posts
    const userComments = await ctx.db
      .query("comments")
      .filter((q) => q.eq(q.field("authorId"), args.userId))
      .collect();
    
    for (const comment of userComments) {
      await ctx.db.delete(comment._id);
      
      // Update comment count on the post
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
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    
    for (const share of userShares) {
      await ctx.db.delete(share._id);
      
      // Update share count on the post
      const post = await ctx.db.get(share.postId);
      if (post) {
        await ctx.db.patch(share.postId, {
          shareCount: Math.max(0, (post.shareCount || 1) - 1),
        });
      }
    }
    
    // Remove user from participants in posts
    const allPosts = await ctx.db.query("posts").collect();
    for (const post of allPosts) {
      if (post.participants?.includes(args.userId)) {
        await ctx.db.patch(post._id, {
          participants: post.participants.filter(id => id !== args.userId),
        });
      }
    }
    
    // Finally delete the user
    await ctx.db.delete(args.userId);
    
    return { success: true };
  },
});

export const cleanupInactiveUsers = internalMutation({
  args: {},
  handler: async (ctx) => {
    const fifteenDaysAgo = Date.now() - (15 * 24 * 60 * 60 * 1000);
    
    const inactiveUsers = await ctx.db
      .query("users")
      .withIndex("by_last_active", (q) => q.lt("lastActive", fifteenDaysAgo))
      .collect();
    
    for (const user of inactiveUsers) {
      await ctx.db.delete(user._id);
    }
    
    return { deletedCount: inactiveUsers.length };
  },
});

export const checkIsSuperAdmin = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    return user?.isSuperAdmin || false;
  },
});
