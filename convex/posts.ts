import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const createPost = mutation({
  args: {
    authorId: v.id("users"),
    content: v.string(),
    location: v.string(),
    scheduledTime: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const sevenDaysLater = now + (7 * 24 * 60 * 60 * 1000); // 7 days expiry
    
    const postId = await ctx.db.insert("posts", {
      authorId: args.authorId,
      content: args.content,
      location: args.location,
      timestamp: now,
      expiresAt: sevenDaysLater,
      participants: [args.authorId], // Author automatically joins
      commentCount: 0,
      shareCount: 0,
      scheduledTime: args.scheduledTime,
      joinRequestsCount: 0,
    });

    // Notify all users about the new post
    await ctx.runMutation(internal.notifications.notifyNewPost, {
      postId,
      authorId: args.authorId,
      location: args.location,
    });
    
    return postId;
  },
});

export const getPosts = query({
  args: { 
    userLat: v.optional(v.number()), 
    userLng: v.optional(v.number()),
    filter: v.optional(v.union(v.literal("newest"), v.literal("most_joined"), v.literal("most_commented"))),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    // Get all posts, filter expired ones
    let allPosts = await ctx.db
      .query("posts")
      .withIndex("by_timestamp")
      .order("desc")
      .take(100);
    
    // Filter out expired posts
    const posts = allPosts.filter(post => 
      !post.expiresAt || post.expiresAt > now
    );
    
    // Guwahati location coordinates for distance calculation
    const locationCoords: Record<string, { lat: number; lng: number }> = {
      "Fancy Bazaar": { lat: 26.1833, lng: 91.7333 },
      "Pan Bazaar": { lat: 26.1833, lng: 91.7500 },
      "Paltan Bazaar": { lat: 26.1667, lng: 91.7667 },
      "Uzan Bazaar": { lat: 26.1833, lng: 91.7167 },
      "Ganeshguri": { lat: 26.1500, lng: 91.7833 },
      "Six Mile": { lat: 26.1167, lng: 91.8000 },
      "Dispur": { lat: 26.1333, lng: 91.7833 },
      "Kahilipara": { lat: 26.1167, lng: 91.8167 },
      "Beltola": { lat: 26.1000, lng: 91.8000 },
      "Hatigaon": { lat: 26.1667, lng: 91.8000 },
      "Jalukbari": { lat: 26.1333, lng: 91.6833 },
      "Adabari": { lat: 26.2000, lng: 91.7500 },
      "Maligaon": { lat: 26.1833, lng: 91.7000 },
      "Chandmari": { lat: 26.1667, lng: 91.7500 },
      "Zoo Road": { lat: 26.1500, lng: 91.7667 },
      "GS Road": { lat: 26.1333, lng: 91.7667 },
      "Rajgarh Road": { lat: 26.1500, lng: 91.7500 },
      "VIP Road": { lat: 26.1167, lng: 91.7833 },
      "NH Road": { lat: 26.1333, lng: 91.7500 },
      "Lokhra": { lat: 26.2000, lng: 91.8000 },
      "Khanapara": { lat: 26.1000, lng: 91.8333 },
      "Basistha": { lat: 26.0833, lng: 91.8167 },
      "Garchuk": { lat: 26.1000, lng: 91.7667 },
      "Narengi": { lat: 26.1167, lng: 91.8333 }
    };

    const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371; // Earth's radius in km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return Math.round(R * c * 10) / 10; // Round to 1 decimal
    };
    
    // Get user info for each post
    const postsWithUsers = await Promise.all(
      posts.map(async (post) => {
        const user = await ctx.db.get(post.authorId);
        const timeLeft = (post.expiresAt || (post.timestamp + 7 * 24 * 60 * 60 * 1000)) - now;
        const daysLeft = Math.ceil(timeLeft / (24 * 60 * 60 * 1000));
        
        let distance = undefined;
        if (args.userLat && args.userLng && post.location && locationCoords[post.location]) {
          const postCoords = locationCoords[post.location];
          distance = calculateDistance(args.userLat, args.userLng, postCoords.lat, postCoords.lng);
        }
        
        return {
          ...post,
          author: user,
          daysLeft,
          participantCount: post.participants?.length || 1,
          commentCount: post.commentCount || 0,
          shareCount: post.shareCount || 0,
          joinRequestsCount: post.joinRequestsCount || 0,
          location: post.location || "Unknown Location",
          distance,
          scheduledTime: post.scheduledTime,
        };
      })
    );

    // Apply filtering
    let filteredPosts = postsWithUsers;
    
    switch (args.filter) {
      case "newest":
        filteredPosts = postsWithUsers.sort((a, b) => b.timestamp - a.timestamp);
        break;
      case "most_joined":
        filteredPosts = postsWithUsers.sort((a, b) => b.participantCount - a.participantCount);
        break;
      case "most_commented":
        filteredPosts = postsWithUsers.sort((a, b) => b.commentCount - a.commentCount);
        break;
      default:
        filteredPosts = postsWithUsers.sort((a, b) => b.timestamp - a.timestamp);
    }
    
    return filteredPosts.slice(0, 50);
  },
});

export const joinAdda = mutation({
  args: {
    postId: v.id("posts"),
    userId: v.id("users"),
  },
  handler: async (ctx, args): Promise<{ success?: boolean; error?: string; alreadyJoined?: boolean }> => {
    // This now creates a join request instead of directly joining
    const result = await ctx.runMutation(internal.joinRequests.requestToJoin, {
      postId: args.postId,
      userId: args.userId,
    });
    return result;
  },
});

export const sharePost = mutation({
  args: {
    postId: v.id("posts"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    // Check if already shared
    const existingShare = await ctx.db
      .query("shares")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .filter((q) => q.eq(q.field("userId"), args.userId))
      .unique();
    
    if (existingShare) {
      return { alreadyShared: true };
    }
    
    // Create share record
    await ctx.db.insert("shares", {
      postId: args.postId,
      userId: args.userId,
      timestamp: Date.now(),
    });
    
    // Update share count
    const post = await ctx.db.get(args.postId);
    if (post) {
      await ctx.db.patch(args.postId, {
        shareCount: (post.shareCount || 0) + 1,
      });
    }
    
    return { success: true };
  },
});

export const addComment = mutation({
  args: {
    postId: v.id("posts"),
    authorId: v.id("users"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    // Create comment
    await ctx.db.insert("comments", {
      postId: args.postId,
      authorId: args.authorId,
      content: args.content,
      timestamp: Date.now(),
    });
    
    // Update comment count
    const post = await ctx.db.get(args.postId);
    if (post) {
      await ctx.db.patch(args.postId, {
        commentCount: (post.commentCount || 0) + 1,
      });
    }
    
    return { success: true };
  },
});

export const getComments = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_post", (q) => q.eq("postId", args.postId))
      .order("desc")
      .take(20);
    
    const commentsWithUsers = await Promise.all(
      comments.map(async (comment) => {
        const user = await ctx.db.get(comment.authorId);
        return {
          ...comment,
          author: user,
        };
      })
    );
    
    return commentsWithUsers;
  },
});

export const cleanupExpiredPosts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    
    const expiredPosts = await ctx.db
      .query("posts")
      .withIndex("by_expires", (q) => q.lt("expiresAt", now))
      .collect();
    
    for (const post of expiredPosts) {
      // Delete associated comments
      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const comment of comments) {
        await ctx.db.delete(comment._id);
      }
      
      // Delete associated shares
      const shares = await ctx.db
        .query("shares")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const share of shares) {
        await ctx.db.delete(share._id);
      }

      // Delete associated join requests
      const joinRequests = await ctx.db
        .query("joinRequests")
        .withIndex("by_post", (q) => q.eq("postId", post._id))
        .collect();
      
      for (const request of joinRequests) {
        await ctx.db.delete(request._id);
      }
      
      // Delete the post
      await ctx.db.delete(post._id);
    }
    
    return { deletedCount: expiredPosts.length };
  },
});
