import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowRight, BarChart3, Trophy } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { message, primary, quiet } from "../lib/adda";

export function AddaPoll({ postId }: { postId: Id<"posts"> }) {
  const poll = useQuery(api.gathering.poll, { postId });
  const vote = useMutation(api.gathering.vote);
  const [busy, setBusy] = useState(false);
  if (!poll) return null;

  async function choose(choice: number) {
    setBusy(true);
    try { await vote({ postId, choice }); }
    catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }

  return <section className="godhuli-gathering-card" aria-label="Adda poll">
    <h2><BarChart3 size={17} aria-hidden="true" />What should we do first?</h2>
    <div className="godhuli-actions">
      {poll.options.map(({ label, votes }, index) => poll.canVote
        ? <button type="button" className={quiet} key={label} aria-pressed={poll.choice === index} disabled={busy}
          onClick={() => void choose(index)}>{label} · {votes}</button>
        : <p className="godhuli-muted" key={label}>{label} · {votes}</p>)}
    </div>
  </section>;
}

export function AddaRecap({ postId, onGames, onRepeat }: { postId: Id<"posts">; onGames: () => void; onRepeat: () => void }) {
  const recap = useQuery(api.gathering.recap, { postId });
  const answer = useMutation(api.gathering.answerRecap);
  const [busy, setBusy] = useState(false);
  if (!recap) return null;

  async function choose(wouldReturn: boolean) {
    setBusy(true);
    try { await answer({ postId, wouldReturn }); }
    catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }

  return <section className="godhuli-gathering-card" aria-labelledby="adda-recap">
    <h2 id="adda-recap">Adda recap</h2>
    {recap.attendance > 0 && <p className="godhuli-muted text-sm">{recap.attendance} {recap.attendance === 1 ? "guest checked in" : "guests checked in"}.</p>}
    {recap.responses !== null && <p className="godhuli-muted text-sm">{recap.wouldReturn} of {recap.responses} would go again.</p>}
    {recap.canRespond && <div className="space-y-2">
      <p>Would you go again?</p>
      <div className="godhuli-actions" role="group" aria-label="Would you go again?">
        <button type="button" className={quiet} aria-pressed={recap.choice === true} disabled={busy} onClick={() => void choose(true)}>I’m in</button>
        <button type="button" className={quiet} aria-pressed={recap.choice === false} disabled={busy} onClick={() => void choose(false)}>I’ll pass</button>
      </div>
    </div>}
    <div className="godhuli-actions">
      <button type="button" className={primary} onClick={onRepeat}>Plan the next one <ArrowRight size={16} aria-hidden="true" /></button>
      {recap.hasScores && <button type="button" className={quiet} onClick={onGames}><Trophy size={16} aria-hidden="true" />Scorebook</button>}
    </div>
  </section>;
}
