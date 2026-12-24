import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { Bookmark, CalendarClock, CalendarPlus, Copy, Ellipsis, HeartHandshake, MapPin, MessageCircle, Navigation, Settings2, Share2, Ticket, Users } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { addaRequestLabel, addaShareUrl, addaTitle, button, downloadAddaCalendar, field, formatAddaSchedule, formatTime, message, primary, quiet, wrappedUpLabel } from "../lib/adda";
import type { Adda, AddaTab, Member } from "../lib/adda";
import type { Id } from "../../convex/_generated/dataModel";
import { Avatar } from "./AvatarSelector";
import { JoinRequestsModal } from "./JoinRequestsModal";
import { InstagramChip } from "./InstagramChip";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";
import { GodhuliDialog } from "./GodhuliDialog";
import { GameScorebook } from "./GameScorebook";
import { day, localInput } from "../../shared/adda";
import { AddaPoll, AddaRecap } from "./GatheringExtras";
import { DateTimeFields } from "./DateTimeFields";

export function PostCard({ post, user, onSignIn, onOpen, onEdit, onRepeat, distance, initialTab }: {
  post: Adda; user: Member | null; distance?: number; initialTab?: AddaTab;
  onSignIn: () => void; onOpen: (id: string, tab?: AddaTab) => void; onEdit: (post: Adda) => void; onRepeat: (post: Adda) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | AddaTab>(initialTab ?? "overview");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [reporting, setReporting] = useState<
    { kind: "adda" } | { kind: "comment"; id: Id<"comments"> } | { kind: "profile" | "instagram"; id: Id<"users"> } | null
  >(null);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const [confirm, setConfirm] = useState<"cancel" | { id: Id<"users">; name: string } | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [extension, setExtension] = useState<string | null>(null);
  const [extensionError, setExtensionError] = useState("");
  const [category, setCategory] = useState("Unsafe meetup");
  const [details, setDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const comments = useQuery(api.posts.getComments, user && detailTab === "comments" ? { postId: post._id } : "skip");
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
  const preferences = useQuery(api.posts.preferences, user ? { postId: post._id } : "skip");
  const isOpen = post.status === "open";
  const inProgress = post.inProgress;
  const lifecycle = post.status === "completed" ? wrappedUpLabel : post.status === "cancelled" ? "Cancelled"
    : inProgress ? "Happening now" : post.scheduledTime === null ? null : "Coming up";
  const participation = addaRequestLabel(post);
  const hasRequest = post.requestStatus === "pending" || post.requestStatus === "waitlisted";
  const going = post.requestStatus === "approved";
  const canRequest = post.signupsOpen && !post.isHost && !going && !hasRequest && post.requestStatus !== "rejected";
  const attendees = useQuery(api.posts.getAttendees,
    user && detailTab === "people" && post.status !== "cancelled" ? { postId: post._id } : "skip");
  const url = addaShareUrl(post._id);
  const shareText = addaTitle(post);
  const directions = post.meetingSpot ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(post.meetingSpot + ", Guwahati")}` : null;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url.href}`)}`;
  const photo = addaPhoto(post);
  const price = post.cost === null ? "Ask the host" : post.cost === 0 ? "Free" : `₹${post.cost}`;
  const spots = !post.signupsOpen ? "Signups closed"
    : post.spotsLeft === null ? "Ask the host" : post.spotsLeft === 0 ? "Waitlist open"
      : `${post.spotsLeft} ${post.spotsLeft === 1 ? "spot" : "spots"} left`;
  const welcome = post.soloWelcome && post.beginnerFriendly ? "Solo guests and first-timers"
    : post.soloWelcome ? "Solo guests" : post.beginnerFriendly ? "First-timers" : null;
  const tabs: Array<[typeof detailTab, string]> = [["overview", "Details"]];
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

  function signInAndReturn(tab: AddaTab) {
    onOpen(post._id, tab);
    onSignIn();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url.href);
      setSharing(false);
      toast.success("Link copied.");
    } catch { setShareError("Select the link to copy it manually."); }
  }

  return (
    <article className="godhuli-detail-card godhuli-enter">
      <div className="godhuli-card-intro">
        <img className="godhuli-card-photo" src={journalPhotoUrl(photo)} alt="" decoding="async" />
        <div className="min-w-0">
          <h1 className="godhuli-detail-title">{shareText}</h1>
          {post.title && <p className="godhuli-muted text-sm">{post.activity} · {post.location}</p>}
          <p className="godhuli-adda-state">
            {lifecycle && <span>{lifecycle}</span>}
            {participation && <span>{participation}</span>}
          </p>
          <div className="godhuli-adda-byline">
            <div className="godhuli-adda-host">
              {post.author && <Avatar id={post.author.avatar} name={post.author.displayName} className="size-6 text-[10px]" />}
              <p>{post.isHost ? "You’re hosting" : post.author ? <>Hosted by <strong>{post.author.displayName}</strong></> : "Godhuli Adda"}
                {distance !== undefined ? ` · About ${distance} km away` : ""}</p>
            </div>
            <div className="godhuli-post-tools" role="group" aria-label="Adda links">
              <button className="godhuli-icon-button" type="button" aria-label="Share Adda" title="Share Adda" aria-haspopup="dialog" onClick={() => { setShareError(""); setSharing(true); }}>
                <Share2 size={19} aria-hidden="true" />
              </button>
              <button className={`${quiet} godhuli-save-adda`} type="button" aria-label={preferences?.saved ? "Saved to Shortlist. Remove from Shortlist" : "Save to Shortlist"}
                aria-pressed={!!preferences?.saved} disabled={busy || (!!user && !preferences)}
                onClick={() => requireSignIn(() => void run(
                  () => preference({ postId: post._id, kind: "save", enabled: !preferences?.saved }),
                  preferences?.saved ? "Removed from your shortlist." : "Saved to your shortlist."))}>
                <Bookmark size={17} fill={preferences?.saved ? "currentColor" : "none"} aria-hidden="true" />
                {preferences?.saved ? "Saved" : "Save"}
              </button>
              {user && !post.isHost && <button className="godhuli-icon-button" aria-label="More Adda options" title="More options"
                aria-haspopup="dialog" onClick={() => setOptionsOpen(true)}><Ellipsis size={22} aria-hidden="true" /></button>}
            </div>
          </div>
        </div>
      </div>

      <div className="godhuli-detail-actions">
        {post.isHost && isOpen && <button className={primary} onClick={() => setOptionsOpen(true)}><Settings2 size={17} aria-hidden="true" />Manage Adda</button>}
        {canRequest &&
          <button className={primary} disabled={busy} onClick={() => requireSignIn(() => void run(async () => {
            const status = await request({ id: post._id });
            toast.success(status === "waitlisted" ? "You’re on the waitlist." : status === "approved" ? "You’re already going." : "Request sent.");
          }))}>{post.spotsLeft === 0 ? "Join waitlist" : "Request to join"}</button>}
        {post.canConfirmAttendance && !post.attended && <button className={primary} disabled={busy}
          onClick={() => void run(() => attend({ id: post._id }), "You’re marked as attended.")}>I was there</button>}
        {post.canRepeat && post.status === "cancelled" &&
          <button className={primary} onClick={() => onRepeat(post)}>Host another Adda</button>}
        {isOpen && (going || post.isHost) && directions && <a className={quiet} href={directions} target="_blank" rel="noopener noreferrer">
          <Navigation size={16} aria-hidden="true" />Directions</a>}
        {isOpen && (going || post.isHost) && post.scheduledTime !== null && <button className={quiet} type="button" onClick={() => downloadAddaCalendar(post)}>
          <CalendarPlus size={16} aria-hidden="true" />Add to calendar</button>}
      </div>
      {(canRequest || (isOpen && hasRequest)) && <p className="godhuli-join-help">
        The host confirms your spot.{post.privateSpot && " You’ll see the exact meeting spot once you’re approved."}
      </p>}
      <div className="godhuli-view-tabs godhuli-detail-tabs" role="group" aria-label="Adda sections">
        {tabs.map(([value, label]) => <button key={value} aria-pressed={detailTab === value} onClick={() => setDetailTab(value)}>
          {label}{value === "comments" && post.commentCount > 0 && <span className="godhuli-tab-count">{post.commentCount}</span>}
        </button>)}
      </div>
      <div className="godhuli-detail-content godhuli-enter" key={detailTab}>
      {detailTab === "overview" && <>
      <dl className="godhuli-adda-facts">
        <div className="godhuli-adda-fact"><dt><CalendarClock size={16} aria-hidden="true" />{post.status === "cancelled" ? "Planned for" : "When"}</dt>
          <dd>{formatAddaSchedule(post)}</dd></div>
        <div className="godhuli-adda-fact"><dt><MapPin size={16} aria-hidden="true" />Where</dt><dd>{directions
          ? <a className="underline underline-offset-2" target="_blank" rel="noopener noreferrer"
              href={directions}>{post.meetingSpot}</a>
          : post.privateSpot ? <>{post.location}<span className="godhuli-fact-note">Exact spot shared after approval</span></> : post.location}</dd></div>
        <div className="godhuli-adda-fact godhuli-adda-fact-split"><dt><Ticket size={16} aria-hidden="true" />Per person</dt><dd>{price}
          {post.cost !== null && post.cost > 0 && <span className="godhuli-fact-note">{post.paymentDetails ?? "Ask the host about payment."}</span>}</dd></div>
        <div className="godhuli-adda-fact godhuli-adda-fact-split"><dt><Users size={16} aria-hidden="true" />Joining</dt><dd>{post.signupsOpen ? spots : "Closed"}</dd></div>
      </dl>
      <p className="whitespace-pre-wrap break-words text-slate-100">{post.content}</p>
      {welcome && post.status !== "cancelled" && <p className="godhuli-adda-note"><HeartHandshake size={18} aria-hidden="true" />
        {welcome} {isOpen ? "are welcome." : "were welcome."}
      </p>}
      {post.attended && <p className="godhuli-muted text-sm">You were there.</p>}
      {isOpen && post.pollOptions && user && <AddaPoll postId={post._id} />}
      {post.status === "completed" && user && (post.isHost || post.attended) &&
        <AddaRecap postId={post._id} onGames={() => setDetailTab("games")} onRepeat={() => onRepeat(post)} />}
      </>}
      {detailTab === "people" && post.status !== "cancelled" && <section className="space-y-2" aria-labelledby="adda-attendees">
        {post.isHost && isOpen && <JoinRequestsModal postId={post._id} full={post.spotsLeft === 0} signupsOpen={post.signupsOpen} />}
        <h2 id="adda-attendees" className="font-semibold">{isOpen ? "Who’s going" : "Host and guests"}</h2>
        {!user ? <button className={quiet} onClick={() => signInAndReturn("people")}>{isOpen ? "Sign in to see who’s going" : "Sign in to see the guest list"}</button>
          : attendees === undefined ? <p role="status" className="godhuli-muted text-sm">Loading the guest list…</p>
            : attendees.length === 0 ? <p className="godhuli-muted text-sm">No guests to show.</p>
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
                      <summary className="godhuli-muted cursor-pointer px-2 py-2">Safety</summary>
                      <div className="godhuli-actions">
                        <button className={quiet} onClick={() => startReport({ kind: "profile", id: person.id })}>Report profile</button>
                        {person.handle && <button className={quiet} onClick={() => startReport({ kind: "instagram", id: person.id })}>Report wrong handle</button>}
                        <button className={quiet} onClick={() => setConfirm({ id: person.id, name: person.displayName })}>Block member</button>
                      </div>
                    </details>}
                  </li>
                ))}
              </ul>}
      </section>}
      {detailTab === "games" && (user ? <GameScorebook post={post} user={user} onOpen={onOpen} />
        : <button className={button} onClick={() => signInAndReturn("games")}>Sign in to see game results</button>)}
      {detailTab === "comments" && !user && <button className={button} onClick={() => signInAndReturn("comments")}>Sign in to see comments</button>}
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
          {!post.isHost && preferences && (going || preferences.following) && post.status !== "cancelled" &&
            <button onClick={() => {
              setOptionsOpen(false);
              void run(() => preference({ postId: post._id, kind: "follow", enabled: !preferences.following }),
                preferences.following ? "Repeat alerts turned off." : "Repeat alerts turned on.");
          }}>{preferences.following ? "Turn off next Adda alerts" : "Tell me about the next Adda"}</button>}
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
              if (post.author) setConfirm({ id: post.author._id, name: post.author.displayName });
              setOptionsOpen(false);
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
          <DateTimeFields label="New end" min={localInput(post.endsAt + 60_000)}
            max={localInput(Date.now() + 30 * day)} value={extension} onChange={setExtension} />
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
            void run(async () => { await end({ id: post._id }); setDetailTab("games"); }, "Adda wrapped up.");
          }}>End Adda</button>
        </div>
      </GodhuliDialog>}
      {confirm && <GodhuliDialog title={confirm === "cancel" ? "Cancel this Adda?" : `Block ${confirm.name}?`} onClose={() => setConfirm(null)}>
        <p className="godhuli-muted">{confirm === "cancel" ? "We’ll notify guests affected by the cancellation." : "Their Addas and comments will be hidden from you. You can unblock them in Profile."}</p>
        <div className="godhuli-actions godhuli-dialog-actions">
          <button className={quiet} onClick={() => setConfirm(null)}>Go back</button>
          <button className="godhuli-button godhuli-danger" disabled={busy} onClick={() => {
            if (confirm === "cancel") void run(() => cancel({ id: post._id }), "Adda cancelled.");
            else void run(() => block({ id: confirm.id, blocked: true }), "Member blocked.");
            setConfirm(null);
          }}>{confirm === "cancel" ? "Cancel Adda" : "Block member"}</button>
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
