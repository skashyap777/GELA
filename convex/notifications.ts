import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";

export const getNotifications = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(20);

    return notifications;
  },
});

export const getUnreadCount = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const unreadNotifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_read", (q) => q.eq("userId", args.userId).eq("read", false))
      .collect();

    return unreadNotifications.length;
  },
});

export const markAsRead = mutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.notificationId, { read: true });
    return { success: true };
  },
});

export const markAllAsRead = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const unreadNotifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_read", (q) => q.eq("userId", args.userId).eq("read", false))
      .collect();

    for (const notification of unreadNotifications) {
      await ctx.db.patch(notification._id, { read: true });
    }

    return { success: true };
  },
});

export const createNotification = internalMutation({
  args: {
    userId: v.id("users"),
    type: v.union(
      v.literal("new_post"), 
      v.literal("join_request"), 
      v.literal("request_approved"),
      v.literal("request_rejected"),
      v.literal("monthly_winner")
    ),
    title: v.string(),
    message: v.string(),
    relatedPostId: v.optional(v.id("posts")),
    relatedUserId: v.optional(v.id("users")),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("notifications", {
      ...args,
      read: false,
      timestamp: Date.now(),
    });
  },
});

export const notifyNewPost = internalMutation({
  args: {
    postId: v.id("posts"),
    authorId: v.id("users"),
    location: v.string(),
  },
  handler: async (ctx, args) => {
    // Get all users except the author
    const allUsers = await ctx.db.query("users").collect();
    const author = await ctx.db.get(args.authorId);
    
    for (const user of allUsers) {
      if (user._id !== args.authorId) {
        await ctx.db.insert("notifications", {
          userId: user._id,
          type: "new_post",
          title: "New Adda Started! 🔥",
          message: `${author?.displayName || "Someone"} started an adda at ${args.location}`,
          relatedPostId: args.postId,
          relatedUserId: args.authorId,
          read: false,
          timestamp: Date.now(),
        });
      }
    }
  },
});
