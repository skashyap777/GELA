import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { activities, day, hour, localInput, localities } from "../../shared/adda";
import { button, field, formatTime, message, nextOccurrence, panel, primary, quiet } from "../lib/adda";
import type { Adda } from "../lib/adda";
import { GodhuliDialog } from "./GodhuliDialog";

export type Draft =
  | { mode: "edit"; adda: Adda }
  | { mode: "repeat"; adda: Adda }
  | { mode: "new"; locality?: string; activity?: string; start?: number; content?: string };

const templates = [
  { label: "Saah", activity: "Chai", prompt: "Dudh saah and a catch-up. Come solo or bring a friend." },
  { label: "Coffee", activity: "Food", prompt: "Coffee and a catch-up." },
  { label: "Pizza", activity: "Food", prompt: "Pizza night. Let's split a few pies." },
  { label: "Burgers", activity: "Food", prompt: "Burgers and conversation." },
  { label: "Momos", activity: "Food", prompt: "Steamed momos and a catch-up." },
  { label: "Walk", activity: "Walk", prompt: "A relaxed evening walk. All paces welcome." },
  { label: "Badminton", activity: "Badminton", prompt: "Casual badminton. Bring a racket if you have one." },
  { label: "Carrom", activity: "Board games", prompt: "A few rounds of carrom. New players welcome." },
];

type StoredDraft = { activity?: string; locality?: string; content?: string; privateSpot?: boolean; cost?: string;
  capacity?: string; soloWelcome?: boolean; beginnerFriendly?: boolean; when?: string; until?: string };

export function PostComposer({ draft, userId, onClose, onSaved }: { draft: Draft; userId: string; onClose: () => void; onSaved: (id: string) => void }) {
  const source = draft.mode === "new" ? null : draft.adda;
  const key = `godhuli-draft:${userId}:${draft.mode}:${source?._id ?? (draft.mode === "new" ? draft.start ?? "" : "")}`;
  const [stored] = useState<StoredDraft>(() => {
    try { return JSON.parse(sessionStorage.getItem(key) ?? "{}") ?? {}; }
    catch { return {}; }
  });
  const [activity, setActivity] = useState(stored.activity ?? source?.activity ?? (draft.mode === "new" ? draft.activity : undefined) ?? "Chai");
  const [locality, setLocality] = useState(stored.locality ?? source?.location ?? (draft.mode === "new" ? draft.locality : undefined) ?? "");
  const [content, setContent] = useState(stored.content ?? source?.content ?? (draft.mode === "new" ? draft.content : undefined) ?? "");
  const [meetingSpot, setMeetingSpot] = useState(draft.mode === "edit" ? source?.meetingSpot ?? "" : "");
  const [privateSpot, setPrivateSpot] = useState(stored.privateSpot ?? source?.privateSpot ?? true);
  const [cost, setCost] = useState(stored.cost ?? String(source?.cost ?? 0));
  const [capacity, setCapacity] = useState(stored.capacity ?? String(source?.maxParticipants ?? 6));
  const [soloWelcome, setSoloWelcome] = useState(stored.soloWelcome ?? source?.soloWelcome ?? true);
  const [beginnerFriendly, setBeginnerFriendly] = useState(stored.beginnerFriendly ?? source?.beginnerFriendly ?? false);
  const [when, setWhen] = useState(() => {
    const start = draft.mode === "repeat" ? nextOccurrence(draft.adda.scheduledTime, Date.now())
      : draft.mode === "edit" ? draft.adda.scheduledTime
        : draft.start;
    return stored.when ?? (start ? localInput(start) : "");
  });
  const [until, setUntil] = useState(() => {
    if (stored.until !== undefined) return stored.until;
    if (draft.mode === "edit" && draft.adda.scheduledTime !== null) return localInput(draft.adda.endsAt);
    if (draft.mode === "repeat" && when && draft.adda.scheduledTime !== null) {
      return localInput(Date.parse(when + ":00+05:30") + draft.adda.endsAt - draft.adda.scheduledTime);
    }
    return "";
  });
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const create = useMutation(api.posts.createPost);
  const edit = useMutation(api.posts.edit);

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify({ activity, locality, content, privateSpot, cost, capacity, soloWelcome, beginnerFriendly, when, until })); }
    catch { /* The form stays usable when browser storage is disabled. */ }
  }, [key, activity, locality, content, privateSpot, cost, capacity, soloWelcome, beginnerFriendly, when, until]);

  const originalStart = draft.mode === "edit" ? draft.adda.scheduledTime : null;
  const liveStart = draft.mode === "edit" && draft.adda.inProgress ? originalStart : null;
  const scheduledTime = liveStart ?? Date.parse(when + ":00+05:30");
  const endsAt = liveStart !== null && source ? source.endsAt : Date.parse(until + ":00+05:30");
  const latest = localInput(Date.now() + 30 * day);
  const minutes = Math.round((endsAt - scheduledTime) / 60_000);
  const duration = [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ");
  async function publish() {
    setBusy(true);
    setError("");
    const input = { activity, location: locality, content, meetingSpot, privateSpot, cost: Number(cost),
      maxParticipants: Number(capacity), scheduledTime, endsAt, soloWelcome, beginnerFriendly };
    try {
      const id = draft.mode === "edit" ? draft.adda._id
        : await create({ ...input, repeatOf: draft.mode === "repeat" ? draft.adda._id : undefined });
      if (draft.mode === "edit") await edit({ id: draft.adda._id, ...input });
      try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
      onSaved(id);
      toast.success(draft.mode === "edit" ? "Adda updated." : "Adda published.");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  return (
    <section className={panel} aria-labelledby="composer-title">
      <h2 id="composer-title" className="mb-4 text-xl font-semibold">{draft.mode === "edit" ? "Edit Adda" : draft.mode === "repeat" ? "Host again" : "Host an Adda"}</h2>
      {draft.mode === "repeat" && <p className="godhuli-muted mb-4">This meetup keeps the same game scorebook. Set a new time and meeting spot.</p>}
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (!Number.isFinite(endsAt) || endsAt <= scheduledTime) {
          setError("Choose an end time after the start.");
          return;
        }
        if (privateSpot && meetingSpot.trim() && content.toLowerCase().includes(meetingSpot.trim().toLowerCase())) {
          setError("Remove the private meeting spot from the public description.");
          return;
        }
        setError("");
        setPreview(true);
      }}>
        {draft.mode === "new" && <div className="godhuli-actions godhuli-templates" role="group" aria-label="Adda templates">
          {templates.map(({ label, activity: templateActivity, prompt }) => (
            <button type="button" className={button} key={label} aria-pressed={content === prompt} onClick={() => {
              setActivity(templateActivity);
              if (!content || templates.some((template) => template.prompt === content)) setContent(prompt);
            }}>{label}</button>
          ))}
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Activity<select className={field} value={activity} onChange={(event) => setActivity(event.target.value)}>
            {activities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label>Locality<select className={field} required value={locality} onChange={(event) => setLocality(event.target.value)}>
            <option value="">Choose a locality</option>{localities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          {liveStart === null
            ? <label>Start time (IST)<input className={field} type="datetime-local" min={localInput(Date.now())} max={latest} required value={when} onChange={(event) => setWhen(event.target.value)} /></label>
            : <div className="space-y-1">
              <p className="font-semibold">Start time (IST)</p>
              <p>{formatTime(liveStart)}</p>
              <p className="godhuli-muted text-sm">The start time is fixed while your Adda is in progress.</p>
            </div>}
          {liveStart === null ? <div className="space-y-1">
            <label className="block">End time (IST)<input className={field} type="datetime-local" max={latest}
              min={Number.isFinite(scheduledTime) ? localInput(scheduledTime + 60_000) : undefined}
              required value={until} onChange={(event) => setUntil(event.target.value)} /></label>
            <button className={quiet} type="button" disabled={!Number.isFinite(scheduledTime) || scheduledTime + 2 * hour > Date.now() + 30 * day}
              onClick={() => setUntil(localInput(scheduledTime + 2 * hour))}>Use 2 hours</button>
          </div> : <div className="space-y-1">
            <p className="font-semibold">End time (IST)</p>
            <p>{formatTime(endsAt)}</p>
            <p className="godhuli-muted text-sm">Use Extend time on the Adda page to change this.</p>
          </div>}
          <label>Public venue or landmark<input className={field} value={meetingSpot} required maxLength={120} onChange={(event) => setMeetingSpot(event.target.value)} /></label>
          <label>Cost per person (₹)<input className={field} type="number" min="0" max="10000" required value={cost} onChange={(event) => setCost(event.target.value)} /></label>
          <label>Total spots, including you<input className={field} type="number" min="2" max="25" required value={capacity} onChange={(event) => setCapacity(event.target.value)} /></label>
        </div>
        <label className="block">What’s the plan?<textarea className={field} required rows={3} maxLength={600} value={content} onChange={(event) => setContent(event.target.value)} /></label>
        <label className="block text-sm"><input type="checkbox" checked={privateSpot} onChange={(event) => setPrivateSpot(event.target.checked)} /> Show the exact venue to approved guests</label>
        {privateSpot && <p className="text-sm text-slate-300">Keep exact addresses and phone numbers out of the public description.</p>}
        <div className="flex flex-wrap gap-4 text-sm">
          <label><input type="checkbox" checked={soloWelcome} onChange={(event) => setSoloWelcome(event.target.checked)} /> Solo welcome</label>
          <label><input type="checkbox" checked={beginnerFriendly} onChange={(event) => setBeginnerFriendly(event.target.checked)} /> Beginner-friendly</label>
        </div>
        <div className="godhuli-actions">
          <button className={primary} disabled={busy}>Preview Adda</button>
          <button className={quiet} type="button" onClick={onClose}>Close</button>
        </div>
        {!preview && error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </form>
      {preview && <GodhuliDialog title="Guest preview" onClose={() => { if (!busy) setPreview(false); }}>
        <div className="space-y-2">
          <p className="font-semibold">{activity} · {locality}</p>
          <p>Starts {formatTime(scheduledTime)}</p>
          <p>Ends {formatTime(endsAt)} · {duration}</p>
          <p>{Number(cost) === 0 ? "Free" : `₹${cost} per person`} · {capacity} total spots</p>
          <p className="godhuli-muted">{privateSpot ? "Meeting spot shared after approval" : meetingSpot}</p>
          <p className="whitespace-pre-wrap break-words">{content}</p>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <div className="godhuli-actions godhuli-dialog-actions">
            <button className={quiet} disabled={busy} onClick={() => setPreview(false)}>Back to edit</button>
            <button className={primary} disabled={busy} onClick={() => void publish()}>
              {busy ? "Saving…" : draft.mode === "edit" ? "Save changes" : "Publish Adda"}
            </button>
          </div>
        </div>
      </GodhuliDialog>}
    </section>
  );
}
