import { useEffect, useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { toast } from "sonner";
import { ChevronRight, Plus } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { button, field, formatTime, message, panel, primary, quiet } from "../lib/adda";
import { Avatar } from "./AvatarSelector";
import type { Member } from "../lib/adda";
import { GodhuliDialog } from "./GodhuliDialog";
import { SuperAdminPanel } from "./SuperAdminPanel";

const tabs = ["Members", "Addas", "Reports & Feedback", "Activity Log"] as const;
type Tab = (typeof tabs)[number];
type Target =
  | { type: "member"; id: Id<"users">; label: string; operation: "suspend" | "reinstate" | "delete" }
  | { type: "adda"; id: Id<"posts">; label: string; operation: "hide" | "restore" | "delete" };
type MemberSelection = { id: Id<"users">; access: Id<"adminEvents"> };
type AddaStatus = "open" | "completed" | "cancelled" | "removed";
const date = (time: number) => new Date(time).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export function AdminPanel({ user, now, onCreateAdda, onStartSeries, onViewAdda }: {
  user: Member; now: number; onCreateAdda: () => void; onStartSeries: () => void; onViewAdda: (id: string) => void;
}) {
  const unlock = useMutation(api.admin.unlock);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user.adminMfaConfigured && (user.adminVerifiedUntil ?? 0) <= now) return (
    <form className={`${panel} mx-auto max-w-md space-y-3`} onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      try { setError((await unlock({ otp })).error ?? ""); setOtp(""); }
      catch (failure) { setError(message(failure)); }
      finally { setBusy(false); }
    }}>
      <h1 className="godhuli-page-title">Unlock Admin</h1>
      <label className="block">Authenticator code<input className={field} value={otp} onChange={(event) => setOtp(event.target.value)}
        inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} pattern="[0-9]{6}" required /></label>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <button className={primary} disabled={busy}>Unlock</button>
    </form>
  );
  return <>
    {!user.adminMfaConfigured && <p className={`${panel} text-sm`}>Configure the admin authenticator on this deployment to protect panel access and enable permanent removal.</p>}
    <AdminWorkspace now={now} onCreateAdda={onCreateAdda} onStartSeries={onStartSeries} onViewAdda={onViewAdda} />
  </>;
}

function AdminWorkspace({ now, onCreateAdda, onStartSeries, onViewAdda }: {
  now: number; onCreateAdda: () => void; onStartSeries: () => void; onViewAdda: (id: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("Members");
  const [memberSearch, setMemberSearch] = useState("");
  const [addaSearch, setAddaSearch] = useState("");
  const [status, setStatus] = useState<AddaStatus | "">("");
  const [member, setMember] = useState<MemberSelection | null>(null);
  const [adda, setAdda] = useState<Id<"posts"> | null>(null);
  const [target, setTarget] = useState<Target | null>(null);

  const members = usePaginatedQuery(api.admin.members, tab === "Members" ? { text: memberSearch } : "skip", { initialNumItems: 20 });
  const addas = usePaginatedQuery(api.admin.addas, tab === "Addas" ? { text: addaSearch, status: status || undefined } : "skip", { initialNumItems: 20 });
  const events = usePaginatedQuery(api.admin.events, tab === "Activity Log" ? {} : "skip", { initialNumItems: 20 });
  const memberDetail = useQuery(api.admin.member, member && !target && !adda ? member : "skip");
  const addaDetail = useQuery(api.admin.adda, adda && !target ? { id: adda } : "skip");
  const openMember = useMutation(api.admin.openMember);
  const firstWeek = useQuery(api.gathering.firstWeekAttendance, tab === "Members" ? {} : "skip");
  useEffect(() => {
    if (tab === "Addas" && status && addas.status === "CanLoadMore" && !addas.results.length) addas.loadMore(20);
  }, [addas, tab, status]);

  function showAdda(id: Id<"posts">) { setAdda(id); }
  function showMember(id: Id<"users">) {
    void openMember({ id }).then((access) => setMember({ id, access })).catch((error) => toast.error(message(error)));
  }

  return (
    <section className="godhuli-enter godhuli-staff" aria-labelledby="admin-title">
      <h1 id="admin-title" className="godhuli-page-title">Admin</h1>
      <div role="group" aria-label="Admin sections" className="godhuli-segments godhuli-staff-tabs">
        {tabs.map((item) => <button key={item} aria-pressed={item === tab} onClick={() => setTab(item)}>{item}</button>)}
      </div>

      {tab === "Members" && <>
        {firstWeek && <section className="godhuli-gathering-card" aria-labelledby="first-week-attendance">
          <h2 id="first-week-attendance">First-week attendance</h2>
          <p><strong>{firstWeek.attended} of {firstWeek.members}</strong> new members confirmed an Adda within seven days.</p>
          <p className="godhuli-muted text-sm">Signups from 35 to 7 days ago.{firstWeek.limited && " Showing the first 500 accounts in this period."}</p>
        </section>}
        <div className="godhuli-staff-section">
          <div>
            <label className="block">Find a member by display name
              <input className={field} type="search" maxLength={48} value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} />
            </label>
          </div>
          <ul className="godhuli-staff-list">
            {members.results.map((person) => <li key={person.id}>
              <button type="button" className="godhuli-staff-row" onClick={() => showMember(person.id)}>
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar id={person.avatar} name={person.displayName} className="size-9 text-xs" />
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">{person.displayName}</span>
                    <span className="godhuli-staff-state">{person.deleting ? "Deleting" : person.suspended ? "Suspended" : "Active"}</span>
                  </span>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </li>)}
          </ul>
          <ListState status={members.status} count={members.results.length} load={() => members.loadMore(20)} empty="No members found." />
        </div>
        <MemberInvites />
      </>}

      {tab === "Addas" && <div className="godhuli-staff-section">
        <div className="godhuli-section-heading">
          <h2 className="godhuli-staff-heading">Manage Addas</h2>
          <button className={primary} onClick={onCreateAdda}><Plus size={16} aria-hidden="true" />Publish as Godhuli Team</button>
        </div>
        <section className="godhuli-gathering-card" aria-label="Weekly starter">
          <h2>Saah &amp; Street Photos</h2>
          <p className="godhuli-muted text-sm">A three-Saturday starter in Uzan Bazaar at 5 pm IST. Confirm the meeting spot before publishing.</p>
          <div className="godhuli-actions"><button className={quiet} type="button" onClick={onStartSeries}>Open weekly draft</button></div>
        </section>
        <div className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
          <label className="min-w-0">Find an Adda by description
            <input className={field} type="search" maxLength={120} value={addaSearch} onChange={(event) => setAddaSearch(event.target.value)} />
          </label>
          <label>Status
            <select className={field} value={status} onChange={(event) => setStatus(event.target.value as AddaStatus | "")}>
              <option value="">All</option><option value="open">Open</option><option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option><option value="removed">Hidden</option>
            </select>
          </label>
        </div>
        <ul className="godhuli-staff-list">
          {addas.results.map((post) => <li key={post.id}>
            <button type="button" className="godhuli-staff-row" onClick={() => showAdda(post.id)}>
              <span className="min-w-0">
                <span className="block break-words font-semibold">{post.title ?? `${post.activity ?? "Adda"} · ${post.location ?? "Guwahati"}`}</span>
                <span className="block truncate text-sm godhuli-muted">{post.content || "No description"}</span>
                <span className="godhuli-staff-state">{post.deleting ? "Deleting" : post.status === "removed" ? "Hidden" : post.status}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </li>)}
        </ul>
        <ListState status={addas.status} count={addas.results.length} load={() => addas.loadMore(20)} empty="No Addas found." />
      </div>}

      {tab === "Reports & Feedback" && <SuperAdminPanel now={now} admin onOpenAdda={showAdda} onOpenMember={showMember} />}

      {tab === "Activity Log" && <div className="godhuli-staff-section">
        <ul className="godhuli-staff-list">
          {events.results.map((event) => <li className="godhuli-staff-entry" key={event._id}>
            <p className="font-semibold">{event.action.replace(/_/g, " ")}</p>
            <p className="godhuli-muted text-xs">{date(event._creationTime)}</p>
            <p className="godhuli-muted">{event.actorName}{event.targetLabel && ` · ${event.targetLabel}`}</p>
            {event.reason && <p>{event.reason}</p>}
          </li>)}
        </ul>
        <ListState status={events.status} count={events.results.length} load={() => events.loadMore(20)} empty="No admin activity yet." />
      </div>}

      {member && !target && !adda && <GodhuliDialog title="Member profile" onClose={() => setMember(null)}>
        {memberDetail === undefined ? <p role="status">Loading profile…</p> : !memberDetail ? <p>This member has been deleted.</p> : <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar id={memberDetail.avatar} name={memberDetail.displayName} className="size-12 text-sm" />
            <div className="min-w-0 break-words">
              <p className="font-bold">{memberDetail.displayName}</p>
              <p className="godhuli-muted text-sm">{memberDetail.deleting ? "Deleting" : memberDetail.suspended ? "Suspended" : "Active"}</p>
              <p className="godhuli-muted text-sm">Joined {date(memberDetail.joinedAt)}</p>
            </div>
          </div>
          {!memberDetail.protected && !memberDetail.deleting && <div className="godhuli-actions godhuli-staff-actions">
            <button className={button} onClick={() => setTarget({ type: "member", id: memberDetail.id, label: memberDetail.displayName, operation: memberDetail.suspended ? "reinstate" : "suspend" })}>
              {memberDetail.suspended ? "Reinstate" : "Suspend"}
            </button>
            <button className={quiet} onClick={() => setTarget({ type: "member", id: memberDetail.id, label: memberDetail.displayName, operation: "delete" })}>Delete member</button>
          </div>}
          <div>
            <h3 className="font-semibold">Recent hosted Addas</h3>
            {memberDetail.hosted.length === 0 && <p className="godhuli-muted text-sm">No hosted Addas.</p>}
            {memberDetail.hosted.map((post) => <button className={`${quiet} block`} key={post.id} onClick={() => showAdda(post.id)}>{post.activity ?? "Adda"} · {post.location ?? "Guwahati"}</button>)}
          </div>
          <div>
            <h3 className="font-semibold">Recent reports on hosted Addas</h3>
            {memberDetail.reportsOnAddas.length === 0 && <p className="godhuli-muted text-sm">No reports on these Addas.</p>}
            {memberDetail.reportsOnAddas.map((report) => <button className={`${quiet} block`} key={report.id} onClick={() => showAdda(report.postId)}>{report.category} · {report.reviewedAt ? "Reviewed" : "Pending"}</button>)}
            <p className="godhuli-muted mt-2 text-sm">{memberDetail.submittedReports.length} recent reports submitted by this member.</p>
          </div>
        </div>}
      </GodhuliDialog>}

      {adda && !target && <GodhuliDialog title="Adda details" onClose={() => setAdda(null)}>
        {addaDetail === undefined ? <p role="status">Loading Adda…</p> : !addaDetail ? <p>This Adda has been deleted.</p> : <div className="space-y-3">
          <p className="font-semibold">{addaDetail.activity ?? "Adda"} · {addaDetail.location ?? "Guwahati"}</p>
          <p className="godhuli-muted text-sm">Hosted by {addaDetail.host} · {formatTime(addaDetail.scheduledTime ?? null)}</p>
          <p className="godhuli-muted text-sm">{addaDetail.attendees} going{addaDetail.capacity ? ` / ${addaDetail.capacity} spots` : ""}{addaDetail.cost === undefined ? "" : addaDetail.cost === 0 ? " · Free" : ` · ₹${addaDetail.cost}`}</p>
          <p className="whitespace-pre-wrap break-words">{addaDetail.content}</p>
          {addaDetail.reports.map((report) => <p className="break-words text-sm" key={report.id}>{report.category} · {report.details} {report.reviewedAt && "(reviewed)"}</p>)}
          {!addaDetail.deleting && <div className="godhuli-actions godhuli-staff-actions">
            {addaDetail.status !== "removed" && <button className={quiet} onClick={() => onViewAdda(adda)}>Open Adda</button>}
            {(addaDetail.status !== "removed" || addaDetail.canRestore) && <button className={button} onClick={() => setTarget({
              type: "adda", id: adda, label: addaDetail.activity ?? "Adda", operation: addaDetail.canRestore ? "restore" : "hide",
            })}>{addaDetail.canRestore ? "Restore Adda" : "Hide Adda"}</button>}
            <button className={quiet} onClick={() => setTarget({ type: "adda", id: adda, label: addaDetail.activity ?? "Adda", operation: "delete" })}>Delete Adda</button>
          </div>}
        </div>}
      </GodhuliDialog>}

      {target && <AdminConfirmation key={target.operation + target.id} target={target} onClose={() => setTarget(null)} />}
    </section>
  );
}

function ListState({ status, count, load, empty }: { status: string; count: number; load: () => void; empty: string }) {
  if (status === "LoadingFirstPage" || status === "LoadingMore") return <p role="status">Loading…</p>;
  if (status === "CanLoadMore") return <button className={button} onClick={load}>Load more</button>;
  return count === 0 ? <p className="godhuli-muted">{empty}</p> : null;
}

function AdminConfirmation({ target, onClose }: { target: Target; onClose: () => void }) {
  const manageMember = useMutation(api.admin.manageMember);
  const manageAdda = useMutation(api.admin.manageAdda);
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const permanent = target.operation === "delete";
  const label = target.operation[0].toUpperCase() + target.operation.slice(1) + (target.type === "member" ? " member" : " Adda");

  return <GodhuliDialog title={label} onClose={() => { if (!busy) onClose(); }}>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      setError("");
      const args = { reason, ...(permanent ? { confirmation, otp } : {}) };
      try {
        const result = target.type === "member" ? await manageMember({ ...args, id: target.id, operation: target.operation })
          : await manageAdda({ ...args, id: target.id, operation: target.operation });
        if (result?.error) { setError(result.error); setOtp(""); return; }
        onClose();
        toast.success(permanent ? "Permanent deletion queued." : "Change saved.");
      } catch (failure) { setError(message(failure)); }
      finally { setBusy(false); }
    }}>
      {permanent && <p>This action permanently removes the {target.type === "member" ? "account and their hosted Addas" : "Adda and its related records"}.</p>}
      <p className="godhuli-muted break-words">{target.label}</p>
      <label className="block">Reason<textarea className={field} required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      {permanent && <label className="block">Type <strong>DELETE</strong> to confirm
        <input className={field} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" />
      </label>}
      {permanent && <label className="block">Fresh authenticator code
        <input className={field} value={otp} onChange={(event) => setOtp(event.target.value)}
          inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} pattern="[0-9]{6}" required />
      </label>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="godhuli-actions godhuli-staff-actions">
        <button className={quiet} type="button" disabled={busy} onClick={onClose}>Go back</button>
        <button type="submit" className={permanent ? "godhuli-button godhuli-danger" : primary} disabled={busy || !reason.trim() || (permanent && (confirmation !== "DELETE" || otp.length !== 6))}>
          {busy ? "Saving…" : label}
        </button>
      </div>
    </form>
  </GodhuliDialog>;
}

function MemberInvites() {
  const invites = useQuery(api.admin.invites);
  const create = useMutation(api.admin.inviteMember);
  const revoke = useMutation(api.admin.revokeInvite);
  const [username, setUsername] = useState("");
  const [issued, setIssued] = useState<{ username: string; code: string; expiresAt: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  return <div className="godhuli-staff-section">
    <h2 className="godhuli-staff-heading">Invite a member</h2>
    <form className="grid items-end gap-2 sm:grid-cols-[1fr_auto]" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      try { setIssued(await create({ username })); setUsername(""); setCopyStatus(""); }
      catch (error) { toast.error(message(error)); }
      finally { setBusy(false); }
    }}>
      <label>Reserve a username
        <input className={field} required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" value={username}
          onChange={(event) => setUsername(event.target.value)} autoComplete="off" autoCapitalize="none" />
      </label>
      <button className={primary} disabled={busy}>Generate setup code</button>
    </form>
    <ul className="divide-y divide-stone-200">
      {invites?.map((invite) => <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
        <span className="break-all">@{invite.username} · {invite.expiresAt === 0 ? "Revoked" : invite.expiresAt <= Date.now() ? "Expired" : `Expires ${date(invite.expiresAt)}`}</span>
        {invite.expiresAt > Date.now() && <button className={quiet} onClick={() => void revoke({ id: invite.id }).catch((error) => toast.error(message(error)))}>Revoke</button>}
      </li>)}
    </ul>
    {issued && <GodhuliDialog title="Member setup code" onClose={() => setIssued(null)}>
      <p className="godhuli-muted mb-3">Share this privately with @{issued.username}. They enter it when creating their account. Expires {date(issued.expiresAt)}.</p>
      <label>Setup code<input className={field} readOnly value={issued.code} onFocus={(event) => event.target.select()} /></label>
      <div className="godhuli-actions godhuli-dialog-actions">
        <button className={primary} onClick={async () => {
          try { await navigator.clipboard.writeText(issued.code); setCopyStatus("Code copied."); }
          catch { setCopyStatus("Select the code to copy it manually."); }
        }}>Copy code</button>
        <button className={quiet} onClick={() => setIssued(null)}>Done</button>
      </div>
      {copyStatus && <p role="status" className="godhuli-muted mt-2 text-sm">{copyStatus}</p>}
    </GodhuliDialog>}
  </div>;
}
