"use node";

import { sendNotification } from "web-push";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { vapidDetails } from "./pushConfig";

export const send = internalAction({ args: { notificationId: v.id("notifications") }, handler: async (ctx, { notificationId }) => {
  const vapidDetailsForSend = vapidDetails();
  if (!vapidDetailsForSend) return;
  const delivery = await ctx.runQuery(internal.pushSubscriptions.targets, { notificationId });
  if (!delivery || delivery.expiresAt <= Date.now()) return;
  const payload = JSON.stringify({ body: delivery.body, destination: delivery.destination, tag: notificationId });
  await Promise.all(delivery.devices.map(async (device) => {
    try {
      await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, payload,
        { vapidDetails: vapidDetailsForSend, TTL: Math.max(0, Math.floor((delivery.expiresAt - Date.now()) / 1000)), timeout: 7500 });
    } catch (failure) {
      const code = (failure as { statusCode?: number } | null)?.statusCode;
      if (code === 404 || code === 410) {
        await ctx.runMutation(internal.pushSubscriptions.removeExpired, { id: device._id, updatedAt: device.updatedAt });
      } else {
        // Never log push URLs, credentials, or provider response bodies.
        console.warn("Device alert delivery failed", code ?? "network");
      }
    }
  }));
}});
