import { useState } from "react";
import { ArrowRight, Bell, Check, Clock3, MapPin, Moon, Users } from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { availabilitySlots, availabilityWindow, flexibleSlot, localDay, localities } from "../../shared/adda";
import { field, message, primary, quiet } from "../lib/adda";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";

const choices = [
  { activity: "Chai", label: "Saah", example: "chai" },
  { activity: "Food", label: "Food", example: "momos" },
  { activity: "Walk", label: "Walk", example: "" },
  { activity: "Badminton", label: "Badminton", example: "badminton" },
  { activity: "Board games", label: "Games", example: "carrom" },
  { activity: "Other", label: "Something else", example: "" },
] as const;

type TonightPick = { locality: string; activity: string; slot: string; matchAlert?: boolean };
type HostPlan = { locality: string; activity: string; start: number; end: number; content: string; tonightSlot: string };
const minute = 60_000;

function nameOf(activity: string) {
  return choices.find((choice) => choice.activity === activity)?.label ?? activity;
}

function suggestedTime(slot: string, now: number) {
  const window = availabilityWindow(localDay(now), slot);
  if (!window) return null;
  const start = Math.max(window.start, Math.ceil((now + 15 * minute) / minute) * minute);
  return window.end - start >= 15 * minute ? { start, end: window.end } : null;
}

export function AvailabilityForm({ now, onHost, onOpen }: { now: number; onHost: (plan: HostPlan) => void; onOpen: (id: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const signal = useQuery(api.availability.tonight, { now });
  const clear = useMutation(api.availability.clear);
  const openSlots = availabilitySlots.filter(({ label }) => (availabilityWindow(localDay(now), label)?.end ?? 0) > now);
  const mine = signal?.mine;
  const mineOpen = mine && (mine.slot === flexibleSlot ? openSlots.length > 0 : openSlots.some(({ label }) => label === mine.slot));
  const matches = (signal?.interest ?? []).filter(({ slot }) => openSlots.some(({ label }) => label === slot));
  const published = matches.some(({ postId }) => postId);

  async function clearPick() {
    setClearing(true);
    try {
      await clear({});
      setEditing(false);
      toast.success("Tonight pick cleared.");
    } catch (error) { toast.error(message(error)); }
    finally { setClearing(false); }
  }

  function hostMatch(pick: TonightPick) {
    const time = suggestedTime(pick.slot, Date.now());
    if (!time) { toast.error("There’s too little time left in this window."); return; }
    onHost({
      locality: pick.locality, activity: pick.activity, ...time, tonightSlot: pick.slot,
      content: "Anyone up for " + pick.activity.toLowerCase() + " in " + pick.locality + "? Come join us for an evening Adda.",
    });
  }

  return <section className="godhuli-tonight-page godhuli-enter" aria-labelledby="availability-title">
    <header className="godhuli-tonight-heading">
      <div><h1 id="availability-title" className="godhuli-page-title">Tonight</h1>
        <p className="godhuli-muted">What are you up for this evening?</p></div>
      <Moon size={24} aria-hidden="true" />
    </header>
    {signal === undefined ? <p role="status" className="godhuli-muted text-sm">Loading Tonight…</p>
      : mine && !editing ? <section className="godhuli-tonight-pick godhuli-enter" aria-labelledby="tonight-pick">
        <p className="godhuli-tonight-caption"><Check size={15} aria-hidden="true" />Your pick</p>
        <h2 id="tonight-pick">{nameOf(mine.activity)} in {mine.locality}</h2>
        <p className="godhuli-muted text-sm">{mine.slot === flexibleSlot ? "Any open window" : `${mine.slot} IST`}{mine.matchAlert && " · Plan alert on"}</p>
        <p className="godhuli-muted text-sm">{!mineOpen ? "Your time window has ended."
          : published ? "A plan is ready to join." : matches.length ? "People are interested. Anyone in the match can host."
            : "A match appears when three people are up for the same plan."}</p>
        <div className="godhuli-actions">
          {openSlots.length > 0 && <button className={quiet} type="button" disabled={clearing} onClick={() => setEditing(true)}>Edit pick</button>}
          <button className={quiet} type="button" disabled={clearing} onClick={() => void clearPick()}>Clear pick</button>
        </div>
      </section>
      : openSlots.length ? <TonightEditor key={mine ? "edit" : localDay(now)} pick={mine} slots={openSlots}
        onSaved={() => setEditing(false)} onCancel={mine ? () => setEditing(false) : undefined} />
        : <p className="godhuli-muted text-sm">Tonight’s windows have ended. Come back tomorrow for a new pick.</p>}
    {matches.length > 0 && !editing && <section className="godhuli-tonight-matches" aria-labelledby="tonight-matches">
      <h2 id="tonight-matches">People are up for it</h2>
      {matches.map((item) => <article key={item.slot} className="godhuli-tonight-match">
        <Users size={20} aria-hidden="true" />
        <div><h3>{item.postId ? `${nameOf(item.activity)} Adda is ready` : `${item.count} up for ${nameOf(item.activity)}`}</h3>
          <p>{item.locality} · {item.slot} IST</p></div>
        {item.postId ? <button type="button" className={primary} onClick={() => onOpen(item.postId!)}>View Adda <ArrowRight size={16} aria-hidden="true" /></button>
          : suggestedTime(item.slot, now) && <button type="button" className={primary} onClick={() => hostMatch(item)}>Host this Adda</button>}
      </article>)}
    </section>}
  </section>;
}

function TonightEditor({ pick, slots, onSaved, onCancel }: {
  pick: TonightPick | null | undefined; slots: ReadonlyArray<(typeof availabilitySlots)[number]>;
  onSaved: () => void; onCancel?: () => void;
}) {
  const [activity, setActivity] = useState(pick?.activity ?? "Chai");
  const [locality, setLocality] = useState(pick?.locality ?? "");
  const [selectedSlot, setSlot] = useState(pick?.slot ?? "");
  const [matchAlert, setMatchAlert] = useState(pick?.matchAlert ?? false);
  const [busy, setBusy] = useState(false);
  const save = useMutation(api.availability.set);
  const slot = selectedSlot === flexibleSlot || slots.some(({ label }) => label === selectedSlot) ? selectedSlot : slots[0]?.label ?? "";

  return <form className="godhuli-tonight-editor" onSubmit={async (event) => {
    event.preventDefault();
    if (!slot || busy) return;
    setBusy(true);
    try {
      await save({ locality, activity, slot, matchAlert });
      onSaved();
      toast.success("Tonight pick saved.");
    } catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }}>
    <fieldset>
      <legend>Pick an activity</legend>
      <div className="godhuli-tonight-choices">
        {choices.map((choice) => <button type="button" key={choice.activity} aria-pressed={activity === choice.activity}
          disabled={busy} onClick={() => setActivity(choice.activity)}>
          <img src={journalPhotoUrl(addaPhoto({ activity: choice.activity, content: choice.example, location: "" }))}
            alt="" width={140} height={75} decoding="async" />
          <span>{choice.label}{activity === choice.activity && <Check size={15} aria-hidden="true" />}</span>
        </button>)}
      </div>
    </fieldset>
    <label>
      <span className="godhuli-tonight-label"><MapPin size={16} aria-hidden="true" />Area</span>
      <select className={field} required value={locality} onChange={(event) => setLocality(event.target.value)}>
        <option value="">Choose an area</option>{localities.map((value) => <option key={value}>{value}</option>)}
      </select>
    </label>
    <fieldset>
      <legend className="godhuli-tonight-label"><Clock3 size={16} aria-hidden="true" />Time window <small>IST</small></legend>
      <div className="godhuli-tonight-windows">
        {slots.map(({ label }) => <button type="button" key={label} disabled={busy} aria-pressed={slot === label}
          onClick={() => setSlot(label)}>{label}</button>)}
        <button type="button" aria-pressed={slot === flexibleSlot} disabled={busy || !slots.length}
          onClick={() => setSlot(flexibleSlot)}>I’m flexible</button>
      </div>
    </fieldset>
    <label className="godhuli-tonight-alert">
      <Bell size={17} aria-hidden="true" />
      <span><strong>Tell me when someone hosts it</strong><small>One alert with the Adda link when a plan goes live.</small></span>
      <input type="checkbox" checked={matchAlert} onChange={(event) => setMatchAlert(event.target.checked)} />
    </label>
    <div className="godhuli-actions">
      <button className={primary} disabled={busy || !slot}>{busy ? "Saving…" : pick ? "Save changes" : "Save my pick"}</button>
      {onCancel && <button className={quiet} type="button" disabled={busy} onClick={onCancel}>Cancel</button>}
    </div>
  </form>;
}
