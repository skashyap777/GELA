import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowRight, Bookmark, CalendarClock, Copy, Ellipsis, MapPin, MessageCircle, Settings2, Share2, Ticket, Users } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { addaUrl, button, downloadAddaCalendar, field, formatTime, message, panel, primary, quiet } from "../lib/adda";
import type { Adda, Member } from "../lib/adda";
import type { Id } from "../../convex/_generated/dataModel";
import { Avatar } from "./AvatarSelector";
import { JoinRequestsModal } from "./JoinRequestsModal";
import { InstagramChip } from "./InstagramChip";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";
import { GodhuliDialog } from "./GodhuliDialog";
import { GameScorebook } from "./GameScorebook";
import { day, localInput } from "../../shared/adda";

export function PostCard({ post, user, detail = false, onSignIn, onOpen, onEdit, onRepeat, distance }: {
  post: Adda; user: Member | null; detail?: boolean; distance?: number;
  onSignIn: () => void; onOpen: (id: string) => void; onEdit: (post: Adda) => void; onRepeat: (post: Adda) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | "people" | "games" | "comments">(
    post.isHost && post.status === "completed" ? "games" : "overview",
  );
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [reporting, setReporting] = useState<
    { kind: "adda" } | { kind: "comment"; id: Id<"comments"> } | { kind: "profile" | "instagram"; id: Id<"users"> } | null
  >(null);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const [confirm, setConfirm] = useState<"cancel" | "block" | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [extension, setExtension] = useState<string | null>(null);
  const [extensionError, setExtensionError] = useState("");
  const [category, setCategory] = useState("Unsafe meetup");
  const [details, setDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const comments = useQuery(api.posts.getComments, user && detail && detailTab === "comments" ? { postId: post._id } : "skip");
  const request = useMutation(api.joinRequests.requestToJoin);
  const leave = useMutation(api.joinRequests.leave);
  const cancel = useMutation(api.posts.cancel);
  const end = useMutation(api.posts.end);
  const setSignups = useMutation(api.posts.setSignups);
  const extend = useMutation(api.posts.extend);
  const attend = useMutation(api.joinRequests.confirmAttendance);
  const addComment = useMutation(api.posts.addComment);
  const removeComment = useMutation(api.posts.removeComment);
  const block = useMutation(api.superadmin.block);
  const report = useMutation(api.superadmin.report);
  const preference = useMutation(api.posts.setPreference);
  const preferences = useQuery(api.posts.preferences, user && detail ? { postId: post._id } : "skip");
  const isOpen = post.status === "open";
  const inProgress = post.inProgress;
  const lifecycle = post.status === "completed" ? "Completed" : post.status === "cancelled" ? "Cancelled"
    : inProgress ? "Ongoing" : post.scheduledTime === null ? "Time to be decided" : "Upcoming";
  const participation = post.isHost ? "Hosting" : post.requestStatus === "approved" ? "Going"
    : post.requestStatus === "pending" ? (isOpen ? "Requested" : "Request closed")
      : post.requestStatus === "waitlisted" ? (isOpen ? "Waitlisted" : "Waitlist closed")
        : post.requestStatus === "rejected" ? "Declined"
          : post.requestStatus === "left" ? "Left Adda" : post.requestStatus === "withdrawn" ? "Withdrawn" : null;
  const hasRequest = post.requestStatus === "pending" || post.requestStatus === "waitlisted";
  const going = post.requestStatus === "approved";
  const attendees = useQuery(api.posts.getAttendees,
    user && detail && detailTab === "people" && post.status !== "cancelled" ? { postId: post._id } : "skip");
  const url = addaUrl(post._id);
  const shareText = `${post.activity} in ${post.location}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url.href}`)}`;
  const photo = addaPhoto(post);
  const price = post.cost === null ? "Ask the host" : post.cost === 0 ? "Free" : `₹${post.cost}`;
  const tabs: Array<[typeof detailTab, string]> = [["overview", "Overview"]];
  if (post.status !== "cancelled") tabs.push(["people", "People"], ["games", "Games"]);
  tabs.push(["comments", "Comments"]);
  const reportTitle = reporting?.kind === "instagram" ? "Report wrong Instagram handle"
    : reporting?.kind === "profile" ? "Report profile" : reporting?.kind === "comment" ? "Report comment" : "Report Adda";

  function startReport(target: NonNullable<typeof reporting>) {
    setReportError("");
    setCategory(target.kind === "adda" ? "Unsafe meetup" : "Other");
    setDetails("");
    setReporting(target);
  }

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    try { await action(); if (success) toast.success(success); }
    catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }

  function requireSignIn(action: () => void) {
    if (!user) { onOpen(post._id); onSignIn(); } else action();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url.href);
      setSharing(false);
      toast.success("Link copied.");
    } catch { setShareError("Select the link to copy it manually."); }
  }

  return (
    <article className={`${panel} ${detail ? "godhuli-detail-card godhuli-enter" : "godhuli-feed-card"}`}>
      <div className={`godhuli-card-intro ${detail ? "godhuli-card-intro-detail" : ""}`}>
        <img className="godhuli-card-photo" src={journalPhotoUrl(photo)} alt="" loading={detail ? "eager" : "lazy"} decoding="async" />
        <div className="min-w-0">
          {detail ? <h1 className="godhuli-detail-title">{post.activity} in {post.location}</h1>
            : <h3 className="godhuli-feed-title">{post.activity} in {post.location}</h3>}
          <div className="mt-2 flex items-center gap-2 text-sm text-slate-300">
            {post.author && <Avatar id={post.author.avatar} name={post.author.displayName} className="size-7 text-[10px]" />}
            <p className="min-w-0 break-words">{post.author ? `Hosted by ${post.author.displayName}` : "Godhuli Adda"}
              {distance !== undefined ? ` · About ${distance} km away` : ""}</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="godhuli-status">{lifecycle}</span>
            {isOpen && (detail || !post.signupsOpen || post.spotsLeft === 0) && <span className={`godhuli-status${post.signupsOpen ? "" : " godhuli-status-closed"}`}>
              {!post.signupsOpen ? "Signups closed" : post.spotsLeft === 0 ? "Waitlist open" : "Signups open"}
            </span>}
            {participation && <span className="godhuli-status">{participation}</span>}
          </div>
        </div>
      </div>

      {!detail && <div className="godhuli-feed-summary">
        <span>{formatTime(post.scheduledTime)}</span>
        <span>{price}</span>
        {post.signupsOpen && post.spotsLeft !== null && post.spotsLeft > 0 && <span>{post.spotsLeft} {post.spotsLeft === 1 ? "spot" : "spots"} left</span>}
      </div>}
      {!detail && <a className="godhuli-feed-link" href={url.href} onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen(post._id);
      }}>View Adda <ArrowRight size={18} aria-hidden="true" /></a>}

      {detail && <>
      <div className="godhuli-detail-actions">
        {post.isHost && isOpen && <button className={primary} onClick={() => setOptionsOpen(true)}><Settings2 size={17} aria-hidden="true" />Manage Adda</button>}
        {post.signupsOpen && !post.isHost && !going && !hasRequest && post.requestStatus !== "rejected" &&
          <button className={primary} disabled={busy} onClick={() => requireSignIn(() => void run(async () => {
            const status = await request({ id: post._id });
            toast.success(status === "waitlisted" ? "You’re on the waitlist." : status === "approved" ? "You’re already going." : "Request sent.");
          }))}>{post.spotsLeft === 0 ? "Join waitlist" : "Request to join"}</button>}
        {post.canConfirmAttendance && !post.attended && <button className={primary} disabled={busy}
          onClick={() => void run(() => attend({ id: post._id }), "Attendance confirmed.")}>Confirm attendance</button>}
        {post.canRepeat && !isOpen && (!post.canConfirmAttendance || post.attended) &&
          <button className={primary} onClick={() => onRepeat(post)}>Host next round</button>}
        <div className="godhuli-post-tools" role="group" aria-label="Adda links">
          <button className="godhuli-icon-button" type="button" aria-label="Share Adda" title="Share Adda" aria-haspopup="dialog" onClick={() => { setShareError(""); setSharing(true); }}>
            <Share2 size={19} aria-hidden="true" />
          </button>
          <button className="godhuli-icon-button" type="button" aria-label={preferences?.saved ? "Remove from shortlist" : "Save to shortlist"}
            aria-pressed={!!preferences?.saved} disabled={busy || (!!user && !preferences)}
            onClick={() => requireSignIn(() => void run(
              () => preference({ postId: post._id, kind: "save", enabled: !preferences?.saved }),
              preferences?.saved ? "Removed from shortlist." : "Saved to your shortlist."))}>
            <Bookmark size={19} fill={preferences?.saved ? "currentColor" : "none"} aria-hidden="true" />
          </button>
          {user && !post.isHost && <button className="godhuli-icon-button" aria-label="More Adda options" title="More options"
            aria-haspopup="dialog" onClick={() => setOptionsOpen(true)}><Ellipsis size={22} aria-hidden="true" /></button>}
        </div>
      </div>
      <div className="godhuli-view-tabs godhuli-detail-tabs" role="group" aria-label="Adda sections">
        {tabs.map(([value, label]) => <button key={value} aria-pressed={detailTab === value} onClick={() => setDetailTab(value)}>
          {label}{value === "comments" && post.commentCount > 0 && <span className="godhuli-tab-count">{post.commentCount}</span>}
        </button>)}
      </div>
      <div className="godhuli-detail-content godhuli-enter" key={detailTab}>
      {detailTab === "overview" && <>
      <dl className="godhuli-card-info grid grid-cols-2 gap-x-4 gap-y-3 p-3 text-sm sm:grid-cols-4">
        <div><dt className="godhuli-card-label"><CalendarClock size={15} aria-hidden="true" />Schedule</dt>
          <dd>{post.scheduledTime === null ? formatTime(null) : <>
            <div>Starts {formatTime(post.scheduledTime)}</div>
            {post.status !== "cancelled" && <div className="godhuli-muted">{post.status === "completed" ? "Ended" : "Ends"} {formatTime(post.endsAt)}</div>}
          </>}</dd></div>
        <div className="min-w-0"><dt className="godhuli-card-label"><MapPin size={15} aria-hidden="true" />Meeting spot</dt><dd className="break-words">{post.meetingSpot
          ? <a className="underline underline-offset-2" target="_blank" rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(post.meetingSpot + ", Guwahati")}`}>{post.meetingSpot}</a>
          : post.privateSpot ? "Shared after approval" : post.location}</dd></div>
        <div><dt className="godhuli-card-label"><Ticket size={15} aria-hidden="true" />Cost per person</dt><dd>{price}</dd></div>
        <div><dt className="godhuli-card-label"><Users size={15} aria-hidden="true" />Spots left</dt><dd>{!isOpen || !post.signupsOpen ? "Closed" : post.spotsLeft === null ? "Ask the host" : post.spotsLeft === 0 ? "Full" : post.spotsLeft}</dd></div>
      </dl>
      <p className="whitespace-pre-wrap break-words text-slate-100">{post.content}</p>
      {(post.soloWelcome || post.beginnerFriendly) && <div className="godhuli-welcome-tags">
        {post.soloWelcome && <span>Solo welcome</span>}{post.beginnerFriendly && <span>Beginner-friendly</span>}
      </div>}
      {post.attended && <p className="godhuli-muted text-sm">Attendance confirmed</p>}
      </>}
      {detailTab === "people" && post.status !== "cancelled" && <section className="space-y-2" aria-labelledby="adda-attendees">
        {post.isHost && isOpen && <JoinRequestsModal postId={post._id} full={post.spotsLeft === 0} signupsOpen={post.signupsOpen} />}
        <h2 id="adda-attendees" className="font-semibold">{post.status === "completed" ? "Host and approved members" : "Who’s going"}</h2>
        {!user ? <button className={quiet} onClick={onSignIn}>Sign in to see who’s going</button>
          : attendees === undefined ? <p role="status" className="godhuli-muted text-sm">Loading attendees…</p>
            : attendees.length === 0 ? <p className="godhuli-muted text-sm">No attendees to show.</p>
              : <ul className="space-y-2">
                {attendees.map((person) => (
                  <li key={person.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-white/5 px-3 py-2">
                    <Avatar id={person.avatar} name={person.displayName} className="size-8 text-xs" />
                    <span className="min-w-0 break-words text-sm">
                      {person.displayName}{person.isHost && <span className="godhuli-muted"> · Host</span>}
                      {user.userId === person.id && <span className="godhuli-muted"> · You</span>}
                    </span>
                    {person.handle && <>
                      <InstagramChip handle={person.handle} />
                      <span className="godhuli-muted text-xs">Self-reported</span>
                    </>}
                    {user.userId !== person.id && <details className="ml-auto text-sm">
                      <summary className="godhuli-muted cursor-pointer px-2 py-2">Report</summary>
                      <div className="godhuli-actions">
                        <button className={quiet} onClick={() => startReport({ kind: "profile", id: person.id })}>Report profile</button>
                        {person.handle && <button className={quiet} onClick={() => startReport({ kind: "instagram", id: person.id })}>Report wrong handle</button>}
                      </div>
                    </details>}
                  </li>
                ))}
              </ul>}
      </section>}
      {detailTab === "games" && (user ? <GameScorebook post={post} user={user} onOpen={onOpen} />
        : <button className={button} onClick={onSignIn}>Sign in to see game results</button>)}
      {detailTab === "comments" && !user && <button className={button} onClick={onSignIn}>Sign in to see comments</button>}
      {detailTab === "comments" && user && <section className="space-y-3" aria-label="Comments">
        <h2 className="font-semibold">Comments</h2>
        {isOpen && <form className="flex items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          void run(async () => { await addComment({ postId: post._id, content: comment }); setComment(""); });
        }}>
          <input className={field} aria-label="Add a comment" placeholder="Ask about the plan" required maxLength={400} value={comment} onChange={(event) => setComment(event.target.value)} />
          <button className={`${primary} godhuli-field-action`} disabled={busy}>Post</button>
        </form>}
        {comments?.map((item) => <div className="break-words text-sm" key={item._id}>
          <strong>{item.author?.displayName ?? "Member"}</strong> {item.content}{" "}
          {item.canRemove && <button className="underline" type="button" onClick={() => void run(() => removeComment({ id: item._id }))}>Remove</button>}
          {item.authorId !== user.userId && <button className={quiet} type="button" onClick={() => startReport({ kind: "comment", id: item._id })}>Report comment</button>}
        </div>)}
      </section>}
      </div>
      </>}
      {optionsOpen && <GodhuliDialog title={post.isHost ? "Manage Adda" : "Adda options"} onClose={() => setOptionsOpen(false)}>
        <div className="godhuli-action-list">
          {post.isHost && isOpen && <>
            <button onClick={() => { setOptionsOpen(false); onEdit(post); }}>Edit details</button>
            <button onClick={() => { setOptionsOpen(false); setDetailTab("people"); }}>Review join requests</button>
            <button onClick={() => {
              setOptionsOpen(false);
              void run(() => setSignups({ id: post._id, open: !post.signupsOpen }),
                post.signupsOpen ? "Signups closed. You can still review requests." : "Signups reopened.");
            }}>
              {post.signupsOpen ? "Close signups" : "Reopen signups"}
              <span>{post.signupsOpen ? "Keep your existing requests" : "Accept new requests again"}</span>
            </button>
            {inProgress && <button onClick={() => {
              setOptionsOpen(false); setExtensionError(""); setExtension(localInput(post.endsAt + 30 * 60_000));
            }}>Extend time</button>}
          </>}
          {isOpen && (going || post.isHost) && post.scheduledTime !== null &&
            <button onClick={() => { downloadAddaCalendar(post); setOptionsOpen(false); }}>Add to calendar</button>}
          {!post.isHost && preferences && (going || preferences.following) && post.status !== "cancelled" &&
            <button onClick={() => {
              setOptionsOpen(false);
              void run(() => preference({ postId: post._id, kind: "follow", enabled: !preferences.following }),
                preferences.following ? "Repeat alerts turned off." : "Repeat alerts turned on.");
            }}>{preferences.following ? "Turn off repeat alerts" : "Notify me about repeats"}</button>}
          {!post.isHost && post.canRepeat && !isOpen && post.canConfirmAttendance && !post.attended &&
            <button onClick={() => { setOptionsOpen(false); onRepeat(post); }}>Host next round</button>}
          {post.isHost && isOpen ? <button className="godhuli-action-danger" onClick={() => {
            setOptionsOpen(false);
            if (inProgress) setConfirmEnd(true); else setConfirm("cancel");
          }}>{inProgress ? "End Adda" : "Cancel Adda"}</button> : <>
            {isOpen && (going || hasRequest) && <button className="godhuli-action-danger" onClick={() => {
              setOptionsOpen(false);
              void run(() => leave({ id: post._id }), going ? "You left the Adda." : "Request withdrawn.");
            }}>{going ? "Leave Adda" : "Withdraw request"}</button>}
            {user && !post.isHost && <button onClick={() => { setOptionsOpen(false); startReport({ kind: "adda" }); }}>Report Adda</button>}
            {user && !post.isHost && post.author && <button className="godhuli-action-danger" onClick={() => {
              setOptionsOpen(false); setConfirm("block");
            }}>Block host</button>}
          </>}
        </div>
      </GodhuliDialog>}
      {sharing && <GodhuliDialog title="Share this Adda" onClose={() => setSharing(false)}>
        <label>Adda link<input className={field} readOnly value={url.href} onFocus={(event) => event.target.select()} /></label>
        <div className="godhuli-actions godhuli-dialog-actions">
          <button className={primary} onClick={() => void copyLink()}><Copy size={16} aria-hidden="true" />Copy link</button>
          <a className={quiet} href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>
          {!!navigator.share && <button className={quiet} onClick={() => {
            void navigator.share({ title: shareText, url: url.href }).catch((error: unknown) => {
              if (!(error instanceof DOMException && error.name === "AbortError")) setShareError("Couldn’t open sharing. You can still copy the link.");
            });
          }}>More options</button>}
        </div>
        {shareError && <p role="alert" className="mt-2 text-sm text-rose-300">{shareError}</p>}
      </GodhuliDialog>}
      {extension !== null && <GodhuliDialog title="Extend Adda" onClose={() => { if (!busy) setExtension(null); }}>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setExtensionError("");
          try {
            await extend({ id: post._id, endsAt: Date.parse(extension + ":00+05:30") });
            setExtension(null);
            toast.success("Adda extended. Guests have been notified.");
          } catch (error) { setExtensionError(message(error)); }
          finally { setBusy(false); }
        }}>
          <p className="godhuli-muted">Current end time · {formatTime(post.endsAt)}</p>
          <div className="godhuli-actions" role="group" aria-label="Quick extensions">
            <button className={quiet} type="button" onClick={() => setExtension(localInput(post.endsAt + 30 * 60_000))}>+30 minutes</button>
            <button className={quiet} type="button" onClick={() => setExtension(localInput(post.endsAt + 60 * 60_000))}>+1 hour</button>
          </div>
          <label className="block">New end time (IST)
            <input className={field} type="datetime-local" required min={localInput(post.endsAt + 60_000)}
              max={localInput(Date.now() + 30 * day)} value={extension} onChange={(event) => setExtension(event.target.value)} />
          </label>
          {extensionError && <p className="text-sm text-rose-300" role="alert">{extensionError}</p>}
          <div className="godhuli-actions godhuli-dialog-actions">
            <button className={quiet} type="button" disabled={busy} onClick={() => setExtension(null)}>Back</button>
            <button className={primary} disabled={busy}>Extend Adda</button>
          </div>
        </form>
      </GodhuliDialog>}
      {confirmEnd && <GodhuliDialog title="End this Adda?" onClose={() => setConfirmEnd(false)}>
        <p className="godhuli-muted">Guests will be notified. You can record game results right away, and guests can confirm attendance.</p>
        <div className="godhuli-actions godhuli-dialog-actions">
          <button className={quiet} onClick={() => setConfirmEnd(false)}>Keep going</button>
          <button className={primary} disabled={busy} onClick={() => {
            setConfirmEnd(false);
            void run(async () => { await end({ id: post._id }); setDetailTab("games"); }, "Adda ended.");
          }}>End Adda</button>
        </div>
      </GodhuliDialog>}
      {confirm && <GodhuliDialog title={confirm === "cancel" ? "Cancel this Adda?" : `Block ${post.author?.displayName ?? "this host"}?`} onClose={() => setConfirm(null)}>
        <p className="godhuli-muted">{confirm === "cancel" ? "We’ll notify guests affected by the cancellation." : "Their Addas will be hidden from you. You can unblock them in Profile."}</p>
        <div className="godhuli-actions godhuli-dialog-actions">
          <button className={quiet} onClick={() => setConfirm(null)}>Go back</button>
          <button className="godhuli-button godhuli-danger" disabled={busy} onClick={() => {
            const author = post.author;
            if (confirm === "cancel") void run(() => cancel({ id: post._id }), "Adda cancelled.");
            else if (author) void run(() => block({ id: author._id, blocked: true }), "Host blocked.");
            setConfirm(null);
          }}>{confirm === "cancel" ? "Cancel Adda" : "Block host"}</button>
        </div>
      </GodhuliDialog>}
      {reporting && <GodhuliDialog title={reportTitle} onClose={() => setReporting(null)}><form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setReportError("");
        try {
          await report({ postId: post._id, category, details, target: reporting.kind === "adda" ? undefined : reporting });
          setReporting(null);
          toast.success("Report sent.");
        } catch (error) { setReportError(message(error)); }
        finally { setBusy(false); }
      }}>
        <label className="block">Reason<select className={field} value={category} onChange={(event) => setCategory(event.target.value)}>
          {["Unsafe meetup", "Harassment", "Spam", "Other"].map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label className="block">Details (optional)<textarea className={field} maxLength={800} value={details} onChange={(event) => setDetails(event.target.value)} /></label>
        {reportError && <p role="alert" className="text-sm text-rose-300">{reportError}</p>}
        <button className={primary} disabled={busy}>Send report</button>
      </form></GodhuliDialog>}
    </article>
  );
}
