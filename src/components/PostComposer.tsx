import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { ChevronDown, Clock3 } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { activities, day, hour, localDay, localInput, localities, maxWeeklyOccurrences } from "../../shared/adda";
import { field, formatAddaSchedule, formatTime, message, nextOccurrence, primary, quiet } from "../lib/adda";
import type { Adda } from "../lib/adda";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";
import { GodhuliDialog } from "./GodhuliDialog";
import { DateTimeFields } from "./DateTimeFields";

export type Draft =
  | { mode: "edit"; adda: Adda }
  | { mode: "repeat"; adda: Adda }
  | { mode: "new"; locality?: string; activity?: string; start?: number; end?: number; content?: string; tonightSlot?: string;
      name?: string; pollOptions?: string[]; weeklyOccurrences?: number; beginnerFriendly?: boolean };

const saahIdea = { label: "Saah", name: "Saah & Street Photos", activity: "Chai",
  prompt: "Dudh saah and a short photo walk. Phone cameras and solo guests are welcome. Chai is optional and pay-your-own." };
const templates: { label: string; name?: string; activity: string; prompt: string }[] = [
  saahIdea,
  { label: "Coffee", activity: "Food", prompt: "Coffee and a catch-up." },
  { label: "Pizza", activity: "Food", prompt: "Pizza night. Let's split a few pies." },
  { label: "Burgers", activity: "Food", prompt: "Burgers and conversation." },
  { label: "Momos", name: "Evening Momo Crawl", activity: "Food", prompt: "Compare two momo stops and pick a favourite." },
  { label: "Walk", activity: "Walk", prompt: "A relaxed evening walk. All paces welcome." },
  { label: "Badminton", activity: "Badminton", prompt: "Casual badminton. Bring a racket if you have one." },
  { label: "Carrom", name: "Carrom After Class", activity: "Board games", prompt: "A few rounds of carrom. New players welcome." },
];

export function saahPhotoStarter(now: number): Draft {
  const today = localDay(now);
  const weekday = new Date(today + 5.5 * hour).getUTCDay();
  const saturdayAtFive = today + ((6 - weekday + 7) % 7) * day + 17 * hour;
  const start = saturdayAtFive > now + 60_000 ? saturdayAtFive : saturdayAtFive + 7 * day;
  return { mode: "new", name: saahIdea.name, activity: saahIdea.activity, content: saahIdea.prompt,
    locality: "Uzan Bazaar", start, end: start + hour, weeklyOccurrences: 3, beginnerFriendly: true,
    pollOptions: ["Saah first", "Photo walk first"] };
}

const durations = [["60", "1 hr"], ["120", "2 hrs"], ["180", "3 hrs"], ["custom", "Custom"]] as const;
type Duration = (typeof durations)[number][0];
type StoredDraft = { activity?: string; locality?: string; content?: string; privateSpot?: boolean; cost?: string;
  capacity?: string; soloWelcome?: boolean; beginnerFriendly?: boolean; when?: string; until?: string; duration?: Duration;
  name?: string; pollOptions?: string[]; weeklyOccurrences?: number; paymentDetails?: string };

function parseLocalTime(value: string) {
  return Date.parse(value + ":00+05:30");
}

export function PostComposer({ draft, userId, onSaved }: { draft: Draft; userId: string; onSaved: (id: string) => void }) {
  const source = draft.mode === "new" ? null : draft.adda;
  const starter = draft.mode === "new" ? draft : undefined;
  const tonightSlot = draft.mode === "new" ? draft.tonightSlot : undefined;
  const scheduleLocked = draft.mode === "edit" && draft.adda.matchedTonight;
  const key = `godhuli-draft:${userId}:${draft.mode}:${source?._id ?? (draft.mode === "new" ? draft.start ?? "" : "")}`
    + (draft.mode === "new" && draft.end !== undefined ? `:${draft.end}:${draft.locality}:${draft.activity}` : "");
  const [stored] = useState<StoredDraft>(() => {
    try { return JSON.parse(sessionStorage.getItem(key) ?? "{}") ?? {}; }
    catch { return {}; }
  });
  const [activity, setActivity] = useState(stored.activity ?? source?.activity ?? (draft.mode === "new" ? draft.activity : undefined) ?? "Chai");
  const [locality, setLocality] = useState(stored.locality ?? source?.location ?? (draft.mode === "new" ? draft.locality : undefined) ?? "");
  const [content, setContent] = useState(stored.content ?? source?.content ?? (draft.mode === "new" ? draft.content : undefined) ?? "");
  const [name, setName] = useState(stored.name ?? source?.title ?? starter?.name ?? "");
  const [pollOptions, setPollOptions] = useState(stored.pollOptions ?? source?.pollOptions ?? starter?.pollOptions ?? ["", ""]);
  const [weeklyOccurrences, setWeeklyOccurrences] = useState(stored.weeklyOccurrences ?? starter?.weeklyOccurrences ?? 1);
  const [meetingSpot, setMeetingSpot] = useState(draft.mode === "edit" ? source?.meetingSpot ?? "" : "");
  const [privateSpot, setPrivateSpot] = useState(stored.privateSpot ?? source?.privateSpot ?? true);
  const [cost, setCost] = useState(stored.cost ?? String(source?.cost ?? 0));
  const [paymentDetails, setPaymentDetails] = useState(stored.paymentDetails ?? source?.paymentDetails ?? "");
  const [capacity, setCapacity] = useState(stored.capacity ?? String(source?.maxParticipants ?? 6));
  const [soloWelcome, setSoloWelcome] = useState(stored.soloWelcome ?? source?.soloWelcome ?? true);
  const [beginnerFriendly, setBeginnerFriendly] = useState(stored.beginnerFriendly ?? source?.beginnerFriendly ?? starter?.beginnerFriendly ?? false);
  const [when, setWhen] = useState(() => {
    const start = draft.mode === "repeat" ? nextOccurrence(draft.adda.scheduledTime, Date.now())
      : draft.mode === "edit" ? draft.adda.scheduledTime
        : draft.start;
    return stored.when ?? (start ? localInput(start) : "");
  });
  const [until, setUntil] = useState(() => {
    if (stored.until !== undefined) return stored.until;
    if (draft.mode === "new" && draft.end !== undefined) return localInput(draft.end);
    if (draft.mode === "edit" && draft.adda.scheduledTime !== null) return localInput(draft.adda.endsAt);
    if (draft.mode === "repeat" && Number.isFinite(parseLocalTime(when)) && draft.adda.scheduledTime !== null) {
      return localInput(parseLocalTime(when) + draft.adda.endsAt - draft.adda.scheduledTime);
    }
    return "";
  });
  const [durationChoice, setDurationChoice] = useState<Duration>(() => {
    const restored = durations.find(([value]) => value === stored.duration);
    if (restored) return restored[0];
    if (until) {
      const minutes = (parseLocalTime(until) - parseLocalTime(when)) / 60_000;
      return durations.find(([value]) => Number(value) === minutes)?.[0] ?? "custom";
    }
    return "120";
  });
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const create = useMutation(api.posts.createPost);
  const edit = useMutation(api.posts.edit);

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify({ activity, locality, content, privateSpot, cost, capacity, soloWelcome, beginnerFriendly,
      when, until, duration: durationChoice, name, pollOptions, weeklyOccurrences, paymentDetails })); }
    catch { /* The form stays usable when browser storage is disabled. */ }
  }, [key, activity, locality, content, privateSpot, cost, capacity, soloWelcome, beginnerFriendly, when, until, durationChoice, name, pollOptions, weeklyOccurrences, paymentDetails]);

  const originalStart = draft.mode === "edit" ? draft.adda.scheduledTime : null;
  const fixedStart = draft.mode === "edit" && (scheduleLocked || draft.adda.inProgress) ? originalStart : null;
  const scheduledTime = fixedStart ?? parseLocalTime(when);
  const endsAt = fixedStart !== null && source ? source.endsAt
    : durationChoice === "custom" ? parseLocalTime(until) : scheduledTime + Number(durationChoice) * 60_000;
  const occurrences = draft.mode === "edit" || tonightSlot ? 1 : weeklyOccurrences;
  const paid = Number(cost) > 0;
  const now = Date.now();
  const earliest = localInput(Math.floor(now / 60_000) * 60_000 + 60_000);
  const latest = localInput(now + 30 * day);
  const hasSchedule = Number.isFinite(scheduledTime) && Number.isFinite(endsAt) && endsAt > scheduledTime;
  const schedule = hasSchedule ? formatAddaSchedule({ scheduledTime, endsAt, status: "open" }) : null;
  const photo = journalPhotoUrl(addaPhoto({ activity, content, location: locality }));
  const canInsertIdea = !content.trim() || templates.some((template) => template.prompt === content);
  const title = draft.mode === "edit" ? "Edit Adda" : draft.mode === "repeat" ? "Host again" : "Host an Adda";

  function chooseDuration(value: Duration) {
    if (value === "custom" && !until && Number.isFinite(endsAt)) setUntil(localInput(endsAt));
    setDurationChoice(value);
    setError("");
  }
  async function publish() {
    setBusy(true);
    setError("");
    const input = { activity, location: locality, title: name, pollOptions, content, meetingSpot, privateSpot, cost: Number(cost),
      paymentDetails: paid ? paymentDetails : undefined,
      maxParticipants: Number(capacity), scheduledTime, endsAt, soloWelcome, beginnerFriendly };
    try {
      const id = draft.mode === "edit" ? draft.adda._id
        : await create({ ...input, weeklyOccurrences: occurrences, tonightSlot,
          repeatOf: draft.mode === "repeat" ? draft.adda._id : undefined });
      if (draft.mode === "edit") await edit({ id: draft.adda._id, ...input });
      try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
      onSaved(id);
      toast.success(draft.mode === "edit" ? "Adda updated." : occurrences > 1 ? `${occurrences} weekly Addas published.` : "Adda published.");
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }

  return (
    <section className="godhuli-composer" aria-labelledby="composer-title">
      <header className="godhuli-composer-heading">
        <div>
          <h1 id="composer-title" className="godhuli-page-title">{title}</h1>
          {draft.mode === "repeat" && <p className="godhuli-muted text-sm">Set a new time and spot. The game scorebook carries over.</p>}
        </div>
        <img src={photo} alt="" width={56} height={56} decoding="async" />
      </header>
      <form className="godhuli-composer-form" onSubmit={(event) => {
        event.preventDefault();
        if (!hasSchedule) {
          setError("Choose an end time after the start.");
          return;
        }
        if (fixedStart === null && endsAt + (occurrences - 1) * 7 * day > Date.now() + 30 * day) {
          setError("Every date needs to end within the next 30 days. Choose an earlier start or fewer weeks.");
          return;
        }
        if (pollOptions.some((option) => option.trim()) && (!pollOptions[0]?.trim() || !pollOptions[1]?.trim() ||
            pollOptions[0].trim().toLowerCase() === pollOptions[1].trim().toLowerCase())) {
          setError("Enter two different poll choices.");
          return;
        }
        if (paid && !paymentDetails.trim()) {
          setError("Explain what the price covers and how guests pay.");
          return;
        }
        if (privateSpot && meetingSpot.trim() && [name, content, ...(paid ? [paymentDetails] : []), ...pollOptions].some((text) =>
          text.toLowerCase().includes(meetingSpot.trim().toLowerCase()))) {
          setError("Remove the private meeting spot from public text, including the payment details.");
          return;
        }
        setError("");
        setPreview(true);
      }}>
        <fieldset className="godhuli-composer-section">
          <legend>The plan</legend>
          <label>Adda name <span className="godhuli-muted">(optional)</span><input className={field} maxLength={64}
            placeholder="e.g. Carrom After Class" value={name} onChange={(event) => setName(event.target.value)} /></label>
          <div className="godhuli-composer-pair">
            <label>Activity<select className={field} value={activity} disabled={!!tonightSlot || scheduleLocked} onChange={(event) => setActivity(event.target.value)}>
              {activities.map((item) => <option key={item}>{item}</option>)}
            </select></label>
            <label>Locality<select className={field} required value={locality} disabled={!!tonightSlot || scheduleLocked} onChange={(event) => setLocality(event.target.value)}>
              <option value="">Choose an area</option>{localities.map((item) => <option key={item}>{item}</option>)}
            </select></label>
          </div>
          <label>Description<textarea className={field} required rows={2} maxLength={600} placeholder="What are you getting together for?" value={content} onChange={(event) => setContent(event.target.value)} /></label>
          {draft.mode === "new" && !tonightSlot && canInsertIdea && <details className="godhuli-composer-disclosure">
            <summary>Adda ideas <ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="godhuli-composer-ideas">
              {templates.map(({ label, name: templateName, activity: templateActivity, prompt }) => (
                <button type="button" className={quiet} key={label} aria-pressed={content === prompt} onClick={() => {
                  setActivity(templateActivity);
                  setContent(prompt);
                  if (!name.trim() || templates.some((template) => template.name === name)) setName(templateName ?? "");
                }}>{label}</button>
              ))}
            </div>
          </details>}
          <details className="godhuli-composer-disclosure">
            <summary>Quick poll (optional) <ChevronDown size={16} aria-hidden="true" /></summary>
            <p className="godhuli-muted text-sm">Ask approved guests what they’d like to do first.</p>
            <div className="godhuli-composer-pair">
              {[0, 1].map((index) => <label key={index}>Choice {index + 1}<input className={field} maxLength={36}
                value={pollOptions[index] ?? ""} onChange={(event) => setPollOptions((options) =>
                  [0, 1].map((slot) => slot === index ? event.target.value : options[slot] ?? ""))} /></label>)}
            </div>
          </details>
        </fieldset>
        <fieldset className="godhuli-composer-section">
          <legend>When <span>IST</span></legend>
          {fixedStart === null ? <>
            {tonightSlot && <p className="godhuli-muted text-sm">Keep this Adda in the {tonightSlot} Tonight window.</p>}
            <DateTimeFields label="Starts" min={earliest} max={latest} value={when}
              onChange={(value) => { setWhen(value); setError(""); }} />
            <div className="godhuli-composer-durations" role="group" aria-label="How long">
              {durations.map(([value, label]) => <button key={value} type="button" aria-pressed={durationChoice === value}
                onClick={() => chooseDuration(value)}>{label}</button>)}
            </div>
            {durationChoice === "custom" && <DateTimeFields label="Ends" max={latest}
              min={Number.isFinite(scheduledTime) ? localInput(scheduledTime + 60_000) : earliest}
              value={until} onChange={(value) => { setUntil(value); setError(""); }} />}
            {schedule && <p className="godhuli-composer-time" aria-live="polite"><Clock3 size={15} aria-hidden="true" />{schedule}</p>}
          </> : <>
            <p className="godhuli-composer-time"><Clock3 size={15} aria-hidden="true" />{schedule}</p>
            <p className="godhuli-muted text-sm">{scheduleLocked ? "The matched Tonight schedule stays fixed. You can extend it once it starts."
              : "Your Adda is underway. Use Extend time on the Adda page to change when it ends."}</p>
          </>}
          {draft.mode !== "edit" && !tonightSlot && <label>Repeat<select className={field} value={occurrences}
            onChange={(event) => setWeeklyOccurrences(Number(event.target.value))}>
            <option value={1}>Just once</option>
            {Array.from({ length: maxWeeklyOccurrences - 1 }, (_, index) => index + 2).map((count) =>
              <option key={count} value={count}>Every week, {count} dates</option>)}
          </select></label>}
        </fieldset>
        <fieldset className="godhuli-composer-section">
          <legend>Meeting spot & guests</legend>
          <label>Venue or landmark<input className={field} value={meetingSpot} required maxLength={120}
            placeholder="Where should guests meet?" onChange={(event) => setMeetingSpot(event.target.value)} /></label>
          <label className="godhuli-composer-check"><input type="checkbox" checked={privateSpot} onChange={(event) => setPrivateSpot(event.target.checked)} /> Share the exact spot with approved guests only</label>
          {privateSpot && <p className="godhuli-muted text-xs">Keep the exact spot and phone numbers out of the public description.</p>}
          <div className="godhuli-composer-pair">
            <label>Group size<input className={field} type="number" min="2" max="25" required value={capacity} onChange={(event) => setCapacity(event.target.value)} />
              <span className="godhuli-muted text-xs">Includes you</span></label>
            <label>Cost per person (₹)<input className={field} type="number" min="0" max="10000" required value={cost} onChange={(event) => setCost(event.target.value)} />
              <span className="godhuli-muted text-xs">₹0 means free</span></label>
          </div>
          {paid && <label>What does the price cover and how do guests pay?
            <input className={field} value={paymentDetails} required maxLength={160} onChange={(event) => setPaymentDetails(event.target.value)}
              placeholder="For example, pay for your own food at the venue" />
          </label>}
          <details className="godhuli-composer-disclosure">
            <summary>Guest preferences <ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="godhuli-composer-checks">
              <label className="godhuli-composer-check"><input type="checkbox" checked={soloWelcome} onChange={(event) => setSoloWelcome(event.target.checked)} /> Welcome solo guests</label>
              <label className="godhuli-composer-check"><input type="checkbox" checked={beginnerFriendly} onChange={(event) => setBeginnerFriendly(event.target.checked)} /> Welcome first-timers</label>
            </div>
          </details>
        </fieldset>
        <div className="godhuli-composer-submit">
          {!preview && error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button className={primary} disabled={busy}>Preview Adda</button>
        </div>
      </form>
      {preview && <GodhuliDialog title="Guest preview" onClose={() => { if (!busy) setPreview(false); }}>
        <div className="space-y-2">
          <img className="godhuli-composer-preview-photo" src={photo} alt="" />
          <p className="font-semibold">{name.trim() || `${activity} · ${locality}`}</p>
          {name.trim() && <p className="godhuli-muted text-sm">{activity} · {locality}</p>}
          <p>{schedule}</p>
          {occurrences > 1 && <ul className="godhuli-series-dates" aria-label="Additional weekly dates">
            {Array.from({ length: occurrences - 1 }, (_, index) => scheduledTime + (index + 1) * 7 * day).map((time) =>
              <li key={time}>{formatTime(time)}</li>)}
          </ul>}
          <p>{paid ? `₹${cost} per person` : "Free"} · {capacity} total spots</p>
          {paid && <p className="godhuli-muted text-sm">{paymentDetails.trim()}</p>}
          <p className="godhuli-muted">{privateSpot ? "Meeting spot shared after approval" : meetingSpot}</p>
          <p className="whitespace-pre-wrap break-words">{content}</p>
          {(soloWelcome || beginnerFriendly) && <p className="godhuli-muted text-sm">
            {soloWelcome && beginnerFriendly ? "Solo guests and first-timers are welcome."
              : soloWelcome ? "Solo guests are welcome." : "First-timers are welcome."}
          </p>}
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <div className="godhuli-actions godhuli-dialog-actions">
            <button className={quiet} disabled={busy} onClick={() => setPreview(false)}>Back to edit</button>
            <button className={primary} disabled={busy} onClick={() => void publish()}>
              {busy ? "Saving…" : draft.mode === "edit" ? "Save changes" : occurrences > 1 ? `Publish ${occurrences} Addas` : "Publish Adda"}
            </button>
          </div>
        </div>
      </GodhuliDialog>}
    </section>
  );
}
