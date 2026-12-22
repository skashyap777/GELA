import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { button, field, message, panel, primary, quiet } from "../lib/adda";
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
    <section className={`${panel} space-y-4`}>
      <h2 className="text-xl font-semibold">Moderation and feedback</h2>
      {stats && <div className="space-y-1 text-sm text-slate-300">
        <p>Past seven days · {stats.held} of {stats.ended} ended Addas had confirmed attendance.</p>
        <p>{stats.requests} requests · {stats.approvals} approvals · {stats.confirmations} confirmed visits · {stats.returning} visits from returning guests.</p>
        {stats.truncated && <p>Showing results from the first 500 plans.</p>}
      </div>}
      <div className="space-y-2">
        <h3 className="font-semibold">Reports</h3>
        <div className="godhuli-segments" role="group" aria-label="Report status">
          {([["open", "Open"], ["in_review", "In review"], ["resolved", "Resolved"]] as const).map(([value, label]) =>
            <button key={value} aria-pressed={state === value} onClick={() => setState(value)}>{label}</button>)}
        </div>
        {queue?.reports.length === 0 && <p>No reports in this view.</p>}
        {queue?.reports.map((item) => <article className="space-y-2 border-b border-white/15 pb-3" key={item._id}>
          <p className="break-words">{item.targetKind ?? "Adda"} · {item.category} · {item.preview}</p>
          {item.details && <p className="break-words text-sm text-slate-300">{item.details}</p>}
          {item.outcome && <p className="godhuli-muted text-sm">{item.outcome}</p>}
          <div className="flex flex-wrap gap-2">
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
          <button className={primary} disabled={busy || (admin && !reason.trim())}>{hiding.label} and resolve</button>
        </form>
      </GodhuliDialog>}
      <div className="space-y-2">
        <h3 className="font-semibold">Feedback</h3>
        {queue?.feedback.length === 0 && <p>No unread feedback.</p>}
        {queue?.feedback.map((item) => <article className="space-y-2 border-b border-white/15 pb-3" key={item._id}>
          <p className="whitespace-pre-wrap break-words">{item.message}</p>
          {item.contact && <a className="text-sm underline" href={`mailto:${item.contact}`}>{item.contact}</a>}
          <p><button className={button} onClick={() => void review({ id: item._id, hide: false }).catch((error) => toast.error(message(error)))}>Mark reviewed</button></p>
        </article>)}
      </div>
    </section>
  );
}
