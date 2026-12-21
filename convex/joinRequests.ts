import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const requestToJoin = internalMutation({
  args: {
    postId: v.id("posts"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Post not found");

    // Check if user is the author
    if (post.authorId === args.userId) {
      return { error: "You cannot join your own adda" };
    }

    // Check daily limit
    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("User not found");

    const today = new Date().toDateString();
    const userLastReset = user.lastDayReset ? new Date(user.lastDayReset).toDateString() : null;
    
    let dailyCount = 0;
    if (userLastReset === today) {
      dailyCount = user.dailyAddasJoined || 0;
    }

    if (dailyCount >= 3) {
      return { error: "Daily limit reached! You can only join 3 addas per day." };
    }

    // Check if already requested or joined
    const existingRequest = await ctx.db
      .query("joinRequests")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .unique();

    if (existingRequest) {
      if (existingRequest.status === "pending") {
        return { error: "Join request already sent" };
      }
      if (existingRequest.status === "approved") {
        return { error: "You're already part of this adda" };
      }
    }

    // Create join request
    await ctx.db.insert("joinRequests", {
      postId: args.postId,
      userId: args.userId,
      status: "pending",
      timestamp: Date.now(),
    });

    // Update post's join request count
    await ctx.db.patch(args.postId, {
      joinRequestsCount: (post.joinRequestsCount || 0) + 1,
    });

    // Notify post author
    const requester = await ctx.db.get(args.userId);
    await ctx.runMutation(internal.notifications.createNotification, {
      userId: post.authorId,
      type: "join_request",
      title: "New Join Request! 🤝",
      message: `${requester?.displayName || "Someone"} wants to join your adda at ${post.location}`,
      relatedPostId: args.postId,
      relatedUserId: args.userId,
    });

    return { success: true };
  },
});

export const respondToJoinRequest = mutation({
  args: {
    requestId: v.id("joinRequests"),
    response: v.union(v.literal("approved"), v.literal("rejected")),
  },
  handler: async (ctx, args) => {
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new Error("Request not found");

    const post = await ctx.db.get(request.postId);
    if (!post) throw new Error("Post not found");

    // Update request status
    await ctx.db.patch(args.requestId, {
      status: args.response,
      respondedAt: Date.now(),
    });

    if (args.response === "approved") {
      // Add user to participants
      const participants = post.participants || [post.authorId];
      await ctx.db.patch(request.postId, {
        participants: [...participants, request.userId],
      });

      // Update user's daily and monthly counts
      const user = await ctx.db.get(request.userId);
      if (user) {
        const today = new Date().toDateString();
        const userLastReset = user.lastDayReset ? new Date(user.lastDayReset).toDateString() : null;
        
        let dailyCount = 0;
        if (userLastReset === today) {
          dailyCount = user.dailyAddasJoined || 0;
        }

        const currentMonth = new Date().toISOString().slice(0, 7); // "2024-01"
        const userLastMonthReset = user.lastMonthReset ? new Date(user.lastMonthReset).toISOString().slice(0, 7) : null;
        
        let monthlyCount = 0;
        if (userLastMonthReset === currentMonth) {
          monthlyCount = user.monthlyAddasJoined || 0;
        }

        await ctx.db.patch(request.userId, {
          dailyAddasJoined: dailyCount + 1,
          lastDayReset: Date.now(),
          monthlyAddasJoined: monthlyCount + 1,
          lastMonthReset: Date.now(),
          totalAddasJoined: (user.totalAddasJoined || 0) + 1,
        });
      }

      // Notify requester of approval
      await ctx.runMutation(internal.notifications.createNotification, {
        userId: request.userId,
        type: "request_approved",
        title: "Join Request Approved! 🎉",
        message: `Your request to join the adda at ${post.location} was approved!`,
        relatedPostId: request.postId,
      });
    } else {
      // Notify requester of rejection
      await ctx.runMutation(internal.notifications.createNotification, {
        userId: request.userId,
        type: "request_rejected",
        title: "Join Request Declined 😔",
        message: `Your request to join the adda at ${post.location} was declined.`,
        relatedPostId: request.postId,
      });
    }

    // Update post's join request count
    await ctx.db.patch(request.postId, {
      joinRequestsCount: Math.max(0, (post.joinRequestsCount || 1) - 1),
    });

    return { success: true };
  },
});

export const getPendingRequests = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    // Get posts authored by this user
    const userPosts = await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", args.userId))
      .collect();

    const requests = [];
    for (const post of userPosts) {
      const postRequests = await ctx.db
        .query("joinRequests")
        .withIndex("by_post_and_status", (q) => q.eq("postId", post._id).eq("status", "pending"))
        .collect();

      for (const request of postRequests) {
        const requester = await ctx.db.get(request.userId);
        requests.push({
          ...request,
          post,
          requester,
        });
      }
    }

    return requests.sort((a, b) => b.timestamp - a.timestamp);
  },
});
