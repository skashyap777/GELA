import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { activities, availabilitySlots, hour, localDay, localities } from "../../shared/adda";
import { button, field, message, panel, primary } from "../lib/adda";

export function AvailabilityForm({ now, onHost }: { now: number; onHost: (locality: string, activity: string, start: number, content: string) => void }) {
  const [locality, setLocality] = useState("");
  const [activity, setActivity] = useState("Chai");
  const openSlots = availabilitySlots.filter((item) => localDay(now) + (item.hour + 2) * hour > now);
  const [selectedSlot, setSlot] = useState<string>("");
  const slot = openSlots.some((item) => item.label === selectedSlot) ? selectedSlot : openSlots[0]?.label ?? "";
  const [busy, setBusy] = useState(false);
  const signal = useQuery(api.availability.tonight, { now, locality: locality || undefined, activity: locality ? activity : undefined });
  const save = useMutation(api.availability.set);
  const clear = useMutation(api.availability.clear);

  async function change(remove: boolean) {
    setBusy(true);
    try {
      if (remove) await clear({});
      else await save({ locality, activity, slot });
      toast.success(remove ? "Availability removed." : "Availability saved for tonight.");
    } catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }

  return (
    <section className={`${panel} godhuli-section-stack`} aria-labelledby="availability-title">
      <h1 id="availability-title" className="godhuli-page-title">Tonight</h1>
      <p className="text-sm text-slate-300">Pick an activity, area, and time. Others see a group count when enough people are interested.</p>
      {signal?.mine && <p className="text-sm text-cyan-200">Your signal: {signal.mine.activity} in {signal.mine.locality}, {signal.mine.slot} IST.</p>}
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void change(false); }}>
        <div className="grid gap-2 sm:grid-cols-3">
          <label>Locality<select className={field} required value={locality} onChange={(event) => setLocality(event.target.value)}>
            <option value="">Choose locality</option>{localities.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label>Activity<select className={field} value={activity} onChange={(event) => setActivity(event.target.value)}>
            {activities.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label>Time window (IST)<select className={field} value={slot} onChange={(event) => setSlot(event.target.value)}>
            {openSlots.map(({ label }) => <option key={label}>{label}</option>)}
          </select></label>
        </div>
        <div className="godhuli-actions">
          <button className={primary} disabled={busy || !slot}>Save availability</button>
          {signal?.mine && <button className={button} type="button" disabled={busy} onClick={() => void change(true)}>Clear</button>}
        </div>
      </form>
      {!slot && <p className="godhuli-muted text-sm">Tonight’s windows have ended.</p>}
      {signal?.interest.map((item) => {
        const startHour = item.slot === "5–7 pm" ? 17 : item.slot === "7–9 pm" ? 19 : 21;
        const start = Math.max(localDay(now) + startHour * hour, now + 15 * 60_000);
        const stillOpen = start < localDay(now) + (startHour + 2) * hour;
        return <div key={item.slot} className="flex flex-wrap items-center gap-2 text-sm">
          <span>{item.count} people are up for {item.activity.toLowerCase()} in {item.locality}, {item.slot} IST.</span>
          {stillOpen && <button className={button} onClick={() => onHost(item.locality, item.activity, start,
            `Anyone up for ${item.activity.toLowerCase()} in ${item.locality}? Come join us for an evening Adda.`)}>Host this Adda</button>}
        </div>;
      })}
    </section>
  );
}
