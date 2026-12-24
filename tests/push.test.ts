import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { hour } from "../shared/adda";

const modules = import.meta.glob("../convex/**/*.ts");
const now = Date.parse("2026-12-22T12:00:00Z");
const vapid = { subject: "https://example.com", publicKey: "A".repeat(87), privateKey: "B".repeat(43) };
const browser = {
  endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
  p256dh: "C".repeat(87),
  auth: "D".repeat(22),
};

beforeEach(() => {
  vi.useFakeTimers({ now });
  vi.stubEnv("GODHULI_WEB_PUSH_VAPID", JSON.stringify(vapid));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function setup() {
  const t = convexTest(schema, modules);
  async function member(username: string) {
    const { id, session } = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", {
        username, displayName: `${username} display`, passwordAccount: true, lastActive: now,
      });
      const session = await ctx.db.insert("authSessions", { userId: id, expirationTime: now + hour });
      return { id, session };
    });
    return { id, session, client: t.withIdentity({ subject: `${id}|${session}` }) };
  }
  return { t, member };
}

test("device enrollment protects other accounts and publishes only the VAPID public key", async () => {
  const { t, member } = setup();
  const owner = await member("owner");
  const other = await member("other");
  const args = { endpoint: browser.endpoint };
  await expect(owner.client.mutation(api.pushSubscriptions.enable, { ...browser, endpoint: "https://example.com/push" }))
    .rejects.toThrow("unsupported");
  await owner.client.mutation(api.pushSubscriptions.enable, browser);
  expect(await owner.client.query(api.pushSubscriptions.settings, args)).toEqual({ publicKey: vapid.publicKey, enabled: true,
    preferences: { updates: true, comments: false, tonight: true } });
  expect((await other.client.query(api.pushSubscriptions.settings, args)).enabled).toBe(false);
  await expect(other.client.mutation(api.pushSubscriptions.enable, { ...browser, auth: "H".repeat(22) }))
    .rejects.toThrow("subscribe again");
  await other.client.mutation(api.pushSubscriptions.disable, args);
  expect((await owner.client.query(api.pushSubscriptions.settings, args)).enabled).toBe(true);
  await owner.client.mutation(api.pushSubscriptions.disable, args);
  expect(await t.run((ctx) => ctx.db.query("pushSubscriptions").collect())).toEqual([]);
});

test("eligible members receive a private comment alert, and signed-out devices are skipped", async () => {
  const { t, member } = setup();
  const host = await member("host");
  const guest = await member("guest");
  const visitor = await member("visitor");
  const postId = await host.client.mutation(api.posts.createPost, {
    activity: "Chai", location: "Uzan Bazaar", content: "An evening chai Adda.",
    meetingSpot: "Park", privateSpot: true, cost: 0, maxParticipants: 3,
    scheduledTime: now + hour, endsAt: now + 3 * hour, soloWelcome: true, beginnerFriendly: true,
  });
  await t.run((ctx) => ctx.db.patch(postId, { participants: [guest.id] }));
  await guest.client.mutation(api.posts.addComment, { postId, content: "This text stays inside Godhuli." });
  expect(await guest.client.query(api.notifications.list, {})).toEqual([]);
  expect(await visitor.client.query(api.notifications.list, {})).toEqual([]);
  const [notice] = await host.client.query(api.notifications.list, {});
  expect(notice).toMatchObject({ type: "new_comment", title: "New comment on an Adda", relatedPostId: postId });

  await host.client.mutation(api.pushSubscriptions.enable, browser);
  const targets = () => t.query(internal.pushSubscriptions.targets, { notificationId: notice._id });
  expect(await targets()).toBeNull();
  await host.client.mutation(api.pushSubscriptions.setPreferences, { updates: true, comments: true, tonight: true });
  expect(await targets()).toMatchObject({
    body: "New comment on an Adda", destination: `?adda=${encodeURIComponent(postId)}&tab=comments`, devices: [browser],
  });
  await t.run((ctx) => ctx.db.delete(host.session));
  expect((await targets())?.devices).toEqual([]);
  await visitor.client.mutation(api.posts.addComment, { postId, content: "Can I bring a friend?" });
  expect(await guest.client.query(api.notifications.list, {})).toEqual([]);
});
