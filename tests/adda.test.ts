import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { discoveryWindow, hour, localDay } from "../shared/adda";
import { formatAddaSchedule } from "../src/lib/adda";

const modules = import.meta.glob("../convex/**/*.ts");
const now = Date.parse("2026-12-22T12:00:00Z");
const start = now + hour;
const details = {
  activity: "Chai", location: "Uzan Bazaar", content: "An evening chai Adda.",
  meetingSpot: "Test public landmark", privateSpot: true, cost: 0,
  maxParticipants: 2, scheduledTime: start, endsAt: start + 2 * hour, soloWelcome: true, beginnerFriendly: true,
};

async function setup() {
  const t = convexTest(schema, modules);
  async function member(username: string, passwordAccount = true) {
    const id = await t.run((ctx) => ctx.db.insert("users", {
      username, displayName: `${username} display`, lastActive: now,
      passwordAccount,
    }));
    return { id, client: t.withIdentity({ subject: id }) };
  }
  return { t, member };
}

beforeEach(() => vi.useFakeTimers({ now }));
afterEach(() => vi.useRealTimers());

test("Adda details show both local dates when the plan runs past midnight in Guwahati", () => {
  const scheduledTime = Date.parse("2026-12-22T23:30:00+05:30");
  const endsAt = Date.parse("2026-12-23T00:30:00+05:30");
  const schedule = formatAddaSchedule({ scheduledTime, endsAt, status: "open" });
  expect(schedule).toMatch(/22 Dec.*–.*23 Dec/);
  expect(formatAddaSchedule({ scheduledTime, endsAt, status: "cancelled" })).not.toContain("23 Dec");
});

describe("Adda lifecycle and access", () => {
  test("Instagram handles are opt-in and visible only within an eligible Adda group", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const waitlisted = await member("waitlisted");
    const id = await host.client.mutation(api.posts.createPost, details);
    const args = { postId: id };
    const profile = { displayName: "Chai Host", avatar: "boy1" };

    await expect(host.client.mutation(api.users.updateProfile, { ...profile, instagramHandle: "https://example.com" }))
      .rejects.toThrow("Instagram username");
    await host.client.mutation(api.users.updateProfile, { ...profile, instagramHandle: " @Chai.Host " });
    await guest.client.mutation(api.users.updateProfile, { ...profile, instagramHandle: "chai_guest" });
    expect(await t.query(api.posts.getInstagramParticipants, args)).toEqual([]);
    expect(await t.query(api.posts.getAttendees, args)).toEqual([]);
    expect((await t.query(api.posts.getPost, { id, now }))?.author).not.toHaveProperty("instagramHandle");
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    expect(await guest.client.query(api.posts.getInstagramParticipants, args)).toEqual([]);
    expect(await guest.client.query(api.posts.getAttendees, args)).toEqual([
      { id: host.id, displayName: "Chai Host", avatar: "boy1", isHost: true },
    ]);
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, args);
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
    await waitlisted.client.mutation(api.joinRequests.requestToJoin, { id });
    expect(await waitlisted.client.query(api.posts.getInstagramParticipants, args)).toEqual([]);
    const roster = await waitlisted.client.query(api.posts.getAttendees, args);
    expect(roster.map((person) => person.id)).toEqual([host.id, guest.id]);
    expect(roster.every((person) => !("handle" in person))).toBe(true);

    const listing = () => host.client.query(api.posts.getInstagramParticipants, args);
    expect((await listing()).map((person) => person.handle)).toEqual(["chai.host", "chai_guest"]);
    await guest.client.mutation(api.users.updateProfile, { ...profile, instagramHandle: "chai.new" });
    expect((await listing())[1]?.handle).toBe("chai.new");
    await t.run((ctx) => ctx.db.patch(guest.id, { suspended: true }));
    expect((await listing()).map((person) => person.id)).toEqual([host.id]);
    await t.run((ctx) => ctx.db.patch(guest.id, { suspended: false }));
    await guest.client.mutation(api.superadmin.block, { id: host.id, blocked: true });
    expect((await listing()).map((person) => person.id)).toEqual([host.id]);
    expect(await guest.client.query(api.posts.getInstagramParticipants, args)).toEqual([]);
    await guest.client.mutation(api.superadmin.block, { id: host.id, blocked: false });
    await guest.client.mutation(api.users.updateProfile, { ...profile, instagramHandle: "" });
    expect((await listing()).map((person) => person.id)).toEqual([host.id]);
    expect((await host.client.query(api.posts.getAttendees, args)).map((person) => person.id)).toEqual([host.id, guest.id]);

    vi.setSystemTime(start + 3 * hour);
    expect((await guest.client.query(api.posts.getInstagramParticipants, args))[0]?.handle).toBe("chai.host");
    vi.setSystemTime(now);
    await guest.client.mutation(api.joinRequests.leave, { id });
    expect(await guest.client.query(api.posts.getInstagramParticipants, args)).toEqual([]);
    expect((await host.client.query(api.posts.getAttendees, args)).map((person) => person.id)).toEqual([host.id]);
    await host.client.mutation(api.posts.cancel, { id });
    expect(await listing()).toEqual([]);
    await t.run((ctx) => ctx.db.patch(id, { status: "removed" }));
    expect(await listing()).toEqual([]);
  });

  test("a direct link opens for guests and withholds a private venue until host approval", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const id = await host.client.mutation(api.posts.createPost, details);
    const params = { id, now };
    expect(await t.query(api.posts.getPost, params)).toMatchObject({ _id: id, meetingSpot: null, cost: 0, spotsLeft: 1 });
    expect(await t.query(api.posts.getPost, { id: "not-a-valid-id", now })).toBeNull();
    expect(await guest.client.mutation(api.joinRequests.requestToJoin, { id })).toBe("pending");
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await expect(guest.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" }))
      .rejects.toThrow("Only the host");
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
    expect(await guest.client.query(api.posts.getPost, params)).toMatchObject({
      meetingSpot: details.meetingSpot, requestStatus: "approved", spotsLeft: 0,
    });
    expect(await t.query(api.posts.getPost, params)).toMatchObject({ meetingSpot: null, spotsLeft: 0 });
  });

  test("duplicate approvals retain capacity and leaving releases a seat for the waitlist", async () => {
    const { member } = await setup();
    const host = await member("host");
    const first = await member("first");
    const second = await member("second");
    const id = await host.client.mutation(api.posts.createPost, details);
    await first.client.mutation(api.joinRequests.requestToJoin, { id });
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    const approve = { requestId: request.id, response: "approved" as const };
    await host.client.mutation(api.joinRequests.respondToJoinRequest, approve);
    await host.client.mutation(api.joinRequests.respondToJoinRequest, approve);
    expect(await second.client.mutation(api.joinRequests.requestToJoin, { id })).toBe("waitlisted");
    const [waitlisted] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await expect(host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: waitlisted.id, response: "approved" }))
      .rejects.toThrow("This Adda is full");
    await first.client.mutation(api.joinRequests.leave, { id });
    expect(await first.client.query(api.posts.getPost, { id, now })).toMatchObject({ spotsLeft: 1, meetingSpot: null, requestStatus: "left" });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: waitlisted.id, response: "approved" });
    const mine = await second.client.query(api.posts.myAddas, { now });
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ _id: id, requestStatus: "approved", spotsLeft: 0 });
  });

  test("edit and cancellation notify affected guests and only the host can make changes", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const id = await host.client.mutation(api.posts.createPost, details);
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    await expect(guest.client.mutation(api.posts.cancel, { id })).rejects.toThrow("Only the host");
    const newTime = start + hour;
    await host.client.mutation(api.posts.edit, { ...details, id, scheduledTime: newTime, endsAt: newTime + 2 * hour });
    expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ scheduledTime: newTime });
    await host.client.mutation(api.posts.cancel, { id });
    expect(await guest.client.query(api.notifications.list, {})).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "plan_updated", relatedPostId: id }),
      expect.objectContaining({ type: "plan_cancelled", relatedPostId: id }),
    ]));
    const feed = await t.query(api.posts.getPosts, { from: now, until: now + 5 * hour, now, paginationOpts: { numItems: 10, cursor: null } });
    expect(feed.page).toEqual([]);
    expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ status: "cancelled" });
    const lifecycle = { now, paginationOpts: { numItems: 10, cursor: null } };
    expect((await t.query(api.posts.browseLifecycle, { ...lifecycle, view: "past" })).page)
      .toMatchObject([{ _id: id, status: "cancelled" }]);
    expect((await t.query(api.posts.browseLifecycle, { ...lifecycle, view: "closed" })).page).toEqual([]);
  });

  test("hosts can update an in-progress Adda while its schedule and capacity stay protected", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const id = await host.client.mutation(api.posts.createPost, details);
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
    vi.setSystemTime(start + 15 * 60_000);
    const update = { ...details, id, content: "Chai has started. Come find us inside." };
    await expect(guest.client.mutation(api.posts.edit, update)).rejects.toThrow("Only the host");
    await expect(host.client.mutation(api.posts.edit, { ...update, scheduledTime: start + hour })).rejects.toThrow("start time is fixed");
    await host.client.mutation(api.posts.edit, update);
    expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toMatchObject({
      content: update.content, scheduledTime: start, endsAt: start + 2 * hour, spotsLeft: 0,
    });
    expect(await guest.client.query(api.notifications.list, {})).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "plan_updated", relatedPostId: id }),
    ]));
    vi.setSystemTime(start + 2 * hour);
    await expect(host.client.mutation(api.posts.edit, update)).rejects.toThrow("upcoming or in-progress");
  });

  test("closing signups preserves pending requests and lets the host approve a waitlisted guest", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const first = await member("first");
    const second = await member("second");
    const waiting = await member("waiting");
    const newcomer = await member("newcomer");
    const id = await host.client.mutation(api.posts.createPost, details);
    await first.client.mutation(api.joinRequests.requestToJoin, { id });
    await second.client.mutation(api.joinRequests.requestToJoin, { id });
    const requests = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, {
      requestId: requests.find((request) => request.requester?._id === first.id)!.id, response: "approved",
    });
    expect(await waiting.client.mutation(api.joinRequests.requestToJoin, { id })).toBe("waitlisted");
    await expect(newcomer.client.mutation(api.posts.setSignups, { id, open: false })).rejects.toThrow("Only the host");
    await host.client.mutation(api.posts.setSignups, { id, open: false });
    await expect(newcomer.client.mutation(api.joinRequests.requestToJoin, { id })).rejects.toThrow("closed signups");
    expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ signupsOpen: false, status: "open" });
    const backlog = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    expect(backlog.map((request) => request.status).sort()).toEqual(["pending", "waitlisted"]);
    await first.client.mutation(api.joinRequests.leave, { id });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, {
      requestId: backlog.find((request) => request.status === "waitlisted")!.id, response: "approved",
    });
    expect(await waiting.client.query(api.posts.getPost, { id, now })).toMatchObject({ requestStatus: "approved", signupsOpen: false });
    await host.client.mutation(api.posts.setSignups, { id, open: true });
    expect(await newcomer.client.mutation(api.joinRequests.requestToJoin, { id })).toBe("waitlisted");
  });

  test("lifecycle views, legacy times and automatic completion honor a host’s extension", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const originalEnd = start + hour;
    const paginationOpts = { numItems: 16, cursor: null };
    const browse = (view: "upcoming" | "ongoing" | "past" | "open" | "closed") =>
      t.query(api.posts.browseLifecycle, { view, now: Date.now(), paginationOpts }).then(({ page }) => page.map((post) => post._id));
    await expect(host.client.mutation(api.posts.createPost, { ...details, endsAt: start })).rejects.toThrow("later end time");
    const id = await host.client.mutation(api.posts.createPost, { ...details, endsAt: originalEnd });
    const legacy = await t.run((ctx) => ctx.db.insert("posts", {
      authorId: host.id, content: "Legacy walk", timestamp: now - hour, scheduledTime: now - hour,
      activity: "Walk", location: details.location,
    }));
    expect(await browse("upcoming")).toEqual([id]);
    expect(await browse("ongoing")).toEqual([legacy]);
    expect(await browse("open")).toEqual(expect.arrayContaining([id, legacy]));
    await expect(host.client.mutation(api.posts.extend, { id, endsAt: originalEnd + hour })).rejects.toThrow("in-progress");
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    await host.client.mutation(api.posts.setSignups, { id, open: false });
    expect(await browse("closed")).toEqual([id]);
    expect((await guest.client.query(api.posts.myJoinedLifecycle, { view: "closed", now, paginationOpts })).page)
      .toMatchObject([{ _id: id, requestStatus: "pending" }]);
    expect((await host.client.query(api.posts.myHostedLifecycle, { view: "upcoming", now, paginationOpts })).page)
      .toMatchObject([{ _id: id }]);

    vi.setSystemTime(start + 1);
    await expect(guest.client.mutation(api.posts.extend, { id, endsAt: originalEnd + hour })).rejects.toThrow("Only the host");
    await expect(host.client.mutation(api.posts.extend, { id, endsAt: originalEnd })).rejects.toThrow("later end time");
    await host.client.mutation(api.posts.extend, { id, endsAt: originalEnd + hour });
    expect(await browse("ongoing")).toEqual([id]);
    expect(await browse("past")).toEqual([legacy]);
    vi.setSystemTime(originalEnd);
    await t.mutation(internal.posts.finishScheduled, { id, expectedEnd: originalEnd });
    expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ status: "open", inProgress: true, signupsOpen: false, endsAt: originalEnd + hour });

    vi.setSystemTime(originalEnd + hour);
    expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ status: "completed", signupsOpen: false });
    await expect(host.client.mutation(api.posts.setSignups, { id, open: true })).rejects.toThrow("ended");
    await expect(host.client.mutation(api.posts.extend, { id, endsAt: originalEnd + 2 * hour })).rejects.toThrow("in-progress");
    await t.mutation(internal.posts.finishScheduled, { id, expectedEnd: originalEnd + hour });
    await t.mutation(internal.posts.finishScheduled, { id, expectedEnd: originalEnd + hour });
    expect((await t.run((ctx) => ctx.db.get(id)))?.status).toBe("completed");
    expect(await browse("past")).toEqual(expect.arrayContaining([id, legacy]));
    expect((await guest.client.query(api.notifications.list, {})).filter(({ title }) => title === "Adda ended")).toHaveLength(1);
    await host.client.mutation(api.gameResults.save, { postId: id, game: "UNO", draw: true, winnerIds: [] });
  });

  test("legacy identities and anonymous callers cannot host or submit feedback", async () => {
    const { t, member } = await setup();
    const legacy = await member("legacy", false);
    const user = await member("member");
    await expect(t.mutation(api.posts.createPost, details)).rejects.toThrow("Sign in");
    await expect(legacy.client.mutation(api.posts.createPost, details)).rejects.toThrow("Sign in");
    await expect(t.mutation(api.superadmin.submitFeedback, { message: "Test" })).rejects.toThrow("Sign in");
    await user.client.mutation(api.superadmin.submitFeedback, { message: "Test", contact: "reply@example.test" });
    await expect(user.client.query(api.superadmin.queue, {})).rejects.toThrow("Moderator access");
  });

  test("reminders and attendance confirmation are idempotent", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const id = await host.client.mutation(api.posts.createPost, details);
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
    await expect(guest.client.mutation(api.joinRequests.confirmAttendance, { id })).rejects.toThrow("after their Adda");
    vi.setSystemTime(start - 30 * 60_000);
    await t.mutation(internal.notifications.remindAttendees, { postId: id, start });
    await t.mutation(internal.notifications.remindAttendees, { postId: id, start });
    const notices = await guest.client.query(api.notifications.list, {});
    expect(notices.filter((notice) => notice.type === "plan_reminder")).toHaveLength(1);
    vi.setSystemTime(start + 2 * hour + 1);
    await guest.client.mutation(api.joinRequests.confirmAttendance, { id });
    await guest.client.mutation(api.joinRequests.confirmAttendance, { id });
    const stored = await t.run((ctx) => ctx.db.get(id));
    expect(stored?.attendanceCount).toBe(1);
    expect(stored?.approvalCount).toBe(1);
    expect(stored?.requestCount).toBe(1);
  });

  test("availability is aggregated after three distinct members and can be withdrawn", async () => {
    const { t, member } = await setup();
    const members = await Promise.all(["first", "second", "third"].map((name) => member(name)));
    const signal = { locality: details.location, activity: details.activity, slot: "5–7 pm" };
    for (const user of members) await user.client.mutation(api.availability.set, signal);
    const filters = { now, locality: signal.locality, activity: signal.activity };
    expect(await t.query(api.availability.tonight, filters)).toEqual({ mine: null, interest: [] });
    expect(await members[1].client.query(api.availability.tonight, filters)).toEqual({
      mine: signal, interest: [{ ...signal, count: 3, postId: null }],
    });
    await members[0].client.mutation(api.availability.clear, {});
    expect(await members[1].client.query(api.availability.tonight, filters)).toEqual({ mine: signal, interest: [] });
  });

  test("Tonight includes flexible picks and alerts opted-in members when their match is published", async () => {
    const { member } = await setup();
    const [first, second, third, later] = await Promise.all(
      ["first", "second", "third", "later"].map((name) => member(name)),
    );
    const pick = { locality: details.location, activity: details.activity, slot: "5–7 pm" };
    const optedIn = { ...pick, matchAlert: true };
    const notices = async (who: typeof first) =>
      (await who.client.query(api.notifications.list, {})).filter((notice) => notice.type === "tonight_plan");

    await first.client.mutation(api.availability.set, { ...optedIn, slot: "flexible" });
    await second.client.mutation(api.availability.set, { ...pick, matchAlert: false });
    await later.client.mutation(api.availability.set, { ...optedIn, slot: "7–9 pm" });
    expect(await notices(first)).toHaveLength(0);
    expect((await first.client.query(api.availability.tonight, { now })).interest).toEqual([]);

    await third.client.mutation(api.availability.set, optedIn);
    expect(await notices(first)).toHaveLength(0);
    expect(await first.client.query(api.availability.tonight, { now })).toEqual({
      mine: { ...optedIn, slot: "flexible" }, interest: [{ ...pick, count: 3, postId: null }],
    });
    const matched = { ...details, scheduledTime: now + hour / 4, endsAt: now + hour, tonightSlot: pick.slot };
    const id = await third.client.mutation(api.posts.createPost, matched);
    await expect(second.client.mutation(api.posts.createPost, matched)).rejects.toThrow("already an Adda");
    await expect(first.client.mutation(api.posts.edit, { ...details, id, scheduledTime: now + hour / 2 })).rejects.toThrow("Only the host");
    expect((await first.client.query(api.availability.tonight, { now })).interest).toEqual([{ ...pick, count: 3, postId: id }]);
    expect(await notices(first)).toMatchObject([{ type: "tonight_plan", relatedPostId: id }]);
    expect(await notices(third)).toHaveLength(0);
    expect(await notices(second)).toHaveLength(0);
    expect(await notices(later)).toHaveLength(0);

    vi.setSystemTime(now + 2 * hour);
    expect((await first.client.query(api.availability.tonight, { now: now + 2 * hour })).interest).toEqual([]);
    await expect(first.client.mutation(api.availability.set, optedIn)).rejects.toThrow("still open");
  });

  test("weekly dates preserve their series and share previews only expose safe facts", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const title = "Saah & Street Photos";
    const id = await host.client.mutation(api.posts.createPost, { ...details, title, weeklyOccurrences: 3 });
    const rows = await t.run((ctx) => ctx.db.query("posts").withIndex("by_start").collect());
    expect(rows.map((post) => post.scheduledTime)).toEqual([start, start + 7 * 24 * hour, start + 14 * 24 * hour]);
    expect(rows.map((post) => post.seriesId)).toEqual([undefined, id, id]);
    expect(await t.query(api.posts.sharePreview, { id })).toEqual({ title, location: details.location,
      activity: details.activity, scheduledTime: start, cost: 0, status: "open" });
    await expect(host.client.mutation(api.posts.edit, { ...details, id, title: details.meetingSpot })).rejects.toThrow("private meeting spot");
    await t.run((ctx) => ctx.db.patch(id, { status: "removed" }));
    expect(await t.query(api.posts.sharePreview, { id })).toBeNull();
    expect((await t.query(api.posts.nextOpen, { now }))?._id).toBe(rows[1]._id);
  });

  test("paid Addas show payment instructions without exposing private meeting details", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const paid = { ...details, cost: 120 };
    const legacyId = await host.client.mutation(api.posts.createPost, paid);
    expect(await t.query(api.posts.getPost, { id: legacyId, now })).toMatchObject({ cost: 120, paymentDetails: null });
    await expect(host.client.mutation(api.posts.createPost, { ...paid, paymentDetails: "   " })).rejects.toThrow("what the price covers");
    await expect(host.client.mutation(api.posts.createPost, { ...paid, paymentDetails: `Pay at ${details.meetingSpot}` }))
      .rejects.toThrow("Remove the private meeting spot");

    const paymentDetails = "Pay for your own order at the venue.";
    await host.client.mutation(api.posts.edit, { ...paid, id: legacyId, paymentDetails });
    expect(await t.query(api.posts.getPost, { id: legacyId, now })).toMatchObject({ cost: 120, paymentDetails, meetingSpot: null });
    expect(await t.query(api.posts.sharePreview, { id: legacyId })).not.toHaveProperty("paymentDetails");
    await host.client.mutation(api.posts.edit, { ...details, id: legacyId });
    expect(await t.query(api.posts.getPost, { id: legacyId, now })).toMatchObject({ cost: 0, paymentDetails: null });
  });

  test("guests can vote before an Adda and confirmed attendees can answer a private recap", async () => {
    const { member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const other = await member("other");
    const id = await host.client.mutation(api.posts.createPost, { ...details, pollOptions: ["Chai first", "Walk first"] });
    await guest.client.mutation(api.joinRequests.requestToJoin, { id });
    const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
    await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
    expect(await other.client.query(api.gathering.poll, { postId: id })).toBeNull();
    await expect(other.client.mutation(api.gathering.vote, { postId: id, choice: 0 })).rejects.toThrow("Approved guests");
    await guest.client.mutation(api.gathering.vote, { postId: id, choice: 1 });
    expect(await host.client.query(api.gathering.poll, { postId: id })).toMatchObject({ options: [{ votes: 0 }, { votes: 1 }] });
    await expect(host.client.mutation(api.posts.edit, { ...details, id, pollOptions: ["Momos", "Carrom"] })).rejects.toThrow("once voting has started");
    vi.setSystemTime(details.endsAt + 1);
    expect(await guest.client.query(api.gathering.recap, { postId: id })).toBeNull();
    await guest.client.mutation(api.joinRequests.confirmAttendance, { id });
    await guest.client.mutation(api.gathering.answerRecap, { postId: id, wouldReturn: true });
    expect(await guest.client.query(api.gathering.recap, { postId: id })).toMatchObject({ choice: true, responses: null });
    expect(await host.client.query(api.gathering.recap, { postId: id })).toMatchObject({ choice: null, responses: null });
    expect(await other.client.query(api.gathering.recap, { postId: id })).toBeNull();
  });

  test("password accounts receive local alerts and keep their shortlist private", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    await guest.client.mutation(api.users.setAlerts, { locality: details.location, activity: details.activity });
    const id = await host.client.mutation(api.posts.createPost, details);
    await t.mutation(internal.notifications.sendLocalAlerts, { postId: id, paginationOpts: { numItems: 20, cursor: null } });
    expect(await guest.client.query(api.notifications.list, {})).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "new_post", relatedPostId: id }),
    ]));
    await guest.client.mutation(api.posts.setPreference, { postId: id, kind: "save", enabled: true });
    expect(await guest.client.query(api.posts.saved, { now })).toMatchObject([{ _id: id, meetingSpot: null }]);
    expect(await host.client.query(api.posts.saved, { now })).toEqual([]);
    await guest.client.mutation(api.posts.setPreference, { postId: id, kind: "save", enabled: false });
    expect(await guest.client.query(api.posts.saved, { now })).toEqual([]);
  });

  test("repeat alerts go to approved followers and comment reports remove only the comment", async () => {
    const { t, member } = await setup();
    const host = await member("host");
    const guest = await member("guest");
    const moderator = await member("moderator");
    vi.stubEnv("GODHULI_MODERATOR_USER_IDS", moderator.id);
    try {
      const id = await host.client.mutation(api.posts.createPost, details);
      await expect(guest.client.mutation(api.posts.setPreference, { postId: id, kind: "follow", enabled: true }))
        .rejects.toThrow("Join this Adda");
      await guest.client.mutation(api.joinRequests.requestToJoin, { id });
      const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId: id });
      await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
      await guest.client.mutation(api.posts.setPreference, { postId: id, kind: "follow", enabled: true });
      const repeat = await host.client.mutation(api.posts.createPost, { ...details, repeatOf: id, scheduledTime: start + hour, endsAt: start + 3 * hour });
      await t.mutation(internal.notifications.sendRepeatAlerts, { postId: repeat, paginationOpts: { numItems: 20, cursor: null } });
      expect(await guest.client.query(api.notifications.list, {})).toEqual(expect.arrayContaining([
        expect.objectContaining({ title: "An Adda you follow is back", relatedPostId: repeat }),
      ]));
      await guest.client.mutation(api.posts.addComment, { postId: id, content: "Sample comment" });
      const [comment] = await host.client.query(api.posts.getComments, { postId: id });
      await host.client.mutation(api.superadmin.report, { postId: id, category: "Spam", details: "", target: { kind: "comment", id: comment._id } });
      const [report] = (await moderator.client.query(api.superadmin.queue, { state: "open" })).reports;
      await moderator.client.mutation(api.superadmin.review, { id: report._id, hide: false, start: true });
      expect((await moderator.client.query(api.superadmin.queue, { state: "in_review" })).reports).toHaveLength(1);
      await moderator.client.mutation(api.superadmin.review, { id: report._id, hide: true });
      expect((await moderator.client.query(api.superadmin.queue, { state: "resolved" })).reports[0]?.outcome).toBe("Comment removed");
      expect(await host.client.query(api.posts.getComments, { postId: id })).toEqual([]);
      expect(await t.query(api.posts.getPost, { id, now })).toMatchObject({ status: "open" });
    } finally { vi.unstubAllEnvs(); }
  });

  test("Tonight and This weekend use Guwahati calendar boundaries", () => {
    const at = Date.parse("2026-12-22T10:00:00Z");
    expect(localDay(at)).toBe(Date.parse("2026-12-21T18:30:00Z"));
    expect(discoveryWindow(at, "tonight")).toEqual({
      from: Date.parse("2026-12-22T10:30:00Z"), until: Date.parse("2026-12-22T18:30:00Z"),
    });
    expect(discoveryWindow(at, "weekend").from).toBe(Date.parse("2026-12-25T18:30:00Z"));
  });
});
