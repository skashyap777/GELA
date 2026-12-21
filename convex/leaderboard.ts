import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

export const getCurrentMonthLeaderboard = query({
  args: {},
  handler: async (ctx) => {
    const currentMonth = new Date().toISOString().slice(0, 7); // "2024-01"
    
    const leaderboard = await ctx.db
      .query("monthlyLeaderboard")
      .withIndex("by_month_and_addas", (q) => q.eq("month", currentMonth))
      .order("desc")
      .take(10);

    const leaderboardWithUsers = await Promise.all(
      leaderboard.map(async (entry) => {
        const user = await ctx.db.get(entry.userId);
        return {
          ...entry,
          user,
        };
      })
    );

    return leaderboardWithUsers;
  },
});

export const getCurrentWinner = query({
  args: {},
  handler: async (ctx) => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    
    const winner = await ctx.db
      .query("monthlyLeaderboard")
      .withIndex("by_winner", (q) => q.eq("isWinner", true))
      .filter((q) => q.eq(q.field("month"), currentMonth))
      .unique();

    if (winner) {
      const user = await ctx.db.get(winner.userId);
      return {
        ...winner,
        user,
      };
    }

    return null;
  },
});

export const updateMonthlyLeaderboard = internalMutation({
  args: {},
  handler: async (ctx) => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    
    // Get all users with their monthly counts
    const users = await ctx.db.query("users").collect();
    
    // Clear existing leaderboard for current month
    const existingEntries = await ctx.db
      .query("monthlyLeaderboard")
      .withIndex("by_month", (q) => q.eq("month", currentMonth))
      .collect();
    
    for (const entry of existingEntries) {
      await ctx.db.delete(entry._id);
    }

    // Create new leaderboard entries
    const leaderboardData = [];
    for (const user of users) {
      const userLastMonthReset = user.lastMonthReset ? new Date(user.lastMonthReset).toISOString().slice(0, 7) : null;
      const monthlyCount = userLastMonthReset === currentMonth ? (user.monthlyAddasJoined || 0) : 0;
      
      if (monthlyCount > 0) {
        leaderboardData.push({
          userId: user._id,
          month: currentMonth,
          addasJoined: monthlyCount,
          isWinner: false,
          timestamp: Date.now(),
        });
      }
    }

    // Sort and determine winner
    leaderboardData.sort((a, b) => b.addasJoined - a.addasJoined);
    
    if (leaderboardData.length > 0) {
      leaderboardData[0].isWinner = true;
    }

    // Insert leaderboard entries
    for (const entry of leaderboardData) {
      await ctx.db.insert("monthlyLeaderboard", entry);
    }

    // Notify the winner
    if (leaderboardData.length > 0 && leaderboardData[0].isWinner) {
      const winner = await ctx.db.get(leaderboardData[0].userId);
      
      // Notify winner
      await ctx.runMutation(internal.notifications.createNotification, {
        userId: leaderboardData[0].userId,
        type: "monthly_winner",
        title: "🏆 GELA Pro of the Month!",
        message: `Congratulations! You're the GELA Pro of the month with ${leaderboardData[0].addasJoined} addas joined!`,
      });

      // Notify all other users about the winner
      const allUsers = await ctx.db.query("users").collect();
      for (const user of allUsers) {
        if (user._id !== leaderboardData[0].userId) {
          await ctx.runMutation(internal.notifications.createNotification, {
            userId: user._id,
            type: "monthly_winner",
            title: "🏆 GELA Pro Announced!",
            message: `${winner?.displayName || "Someone"} is the GELA Pro of the month with ${leaderboardData[0].addasJoined} addas joined!`,
            relatedUserId: leaderboardData[0].userId,
          });
        }
      }
    }

    return { success: true, winnerCount: leaderboardData.length > 0 ? leaderboardData[0].addasJoined : 0 };
  },
});
