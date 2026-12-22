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

export default function App() {
  const [selected, setSelected] = useState(pageFromUrl);
  const [screen, setScreen] = useState<"auth" | "dashboard">("dashboard");
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const user = useQuery(api.auth.loggedInUser, isAuthenticated ? {} : "skip");

  useEffect(() => {
    localStorage.removeItem("gela_user");
    localStorage.removeItem(sessionStorageKey);
    const onBack = () => {
      setSelected(pageFromUrl());
      setScreen("dashboard");
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  function openAdda(id: string | null) {
    const url = id ? addaUrl(id) : new URL(import.meta.env.BASE_URL, window.location.origin);
    if (pageFromUrl() !== id) window.history.pushState(null, "", url);
    setSelected(id);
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
  } else if (screen === "auth" && !user) {
    content = <AuthFlow onBack={() => setScreen("dashboard")} />;
  } else {
    content = <AddaDashboard user={user ?? null} selected={selected} onOpen={openAdda}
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
