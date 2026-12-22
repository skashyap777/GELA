import { useEffect, useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { toast } from "sonner";
import { Bookmark, CalendarDays, ChevronRight, Compass, MapPin, Menu, MessageSquare, Moon, Radar, Shield, SlidersHorizontal, SquarePlus, UserRound } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { activities, addaViews, discoveryWindow, localities, type AddaView } from "../../shared/adda";
import { addaUrl, button, field, formatTime, message, panel, primary, quiet, wrappedUpLabel } from "../lib/adda";
import type { Adda, Member } from "../lib/adda";
import { NotificationBell } from "./NotificationBell";
import { PostCard } from "./PostCard";
import { PostComposer } from "./PostComposer";
import type { Draft } from "./PostComposer";
import { ProfileModal } from "./ProfileModal";
import { Avatar } from "./AvatarSelector";
import { SuperAdminPanel } from "./SuperAdminPanel";
import { AdminPanel } from "./AdminPanel";
import { FeedbackForm } from "./FeedbackForm";
import { AvailabilityForm } from "./AvailabilityForm";
import { localityDistance } from "../lib/localityDistance";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";
import { GodhuliDialog } from "./GodhuliDialog";
import { BackButton } from "./BackButton";

type Section = "discover" | "mine" | "profile" | "feedback" | "admin" | "moderate" | "availability";
type FeedTime = "soon" | "tonight" | "weekend" | "all";
const discoveryKey = "godhuli:discover";

function readDiscovery(): { view?: AddaView; time?: FeedTime; locality?: string; activity?: string } {
  try { return JSON.parse(sessionStorage.getItem(discoveryKey) ?? "{}") ?? {}; }
  catch { return {}; }
}

function LifecycleTabs({ view, onChange, label }: { view: AddaView; onChange: (view: AddaView) => void; label: string }) {
  return <div className="godhuli-view-tabs" role="group" aria-label={label}>
    {addaViews.slice(0, 3).map(([value, text]) => <button key={value} aria-pressed={view === value} onClick={() => onChange(value)}>
      {value === "ongoing" ? "Live now" : text}
    </button>)}
  </div>;
}

function MemberSettings({ user }: { user: Member }) {
  const [area, setArea] = useState(user.alertLocality ?? "");
  const [interest, setInterest] = useState(user.alertActivity ?? "");
  const [busy, setBusy] = useState(false);
  const save = useMutation(api.users.setAlerts);
  const blocks = useQuery(api.superadmin.blockedUsers) ?? [];
  const unblock = useMutation(api.superadmin.block);
  async function change(disable: boolean) {
    setBusy(true);
    try {
      await save(disable ? {} : { locality: area, activity: interest });
      if (disable) { setArea(""); setInterest(""); }
      toast.success(disable ? "Local alerts turned off." : "Local alerts saved.");
    } catch (error) { toast.error(message(error)); }
    finally { setBusy(false); }
  }
  return (
    <details className={`${panel} godhuli-settings-disclosure`}>
      <summary className="text-lg font-semibold">Notifications and blocked hosts</summary>
      <div className="mt-4 space-y-4">
      <p className="text-sm text-slate-300">Opt in to in-app alerts for one activity in one locality.</p>
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void change(false); }}>
        <div className="grid gap-2 sm:grid-cols-2">
          <label>Locality<select className={field} required value={area} onChange={(event) => setArea(event.target.value)}>
            <option value="">Choose locality</option>{localities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label>Activity<select className={field} required value={interest} onChange={(event) => setInterest(event.target.value)}>
            <option value="">Choose activity</option>{activities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
        </div>
        <div className="godhuli-actions">
          <button className={primary} disabled={busy}>Save alerts</button>
          {user.alertLocality && <button className={quiet} type="button" disabled={busy} onClick={() => void change(true)}>Turn off</button>}
        </div>
      </form>
      {blocks.length > 0 && <div className="space-y-2">
        <h3 className="font-semibold">Blocked hosts</h3>
        {blocks.map((person) => <p key={person.id} className="flex items-center gap-2">
          {person.name} <button className={button} onClick={() => void unblock({ id: person.id, blocked: false }).catch((error) => toast.error(message(error)))}>Unblock</button>
        </p>)}
      </div>}
      </div>
    </details>
  );
}

export function AddaDashboard({ user, selected, onOpen, onSignIn, onSignOut }: {
  user: Member | null; selected: string | null; onOpen: (id: string | null) => void; onSignIn: () => void; onSignOut: () => void;
}) {
  const [section, setSection] = useState<Section>("discover");
  const [filtersAtOpen] = useState(readDiscovery);
  const [time, setTime] = useState<FeedTime>(filtersAtOpen.time ?? "all");
  const [discoverView, setDiscoverView] = useState<AddaView>(filtersAtOpen.view ?? "upcoming");
  const [mineView, setMineView] = useState<AddaView>("upcoming");
  const [locality, setLocality] = useState(filtersAtOpen.locality ?? "");
  const [activity, setActivity] = useState(filtersAtOpen.activity ?? "");
  const [mineTab, setMineTab] = useState<"plans" | "saved">("plans");
  const [now, setNow] = useState(Date.now);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [coordinates, setCoordinates] = useState<GeolocationCoordinates>();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(discoveryKey, JSON.stringify({ view: discoverView, time, locality, activity })); } catch { /* Storage is optional. */ }
  }, [discoverView, time, locality, activity]);

  const filters = { now, locality: locality || undefined, activity: activity || undefined };
  const browsing = !selected && section === "discover" && !draft;
  const range = discoverView === "upcoming" && time !== "all" ? discoveryWindow(now, time) : {};
  const feed = usePaginatedQuery(api.posts.browseLifecycle, browsing ? { ...range, ...filters, view: discoverView } : "skip", { initialNumItems: 16 });
  const detail = useQuery(api.posts.getPost, selected ? { id: selected, now } : "skip");
  const myFilters = user && section === "mine" && mineTab === "plans" && !selected && !draft ? { ...filters, view: mineView } : "skip";
  const hosted = usePaginatedQuery(api.posts.myHostedLifecycle, myFilters, { initialNumItems: 16 });
  const joined = usePaginatedQuery(api.posts.myJoinedLifecycle, myFilters, { initialNumItems: 16 });
  const saved = useQuery(api.posts.saved, user && section === "mine" && mineTab === "saved" && !selected ? { now } : "skip");
  const mineGroups = [{ title: "Hosting", query: hosted }, { title: "Joining and requests", query: joined }];
  const detailStart = detail?.scheduledTime;
  const detailEnd = detail?.endsAt;
  useEffect(() => {
    const clock = Date.now();
    const boundary = [detailStart, detailEnd].filter((time): time is number => typeof time === "number" && time > clock)
      .sort((a, b) => a - b)[0];
    if (boundary === undefined) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(boundary - clock + 50, 60_000));
    return () => window.clearTimeout(timer);
  }, [detailStart, detailEnd, now]);

  function goTo(next: Section) {
    setMenuOpen(false);
    setDraft(null);
    setSection(next);
    onOpen(null);
  }

  function membersOnly(next: Section) {
    setMenuOpen(false);
    if (!user) onSignIn();
    else goTo(next);
  }

  function hostAdda() {
    if (!user) { onSignIn(); return; }
    setMenuOpen(false);
    setDraft({ mode: "new", locality, activity: activity || undefined });
  }

  function showDistances() {
    if (!navigator.geolocation) { toast.error("Location is unavailable in this browser."); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => setCoordinates(coords),
      () => toast.error("Allow location access to see approximate distances."));
  }

  function card(post: Adda, detailed = false) {
    return <PostCard key={post._id} post={post} user={user} detail={detailed}
      distance={coordinates && localityDistance(coordinates, post.location)} onSignIn={onSignIn} onOpen={onOpen}
      onEdit={(adda) => setDraft({ mode: "edit", adda })} onRepeat={(adda) => setDraft({ mode: "repeat", adda })} />;
  }

  const current = (next: Section) => !draft && !selected && section === next ? "page" : undefined;
  const activeView = section === "mine" ? mineView : discoverView;
  const setActiveView = section === "mine" ? setMineView : setDiscoverView;
  const signupView = activeView === "open" || activeView === "closed";
  const dateFiltered = section === "discover" && activeView === "upcoming" && time !== "all";
  const filterCount = Number(Boolean(locality)) + Number(Boolean(activity)) + Number(signupView) + Number(dateFiltered);
  function resetFilters() {
    setActivity("");
    setLocality("");
    setTime("all");
    if (signupView) setActiveView("upcoming");
  }

  const filterButton = <button type="button" className="godhuli-icon-button godhuli-filter-trigger" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog"
    aria-label={filterCount ? `Filters, ${filterCount} active` : "Filters"} title="Filters">
    <SlidersHorizontal size={20} aria-hidden="true" />{filterCount > 0 && <span className="godhuli-filter-count" aria-hidden="true">{filterCount}</span>}
  </button>;
  const filterSummary = filterCount > 0 && <div className="godhuli-active-filters" aria-label="Active filters">
    {signupView && <button className={quiet} onClick={() => setActiveView("upcoming")}>{activeView === "open" ? "Open for signups" : "Signups closed"} <span aria-hidden="true">×</span></button>}
    {dateFiltered && <button className={quiet} onClick={() => setTime("all")}>{time === "soon" ? "Happening soon" : time === "tonight" ? "Tonight" : "This weekend"} <span aria-hidden="true">×</span></button>}
    {locality && <button className={quiet} onClick={() => setLocality("")} aria-label={`Clear locality filter: ${locality}`}>{locality} <span aria-hidden="true">×</span></button>}
    {activity && <button className={quiet} onClick={() => setActivity("")} aria-label={`Clear activity filter: ${activity}`}>{activity} <span aria-hidden="true">×</span></button>}
  </div>;
  const navigation = <>
    <button className="godhuli-nav-button" aria-current={current("discover")} onClick={() => goTo("discover")}><Compass aria-hidden="true" />Discover</button>
    <button className="godhuli-nav-button" aria-current={current("mine")} onClick={() => membersOnly("mine")}><CalendarDays aria-hidden="true" />Addas</button>
    <button className="godhuli-nav-button" aria-current={draft ? "page" : undefined} onClick={hostAdda}><SquarePlus aria-hidden="true" />Host</button>
    <button className="godhuli-nav-button" aria-current={current("profile")} onClick={() => membersOnly("profile")}><UserRound aria-hidden="true" />{user ? "Profile" : "Sign in"}</button>
  </>;
  const isShortlist = current("mine") && mineTab === "saved";
  const back = draft ? <BackButton label={draft.mode === "edit" ? "Back to Adda" : "Close Adda composer"} onClick={() => setDraft(null)} />
    : selected ? <BackButton label="Back to Addas" onClick={() => onOpen(null)} />
      : isShortlist ? <BackButton label="Back to Addas" onClick={() => setMineTab("plans")} />
        : section !== "discover" && section !== "mine" ? <BackButton label="Back to Discover" onClick={() => goTo("discover")} /> : null;

  return (
    <>
      <header className="godhuli-header sticky top-0 z-30">
        <div className="godhuli-header-inner">
          <div className="godhuli-header-start">
            {back}
            <button className="godhuli-brand" aria-label="Godhuli home" onClick={() => goTo("discover")}>
              <img className="godhuli-mark" src={`${import.meta.env.BASE_URL}godhuli-mark.png`} alt="" width={42} height={42} />
              Godhuli
            </button>
          </div>
          <nav aria-label="Main navigation" className="godhuli-desktop-nav">{navigation}</nav>
          <div className="godhuli-header-tools">
            {current("discover") && <button className="godhuli-tonight" aria-label="I’m free tonight" onClick={() => membersOnly("availability")}>
              <Moon size={15} aria-hidden="true" /><span>Tonight</span>
            </button>}
            {user && <NotificationBell onOpen={(id) => { setMenuOpen(false); setDraft(null); onOpen(id); }} />}
            <button type="button" aria-label="Open options" aria-haspopup="dialog"
              className="godhuli-icon-button" onClick={() => setMenuOpen(true)}><Menu size={20} aria-hidden="true" /></button>
          </div>
          {menuOpen && <GodhuliDialog title="Godhuli menu" onClose={() => setMenuOpen(false)}><div className="godhuli-dialog-list">
            <button className="godhuli-nav-button justify-start" onClick={() => membersOnly("availability")}><Moon size={18} aria-hidden="true" />I’m free tonight</button>
            <button className="godhuli-nav-button justify-start" onClick={() => membersOnly("feedback")}><MessageSquare size={18} aria-hidden="true" />Feedback</button>
            {user?.isAdmin ? <button className="godhuli-nav-button justify-start" onClick={() => goTo("admin")}><Shield size={18} aria-hidden="true" />Admin</button>
              : user?.isModerator && <button className="godhuli-nav-button justify-start" onClick={() => goTo("moderate")}><Shield size={18} aria-hidden="true" />Moderation</button>}
            {user && <button className="godhuli-nav-button justify-start" onClick={() => { goTo("discover"); onSignOut(); }}><Avatar id={user.avatar} name={user.displayName} className="size-6 text-[10px]" />Sign out</button>}
          </div></GodhuliDialog>}
        </div>
      </header>
      <nav className="godhuli-mobile-nav" aria-label="Mobile navigation">{navigation}</nav>
      <main className={`godhuli-shell${current("discover") ? " godhuli-shell-discover" : ""}`}>

      {draft && user ? <PostComposer key={draft.mode === "new" ? "new" : draft.mode + draft.adda._id} draft={draft} userId={user.userId}
        onSaved={(id) => { setDraft(null); onOpen(id); }} />
        : selected ? detail === undefined ? <p role="status">Loading Adda…</p> : detail ? card(detail, true) : <p>This Adda is unavailable.</p>
        : section === "mine" ? <section className="godhuli-section-stack">
          <div className="godhuli-section-heading">
            <h1 className="godhuli-page-title">{mineTab === "saved" ? "Shortlist" : "Addas"}</h1>
            {mineTab === "plans" && <div className="godhuli-header-tools">
              <button type="button" className="godhuli-icon-button" aria-label="Open shortlist" title="Shortlist" onClick={() => setMineTab("saved")}>
                <Bookmark size={19} aria-hidden="true" />
              </button>
              {filterButton}
            </div>}
          </div>
          {mineTab === "plans" ? <>
            <LifecycleTabs label="Your Addas by status" view={mineView} onChange={setMineView} />
            {filterSummary}
            {mineGroups.every(({ query }) => query.status === "Exhausted" && !query.results.length) && <p className="godhuli-muted text-sm">Your Addas will show up here.</p>}
            {mineGroups.filter(({ query }) => query.results.length || query.status !== "Exhausted").map(({ title, query }) => <section className="space-y-2" key={title}>
              <h2 className="text-lg font-semibold">{title}</h2>
              {[...new Map(query.results.map((post) => [post._id, post])).values()].sort((a, b) =>
                mineView === "past" ? b.endsAt - a.endsAt : (a.scheduledTime ?? a.endsAt) - (b.scheduledTime ?? b.endsAt),
              ).map((post) => card(post))}
              {query.status === "CanLoadMore" && <button className={button} onClick={() => query.loadMore(16)}>Load more {title.toLowerCase()}</button>}
              {(query.status === "LoadingFirstPage" || query.status === "LoadingMore") && <p role="status">Loading your plans…</p>}
            </section>)}
          </> : <>
            {saved === undefined && <p role="status">Loading your shortlist…</p>}
            {saved?.length === 0 && <p>Save an Adda to keep it on your shortlist.</p>}
            {saved?.map((post) => card(post))}
          </>}
        </section> : section === "profile" && user ? <div className="godhuli-enter grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <ProfileModal user={user} onDeleted={onSignOut} />
          <MemberSettings user={user} />
        </div> : section === "feedback" && user ? <FeedbackForm onClose={() => goTo("discover")} />
          : section === "admin" && user?.isAdmin ? <AdminPanel user={user} now={now} onCreateAdda={() => setDraft({ mode: "new" })} onViewAdda={onOpen} />
          : section === "moderate" && user?.isModerator ? <SuperAdminPanel now={now} />
          : section === "availability" && user ? <AvailabilityForm now={now}
            onHost={(locality, activity, start, content) => setDraft({ mode: "new", locality, activity, start, content })} />
          : <section className="godhuli-enter godhuli-discover" aria-labelledby="discover-title">
            <div className="godhuli-discover-controls">
              <div className="godhuli-discover-controls-inner">
                <div className="godhuli-section-heading">
                  <h1 id="discover-title" className="godhuli-page-title">Discover</h1>
                  {filterButton}
                </div>
                <LifecycleTabs label="Discover status" view={discoverView} onChange={setDiscoverView} />
                {filterSummary}
              </div>
            </div>
            {feed.status === "LoadingFirstPage" && <p role="status">Loading Addas…</p>}
            {feed.status === "Exhausted" && !feed.results.length &&
              <div className="godhuli-discover-empty">
                <p>{filterCount ? "No Addas match those filters." : discoverView === "ongoing" ? "It’s quiet right now." : discoverView === "past" ? "No Addas have wrapped up yet." : "Nothing on the adda calendar yet."}</p>
                {filterCount > 0 ? <button className={quiet} onClick={resetFilters}>Clear filters</button>
                  : discoverView === "upcoming" && <button className={quiet} onClick={hostAdda}>Host an Adda</button>}
              </div>}
            {feed.results.length > 0 && <ul className="godhuli-discover-list">
              {feed.results.map((post) => {
                const distance = coordinates && localityDistance(coordinates, post.location);
                const cost = post.cost === null ? "Ask host for cost" : post.cost === 0 ? "Free" : `₹${post.cost}`;
                const availability = post.status === "cancelled" ? "Cancelled" : post.status === "completed" ? wrappedUpLabel
                  : !post.signupsOpen ? "Signups closed" : post.spotsLeft === null ? null
                    : post.spotsLeft === 0 ? "Waitlist open" : `${post.spotsLeft} ${post.spotsLeft === 1 ? "spot" : "spots"} left`;
                return <li key={post._id}>
                  <a className="godhuli-discover-row" href={addaUrl(post._id).href} onClick={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    onOpen(post._id);
                  }}>
                    <div className="godhuli-discover-row-copy">
                      <h2>{post.activity}</h2>
                      <p><MapPin size={14} aria-hidden="true" /><span>{post.location}{distance !== undefined ? ` · ${distance} km` : ""}</span></p>
                      <p><CalendarDays size={14} aria-hidden="true" /><span>{formatTime(post.scheduledTime)}</span></p>
                      <p className="godhuli-discover-row-meta">{cost}{availability && ` · ${availability}`}</p>
                    </div>
                    <img src={journalPhotoUrl(addaPhoto(post))} alt="" width={80} height={80} loading="lazy" decoding="async" />
                    <ChevronRight className="godhuli-discover-chevron" size={17} aria-hidden="true" />
                  </a>
                </li>;
              })}
            </ul>}
            {feed.status === "CanLoadMore" && <button className={button} onClick={() => feed.loadMore(16)}>Load more</button>}
            {feed.status === "LoadingMore" && <p role="status">Loading more…</p>}
          </section>}
      </main>
      {filtersOpen && <GodhuliDialog title="Filter Addas" onClose={() => setFiltersOpen(false)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm">Signups<select className={field} value={signupView ? activeView : ""} onChange={(event) => {
            const value = event.target.value;
            setActiveView(value === "open" || value === "closed" ? value : "upcoming");
          }}>
            <option value="">Any signup status</option><option value="open">Open for signups</option><option value="closed">Signups closed</option>
          </select></label>
          {section === "discover" && activeView === "upcoming" && <label className="min-w-0 text-sm">When<select className={field} value={time} onChange={(event) => setTime(event.target.value as FeedTime)}>
            <option value="all">Any date</option><option value="soon">Happening soon</option><option value="tonight">Tonight</option><option value="weekend">This weekend</option>
          </select></label>}
          <label className="min-w-0 text-sm">Locality<select className={field} value={locality} onChange={(event) => setLocality(event.target.value)}>
            <option value="">All Guwahati</option>{localities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label className="min-w-0 text-sm">Activity<select className={field} value={activity} onChange={(event) => setActivity(event.target.value)}>
            <option value="">All activities</option>{activities.map((item) => <option key={item}>{item}</option>)}
          </select></label>
        </div>
        <div className="godhuli-actions godhuli-dialog-actions">
          {!coordinates && <button className={quiet} onClick={showDistances}><Radar size={16} aria-hidden="true" />Show distances</button>}
          {filterCount > 0 && <button className={quiet} onClick={resetFilters}>Reset</button>}
          <button className="godhuli-button godhuli-filter-done" onClick={() => setFiltersOpen(false)}>Done</button>
        </div>
      </GodhuliDialog>}
    </>
  );
}
