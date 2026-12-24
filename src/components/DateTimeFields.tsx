import { field } from "../lib/adda";

export function DateTimeFields({ label, value, min, max, onChange }: {
  label: string; value: string; min?: string; max?: string; onChange: (value: string) => void;
}) {
  const [date = "", time = ""] = value.split("T");
  const [minDate, minTime] = min?.split("T") ?? [];
  const [maxDate, maxTime] = max?.split("T") ?? [];
  return <fieldset className="godhuli-date-time">
    <legend>{label}</legend>
    <div className="godhuli-date-time-fields">
      <label>Date<input className={field} type="date" aria-label={`${label} date`} required value={date} min={minDate} max={maxDate}
        onChange={(event) => onChange(`${event.target.value}T${time}`)} /></label>
      <label>Time (IST)<input className={field} type="time" aria-label={`${label} time (IST)`} required value={time}
        min={date === minDate ? minTime : undefined} max={date === maxDate ? maxTime : undefined}
        onChange={(event) => onChange(`${date}T${event.target.value}`)} /></label>
    </div>
  </fieldset>;
}
