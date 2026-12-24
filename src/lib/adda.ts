import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import type { api } from "../../convex/_generated/api";
import { day, localDay } from "../../shared/adda";

export type Adda = NonNullable<FunctionReturnType<typeof api.posts.getPost>>;
export type Member = NonNullable<FunctionReturnType<typeof api.auth.loggedInUser>>;
export type Landing = "tonight" | "notifications" | "host" | "mine" | "profile" | "feedback";
export const landings: Landing[] = ["tonight", "notifications", "host", "mine", "profile", "feedback"];
export type AddaTab = "people" | "games" | "comments";
export const button = "godhuli-button";
export const primary = "godhuli-button godhuli-primary";
export const quiet = "godhuli-button godhuli-quiet";
export const field = "godhuli-field";
export const panel = "godhuli-panel";

export function message(error: unknown) {
  return error instanceof ConvexError && typeof error.data === "string" ? error.data : "Something went wrong. Please try again.";
}

export function addaUrl(id: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin);
  url.searchParams.set("adda", id);
  return url;
}

export function addaShareUrl(id: string) {
  if (window.location.hostname !== "godhuli67.vercel.app") return addaUrl(id);
  const url = new URL("/api/adda", window.location.origin);
  url.searchParams.set("id", id);
  return url;
}

export function addaTitle(post: Pick<Adda, "title" | "activity" | "location">) {
  return post.title ?? `${post.activity} in ${post.location}`;
}

export function formatTime(value: number | null) {
  return value === null ? "Time to be announced" : new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short",
    hour: "numeric", minute: "2-digit",
  }).format(value) + " IST";
}

const addaDateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short",
});
const addaClockFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric", minute: "2-digit",
});

export function formatAddaSchedule(post: Pick<Adda, "scheduledTime" | "endsAt" | "status">) {
  const { scheduledTime, endsAt, status } = post;
  if (scheduledTime === null || status === "cancelled" || endsAt <= scheduledTime) return formatTime(scheduledTime);
  if (localDay(scheduledTime) !== localDay(endsAt)) return `${formatTime(scheduledTime)} – ${formatTime(endsAt)}`;
  return `${addaDateFormat.format(scheduledTime)} · ${addaClockFormat.format(scheduledTime)}–${addaClockFormat.format(endsAt)} IST`;
}

export const wrappedUpLabel = "Wrapped up";

export function addaRequestLabel(post: Pick<Adda, "requestStatus" | "status">) {
  const open = post.status === "open";
  switch (post.requestStatus) {
    case "approved": return open ? "You’re going" : null;
    case "pending": return open ? "Request sent" : "Request closed";
    case "waitlisted": return open ? "Waitlisted" : "Waitlist closed";
    case "rejected": return "Declined";
    case "left": return "Left Adda";
    case "withdrawn": return "Withdrawn";
    default: return null;
  }
}

export function nextOccurrence(start: number | null, now: number) {
  if (start === null) return now + day;
  const week = 7 * day;
  return start + Math.max(1, Math.floor((now - start) / week) + 1) * week;
}

export function downloadAddaCalendar(post: Adda) {
  if (post.scheduledTime === null) return;
  const date = (value: number) => new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const clean = (value: string) => value.replace(/\\/g, "\\\\").replace(/[;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
  const contents = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Godhuli//Addas//EN", "BEGIN:VEVENT",
    `UID:${post._id}@gela`, `DTSTAMP:${date(Date.now())}`, `DTSTART:${date(post.scheduledTime)}`, `DTEND:${date(post.endsAt)}`,
    `SUMMARY:${clean(addaTitle(post))}`, `LOCATION:${clean(post.meetingSpot ?? post.location)}`,
    `URL:${addaUrl(post._id).href}`, "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(contents)}`;
  link.download = "godhuli-adda.ics";
  link.click();
}
