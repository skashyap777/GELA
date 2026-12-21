import { useState, useEffect } from "react";
import { SplashScreen } from "./components/SplashScreen";
import { AuthFlow } from "./components/AuthFlow";
import { Dashboard } from "./components/Dashboard";
import { Toaster } from "sonner";
import { Id } from "../convex/_generated/dataModel";
import { ThemeProvider } from "./components/ThemeProvider";
import { UserProfileProvider } from "./contexts/UserProfileContext";
import { registerServiceWorker } from "./utils/pwa";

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
    const storedUser = localStorage.getItem("gela_user");
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser);
        setCurrentUser(userData);
        setAppState("dashboard");
      } catch (error) {
        localStorage.removeItem("gela_user");
      }
    }
  }, []);

  // Register service worker for PWA functionality
  useEffect(() => {
    registerServiceWorker();
  }, []);

  const handleLogin = (userData: { userId: Id<"users">; username: string; displayName: string; avatar: string }) => {
    setCurrentUser(userData);
    localStorage.setItem("gela_user", JSON.stringify(userData));
    setAppState("dashboard");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem("gela_user");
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
          <UserProfileProvider userId={currentUser.userId}>
            <Dashboard
              user={currentUser}
              onLogout={handleLogout}
            />
          </UserProfileProvider>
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
