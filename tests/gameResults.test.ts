import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { day, hour } from "../shared/adda";

const modules = import.meta.glob("../convex/**/*.ts");
const now = Date.parse("2026-12-22T12:00:00Z");
const plan = {
  activity: "Board games", location: "Uzan Bazaar", content: "Games at the café.",
  meetingSpot: "Test public landmark", privateSpot: true, cost: 0,
  maxParticipants: 8, scheduledTime: now + hour, endsAt: now + 3 * hour, soloWelcome: true, beginnerFriendly: true,
};
const paginationOpts = { numItems: 8, cursor: null };

async function setup() {
  const t = convexTest(schema, modules);
  const member = async (username: string) => {
    const id = await t.run((ctx) => ctx.db.insert("users", {
      username, displayName: `${username} player`, passwordAccount: true, profileCompleted: true, lastActive: now,
    }));
    return { id, client: t.withIdentity({ subject: id }) };
  };
  const host = await member("host");
  const guest = await member("guest");
  const other = await member("other");
  const admin = await member("admin");
  vi.stubEnv("GODHULI_ADMIN_USER_ID", admin.id);
  const postId = await host.client.mutation(api.posts.createPost, plan);
  await guest.client.mutation(api.joinRequests.requestToJoin, { id: postId });
  const [request] = await host.client.query(api.joinRequests.getPendingRequests, { postId });
  await host.client.mutation(api.joinRequests.respondToJoinRequest, { requestId: request.id, response: "approved" });
  return { t, host, guest, other, admin, postId };
}

beforeEach(() => vi.useFakeTimers({ now }));
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

test("completed Addas support custom games, team winners, draws, and host or admin corrections", async () => {
  const { t, host, guest, other, admin, postId } = await setup();
  const team = { postId, game: "UNO", draw: false, winnerIds: [host.id, guest.id], score: "2–1" };
  await expect(host.client.mutation(api.gameResults.save, team)).rejects.toThrow("after this Adda ends");
  vi.setSystemTime(now + 4 * hour);
  await expect(guest.client.mutation(api.gameResults.save, team)).rejects.toThrow("host or an admin");
  await expect(host.client.mutation(api.gameResults.save, { ...team, winnerIds: [other.id] })).rejects.toThrow("approved players");
  await expect(host.client.mutation(api.gameResults.save, { ...team, winnerIds: [host.id, host.id] })).rejects.toThrow("approved players");

  const resultId = await host.client.mutation(api.gameResults.save, team);
  const guestView = await other.client.query(api.gameResults.forAdda, { postId, ended: true });
  expect(guestView?.rounds[0]).toMatchObject({ game: "UNO", score: "2–1", draw: false,
    winners: [{ displayName: "host player" }, { displayName: "guest player" }] });
  expect(await t.query(api.gameResults.forAdda, { postId, ended: true })).toBeNull();
  await admin.client.mutation(api.gameResults.save, { ...team, resultId, game: "Street cricket", draw: true, winnerIds: [] });
  expect((await host.client.query(api.gameResults.forAdda, { postId, ended: true }))?.rounds[0])
    .toMatchObject({ game: "Street cricket", draw: true, winners: [] });
  await expect(guest.client.mutation(api.gameResults.remove, { id: resultId })).rejects.toThrow("host or an admin");
  await admin.client.mutation(api.gameResults.remove, { id: resultId });
  expect((await host.client.query(api.gameResults.forAdda, { postId, ended: true }))?.rounds).toEqual([]);
});

test("an approved member and admin can host later rounds without losing the earlier winners", async () => {
  const { t, host, guest, other, admin, postId } = await setup();
  await expect(guest.client.mutation(api.posts.createPost, { ...plan, repeatOf: postId })).rejects.toThrow("completed Adda");
  vi.setSystemTime(now + 4 * hour);
  const first = await host.client.mutation(api.gameResults.save, { postId, game: "Cards", draw: false, winnerIds: [guest.id] });
  const repeat = { ...plan, repeatOf: postId, scheduledTime: now + day, endsAt: now + day + 2 * hour };
  await expect(other.client.mutation(api.posts.createPost, repeat)).rejects.toThrow("approved member");
  const next = await guest.client.mutation(api.posts.createPost, repeat);
  expect(await guest.client.query(api.posts.getPost, { id: next, now: Date.now() })).toMatchObject({ isHost: true });
  const history = await other.client.query(api.gameResults.history, { postId: next, paginationOpts });
  expect(history.page).toMatchObject([{ id: first, postId, game: "Cards", winners: [{ displayName: "guest player" }] }]);
  vi.setSystemTime(now + day + 3 * hour);
  const second = await guest.client.mutation(api.gameResults.save, { postId: next, game: "PUBG", draw: false, winnerIds: [guest.id] });
  const later = await admin.client.mutation(api.posts.createPost, { ...plan, repeatOf: next, scheduledTime: now + 2 * day, endsAt: now + 2 * day + 2 * hour });
  expect((await other.client.query(api.gameResults.history, { postId: later, paginationOpts })).page.map(({ id }) => id)).toEqual([second, first]);
  await admin.client.mutation(api.admin.manageAdda, { id: postId, operation: "hide", reason: "Moderation test" });
  expect((await other.client.query(api.gameResults.history, { postId: later, paginationOpts })).page.map(({ id }) => id)).toEqual([second]);
  await t.run((ctx) => ctx.db.patch(postId, { deleting: true }));
  await t.mutation(internal.admin.purgeAdda, { id: postId });
  expect(await t.run((ctx) => ctx.db.get(first))).toBeNull();
});

test("only the host can end an active Adda early and open its scorebook and attendance once", async () => {
  const { t, host, guest, postId } = await setup();
  await expect(host.client.mutation(api.posts.end, { id: postId })).rejects.toThrow("in progress");
  const endedAt = plan.scheduledTime + 20 * 60_000;
  vi.setSystemTime(endedAt);
  await expect(guest.client.mutation(api.posts.end, { id: postId })).rejects.toThrow("Only the host");
  await host.client.mutation(api.posts.end, { id: postId });
  await host.client.mutation(api.posts.end, { id: postId });
  expect(await t.query(api.posts.getPost, { id: postId, now: endedAt })).toMatchObject({ status: "completed", endsAt: endedAt });
  expect(await guest.client.query(api.posts.getPost, { id: postId, now: endedAt - 5_000 })).toMatchObject({ canConfirmAttendance: true });
  await guest.client.mutation(api.joinRequests.confirmAttendance, { id: postId });
  await host.client.mutation(api.gameResults.save, { postId, game: "UNO", draw: false, winnerIds: [guest.id] });
  expect((await guest.client.query(api.notifications.list, {})).filter(({ title }) => title === "Adda ended")).toHaveLength(1);
});
