import { useState } from "react";
import { Gamepad2, Trophy } from "lucide-react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { button, field, formatTime, message, primary, quiet } from "../lib/adda";
import type { Adda, Member } from "../lib/adda";
import { Avatar } from "./AvatarSelector";
import { GodhuliDialog } from "./GodhuliDialog";

type Scorebook = NonNullable<FunctionReturnType<typeof api.gameResults.forAdda>>;
type Round = Scorebook["rounds"][number];
const gameIdeas = ["UNO", "Cards", "Badminton", "Cricket", "PUBG", "Carrom"];

export function GameScorebook({ post, user, onOpen }: { post: Adda; user: Member; onOpen: (id: string) => void }) {
  const scorebook = useQuery(api.gameResults.forAdda, { postId: post._id, ended: post.status === "completed" });
  const history = usePaginatedQuery(api.gameResults.history, { postId: post._id }, { initialNumItems: 8 });
  const [editor, setEditor] = useState<Round | "new" | null>(null);
  const [removing, setRemoving] = useState<Round | null>(null);
  const remove = useMutation(api.gameResults.remove);
  const needsUnlock = user.isAdmin && user.adminMfaConfigured && (user.adminVerifiedUntil ?? 0) <= Date.now();
  const canEdit = !!scorebook?.canManage && !needsUnlock;
  if (scorebook === null) return null;

  return <section className="godhuli-scorebook space-y-3" aria-labelledby="game-scorebook-title">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="godhuli-scorebook-mark"><Gamepad2 size={20} aria-hidden="true" /></span>
        <h2 id="game-scorebook-title" className="text-xl font-bold">Game scorebook</h2>
      </div>
      {canEdit && <button className={primary} onClick={() => setEditor("new")}>Record result</button>}
    </div>
    {needsUnlock && scorebook?.canManage && <p className="godhuli-muted text-sm">Unlock Admin to manage results.</p>}
    {scorebook === undefined && <p className="godhuli-muted text-sm" role="status">Loading results…</p>}
    {!!scorebook?.rounds.length && <div className="space-y-2">
      <h3 className="font-semibold">This Adda</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {scorebook.rounds.map((round) => <li key={round.id}>
          <RoundCard round={round} />
          {canEdit && <div className="godhuli-actions">
            <button className={quiet} onClick={() => setEditor(round)}>Edit result</button>
            <button className={quiet} onClick={() => setRemoving(round)}>Remove result</button>
          </div>}
        </li>)}
      </ul>
    </div>}
    {!!history.results.length && <div className="space-y-2">
      <h3 className="font-semibold">Series history</h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {history.results.map((round) => <li key={round.id}>
          <RoundCard round={round} />
          <button className={quiet} onClick={() => onOpen(round.postId)}>View meetup</button>
        </li>)}
      </ul>
    </div>}
    {history.status === "CanLoadMore" && <button className={button} onClick={() => history.loadMore(8)}>Load more results</button>}
    {history.status === "LoadingMore" && <p role="status">Loading more results…</p>}
    {scorebook && !scorebook.rounds.length && !history.results.length && history.status === "Exhausted" &&
      <p className="godhuli-muted text-sm">{post.status === "completed" ? "No results recorded yet." : "Results can be added after the Adda ends."}</p>}
    {editor && scorebook && <RoundEditor postId={post._id} round={editor === "new" ? undefined : editor}
      players={scorebook.players} onClose={() => setEditor(null)} />}
    {removing && <GodhuliDialog title="Remove this result?" onClose={() => setRemoving(null)}>
      <p className="godhuli-muted">The {removing.game} result will be removed from this series.</p>
      <div className="godhuli-actions godhuli-dialog-actions">
        <button className={quiet} onClick={() => setRemoving(null)}>Keep result</button>
        <button className="godhuli-button godhuli-danger" onClick={async () => {
          setRemoving(null);
          try { await remove({ id: removing.id }); toast.success("Result removed."); } catch (error) { toast.error(message(error)); }
        }}>Remove result</button>
      </div>
    </GodhuliDialog>}
  </section>;
}

function RoundCard({ round }: { round: Round }) {
  return <div className="godhuli-game-round space-y-2">
    <div className="flex flex-wrap justify-between gap-1">
      <p className="break-all font-bold">{round.game}</p>
      <time className="godhuli-muted text-xs" dateTime={new Date(round.playedAt).toISOString()}>{formatTime(round.playedAt)}</time>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Trophy size={17} className="godhuli-trophy" aria-hidden="true" />
      {round.draw ? <span className="text-sm font-semibold">Draw</span>
        : round.winners.length ? round.winners.map((player) => <span className="godhuli-winner" key={player.id}>
          <Avatar id={player.avatar} name={player.displayName} className="size-6 text-xs" />
          <span className="min-w-0 break-words">{player.displayName}</span>
        </span>) : <span className="godhuli-muted text-sm">Winner unavailable</span>}
    </div>
    {round.score && <p className="godhuli-muted break-words text-sm">Score · {round.score}</p>}
  </div>;
}

function RoundEditor({ postId, round, players, onClose }: {
  postId: Id<"posts">; round?: Round; players: Scorebook["players"]; onClose: () => void;
}) {
  const save = useMutation(api.gameResults.save);
  const [game, setGame] = useState(round?.game ?? "");
  const [score, setScore] = useState(round?.score ?? "");
  const [draw, setDraw] = useState(round?.draw ?? false);
  const [winners, setWinners] = useState<Id<"users">[]>(round?.winners.map((player) => player.id) ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return <GodhuliDialog title={round ? "Edit game result" : "Record game result"} onClose={() => { if (!busy) onClose(); }}>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      setError("");
      try {
        await save({ postId, resultId: round?.id, game, score, draw, winnerIds: draw ? [] : winners });
        onClose();
        toast.success("Result saved.");
      } catch (failure) { setError(message(failure)); }
      finally { setBusy(false); }
    }}>
      <label className="block">Game
        <input className={field} placeholder="Type any game" required maxLength={48} value={game} onChange={(event) => setGame(event.target.value)} />
      </label>
      <div className="godhuli-actions godhuli-templates" role="group" aria-label="Game suggestions">
        {gameIdeas.map((idea) => <button className={button} type="button" key={idea} aria-pressed={game === idea}
          onClick={() => setGame(idea)}>{idea}</button>)}
      </div>
      <label className="block">Score (optional)
        <input className={field} placeholder="21–18, 21–15" maxLength={64} value={score} onChange={(event) => setScore(event.target.value)} />
      </label>
      <label className="block"><input type="checkbox" checked={draw} onChange={(event) => setDraw(event.target.checked)} /> The game ended in a draw</label>
      {!draw && <fieldset className="space-y-1">
        <legend className="font-semibold">Who won?</legend>
        <p className="godhuli-muted text-sm">Select one winner or everyone on the winning team.</p>
        <div className="grid gap-1 sm:grid-cols-2">
          {players.map((player) => <label className="godhuli-player" key={player.id}>
            <input type="checkbox" checked={winners.includes(player.id)} onChange={(event) => {
              const checked = event.target.checked;
              setWinners((selected) => checked ? [...selected, player.id] : selected.filter((id) => id !== player.id));
            }} />
            <Avatar id={player.avatar} name={player.displayName} className="size-7 text-xs" />
            <span className="min-w-0 break-words">{player.displayName}</span>
          </label>)}
        </div>
      </fieldset>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button className={primary} disabled={busy || (!draw && !winners.length)}>{busy ? "Saving…" : "Save result"}</button>
    </form>
  </GodhuliDialog>;
}
