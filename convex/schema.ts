import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  users: defineTable({
    username: v.string(),
    displayName: v.string(),
    avatar: v.optional(v.string()), // Avatar identifier
    lastActive: v.number(),
    totalAddasJoined: v.optional(v.number()), // For monthly leaderboard
    monthlyAddasJoined: v.optional(v.number()), // Current month count
    lastMonthReset: v.optional(v.number()), // Track when monthly count was reset
    dailyAddasJoined: v.optional(v.number()), // Daily count
    lastDayReset: v.optional(v.number()), // Track when daily count was reset
    isSuperAdmin: v.optional(v.boolean()), // Superadmin flag
  })
    .index("by_username", ["username"])
    .index("by_last_active", ["lastActive"])
    .index("by_monthly_addas", ["monthlyAddasJoined"]),
  
  posts: defineTable({
    authorId: v.id("users"),
    content: v.string(),
    location: v.optional(v.string()),
    timestamp: v.number(),
    expiresAt: v.optional(v.number()), // 7 days from creation
    participants: v.optional(v.array(v.id("users"))), // Users who joined this adda
    commentCount: v.optional(v.number()),
    shareCount: v.optional(v.number()),
    scheduledTime: v.optional(v.number()), // When the adda is scheduled for
    joinRequestsCount: v.optional(v.number()), // Number of pending join requests
    maxParticipants: v.optional(v.number()), // Optional limit on participants
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_author", ["authorId"])
    .index("by_location", ["location"])
    .index("by_expires", ["expiresAt"])
    .index("by_participants_count", ["participants"])
    .index("by_comment_count", ["commentCount"]),

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.id("users"),
    content: v.string(),
    timestamp: v.number(),
  })
    .index("by_post", ["postId"])
    .index("by_timestamp", ["timestamp"]),

  shares: defineTable({
    postId: v.id("posts"),
    userId: v.id("users"),
    timestamp: v.number(),
  })
    .index("by_post", ["postId"])
    .index("by_user", ["userId"]),

  joinRequests: defineTable({
    postId: v.id("posts"),
    userId: v.id("users"),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    timestamp: v.number(),
    respondedAt: v.optional(v.number()),
  })
    .index("by_post", ["postId"])
    .index("by_user", ["userId"])
    .index("by_status", ["status"])
    .index("by_post_and_status", ["postId", "status"]),

  notifications: defineTable({
    userId: v.id("users"), // Who receives the notification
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
    read: v.boolean(),
    timestamp: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_read", ["userId", "read"])
    .index("by_timestamp", ["timestamp"]),

  monthlyLeaderboard: defineTable({
    userId: v.id("users"),
    month: v.string(), // Format: "2024-01"
    addasJoined: v.number(),
    isWinner: v.boolean(),
    timestamp: v.number(),
  })
    .index("by_month", ["month"])
    .index("by_month_and_addas", ["month", "addasJoined"])
    .index("by_winner", ["isWinner"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
