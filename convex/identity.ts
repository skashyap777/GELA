import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

type Context = QueryCtx | MutationCtx;

export async function viewer(ctx: Context) {
  const id = await getAuthUserId(ctx);
  const user = id ? await ctx.db.get(id) : null;
  if (!user?.passwordAccount || user.suspended || user.deleting) return null;
  if (user.sessionsRevokedAt !== undefined) {
    const sessionId = await getAuthSessionId(ctx);
    const session = sessionId ? await ctx.db.get(sessionId) : null;
    if (!session || session.userId !== user._id ||
      (session._creationTime <= user.sessionsRevokedAt && session._id !== user.keptSessionId)) return null;
  }
  return user;
}

export async function requireViewer(ctx: Context) {
  const user = await viewer(ctx);
  if (!user?.username || needsProfileSetup(user)) throw new ConvexError("Sign in and finish setting up your profile.");
  return user;
}

export function needsProfileSetup(user: Doc<"users">) {
  return Boolean(user.passwordAccount && (user.profileCompleted === false || !user.displayName.trim() ||
    (user.profileCompleted === undefined && user.displayName.trim().toLowerCase() === user.username.toLowerCase())));
}

export function displayNameFor(user: Doc<"users"> | null) {
  const name = user?.displayName.trim();
  return user && name && name.toLowerCase() !== user.username.toLowerCase() && !needsProfileSetup(user) ? name : "Godhuli member";
}

export function isModerator(user: Doc<"users"> | null) {
  const ids = (process.env.GODHULI_MODERATOR_USER_IDS ?? process.env.GELA_MODERATOR_USER_IDS ?? "").split(",").map((value) => value.trim());
  return isAdmin(user) || Boolean(user?.passwordAccount && ids.includes(user._id));
}

export function isAdmin(user: Doc<"users"> | null) {
  return Boolean(user?.passwordAccount && user._id === (process.env.GODHULI_ADMIN_USER_ID ?? process.env.GELA_ADMIN_USER_ID)?.trim());
}

export function adminTotpSecret() {
  return (process.env.GODHULI_ADMIN_TOTP_SECRET ?? process.env.GELA_ADMIN_TOTP_SECRET)?.trim();
}

export async function adminVerifiedUntil(ctx: Context, user: Doc<"users">) {
  const id = await getAuthSessionId(ctx);
  if (!id || user.adminVerifiedSession !== id) return null;
  const session = await ctx.db.get(id);
  return session?.userId === user._id ? user.adminVerifiedUntil ?? null : null;
}

export async function requireAdmin(ctx: Context) {
  const user = await viewer(ctx);
  if (!user || !isAdmin(user)) throw new ConvexError("Admin access is required.");
  if (adminTotpSecret() && (await adminVerifiedUntil(ctx, user) ?? 0) <= Date.now()) {
    throw new ConvexError("Unlock Admin with your authenticator.");
  }
  return user;
}

export async function requireModerator(ctx: Context) {
  const user = await requireViewer(ctx);
  if (!isModerator(user)) throw new ConvexError("Moderator access is required.");
  if (isAdmin(user)) await requireAdmin(ctx);
  return user;
}

export async function blockedBetween(ctx: Context, first: Id<"users">, second: Id<"users">) {
  if (first === second) return false;
  const [outgoing, incoming] = await Promise.all([
    ctx.db.query("blocks").withIndex("by_pair", (q) => q.eq("blockerId", first).eq("blockedId", second)).first(),
    ctx.db.query("blocks").withIndex("by_pair", (q) => q.eq("blockerId", second).eq("blockedId", first)).first(),
  ]);
  return Boolean(outgoing || incoming);
}

export function publicProfile(user: Doc<"users"> | null) {
  return user && !user.suspended ? {
    _id: user._id,
    displayName: displayNameFor(user),
    avatar: user.avatar,
  } : null;
}
