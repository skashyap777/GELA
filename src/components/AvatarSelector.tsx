import { Check } from "lucide-react";

const avatars = [
  ["girl1", "Warm smile"], ["boy1", "Starry-eyed"], ["girl2", "Wink"], ["boy2", "Shy smile"],
  ["boy3", "Sleepy"], ["girl3", "Surprised"], ["boy4", "Laughing"], ["girl4", "Curious"],
  ["girl5", "Determined"], ["boy5", "Blushing"], ["girl6", "Cheeky"], ["boy6", "Content"],
  ["girl7", "Thoughtful"], ["boy7", "Puffed cheeks"], ["girl8", "Sunglasses"], ["boy8", "Bright-eyed grin"],
] as const;

const avatarSheet = `${import.meta.env.BASE_URL}avatar-expressions.jpg`;

export function Avatar({ id, name, className = "size-9" }: { id?: string; name: string; className?: string }) {
  const index = avatars.findIndex(([value]) => value === id);
  const tile = index < 0 ? 1 : index;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0] ?? "").join("");
  return (
    <span aria-hidden="true" className={`godhuli-avatar inline-grid shrink-0 place-items-center rounded-full font-bold uppercase ${className}`}>
      {initials || "G"}
      <span className="godhuli-avatar-art" style={{
        backgroundImage: `url("${avatarSheet}")`,
        backgroundPosition: `${(tile % 4) * 100 / 3}% ${Math.floor(tile / 4) * 100 / 3}%`,
      }} />
    </span>
  );
}

export function AvatarSelector({ selectedAvatar, onSelect, name = "Godhuli" }: {
  selectedAvatar: string; onSelect: (avatar: string) => void; name?: string;
}) {
  return (
    <fieldset className="godhuli-avatar-picker min-w-0">
      <legend className="mb-2 font-semibold">Choose an avatar</legend>
      <div className="godhuli-avatar-grid">
        {avatars.map(([id, expression]) => (
          <button type="button" key={id} aria-label={expression} title={expression}
            aria-pressed={selectedAvatar === id} onClick={() => onSelect(id)}
            className="godhuli-avatar-option">
            <Avatar id={id} name={name} className="size-10 text-xs" />
            {selectedAvatar === id && <span className="godhuli-avatar-check"><Check size={12} aria-hidden="true" /></span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
