import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { BellRing } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { message, quiet } from "../lib/adda";

function browserSupportsPush() {
  return window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function applicationKey(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "="), (character) => character.charCodeAt(0));
}

export function DeviceAlerts() {
  const supported = browserSupportsPush();
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [permission, setPermission] = useState(supported ? Notification.permission : "denied");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const settings = useQuery(api.pushSubscriptions.settings, supported ? { endpoint: subscription?.endpoint } : "skip");
  const enable = useMutation(api.pushSubscriptions.enable);
  const disable = useMutation(api.pushSubscriptions.disable);
  const setPreferences = useMutation(api.pushSubscriptions.setPreferences);

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    const base = new URL(import.meta.env.BASE_URL, window.location.origin);
    void navigator.serviceWorker.register(new URL("sw.js", base)).then(() => navigator.serviceWorker.ready).then(async (worker) => {
      const existing = await worker.pushManager.getSubscription();
      if (!cancelled) { setRegistration(worker); setSubscription(existing); }
    }).catch(() => {
      if (!cancelled) setError("Couldn’t start device alerts. Refresh and try again.");
    });
    return () => { cancelled = true; };
  }, [supported]);

  async function toggle() {
    if (!registration || !settings || busy) return;
    setError("");
    setBusy(true);
    try {
      if (settings.enabled && subscription) {
        await disable({ endpoint: subscription.endpoint });
        await subscription.unsubscribe().catch(() => false);
        setSubscription(await registration.pushManager.getSubscription());
        return;
      }
      if (!settings.publicKey) return;
      const allowed = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPermission(allowed);
      if (allowed !== "granted") return;
      const key = applicationKey(settings.publicKey);
      let existing = subscription;
      const existingKey = existing?.options.applicationServerKey;
      if (existing && (!existingKey || existingKey.byteLength !== key.length ||
          !new Uint8Array(existingKey).every((byte, index) => byte === key[index]))) {
        await existing.unsubscribe();
        existing = null;
      }
      const next = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      setSubscription(next);
      const keys = next.toJSON().keys;
      if (!keys?.p256dh || !keys.auth) throw new Error("This device couldn’t create a push subscription.");
      await enable({ endpoint: next.endpoint, p256dh: keys.p256dh, auth: keys.auth });
    } catch (failure) {
      setError(message(failure));
    } finally { setBusy(false); }
  }

  return <section aria-label="Device alerts">
    <div className="godhuli-device-alerts">
    <BellRing size={18} aria-hidden="true" />
    <div>
      <p>Device alerts</p>
      <small>{!supported ? "Device alerts are unavailable here. On iPhone or iPad, add Godhuli to your Home Screen and open it there."
        : permission === "denied" ? "Allow notifications in your browser settings."
          : settings?.enabled ? "On for this device."
            : settings?.publicKey === null ? "Unavailable on this deployment."
              : "Get Adda updates when Godhuli is closed."}</small>
      {error && <small role="alert" className="text-rose-300">{error}</small>}
    </div>
    {supported && (permission !== "denied" || settings?.enabled) &&
      <button type="button" className={quiet} disabled={busy || !registration || !settings || (!settings.publicKey && !settings.enabled)}
        onClick={() => void toggle()}>{busy ? "Working…" : settings?.enabled ? "Turn off" : "Turn on"}</button>}
    </div>
    {settings?.enabled && <fieldset className="godhuli-push-types">
      <legend>Send to my devices</legend>
      {([["updates", "Join decisions and Adda updates"], ["comments", "Comments"], ["tonight", "Tonight plans"]] as const).map(([key, label]) =>
        <label key={key}><input type="checkbox" checked={settings.preferences[key]} disabled={busy} onChange={async (event) => {
          setBusy(true);
          setError("");
          try { await setPreferences({ ...settings.preferences, [key]: event.target.checked }); }
          catch (failure) { setError(message(failure)); }
          finally { setBusy(false); }
        }} />{label}</label>)}
    </fieldset>}
  </section>;
}
