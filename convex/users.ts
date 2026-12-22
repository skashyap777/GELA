import { ConvexError, v } from "convex/values";
import { getAuthSessionId } from "@convex-dev/auth/server";
import { Scrypt } from "lucia";
import { mutation, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { isAdmin, requireViewer, viewer } from "./identity";
import { activities, localities, normalizeInstagramHandle } from "../shared/adda";
import { planChanged } from "./notifications";
import { inviteDigest } from "./invites";

function passwordAccount(ctx: MutationCtx, username: string) {
  return ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) =>
    q.eq("provider", "password").eq("providerAccountId", `${username}@gela.invalid`)).unique();
}

export const createRecoveryCode = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const user = await requireViewer(ctx);
    if (isAdmin(user)) throw new ConvexError("Use the deployment owner’s recovery procedure for admin access.");
    const now = Date.now();
    const windowStart = user.recoveryWindow ?? 0;
    const inWindow = now - windowStart < 5 * 60_000;
    const failures = inWindow ? user.recoveryFailures ?? 0 : 0;
    if (failures >= 5) return { error: "Too many attempts. Wait five minutes." };
    const account = await passwordAccount(ctx, user.username);
    if (!account?.secret || account.userId !== user._id || password.length > 128 || !await new Scrypt().verify(account.secret, password)) {
      await ctx.db.patch(user._id, { recoveryWindow: inWindow ? windowStart : now, recoveryFailures: failures + 1 });
      return { error: "Check your current password." };
    }
    const code = crypto.randomUUID();
    await ctx.db.patch(user._id, { recoveryDigest: await inviteDigest(code), recoveryWindow: undefined, recoveryFailures: undefined });
    return { code };
  },
});

export const recoverAccount = mutation({
  args: { username: v.string(), code: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const username = args.username.trim().toLowerCase();
    const code = args.code.trim();
    if (!/^[a-z0-9_]{3,24}$/.test(username) || !/^[a-f0-9-]{36}$/.test(code) ||
      args.password.length < 8 || args.password.length > 128) return false;
    const account = await passwordAccount(ctx, username);
    const user = account ? await ctx.db.get(account.userId) : null;
    if (!account || !user?.recoveryDigest || isAdmin(user) || user.suspended || user.deleting ||
      await inviteDigest(code) !== user.recoveryDigest) return false;
    const cutoff = Date.now();
    await ctx.db.patch(account._id, { secret: await new Scrypt().hash(args.password) });
    await ctx.db.patch(user._id, { recoveryDigest: undefined, sessionsRevokedAt: cutoff, keptSessionId: undefined });
    await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id: user._id, cutoff });
    return true;
  },
});

export const signOutOtherDevices = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireViewer(ctx);
    const keep = await getAuthSessionId(ctx);
    const session = keep ? await ctx.db.get(keep) : null;
    if (!keep || session?.userId !== user._id) throw new ConvexError("Sign in again before changing session access.");
    const cutoff = Date.now();
    await ctx.db.patch(user._id, { sessionsRevokedAt: cutoff, keptSessionId: keep });
    await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id: user._id, cutoff, keep });
  },
});

export const updateProfile = mutation({
  args: { displayName: v.string(), avatar: v.string(), instagramHandle: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await viewer(ctx);
    if (!user) throw new ConvexError("Sign in before setting up a profile.");
    const displayName = args.displayName.trim();
    const avatar = args.avatar;
    if (!displayName || displayName.length > 48) throw new ConvexError("Enter a display name of up to 48 characters.");
    if (displayName.toLowerCase() === user.username.toLowerCase()) throw new ConvexError("Choose a display name different from your sign-in username.");
    if (!/^(boy|girl)[1-8]$/.test(avatar)) throw new ConvexError("Choose an available avatar.");
    const handle = args.instagramHandle === undefined ? undefined : normalizeInstagramHandle(args.instagramHandle);
    if (handle === null) throw new ConvexError("Enter an Instagram username using up to 30 letters, numbers, underscores, or periods.");
    await ctx.db.patch(user._id, {
      displayName, avatar, lastActive: Date.now(), profileCompleted: true,
      ...(handle === undefined ? {} : { instagramHandle: handle || undefined }),
    });
  },
});

export const setAlerts = mutation({ args: { locality: v.optional(v.string()), activity: v.optional(v.string()) },
  handler: async (ctx, { locality, activity }) => {
    const user = await requireViewer(ctx);
    if ((locality === undefined) !== (activity === undefined) ||
        (locality && !localities.some((value) => value === locality)) ||
        (activity && !activities.some((value) => value === activity))) throw new ConvexError("Choose a locality and activity.");
    await ctx.db.patch(user._id, { alertLocality: locality, alertActivity: activity });
}});

export const deleteAccount = mutation({ args: {}, handler: async (ctx) => {
  const user = await requireViewer(ctx);
  if (isAdmin(user)) throw new ConvexError("Remove admin access before deleting this account.");
  const cutoff = Date.now();
  await ctx.db.patch(user._id, { suspended: true, deleting: true, sessionsRevokedAt: cutoff, keptSessionId: undefined });
  await ctx.scheduler.runAfter(0, internal.admin.revokeMemberSessions, { id: user._id, cutoff });
  await ctx.scheduler.runAfter(0, internal.admin.purgeMember, { id: user._id });
}});
