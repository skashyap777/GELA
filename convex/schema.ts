import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  users: defineTable({
    username: v.string(),
    instagramHandle: v.optional(v.string()),
    passwordAccount: v.optional(v.boolean()),
    profileCompleted: v.optional(v.boolean()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    suspended: v.optional(v.boolean()),
    deleting: v.optional(v.boolean()),
    sessionsRevokedAt: v.optional(v.number()),
    keptSessionId: v.optional(v.id("authSessions")),
    recoveryDigest: v.optional(v.string()),
    recoveryWindow: v.optional(v.number()),
    recoveryFailures: v.optional(v.number()),
    adminOtpWindow: v.optional(v.number()),
    adminOtpFailures: v.optional(v.number()),
    adminOtpLastStep: v.optional(v.number()),
    adminVerifiedSession: v.optional(v.id("authSessions")),
    adminVerifiedUntil: v.optional(v.number()),
    alertLocality: v.optional(v.string()),
    alertActivity: v.optional(v.string()),
    firstAttendanceAt: v.optional(v.number()),
    pushPreferences: v.optional(v.object({ updates: v.boolean(), comments: v.boolean(), tonight: v.boolean() })),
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
    .searchIndex("admin_display_name", { searchField: "displayName" })
    .index("by_last_active", ["lastActive"])
    .index("by_monthly_addas", ["monthlyAddasJoined"])
    .index("email", ["email"])
    .index("by_alerts", ["alertLocality", "alertActivity"]),
  
  posts: defineTable({
    authorId: v.id("users"),
    title: v.optional(v.string()),
    pollOptions: v.optional(v.array(v.string())),
    tonightMatchKey: v.optional(v.string()),
    content: v.string(),
    location: v.optional(v.string()),
    timestamp: v.number(),
    expiresAt: v.optional(v.number()), // 7 days from creation
    participants: v.optional(v.array(v.id("users"))), // Users who joined this adda
    commentCount: v.optional(v.number()),
    shareCount: v.optional(v.number()),
    scheduledTime: v.optional(v.number()), // When the adda is scheduled for
    joinRequestsCount: v.optional(v.number()), // Number of pending join requests
    maxParticipants: v.optional(v.number()),
    endsAt: v.optional(v.number()),
    signupsClosed: v.optional(v.boolean()),
    activity: v.optional(v.string()),
    meetingSpot: v.optional(v.string()),
    privateSpot: v.optional(v.boolean()),
    cost: v.optional(v.number()),
    paymentDetails: v.optional(v.string()),
    soloWelcome: v.optional(v.boolean()),
    beginnerFriendly: v.optional(v.boolean()),
    status: v.optional(v.union(v.literal("open"), v.literal("cancelled"), v.literal("completed"), v.literal("removed"))),
    attendanceCount: v.optional(v.number()),
    repeatAttendanceCount: v.optional(v.number()),
    requestCount: v.optional(v.number()),
    approvalCount: v.optional(v.number()),
    reminderSentFor: v.optional(v.number()),
    teamPost: v.optional(v.boolean()),
    seriesId: v.optional(v.id("posts")),
    deleting: v.optional(v.boolean()),
    previousStatus: v.optional(v.union(v.literal("open"), v.literal("cancelled"), v.literal("completed"))),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_author", ["authorId"])
    .index("by_tonight_match", ["tonightMatchKey"])
    .index("by_location", ["location"])
    .index("by_expires", ["expiresAt"])
    .index("by_participants_count", ["participants"])
    .index("by_comment_count", ["commentCount"])
    .index("by_start", ["scheduledTime"])
    .index("by_locality_start", ["location", "scheduledTime"])
    .index("by_activity_start", ["activity", "scheduledTime"])
    .index("by_locality_activity_start", ["location", "activity", "scheduledTime"])
    .searchIndex("admin_search", { searchField: "content" }),

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.id("users"),
    content: v.string(),
    timestamp: v.number(),
  })
    .index("by_post", ["postId"])
    .index("by_timestamp", ["timestamp"])
    .index("by_author", ["authorId"]),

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
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"), v.literal("waitlisted"), v.literal("withdrawn"), v.literal("left")),
    attended: v.optional(v.boolean()),
    pollVote: v.optional(v.number()),
    wouldReturn: v.optional(v.boolean()),
    approvedAt: v.optional(v.number()),
    timestamp: v.number(),
    respondedAt: v.optional(v.number()),
  })
    .index("by_post", ["postId"])
    .index("by_user", ["userId"])
    .index("by_status", ["status"])
    .index("by_post_and_status", ["postId", "status"])
    .index("by_post_and_user", ["postId", "userId"])
    .index("by_user_time", ["userId", "timestamp"]),

  notifications: defineTable({
    userId: v.id("users"), // Who receives the notification
    type: v.union(
      v.literal("new_post"), 
      v.literal("join_request"), 
      v.literal("request_approved"),
      v.literal("request_rejected"),
      v.literal("monthly_winner"),
      v.literal("plan_updated"),
      v.literal("plan_cancelled"),
      v.literal("plan_reminder"),
      v.literal("seat_available"),
      v.literal("tonight_match"),
      v.literal("tonight_plan"),
      v.literal("new_comment"),
    ),
    title: v.string(),
    message: v.string(),
    relatedPostId: v.optional(v.id("posts")),
    relatedUserId: v.optional(v.id("users")),
    tonightMatchKey: v.optional(v.string()),
    read: v.boolean(),
    timestamp: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_read", ["userId", "read"])
    .index("by_user_tonight_match", ["userId", "tonightMatchKey"])
    .index("by_post", ["relatedPostId"])
    .index("by_timestamp", ["timestamp"]),

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    sessionId: v.id("authSessions"),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    updatedAt: v.number(),
  })
    .index("by_endpoint", ["endpoint"])
    .index("by_user", ["userId"]),

  blocks: defineTable({
    blockerId: v.id("users"),
    blockedId: v.id("users"),
  })
    .index("by_pair", ["blockerId", "blockedId"])
    .index("by_blocked", ["blockedId"]),

  savedAddas: defineTable({ userId: v.id("users"), postId: v.id("posts") })
    .index("by_user_post", ["userId", "postId"]).index("by_post", ["postId"]),
  addaFollows: defineTable({ userId: v.id("users"), seriesId: v.id("posts") })
    .index("by_user_series", ["userId", "seriesId"]).index("by_series", ["seriesId"]),
  gameResults: defineTable({
    postId: v.id("posts"),
    seriesId: v.id("posts"),
    game: v.string(),
    winnerIds: v.array(v.id("users")),
    score: v.optional(v.string()),
    recordedBy: v.id("users"),
    playedAt: v.number(),
  }).index("by_adda", ["postId"]).index("by_series_played", ["seriesId", "playedAt"]),

  reports: defineTable({
    reporterId: v.id("users"),
    postId: v.id("posts"),
    category: v.string(),
    details: v.string(),
    targetUserId: v.optional(v.id("users")),
    targetCommentId: v.optional(v.id("comments")),
    targetKind: v.optional(v.union(v.literal("comment"), v.literal("profile"), v.literal("instagram"))),
    reportedHandle: v.optional(v.string()),
    inReview: v.optional(v.boolean()),
    outcome: v.optional(v.string()),
    reviewedAt: v.optional(v.number()),
  })
    .index("by_review", ["reviewedAt"])
    .index("by_post", ["postId"])
    .index("by_reporter", ["reporterId"])
    .index("by_reporter_post", ["reporterId", "postId"]),

  feedback: defineTable({
    userId: v.id("users"),
    message: v.string(),
    contact: v.optional(v.string()),
    reviewedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_review", ["reviewedAt"]),

  availability: defineTable({
    userId: v.id("users"),
    dayStart: v.number(),
    locality: v.string(),
    activity: v.string(),
    slot: v.string(),
    matchAlert: v.optional(v.boolean()),
  })
    .index("by_user_day", ["userId", "dayStart"])
    .index("by_area_activity_slot", ["dayStart", "locality", "activity", "slot"])
    .index("by_day", ["dayStart"]),

  monthlyLeaderboard: defineTable({
    userId: v.id("users"),
    month: v.string(), // Format: "2024-01"
    addasJoined: v.number(),
    isWinner: v.boolean(),
    timestamp: v.number(),
  })
    .index("by_month", ["month"])
    .index("by_month_and_addas", ["month", "addasJoined"])
    .index("by_winner", ["isWinner"])
    .index("by_user", ["userId"]),

  memberInvites: defineTable({
    username: v.string(),
    codeDigest: v.string(),
    expiresAt: v.number(),
  }).index("by_username", ["username"]),

  adminEvents: defineTable({
    adminId: v.id("users"),
    action: v.string(),
    target: v.string(),
    reason: v.optional(v.string()),
  }),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
