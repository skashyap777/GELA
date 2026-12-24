import { ConvexError, v, type ObjectType } from "convex/values";
import { activities, day, hour, localities, type AddaView } from "../shared/adda";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { blockedBetween, isAdmin, publicProfile } from "./identity";

export const planFields = {
  title: v.optional(v.string()), pollOptions: v.optional(v.array(v.string())),
  content: v.string(), location: v.string(), scheduledTime: v.number(), endsAt: v.number(), activity: v.string(),
  meetingSpot: v.string(), privateSpot: v.boolean(), cost: v.number(), maxParticipants: v.number(),
  paymentDetails: v.optional(v.string()),
  soloWelcome: v.boolean(), beginnerFriendly: v.boolean(),
};

export function validatePlan(
  input: ObjectType<typeof planFields>,
  now: number,
  fixedSchedule?: { scheduledTime: number; endsAt: number },
) {
  const content = input.content.trim();
  const title = input.title?.trim() || undefined;
  if (input.pollOptions && input.pollOptions.length > 2) throw new ConvexError("A poll can have two choices.");
  const pollOptions = input.pollOptions?.map((option) => option.trim()).filter(Boolean);
  const meetingSpot = input.meetingSpot.trim();
  const paymentDetails = input.cost > 0 ? input.paymentDetails?.trim() : undefined;
  if (!content || content.length > 600 || !meetingSpot || meetingSpot.length > 120) {
    throw new ConvexError("Enter a description and a public venue or landmark.");
  }
  if (title && (title.length > 64 || /[\r\n]/.test(title))) throw new ConvexError("Keep the Adda name to one line of up to 64 characters.");
  if (pollOptions?.length && (pollOptions.length !== 2 || pollOptions.some((option) => option.length > 36) ||
      pollOptions[0].toLowerCase() === pollOptions[1].toLowerCase())) {
    throw new ConvexError("Enter two different poll choices of up to 36 characters each.");
  }
  if (paymentDetails !== undefined && (!paymentDetails || paymentDetails.length > 160 || /[\r\n]/.test(paymentDetails))) {
    throw new ConvexError("Explain what the price covers and how guests pay in up to 160 characters.");
  }
  if (input.privateSpot && [title, content, paymentDetails, ...(pollOptions ?? [])].some((text) => text?.toLowerCase().includes(meetingSpot.toLowerCase()))) {
    throw new ConvexError("Remove the private meeting spot from public text, including the payment details.");
  }
  if (!localities.some((value) => value === input.location) || !activities.some((value) => value === input.activity)) {
    throw new ConvexError("Choose a Guwahati locality and an activity.");
  }
  if (!Number.isSafeInteger(input.cost) || input.cost < 0 || input.cost > 10000) throw new ConvexError("Enter a cost from ₹0 to ₹10,000.");
  if (!Number.isSafeInteger(input.maxParticipants) || input.maxParticipants < 2 || input.maxParticipants > 25) {
    throw new ConvexError("Group size must be between 2 and 25, including the host.");
  }
  if (fixedSchedule && input.scheduledTime !== fixedSchedule.scheduledTime) {
    throw new ConvexError("The start time is fixed once an Adda has started.");
  }
  if (fixedSchedule && input.endsAt !== fixedSchedule.endsAt) {
    throw new ConvexError("Use Extend time to change the end of an in-progress Adda.");
  }
  if (!fixedSchedule && (!Number.isSafeInteger(input.scheduledTime) || input.scheduledTime <= now || input.scheduledTime > now + 30 * day)) {
    throw new ConvexError("Pick a future start time within the next 30 days.");
  }
  if (!fixedSchedule) validateEndTime(input.endsAt, input.scheduledTime, now);
  return { ...input, title, pollOptions: pollOptions?.length ? pollOptions : undefined, content, meetingSpot, paymentDetails };
}

export function validateEndTime(endsAt: number, after: number, now: number) {
  if (!Number.isSafeInteger(endsAt) || endsAt <= Math.max(after, now) || endsAt > now + 30 * day) {
    throw new ConvexError("Choose a later end time within the next 30 days.");
  }
}

export function endOf(post: Doc<"posts">) {
  return post.endsAt ?? (post.scheduledTime === undefined ? post.expiresAt ?? post.timestamp + 7 * day : post.scheduledTime + 2 * hour);
}

export function planStatus(post: Doc<"posts">, now: number) {
  return post.status && post.status !== "open" ? post.status : endOf(post) <= now ? "completed" : "open";
}

export function signupsOpen(post: Doc<"posts">, now: number) {
  return planStatus(post, now) === "open" && post.signupsClosed !== true;
}

export function matchesAddaView(post: Doc<"posts">, view: AddaView, now: number) {
  const status = planStatus(post, now);
  if (view === "past") return status === "completed" || status === "cancelled";
  if (status !== "open") return false;
  if (view === "open" || view === "closed") return signupsOpen(post, now) === (view === "open");
  return post.scheduledTime !== undefined && (view === "upcoming" ? post.scheduledTime > now : post.scheduledTime <= now);
}

export function guestsOf(post: Doc<"posts">) {
  return new Set([post.authorId, ...(post.participants ?? [])]);
}

export function canRepeatAdda(post: Doc<"posts">, member: Doc<"users">, now: number) {
  return post.authorId === member._id || isAdmin(member) ||
    (planStatus(post, now) === "completed" && guestsOf(post).has(member._id));
}

export function spotsLeft(post: Doc<"posts">) {
  return post.maxParticipants === undefined ? null : Math.max(0, post.maxParticipants - guestsOf(post).size);
}

export function requestFor(ctx: QueryCtx, postId: Id<"posts">, userId: Id<"users">) {
  return ctx.db.query("joinRequests").withIndex("by_post_and_user", (q) =>
    q.eq("postId", postId).eq("userId", userId)).order("desc").first();
}

export async function presentPlan(ctx: QueryCtx, post: Doc<"posts">, user: Doc<"users"> | null, now: number) {
  const author = await visibleHost(ctx, post, user);
  if (!author) return null;
  const isHost = user?._id === post.authorId;
  const request = user && !isHost ? await requestFor(ctx, post._id, user._id) : null;
  const going = user !== null && guestsOf(post).has(user._id);
  const profile = publicProfile(author);
  const status = planStatus(post, now);
  return {
    _id: post._id, author: post.teamPost && profile ? { ...profile, displayName: "Godhuli Team" } : profile, isHost,
    title: post.title ?? null, pollOptions: going ? post.pollOptions ?? null : null, matchedTonight: !!post.tonightMatchKey,
    content: post.content, location: post.location ?? "Guwahati",
    scheduledTime: post.scheduledTime ?? null, endsAt: endOf(post), activity: post.activity ?? "Other",
    meetingSpot: !post.privateSpot || isHost || going ? post.meetingSpot ?? null : null,
    privateSpot: post.privateSpot ?? false, cost: post.cost ?? null,
    paymentDetails: (post.cost ?? 0) > 0 ? post.paymentDetails ?? null : null, maxParticipants: post.maxParticipants ?? null,
    spotsLeft: spotsLeft(post), soloWelcome: post.soloWelcome ?? false, beginnerFriendly: post.beginnerFriendly ?? false,
    status, inProgress: status === "open" && post.scheduledTime !== undefined && post.scheduledTime <= now,
    signupsOpen: signupsOpen(post, now), requestStatus: going && !isHost ? "approved" as const : request?.status ?? null,
    canRepeat: !!user && canRepeatAdda(post, user, now),
    attended: request?.attended ?? false,
    canConfirmAttendance: going && !isHost && request?.status === "approved" && post.scheduledTime !== undefined &&
      status === "completed" && now < endOf(post) + 7 * day,
    commentCount: post.commentCount ?? 0,
  };
}

export async function visibleHost(ctx: QueryCtx, post: Doc<"posts">, user: Doc<"users"> | null) {
  if (post.status === "removed" || post.deleting) return null;
  const host = await ctx.db.get(post.authorId);
  if (!host || host.suspended || host.deleting || (user && await blockedBetween(ctx, user._id, host._id))) return null;
  return host;
}
