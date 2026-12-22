import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { button, field, message, quiet } from "../lib/adda";
import type { Id } from "../../convex/_generated/dataModel";
import { GodhuliDialog } from "./GodhuliDialog";

export function SuperAdminPanel({ now, admin = false, onOpenAdda, onOpenMember }: {
  now: number; admin?: boolean; onOpenAdda?: (id: Id<"posts">) => void; onOpenMember?: (id: Id<"users">) => void;
}) {
  const [state, setState] = useState<"open" | "in_review" | "resolved">("open");
  const queue = useQuery(api.superadmin.queue, { state });
  const stats = useQuery(api.leaderboard.engagement, { now });
  const review = useMutation(api.superadmin.review);
  const [hiding, setHiding] = useState<{ id: Id<"reports">; label: string } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="godhuli-staff">
      {admin ? <h2 className="godhuli-staff-heading">Moderation and feedback</h2> : <h1 className="godhuli-page-title">Moderation</h1>}
      {stats && <section className="godhuli-staff-section">
        <h2 className="godhuli-staff-heading">Past seven days</h2>
        <dl className="godhuli-staff-metrics">
          <div><dt>Addas with attendance</dt><dd>{stats.held} of {stats.ended}</dd></div>
          <div><dt>Requests</dt><dd>{stats.requests}</dd></div>
          <div><dt>Approvals</dt><dd>{stats.approvals}</dd></div>
          <div><dt>Confirmed visits</dt><dd>{stats.confirmations}</dd></div>
          <div><dt>Returning guests’ visits</dt><dd>{stats.returning}</dd></div>
        </dl>
        {stats.truncated && <p className="godhuli-muted text-sm">Showing results from the first 500 plans.</p>}
      </section>}
      <div className="godhuli-staff-section">
        <h2 className="godhuli-staff-heading">Reports</h2>
        <div className="godhuli-segments" role="group" aria-label="Report status">
          {([["open", "Open"], ["in_review", "In review"], ["resolved", "Resolved"]] as const).map(([value, label]) =>
            <button key={value} aria-pressed={state === value} onClick={() => setState(value)}>{label}</button>)}
        </div>
        {queue === undefined && <p role="status" className="godhuli-muted">Loading reports and feedback…</p>}
        {queue?.reports.length === 0 && <p className="godhuli-muted">No reports in this view.</p>}
        {queue?.reports.map((item) => <article className="godhuli-staff-entry" key={item._id}>
          <div className="godhuli-section-heading">
            <h3 className="godhuli-staff-heading break-words">{item.category}</h3>
            <span className="godhuli-staff-state">{item.reviewedAt ? "Resolved" : item.inReview ? "In review" : "Open"}</span>
          </div>
          <p className="break-words text-sm">{item.targetKind ?? "Adda"} · {item.preview}</p>
          {item.details && <p className="break-words text-sm text-slate-300">{item.details}</p>}
          {item.outcome && <p className="godhuli-muted text-sm">{item.outcome}</p>}
          {(!item.reviewedAt || onOpenAdda || (onOpenMember && item.targetUserId)) && <details className="godhuli-staff-menu">
            <summary className="godhuli-button godhuli-quiet">Report actions</summary>
            <div className="godhuli-actions godhuli-staff-actions">
              {onOpenAdda && <button className={quiet} onClick={() => onOpenAdda(item.postId)}>View Adda</button>}
              {onOpenMember && item.targetUserId && <button className={quiet} onClick={() => onOpenMember(item.targetUserId!)}>View member</button>}
              {!item.reviewedAt && <>
                {!item.inReview && <button className={button} onClick={() => void review({ id: item._id, hide: false, start: true })
                  .then(() => setState("in_review")).catch((error) => toast.error(message(error)))}>Start review</button>}
                <button className={quiet} onClick={() => void review({ id: item._id, hide: false }).catch((error) => toast.error(message(error)))}>Resolve without removal</button>
                {item.targetKind !== "profile" && <button className={button} onClick={() => {
                  setHiding({ id: item._id, label: item.targetKind === "comment" ? "Remove comment" : item.targetKind === "instagram" ? "Remove Instagram link" : "Hide Adda" });
                  setReason(""); setError("");
                }}>{item.targetKind === "comment" ? "Remove comment" : item.targetKind === "instagram" ? "Remove Instagram link" : "Hide Adda"}</button>}
              </>}
            </div>
          </details>}
        </article>)}
      </div>
      {hiding && <GodhuliDialog title={hiding.label} onClose={() => { if (!busy) setHiding(null); }}>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try { await review({ id: hiding.id, hide: true, reason: reason.trim() || undefined }); setHiding(null); toast.success("Report resolved."); }
          catch (failure) { setError(message(failure)); }
          finally { setBusy(false); }
        }}>
          <p className="godhuli-muted">This action resolves the report and removes the selected item if it’s still available.</p>
          {admin && <label>Reason<textarea className={field} required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <div className="godhuli-actions godhuli-staff-actions">
            <button type="button" className={quiet} disabled={busy} onClick={() => setHiding(null)}>Go back</button>
            <button className="godhuli-button godhuli-danger" disabled={busy || (admin && !reason.trim())}>{hiding.label} and resolve</button>
          </div>
        </form>
      </GodhuliDialog>}
      <div className="godhuli-staff-section">
        <h2 className="godhuli-staff-heading">Feedback</h2>
        {queue?.feedback.length === 0 && <p className="godhuli-muted">No unread feedback.</p>}
        {queue?.feedback.map((item) => <article className="godhuli-staff-entry" key={item._id}>
          <p className="whitespace-pre-wrap break-words">{item.message}</p>
          {item.contact && <a className="text-sm underline" href={`mailto:${item.contact}`}>{item.contact}</a>}
          <p><button className={button} onClick={() => void review({ id: item._id, hide: false }).catch((error) => toast.error(message(error)))}>Mark reviewed</button></p>
        </article>)}
      </div>
    </section>
  );
}
