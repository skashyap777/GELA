import { sessionStorageKey } from "./lib/session";
import { useState, useEffect } from "react";
import { SplashScreen } from "./components/SplashScreen";
import { AuthFlow } from "./components/AuthFlow";
import { AddaDashboard } from "./components/AddaDashboard";
import { Toaster } from "sonner";
import { Id } from "../convex/_generated/dataModel";
import { ThemeProvider } from "./components/ThemeProvider";

type AppState = "splash" | "auth" | "dashboard";

export default function App() {
  const [appState, setAppState] = useState<AppState>("splash");
  const [currentUser, setCurrentUser] = useState<{
    userId: Id<"users">;
    username: string;
    displayName: string;
    avatar: string;
  } | null>(null);

  // Check for stored user on app load
  useEffect(() => {
    localStorage.removeItem("gela_user");
    const storedUser = localStorage.getItem(sessionStorageKey);
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser);
        setCurrentUser(userData);
        setAppState("dashboard");
      } catch (error) {
        localStorage.removeItem(sessionStorageKey);
      }
    }
  }, []);

  const handleLogin = (userData: { userId: Id<"users">; username: string; displayName: string; avatar: string }) => {
    setCurrentUser(userData);
    localStorage.setItem(sessionStorageKey, JSON.stringify(userData));
    setAppState("dashboard");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem(sessionStorageKey);
    setAppState("splash");
  };

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-black overflow-hidden">
        {appState === "splash" && (
          <SplashScreen onEnterAdda={() => setAppState("auth")} />
        )}

        {appState === "auth" && (
          <AuthFlow
            onLogin={handleLogin}
            onBack={() => setAppState("splash")}
          />
        )}

        {appState === "dashboard" && currentUser && (
          <AddaDashboard
            user={currentUser}
            onProfileUpdate={handleLogin}
            onLogout={handleLogout}
          />
        )}

        <Toaster
          theme="dark"
          toastOptions={{
            style: {
              background: 'rgba(0, 0, 0, 0.8)',
              border: '1px solid #00FFFF',
              color: '#00FFFF',
            }
          }}
        />
      </div>
    </ThemeProvider>
  );
}
