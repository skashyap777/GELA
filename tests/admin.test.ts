import { convexTest } from "convex-test";
import { exportJWK, exportPKCS8, generateKeyPair } from "jose";
import { Secret, TOTP } from "otpauth";
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { hour } from "../shared/adda";

const modules = import.meta.glob("../convex/**/*.ts");
const paginationOpts = { numItems: 20, cursor: null };
const testSecret = "JBSWY3DPEHPK3PXP";

async function setup() {
  const t = convexTest(schema, modules);
  async function member(username: string) {
    const id = await t.run((ctx) => ctx.db.insert("users", {
      username, displayName: `${username} display`, passwordAccount: true, lastActive: Date.now(), instagramHandle: "private_handle",
    }));
    return { id, client: t.withIdentity({ subject: id }) };
  }
  const adminMember = await member("admin");
  const session = await t.run((ctx) => ctx.db.insert("authSessions", { userId: adminMember.id, expirationTime: Date.now() + hour }));
  const admin = { ...adminMember, client: t.withIdentity({ subject: `${adminMember.id}|${session}` }) };
  const ordinary = await member("ordinary");
  const moderator = await member("moderator");
  vi.stubEnv("GODHULI_ADMIN_USER_ID", admin.id);
  vi.stubEnv("GODHULI_MODERATOR_USER_IDS", moderator.id);
  return { t, admin, ordinary, moderator };
}

async function unlockAdmin(admin: Awaited<ReturnType<typeof setup>>["admin"]) {
  vi.stubEnv("GODHULI_ADMIN_TOTP_SECRET", testSecret);
  const totp = new TOTP({ secret: Secret.fromBase32(testSecret) });
  const unlockCode = totp.generate({ timestamp: Date.now() });
  expect(await admin.client.mutation(api.admin.unlock, { otp: unlockCode })).toEqual({ error: null });
  vi.setSystemTime(Date.now() + 30_000);
  return { unlockCode, fresh: totp.generate({ timestamp: Date.now() }) };
}

function plan() {
  return { activity: "Chai", location: "Uzan Bazaar", content: "Chai and conversation",
    meetingSpot: "Private landmark", privateSpot: true, cost: 0,
    maxParticipants: 4, scheduledTime: Date.now() + hour, endsAt: Date.now() + 3 * hour, soloWelcome: true, beginnerFriendly: true };
}

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

test("only the designated admin can use admin APIs, and profile reads produce an audit record", async () => {
  const { t, admin, ordinary, moderator } = await setup();
  for (const client of [t, ordinary.client, moderator.client]) {
    await expect(client.query(api.admin.members, { text: "", paginationOpts })).rejects.toThrow("Admin access");
    await expect(client.mutation(api.admin.openMember, { id: ordinary.id })).rejects.toThrow("Admin access");
    await expect(client.mutation(api.admin.inviteMember, { username: "unauthorized" })).rejects.toThrow("Admin access");
    await expect(client.mutation(api.admin.manageMember, { id: ordinary.id, operation: "suspend", reason: "Test" })).rejects.toThrow("Admin access");
  }
  const access = await admin.client.mutation(api.admin.openMember, { id: ordinary.id });
  const profile = await admin.client.query(api.admin.member, { id: ordinary.id, access });
  expect(profile).toMatchObject({ displayName: "ordinary display", suspended: false });
  expect(profile).not.toHaveProperty("username");
  expect(profile).not.toHaveProperty("instagramHandle");
  await expect(admin.client.query(api.admin.member, { id: moderator.id, access })).rejects.toThrow("Open the member profile");
  const log = await admin.client.query(api.admin.events, { paginationOpts });
  expect(log.page).toEqual([expect.objectContaining({ targetLabel: "ordinary display", action: "view_member" })]);
  expect(log.page[0]).not.toHaveProperty("adminId");
  expect(log.page[0]).not.toHaveProperty("target");
  await expect(admin.client.mutation(api.admin.manageMember, { id: admin.id, operation: "delete", reason: "Test", confirmation: "admin" })).rejects.toThrow("cannot be managed");
  await expect(admin.client.mutation(api.users.deleteAccount, {})).rejects.toThrow("Remove admin access");
});

test("admins can hide, restore, and permanently delete Addas with dependent records", async () => {
  vi.useFakeTimers();
  const { t, admin, ordinary, moderator } = await setup();
  const id = await ordinary.client.mutation(api.posts.createPost, plan());
  await moderator.client.mutation(api.joinRequests.requestToJoin, { id });
  await ordinary.client.mutation(api.posts.addComment, { postId: id, content: "Pending comment" });
  await admin.client.mutation(api.admin.manageAdda, { id, operation: "hide", reason: "Reviewing reports" });
  expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toBeNull();
  await admin.client.mutation(api.admin.manageAdda, { id, operation: "restore", reason: "Review completed" });
  expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toMatchObject({ status: "open" });
  await expect(admin.client.mutation(api.admin.manageAdda, { id, operation: "delete", reason: "Confirmed", confirmation: "wrong" })).rejects.toThrow("Type DELETE");
  expect(await admin.client.mutation(api.admin.manageAdda, { id, operation: "delete", reason: "Confirmed", confirmation: "DELETE" }))
    .toMatchObject({ error: expect.stringContaining("Set up") });
  const codes = await unlockAdmin(admin);
  expect(await admin.client.mutation(api.admin.manageAdda, { id, operation: "delete", reason: "Confirmed", confirmation: "DELETE", otp: codes.unlockCode }))
    .toMatchObject({ error: "Enter a fresh code from your authenticator." });
  await admin.client.mutation(api.admin.manageAdda, { id, operation: "delete", reason: "Confirmed", confirmation: "DELETE", otp: codes.fresh });
  expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toBeNull();
  await t.mutation(internal.admin.purgeAdda, { id });
  expect(await t.run((ctx) => ctx.db.get(id))).toBeNull();
  expect(await t.run((ctx) => ctx.db.query("comments").collect())).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("joinRequests").collect())).toEqual([]);
  const team = await admin.client.mutation(api.posts.createPost, plan());
  expect(await t.query(api.posts.getPost, { id: team, now: Date.now() })).toMatchObject({ author: { displayName: "Godhuli Team" } });
});

test("suspension blocks member actions and permanent deletion removes hosted Addas", async () => {
  vi.useFakeTimers();
  const { t, admin, ordinary, moderator } = await setup();
  const id = await ordinary.client.mutation(api.posts.createPost, plan());
  await ordinary.client.mutation(api.posts.addComment, { postId: id, content: "Test comment" });
  await admin.client.mutation(api.admin.manageMember, { id: ordinary.id, operation: "suspend", reason: "Review" });
  expect(await ordinary.client.query(api.auth.loggedInUser, {})).toBeNull();
  expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toBeNull();
  expect(await moderator.client.query(api.posts.getComments, { postId: id })).toEqual([]);
  await expect(moderator.client.mutation(api.posts.addComment, { postId: id, content: "Test" })).rejects.toThrow("closed");
  await admin.client.mutation(api.admin.manageMember, { id: ordinary.id, operation: "reinstate", reason: "Resolved" });
  expect(await t.query(api.posts.getPost, { id, now: Date.now() })).toMatchObject({ _id: id });
  const { fresh } = await unlockAdmin(admin);
  await admin.client.mutation(api.admin.manageMember, { id: ordinary.id, operation: "delete", reason: "Requested", confirmation: "DELETE", otp: fresh });
  await t.mutation(internal.admin.purgeMember, { id: ordinary.id });
  await t.mutation(internal.admin.purgeMember, { id: ordinary.id });
  expect(await t.run((ctx) => ctx.db.get(ordinary.id))).toBeNull();
  expect(await t.run((ctx) => ctx.db.get(id))).toBeNull();
});

test("invite codes are shown at creation only and revocation clears the digest", async () => {
  const { t, admin } = await setup();
  const invite = await admin.client.mutation(api.admin.inviteMember, { username: " New_Member " });
  expect(invite).toMatchObject({ username: "new_member", code: expect.any(String) });
  const [listed] = await admin.client.query(api.admin.invites, {});
  expect(listed).not.toHaveProperty("code");
  expect(listed).not.toHaveProperty("codeDigest");
  await expect(admin.client.mutation(api.admin.inviteMember, { username: "new_member" })).rejects.toThrow("Revoke");
  await admin.client.mutation(api.admin.revokeInvite, { id: listed.id });
  expect(await t.run((ctx) => ctx.db.get(listed.id))).toMatchObject({ codeDigest: "", expiresAt: 0 });
  const replacement = await admin.client.mutation(api.admin.inviteMember, { username: "new_member" });
  expect(replacement.code).not.toBe(invite.code);
});

test("a reserved username requires its live setup code and the member chooses the password", async () => {
  const { t, admin } = await setup();
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  vi.stubEnv("JWT_PRIVATE_KEY", (await exportPKCS8(privateKey)).trimEnd().replace(/\n/g, " "));
  vi.stubEnv("JWKS", JSON.stringify({ keys: [{ use: "sig", ...await exportJWK(publicKey) }] }));
  vi.stubEnv("CONVEX_SITE_URL", "https://test.convex.site");
  const invite = await admin.client.mutation(api.admin.inviteMember, { username: "invited" });
  const register = (setupCode?: string) => t.action(api.auth.signIn, { provider: "password",
    params: { flow: "signUp", username: invite.username, password: "temporary test password", ...(setupCode ? { setupCode } : {}) } });
  await expect(register()).rejects.toThrow("valid setup code");
  await expect(register("incorrect")).rejects.toThrow("valid setup code");
  await expect(register(invite.code)).resolves.toMatchObject({ tokens: { token: expect.any(String) } });
  expect(await admin.client.query(api.admin.invites, {})).toEqual([]);
  const account = await t.run((ctx) => ctx.db.query("users").withIndex("by_username", (q) => q.eq("username", invite.username)).unique());
  const client = t.withIdentity({ subject: account!._id });
  expect(await client.query(api.auth.loggedInUser, {})).toMatchObject({ needsProfileSetup: true, displayName: "" });
  await expect(client.mutation(api.posts.createPost, plan())).rejects.toThrow("finish setting up");
  await expect(client.mutation(api.users.updateProfile, { displayName: invite.username, avatar: "boy2" })).rejects.toThrow("different");
  await client.mutation(api.users.updateProfile, { displayName: "New host", avatar: "boy2" });
  expect(await client.query(api.auth.loggedInUser, {})).toMatchObject({ needsProfileSetup: false, displayName: "New host", avatar: "boy2" });
  const id = await client.mutation(api.posts.createPost, plan());
  expect((await t.query(api.posts.getPost, { id, now: Date.now() }))?.author).toMatchObject({ displayName: "New host" });
  await expect(t.action(api.auth.signIn, { provider: "password",
    params: { flow: "signIn", username: invite.username, password: "temporary test password" } }))
    .resolves.toMatchObject({ tokens: { token: expect.any(String) } });
  expect(await client.mutation(api.users.createRecoveryCode, { password: "wrong password" }))
    .toEqual({ error: "Check your current password." });
  const recovery = await client.mutation(api.users.createRecoveryCode, { password: "temporary test password" });
  expect(recovery.code).toBeTruthy();
  const reset = { username: invite.username, code: recovery.code!, password: "different test password" };
  expect(await t.mutation(api.users.recoverAccount, reset)).toBe(true);
  expect(await t.mutation(api.users.recoverAccount, reset)).toBe(false);
  expect(await client.query(api.auth.loggedInUser, {})).toBeNull();
  await expect(t.action(api.auth.signIn, { provider: "password",
    params: { flow: "signIn", username: invite.username, password: reset.password } }))
    .resolves.toMatchObject({ tokens: { token: expect.any(String) } });
});
