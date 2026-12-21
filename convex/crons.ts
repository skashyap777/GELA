import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Run cleanup every day at 2 AM
crons.cron("cleanup inactive users", "0 2 * * *", internal.users.cleanupInactiveUsers, {});

// Run expired posts cleanup every hour
crons.cron("cleanup expired posts", "0 * * * *", internal.posts.cleanupExpiredPosts, {});

// Update monthly leaderboard on the 1st of each month at 3 AM
crons.cron("update monthly leaderboard", "0 3 1 * *", internal.leaderboard.updateMonthlyLeaderboard, {});

export default crons;
