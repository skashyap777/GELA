export const activities = ["Chai", "Food", "Walk", "Badminton", "Board games", "Other"] as const;
export const localities = [
  "Fancy Bazaar", "Pan Bazaar", "Paltan Bazaar", "Uzan Bazaar", "Ganeshguri", "Six Mile",
  "Dispur", "Kahilipara", "Beltola", "Hatigaon", "Jalukbari", "Adabari", "Maligaon",
  "Chandmari", "Zoo Road", "GS Road", "Rajgarh Road", "VIP Road", "NH Road", "Lokhra",
  "Khanapara", "Basistha", "Garchuk", "Narengi",
] as const;

export const hour = 60 * 60 * 1000;
export const day = 24 * hour;
export const addaViews = [
  ["upcoming", "Upcoming"], ["ongoing", "Ongoing"], ["past", "Past"],
  ["open", "Open for signups"], ["closed", "Signups closed"],
] as const;
export type AddaView = (typeof addaViews)[number][0];
export const availabilitySlots = [
  { label: "5–7 pm", hour: 17 }, { label: "7–9 pm", hour: 19 }, { label: "9–11 pm", hour: 21 },
] as const;
export const flexibleSlot = "flexible";
export const maxWeeklyOccurrences = 4;
export function matchesTonightSlot(pick: string, slot: string) {
  return pick === flexibleSlot || pick === slot;
}
const istOffset = 5.5 * hour;

export function localDay(timestamp: number) {
  return Math.floor((timestamp + istOffset) / day) * day - istOffset;
}

export function availabilityWindow(dayStart: number, label: string) {
  const slot = availabilitySlots.find((item) => item.label === label);
  if (!slot) return null;
  const start = dayStart + slot.hour * hour;
  return { start, end: start + 2 * hour };
}

export function localInput(timestamp: number) {
  return new Date(timestamp + istOffset).toISOString().slice(0, 16);
}

export function discoveryWindow(now: number, window: "soon" | "tonight" | "weekend" | "all") {
  const start = localDay(now);
  if (window === "soon") return { from: now - 2 * hour, until: now + 3 * hour };
  if (window === "tonight") return { from: Math.max(start + 16 * hour, now - 2 * hour), until: start + day };
  if (window === "weekend") {
    const weekday = new Date(start + istOffset).getUTCDay();
    const saturday = start + (weekday === 0 ? -1 : (6 - weekday)) * day;
    return { from: Math.max(saturday, now - 2 * hour), until: saturday + 2 * day };
  }
  return { from: now - 2 * hour, until: now + 30 * day };
}
export function normalizeInstagramHandle(value: string) {
  const handle = value.trim().replace(/^@/, "").toLowerCase();
  if (value.trim() === "") return "";
  return /^[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/.test(handle) && !handle.includes("..")
    ? handle : null;
}

