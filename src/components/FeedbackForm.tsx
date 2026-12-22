import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import { button, field, message, panel, primary } from "../lib/adda";

export function FeedbackForm({ onClose }: { onClose: () => void }) {
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const send = useMutation(api.superadmin.submitFeedback);
  return (
    <section className={panel} aria-labelledby="feedback-title">
      <h2 id="feedback-title" className="mb-3 text-xl font-semibold">Feedback</h2>
      <form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try { await send({ message: body, contact: contact || undefined }); toast.success("Feedback sent. Thank you!"); onClose(); }
        catch (error) { toast.error(message(error)); }
        finally { setBusy(false); }
      }}>
        <label className="block">What went wrong, or what would you improve?
          <textarea className={field} required maxLength={1500} rows={4} value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label className="block">Reply email (optional)<input className={field} type="email" maxLength={254} value={contact} onChange={(event) => setContact(event.target.value)} /></label>
        <div className="flex gap-2"><button className={primary} disabled={busy}>Send feedback</button><button className={button} type="button" onClick={onClose}>Close</button></div>
      </form>
    </section>
  );
}
