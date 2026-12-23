self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  event.waitUntil(self.registration.showNotification("Godhuli", {
    body: typeof payload?.body === "string" ? payload.body : "You have a new update.",
    tag: typeof payload?.tag === "string" ? payload.tag : "godhuli-update",
    icon: new URL("godhuli-icon-192.png", self.registration.scope).href,
    data: { destination: payload?.destination },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = event.notification.data?.destination;
  const path = typeof destination === "string" && destination.startsWith("?") ? destination : "?notifications=1";
  const target = new URL(path, self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url === target);
    return existing ? existing.focus() : self.clients.openWindow(target);
  }));
});
