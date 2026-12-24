import { useEffect, useState } from "react";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { toast } from "sonner";
import { Bookmark, CalendarDays, ChevronDown, ChevronRight, Compass, Menu, MessageSquare, Moon, Radar, Shield, SlidersHorizontal, SquarePlus, UserRound } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { activities, addaViews, discoveryWindow, localities, type AddaView } from "../../shared/adda";
import { button, field, message, primary, quiet } from "../lib/adda";
import type { AddaTab, Landing, Member } from "../lib/adda";
import { NotificationBell } from "./NotificationBell";
import { PostCard } from "./PostCard";
import { AddaList } from "./AddaList";
import { PostComposer, saahPhotoStarter } from "./PostComposer";
import type { Draft } from "./PostComposer";
import { ProfileModal } from "./ProfileModal";
import { Avatar } from "./AvatarSelector";
import { SuperAdminPanel } from "./SuperAdminPanel";
import { AdminPanel } from "./AdminPanel";
import { FeedbackForm } from "./FeedbackForm";
import { AvailabilityForm } from "./AvailabilityForm";
import { localityDistance } from "../lib/localityDistance";
import { GodhuliDialog } from "./GodhuliDialog";
import { BackButton } from "./BackButton";

type Section = "discover" | "mine" | "profile" | "feedback" | "admin" | "moderate" | "availability";
type FeedTime = "soon" | "tonight" | "weekend" | "all";
const sectionForLanding: Partial<Record<Landing, Section>> = { tonight: "availability", mine: "mine", profile: "profile", feedback: "feedback" };
const discoveryKey = "godhuli:discover";
const signupChoices = [["any", "Any"], ["open", "Open"], ["closed", "Closed"]] as const;
const dateChoices = [["all", "Any time"], ["soon", "Soon"], ["tonight", "Tonight"], ["weekend", "Weekend"]] as const;

function readDiscovery(): { view?: AddaView; viewChosen?: boolean; time?: FeedTime; locality?: string; activity?: string } {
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
    <details className="godhuli-profile-settings">
      <summary>Alerts & blocked members <ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="godhuli-section-stack pb-3">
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
        <h3 className="font-semibold">Blocked members</h3>
        {blocks.map((person) => <p key={person.id} className="flex items-center gap-2">
          {person.name} <button className={button} onClick={() => void unblock({ id: person.id, blocked: false }).catch((error) => toast.error(message(error)))}>Unblock</button>
        </p>)}
      </div>}
      </div>
    </details>
  );
}

export function AddaDashboard({ user, selected, landing, addaTab, onOpen, onSignIn, onSignOut }: {
  user: Member | null; selected: string | null; landing: Landing | null; addaTab?: AddaTab;
  onOpen: (id: string | null, tab?: AddaTab) => void; onSignIn: (landing?: Landing) => void; onSignOut: () => void;
}) {
  const [section, setSection] = useState<Section>((landing && sectionForLanding[landing]) || "discover");
  const [filtersAtOpen] = useState(readDiscovery);
  const [time, setTime] = useState<FeedTime>(filtersAtOpen.time ?? "all");
  const [discoverView, setDiscoverView] = useState<AddaView>(filtersAtOpen.view ?? "upcoming");
  const [discoverViewChosen, setDiscoverViewChosen] = useState(filtersAtOpen.viewChosen ?? false);
  const [mineView, setMineView] = useState<AddaView>("upcoming");
  const [locality, setLocality] = useState(filtersAtOpen.locality ?? "");
  const [activity, setActivity] = useState(filtersAtOpen.activity ?? "");
  const [mineTab, setMineTab] = useState<"plans" | "saved">("plans");
  const [now, setNow] = useState(Date.now);
  const [draft, setDraft] = useState<Draft | null>(() => landing === "host" ? { mode: "new", locality, activity } : null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [coordinates, setCoordinates] = useState<GeolocationCoordinates>();
  useEffect(() => {
    if (!landing) return;
    const next = sectionForLanding[landing];
    if (next) { setDraft(null); setMenuOpen(false); setSection(next); }
    if (landing === "host") { setDraft({ mode: "new", locality: filtersAtOpen.locality, activity: filtersAtOpen.activity }); setSection("discover"); }
  }, [landing, filtersAtOpen]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(discoveryKey, JSON.stringify({ view: discoverView, viewChosen: discoverViewChosen, time, locality, activity })); } catch { /* Storage is optional. */ }
  }, [discoverView, discoverViewChosen, time, locality, activity]);

  const filters = { now, locality: locality || undefined, activity: activity || undefined };
  const browsing = !selected && section === "discover" && !draft;
  const range = discoverView === "upcoming" && time !== "all" ? discoveryWindow(now, time) : {};
  const feed = usePaginatedQuery(api.posts.browseLifecycle, browsing ? { ...range, ...filters, view: discoverView } : "skip", { initialNumItems: 16 });
  const emptyDiscover = browsing && feed.status === "Exhausted" && feed.results.length === 0;
  const autoShowLive = emptyDiscover && !discoverViewChosen && discoverView === "upcoming" && time === "all" && !locality && !activity;
  const live = useQuery(api.posts.browseLifecycle, autoShowLive ? { now, view: "ongoing", paginationOpts: { numItems: 16, cursor: null } } : "skip");
  const livePosts = live?.page.slice(0, 3) ?? [];
  const checkingLive = autoShowLive && live === undefined;
  const showEmpty = emptyDiscover && !checkingLive && !livePosts.length;
  const nextPlan = useQuery(api.posts.nextOpen, showEmpty ? { now } : "skip");
  const detail = useQuery(api.posts.getPost, selected ? { id: selected, now } : "skip");
  const myFilters = user && section === "mine" && mineTab === "plans" && !selected && !draft ? { ...filters, view: mineView } : "skip";
  const hosted = usePaginatedQuery(api.posts.myHostedLifecycle, myFilters, { initialNumItems: 16 });
  const joined = usePaginatedQuery(api.posts.myJoinedLifecycle, myFilters, { initialNumItems: 16 });
  const saved = useQuery(api.posts.saved, user && section === "mine" && mineTab === "saved" && !selected ? { now } : "skip");
  const mineGroups = [
    { id: "hosting", title: mineView === "past" ? "You hosted" : "You’re hosting", query: hosted },
    { id: "joining", title: "Your requests", query: joined },
  ];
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

  function membersOnly(next: "availability" | "mine" | "profile" | "feedback") {
    setMenuOpen(false);
    if (!user) onSignIn(next === "availability" ? "tonight" : next);
    else goTo(next);
  }

  function hostAdda() {
    if (!user) { onSignIn("host"); return; }
    setMenuOpen(false);
    setDraft({ mode: "new", locality, activity: activity || undefined });
  }

  function selectDiscoverView(view: AddaView) {
    setDiscoverView(view);
    setDiscoverViewChosen(true);
  }

  function showDistances() {
    if (!navigator.geolocation) { toast.error("Location is unavailable in this browser."); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => setCoordinates(coords),
      () => toast.error("Allow location access to see approximate distances."));
  }

  const current = (next: Section) => !draft && !selected && section === next ? "page" : undefined;
  const activeView = section === "mine" ? mineView : discoverView;
  const setActiveView = section === "mine" ? setMineView : selectDiscoverView;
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
  const back = draft ? <BackButton label={draft.mode === "edit" ? "Back to Adda" : "Close Adda composer"} onClick={() => { setDraft(null); if (landing === "host") onOpen(null); }} />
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
            {user && <NotificationBell fromPush={landing === "notifications"} onTonight={() => goTo("availability")}
              onOpen={(id, tab) => { setMenuOpen(false); setDraft(null); onOpen(id, tab); }} />}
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
        : selected ? detail === undefined ? <p role="status">Loading Adda…</p> : detail
          ? <PostCard key={`${detail._id}:${addaTab ?? "details"}`} post={detail} user={user} initialTab={addaTab}
            distance={coordinates && localityDistance(coordinates, detail.location)} onSignIn={onSignIn} onOpen={onOpen}
            onEdit={(adda) => setDraft({ mode: "edit", adda })} onRepeat={(adda) => setDraft({ mode: "repeat", adda })} />
          : <p>This Adda is unavailable.</p>
        : section === "mine" ? <section className="godhuli-my-addas" aria-labelledby="my-addas-title">
          <div className="godhuli-section-heading">
            <h1 className="godhuli-page-title" id="my-addas-title">{mineTab === "saved" ? "Shortlist" : "Addas"}</h1>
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
            {mineGroups.every(({ query }) => query.status === "Exhausted" && !query.results.length) && <div className="godhuli-discover-empty">
              <p>{filterCount ? "None of your Addas match these filters." : mineView === "past" ? "No past Addas yet." : mineView === "ongoing" ? "None of your Addas are live right now." : "You don’t have an Adda on the calendar yet."}</p>
              {filterCount > 0 ? <button className={quiet} onClick={resetFilters}>Clear filters</button>
                : mineView === "upcoming" && <button className={quiet} onClick={hostAdda}>Host an Adda</button>}
            </div>}
            {mineGroups.filter(({ query }) => query.results.length || query.status !== "Exhausted").map(({ id, title, query }) => {
              const posts = [...new Map(query.results.map((post) => [post._id, post])).values()].sort((a, b) =>
                mineView === "past" ? b.endsAt - a.endsAt : (a.scheduledTime ?? a.endsAt) - (b.scheduledTime ?? b.endsAt));
              return <section className="godhuli-my-addas-group" key={id} aria-labelledby={`adda-group-${id}`}>
                <h2 id={`adda-group-${id}`}>{title}</h2>
                <AddaList posts={posts} coordinates={coordinates} onOpen={onOpen} grouped personal />
                {query.status === "CanLoadMore" && <button className={quiet} onClick={() => query.loadMore(16)}>Load more<span className="sr-only"> from {title}</span></button>}
                {(query.status === "LoadingFirstPage" || query.status === "LoadingMore") && <p role="status" className="godhuli-muted text-sm">Loading Addas…</p>}
              </section>;
            })}
          </> : <>
            {saved === undefined && <p role="status" className="godhuli-muted text-sm">Loading your shortlist…</p>}
            {saved?.length === 0 && <div className="godhuli-discover-empty">
              <p>Open an Adda and tap Save to find it here later.</p>
              <button className={quiet} onClick={() => goTo("discover")}>Browse Addas</button>
            </div>}
            {saved && <AddaList posts={saved} coordinates={coordinates} onOpen={onOpen} personal />}
          </>}
        </section> : section === "profile" && user ? <div className="godhuli-enter godhuli-profile-page">
          <ProfileModal user={user} onDeleted={onSignOut} />
          <MemberSettings user={user} />
          <button type="button" className={`${quiet} justify-self-start`} onClick={() => goTo("feedback")}>
            <MessageSquare size={17} aria-hidden="true" />Send feedback
          </button>
        </div> : section === "feedback" && user ? <FeedbackForm onClose={() => goTo("discover")} />
          : section === "admin" && user?.isAdmin ? <AdminPanel user={user} now={now} onCreateAdda={() => setDraft({ mode: "new" })}
            onStartSeries={() => setDraft(saahPhotoStarter(Date.now()))} onViewAdda={onOpen} />
          : section === "moderate" && user?.isModerator ? <SuperAdminPanel now={now} />
          : section === "availability" && user ? <AvailabilityForm now={now}
            onOpen={onOpen} onHost={(plan) => { onOpen(null); setDraft({ mode: "new", ...plan }); }} />
          : <section className="godhuli-enter godhuli-discover" aria-labelledby="discover-title">
            <div className="godhuli-discover-controls">
              <div className="godhuli-discover-controls-inner">
                <div className="godhuli-section-heading">
                  <h1 id="discover-title" className="godhuli-page-title">Discover</h1>
                  {filterButton}
                </div>
                <div className="godhuli-discover-intro">
                  <p>An Adda is a small hangout. Find one in Guwahati.</p>
                  <button type="button" className="godhuli-discover-tonight" onClick={() => membersOnly("availability")}>
                    <Moon size={17} aria-hidden="true" />
                    <span>I’m free tonight</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
                <LifecycleTabs label="Discover status" view={discoverView} onChange={selectDiscoverView} />
                {filterSummary}
              </div>
            </div>
            {(feed.status === "LoadingFirstPage" || checkingLive) && <p role="status">{checkingLive ? "Checking what’s live…" : "Loading Addas…"}</p>}
            {livePosts.length > 0 && <section className="godhuli-next-plan" aria-labelledby="godhuli-live-highlight">
              <div className="godhuli-section-heading">
                <h2 id="godhuli-live-highlight">Happening now</h2>
                <button type="button" className={quiet} onClick={() => selectDiscoverView("ongoing")}>View Live now</button>
              </div>
              <AddaList posts={livePosts} coordinates={coordinates} onOpen={onOpen} grouped />
            </section>}
            {showEmpty && <>
              <div className="godhuli-discover-empty">
                <p>{filterCount ? "No Addas match those filters." : discoverView === "ongoing" ? "It’s quiet right now." : discoverView === "past" ? "No Addas have wrapped up yet." : "No upcoming Addas yet."}</p>
                {filterCount > 0 && <button className={quiet} onClick={resetFilters}>Clear filters</button>}
              </div>
              {nextPlan && <section className="godhuli-next-plan" aria-label="Next available Adda">
                <h2>Next available Adda</h2><AddaList posts={[nextPlan]} coordinates={coordinates} onOpen={onOpen} grouped />
              </section>}
            </>}
            <AddaList posts={feed.results} coordinates={coordinates} onOpen={onOpen} />
            {feed.status === "CanLoadMore" && <button className={button} onClick={() => feed.loadMore(16)}>Load more</button>}
            {feed.status === "LoadingMore" && <p role="status">Loading more…</p>}
          </section>}
      </main>
      {filtersOpen && <GodhuliDialog title="Filters" onClose={() => setFiltersOpen(false)}>
        <div className="godhuli-filter-sheet">
          <label className="godhuli-filter-row">
            <span>Area</span>
            <span className="godhuli-filter-select">
              <select value={locality} onChange={(event) => setLocality(event.target.value)}>
                <option value="">All Guwahati</option>{localities.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
          <label className="godhuli-filter-row">
            <span>Activity</span>
            <span className="godhuli-filter-select">
              <select value={activity} onChange={(event) => setActivity(event.target.value)}>
                <option value="">Any activity</option>{activities.map((item) => <option key={item}>{item}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
          {section === "discover" && activeView === "upcoming" && <fieldset className="godhuli-filter-section">
            <legend>When</legend>
            <div className="godhuli-filter-options">
              {dateChoices.map(([value, label]) => <button type="button" key={value} aria-pressed={time === value} onClick={() => setTime(value)}>{label}</button>)}
            </div>
          </fieldset>}
          <fieldset className="godhuli-filter-section">
            <legend>Signups</legend>
            <div className="godhuli-filter-options">
              {signupChoices.map(([value, label]) => <button type="button" key={value} aria-pressed={value === (signupView ? activeView : "any")} onClick={() => {
                if (value !== "any") setActiveView(value);
                else if (signupView) setActiveView("upcoming");
              }}>{label}</button>)}
            </div>
          </fieldset>
          <div className="godhuli-filter-distance">
            {!coordinates ? <button type="button" className={quiet} onClick={showDistances}><Radar size={16} aria-hidden="true" />Show distances</button>
              : <p role="status"><Radar size={16} aria-hidden="true" />Distances are on</p>}
          </div>
          <div className="godhuli-filter-footer">
            {filterCount > 0 && <button type="button" className={quiet} onClick={resetFilters}>Clear all</button>}
            <button type="button" className={primary} onClick={() => setFiltersOpen(false)}>Show Addas</button>
          </div>
        </div>
      </GodhuliDialog>}
    </>
  );
}
