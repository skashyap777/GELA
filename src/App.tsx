import { useEffect, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { Toaster } from "sonner";
import { api } from "../convex/_generated/api";
import { AddaDashboard } from "./components/AddaDashboard";
import { AuthFlow } from "./components/AuthFlow";
import { ProfileModal } from "./components/ProfileModal";
import { ThemeProvider } from "./components/ThemeProvider";
import { addaUrl, button } from "./lib/adda";
import { sessionStorageKey } from "./lib/session";

function pageFromUrl() {
  return new URLSearchParams(window.location.search).get("adda");
}

function pushLandingFromUrl(): "tonight" | "notifications" | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get("tonight") === "1") return "tonight";
  if (params.get("notifications") === "1") return "notifications";
  return null;
}

function commentsFromUrl() {
  return new URLSearchParams(window.location.search).get("tab") === "comments";
}

export default function App() {
  const [selected, setSelected] = useState(pageFromUrl);
  const [pushLanding, setPushLanding] = useState(pushLandingFromUrl);
  const [openComments, setOpenComments] = useState(commentsFromUrl);
  const [screen, setScreen] = useState<"auth" | "dashboard">("dashboard");
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const user = useQuery(api.auth.loggedInUser, isAuthenticated ? {} : "skip");

  useEffect(() => {
    localStorage.removeItem("gela_user");
    localStorage.removeItem(sessionStorageKey);
    const onBack = () => {
      setSelected(pageFromUrl());
      setPushLanding(pushLandingFromUrl());
      setOpenComments(commentsFromUrl());
      setScreen("dashboard");
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  function openAdda(id: string | null, tab?: "comments") {
    const url = id ? addaUrl(id) : new URL(import.meta.env.BASE_URL, window.location.origin);
    if (id && tab) url.searchParams.set("tab", tab);
    if (url.search !== window.location.search) window.history.pushState(null, "", url);
    setSelected(id);
    setPushLanding(null);
    setOpenComments(tab === "comments");
    setScreen("dashboard");
  }

  let content;
  if (isLoading || (isAuthenticated && user === undefined)) {
    content = <p role="status" className="mx-auto max-w-xl px-4 py-14">Loading Godhuli…</p>;
  } else if (isAuthenticated && user === null) {
    content = <main className="mx-auto max-w-xl space-y-3 px-4 py-14">
      <p>This account is unavailable. Sign out to browse public Addas.</p>
      <button className={button} onClick={() => void signOut()}>Sign out</button>
    </main>;
  } else if (user?.needsProfileSetup) {
    content = <main className="godhuli-enter mx-auto max-w-xl px-4 py-6 sm:py-12">
      <ProfileModal key={user.userId} user={user} setup
        onClose={() => { setScreen("dashboard"); void signOut(); }} onSaved={() => setScreen("dashboard")} />
    </main>;
  } else if (!user && (screen === "auth" || pushLanding)) {
    content = <AuthFlow onBack={() => pushLanding ? openAdda(null) : setScreen("dashboard")} />;
  } else {
    content = <AddaDashboard user={user ?? null} selected={selected} pushLanding={pushLanding} openComments={openComments} onOpen={openAdda}
      onSignIn={() => setScreen("auth")} onSignOut={() => { setScreen("dashboard"); void signOut(); }} />;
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
