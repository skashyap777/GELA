import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { getAvatarEmoji } from "./AvatarSelector";
import { JoinRequestsModal } from "./JoinRequestsModal";
import { LeaderboardModal } from "./LeaderboardModal";
import { NotificationBell } from "./NotificationBell";
import { PostCard } from "./PostCard";
import { PostComposer } from "./PostComposer";
import { ProfileModal } from "./ProfileModal";
import { SuperAdminPanel } from "./SuperAdminPanel";

interface AddaUser {
  userId: Id<"users">;
  username: string;
  displayName: string;
  avatar: string;
}

type FeedFilter = "newest" | "most_joined" | "most_commented";
type Panel = "profile" | "requests" | "leaderboard" | "admin";

interface AddaDashboardProps {
  user: AddaUser;
  onProfileUpdate: (user: AddaUser) => void;
  onLogout: () => void;
}

export function AddaDashboard({ user, onProfileUpdate, onLogout }: AddaDashboardProps) {
  const [filter, setFilter] = useState<FeedFilter>("newest");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [location, setLocation] = useState<{ userLat: number; userLng: number }>();
  const [locationStatus, setLocationStatus] = useState("");
  const posts = useQuery(api.posts.getPosts, { filter, ...location });
  const isSuperAdmin = useQuery(api.users.checkIsSuperAdmin, { userId: user.userId });
  const sharedPostId = new URLSearchParams(window.location.search).get("adda");
  const sharedPost = posts?.find((post) => post._id === sharedPostId);
  const feed = posts && sharedPost
    ? [sharedPost, ...posts.filter((post) => post._id !== sharedPostId)]
    : posts;

  const closePanel = () => setPanel(null);

  function showDistances() {
    if (!navigator.geolocation) {
      setLocationStatus("Location is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ userLat: coords.latitude, userLng: coords.longitude });
        setLocationStatus("");
      },
      () => setLocationStatus("Allow location access to see how far away Addas are."),
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-white">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-orbitron text-3xl font-bold text-cyan-300">GELA</h1>
        <nav aria-label="Adda dashboard" className="flex flex-wrap items-center gap-3 text-sm">
          <NotificationBell userId={user.userId} />
          <button type="button" onClick={() => setPanel("requests")}>Join requests</button>
          <button type="button" onClick={() => setPanel("leaderboard")}>Leaderboard</button>
          <button type="button" onClick={() => setPanel("profile")}>
            {getAvatarEmoji(user.avatar)} {user.displayName}
          </button>
          {isSuperAdmin && <button type="button" onClick={() => setPanel("admin")}>Admin</button>}
          <button type="button" onClick={onLogout}>Sign out</button>
        </nav>
      </header>

      <PostComposer userId={user.userId} />

      <section aria-labelledby="adda-feed" className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="adda-feed" className="text-xl font-semibold">Discover Addas</h2>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {!location && <button type="button" onClick={showDistances}>Show distances</button>}
            <select
              aria-label="Sort Addas"
              className="rounded border border-cyan-400/30 bg-black px-3 py-2 text-white"
              value={filter}
              onChange={(event) => setFilter(event.target.value as FeedFilter)}
            >
              <option value="newest">Newest</option>
              <option value="most_joined">Most joined</option>
              <option value="most_commented">Most commented</option>
            </select>
          </div>
        </div>
        {locationStatus && <p role="status">{locationStatus}</p>}
        {feed === undefined && <p role="status">Loading Addas…</p>}
        {feed?.length === 0 && <p>Start an Adda to get the conversation going.</p>}
        {feed?.map((post) => (
          <PostCard key={post._id} post={post} currentUserId={user.userId} isSuperAdmin={isSuperAdmin} />
        ))}
      </section>

      {panel === "requests" && <JoinRequestsModal isOpen onClose={closePanel} userId={user.userId} />}
      {panel === "leaderboard" && <LeaderboardModal isOpen onClose={closePanel} />}
      {panel === "profile" && <ProfileModal isOpen onClose={closePanel} user={user} onUpdate={onProfileUpdate} />}
      {panel === "admin" && isSuperAdmin && (
        <SuperAdminPanel isOpen onClose={closePanel} adminUserId={user.userId} />
      )}
    </main>
  );
}
