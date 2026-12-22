import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily("expire old availability", { hourUTC: 19, minuteUTC: 0 }, internal.availability.cleanup);

export default crons;
