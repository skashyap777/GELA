import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { query, type MutationCtx } from "./_generated/server";
import type { DataModel } from "./_generated/dataModel";
import { adminVerifiedUntil, isAdmin, isModerator, needsProfileSetup, viewer } from "./identity";
import { inviteDigest } from "./invites";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password<DataModel>({
    profile(params) {
      const username = typeof params.username === "string" ? params.username.trim().toLowerCase() : "";
      if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        throw new ConvexError("Use 3 to 24 letters, numbers, or underscores for your username.");
      }
      if (typeof params.password !== "string" || params.password.length < 8 || params.password.length > 128) {
        throw new ConvexError("Use a password of 8 to 128 characters.");
      }
      const setupCode = typeof params.setupCode === "string" && params.setupCode.length <= 64 ? params.setupCode.trim() : "";
      return { email: `${username}@gela.invalid`, username, displayName: "", avatar: "boy1", lastActive: Date.now(), setupCode };
    },
  })],
  callbacks: {
    async createOrUpdateUser(ctx, { existingUserId, profile }) {
      if (existingUserId) return existingUserId;
      const username = profile.username;
      if (typeof username !== "string") throw new ConvexError("Enter a username.");
      const db = ctx.db as MutationCtx["db"];
      const existing = await db.query("users").withIndex("by_username", (q) => q.eq("username", username)).first();
      if (existing) throw new ConvexError("That username is taken.");
      const invite = await db.query("memberInvites").withIndex("by_username", (q) => q.eq("username", username)).unique();
      const code = profile.setupCode;
      if (invite || code) {
        if (!invite || invite.expiresAt <= Date.now() || typeof code !== "string" || !code ||
          await inviteDigest(code) !== invite.codeDigest) throw new ConvexError("This username requires a valid setup code.");
        await db.delete(invite._id);
      }
      return await db.insert("users", {
        username, displayName: "", avatar: "boy1", lastActive: Date.now(), passwordAccount: true, profileCompleted: false,
      });
    },
  },
});

export const loggedInUser = query({
  args: {},
  handler: async (ctx) => {
    const account = await viewer(ctx);
    const setup = account ? needsProfileSetup(account) : false;
    return account ? {
      userId: account._id,
      instagramHandle: account.instagramHandle,
      displayName: setup ? "" : account.displayName,
      needsProfileSetup: setup,
      avatar: account.avatar ?? "boy1",
      isModerator: isModerator(account),
      isAdmin: isAdmin(account),
      adminMfaConfigured: isAdmin(account) && !!process.env.GELA_ADMIN_TOTP_SECRET?.trim(),
      adminVerifiedUntil: isAdmin(account) ? await adminVerifiedUntil(ctx, account) : null,
      alertLocality: account.alertLocality,
      alertActivity: account.alertActivity,
    } : null;
  },
});
