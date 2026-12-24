import { CalendarDays, ChevronRight, MapPin } from "lucide-react";
import { addaRequestLabel, addaUrl, formatTime, wrappedUpLabel, type Adda } from "../lib/adda";
import { addaPhoto, journalPhotoUrl } from "../lib/addaPhotos";
import { localityDistance } from "../lib/localityDistance";

export function AddaList({ posts, onOpen, coordinates, grouped = false, personal = false }: {
  posts: Adda[]; onOpen: (id: string) => void; coordinates?: GeolocationCoordinates;
  grouped?: boolean; personal?: boolean;
}) {
  if (!posts.length) return null;
  const Title = grouped ? "h3" : "h2";
  return <ul className="godhuli-adda-list">
    {posts.map((post) => {
      const distance = coordinates && localityDistance(coordinates, post.location);
      const cost = post.cost === null ? "Ask host for cost" : post.cost === 0 ? "Free" : `₹${post.cost} per person`;
      const availability = post.status === "cancelled" ? "Cancelled" : post.status === "completed" ? wrappedUpLabel
        : !post.signupsOpen ? "Signups closed" : post.spotsLeft === null ? null
          : post.spotsLeft === 0 ? "Waitlist open" : `${post.spotsLeft} ${post.spotsLeft === 1 ? "spot" : "spots"} left`;
      const request = personal ? addaRequestLabel(post) : null;
      return <li key={post._id}>
        <a className="godhuli-adda-row" href={addaUrl(post._id).href} onClick={(event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          onOpen(post._id);
        }}>
          <div className="godhuli-adda-row-copy">
            <Title className="godhuli-adda-row-title">{post.title ?? post.activity}</Title>
            <p><MapPin size={14} aria-hidden="true" /><span>{post.location}{distance !== undefined ? ` · ${distance} km` : ""}</span></p>
            <p><CalendarDays size={14} aria-hidden="true" /><span>{formatTime(post.scheduledTime)}</span></p>
            <p className="godhuli-adda-row-meta">{[cost, availability, request].filter(Boolean).join(" · ")}</p>
          </div>
          <img src={journalPhotoUrl(addaPhoto(post))} alt="" width={80} height={80} loading="lazy" decoding="async" />
          <ChevronRight className="godhuli-adda-row-chevron" size={17} aria-hidden="true" />
        </a>
      </li>;
    })}
  </ul>;
}
