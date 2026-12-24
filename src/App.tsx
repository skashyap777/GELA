import { useEffect, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Toaster } from "sonner";
import { api } from "../convex/_generated/api";
import { AddaDashboard } from "./components/AddaDashboard";
import { AuthFlow } from "./components/AuthFlow";
import { ProfileModal } from "./components/ProfileModal";
import { ThemeProvider } from "./components/ThemeProvider";
import { addaUrl, button, landings, type AddaTab, type Landing } from "./lib/adda";
import { sessionStorageKey } from "./lib/session";

function pageFromUrl() {
  return new URLSearchParams(window.location.search).get("adda");
}

function landingFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return landings.find((landing) => params.get(landing) === "1") ?? null;
}

function tabFromUrl(): AddaTab | undefined {
  const tab = new URLSearchParams(window.location.search).get("tab");
  if (tab === "people" || tab === "games" || tab === "comments") return tab;
}

export default function App() {
  const [selected, setSelected] = useState(pageFromUrl);
  const [landing, setLanding] = useState(landingFromUrl);
  const [addaTab, setAddaTab] = useState(tabFromUrl);
  const [screen, setScreen] = useState<"auth" | "dashboard">("dashboard");
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const user = useQuery(api.auth.loggedInUser, isAuthenticated ? {} : "skip");

  useEffect(() => {
    localStorage.removeItem("gela_user");
    localStorage.removeItem(sessionStorageKey);
    const onBack = () => {
      setSelected(pageFromUrl());
      setLanding(landingFromUrl());
      setAddaTab(tabFromUrl());
      setScreen("dashboard");
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  function openAdda(id: string | null, tab?: AddaTab) {
    const url = id ? addaUrl(id) : new URL(import.meta.env.BASE_URL, window.location.origin);
    if (id && tab) url.searchParams.set("tab", tab);
    if (url.search !== window.location.search) window.history.pushState(null, "", url);
    setSelected(id);
    setLanding(null);
    setAddaTab(tab);
    setScreen("dashboard");
  }

  function signInTo(next?: Landing) {
    if (next) {
      const url = new URL(import.meta.env.BASE_URL, window.location.origin);
      url.searchParams.set(next, "1");
      if (window.location.search !== url.search) window.history.pushState(null, "", url);
      setSelected(null);
      setAddaTab(undefined);
      setLanding(next);
    }
    setScreen("auth");
  }

  if (isLoading || (isAuthenticated && user === undefined)) return null;

  let content;
  if (isAuthenticated && user === null) {
    content = <main className="mx-auto max-w-xl space-y-3 px-4 py-14">
      <p>This account is unavailable. Sign out to browse public Addas.</p>
      <button className={button} onClick={() => void signOut()}>Sign out</button>
    </main>;
  } else if (user?.needsProfileSetup) {
    content = <main className="godhuli-enter mx-auto max-w-xl px-4 py-6 sm:py-12">
      <ProfileModal key={user.userId} user={user} setup
        onClose={() => { if (landing) openAdda(null); else setScreen("dashboard"); void signOut(); }} onSaved={() => setScreen("dashboard")} />
    </main>;
  } else if (!user && (screen === "auth" || landing)) {
    content = <AuthFlow onBack={() => landing ? openAdda(null) : setScreen("dashboard")} />;
  } else {
    content = <AddaDashboard user={user ?? null} selected={selected} landing={landing} addaTab={addaTab} onOpen={openAdda}
      onSignIn={signInTo} onSignOut={() => { openAdda(null); void signOut(); }} />;
  }

  return (
    <ThemeProvider>
      <div className="godhuli-app">
        {content}
        <Toaster theme="light" position="top-center" closeButton />
      </div>
    </ThemeProvider>
  );
}
