type VapidDetails = { subject: string; publicKey: string; privateKey: string };

export function vapidDetails(): VapidDetails | null {
  try {
    const config = JSON.parse(process.env.GODHULI_WEB_PUSH_VAPID ?? "null");
    if (typeof config?.subject !== "string" || !/^(https:\/\/|mailto:)/.test(config.subject) ||
        typeof config.publicKey !== "string" || !/^[\w-]{87}$/.test(config.publicKey) ||
        typeof config.privateKey !== "string" || !/^[\w-]{43}$/.test(config.privateKey)) return null;
    return config;
  } catch { return null; }
}

export function supportedPushEndpoint(endpoint: string) {
  if (endpoint.length > 4096) return false;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
    const host = url.hostname;
    return host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" ||
      host.endsWith(".push.apple.com") || host === "notify.windows.com" || host.endsWith(".notify.windows.com");
  } catch { return false; }
}
