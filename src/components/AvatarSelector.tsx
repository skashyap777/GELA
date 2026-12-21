import { motion } from "framer-motion";

interface AvatarSelectorProps {
  selectedAvatar: string;
  onSelect: (avatar: string) => void;
}

const FACE_AVATARS = [
  { id: "boy1", emoji: "👦🏽" },
  { id: "girl1", emoji: "👧🏽" },
  { id: "boy2", emoji: "🧑🏽" },
  { id: "girl2", emoji: "👩🏽" },
  { id: "boy3", emoji: "👨🏽" },
  { id: "girl3", emoji: "👱🏽‍♀️" },
  { id: "boy4", emoji: "👱🏽‍♂️" },
  { id: "girl4", emoji: "👩🏽‍🦱" },
  { id: "boy5", emoji: "👨🏽‍🦱" },
  { id: "girl5", emoji: "👩🏽‍🦳" },
  { id: "boy6", emoji: "👨🏽‍🦳" },
  { id: "girl6", emoji: "👩🏽‍🦲" },
  { id: "boy7", emoji: "👨🏽‍🦲" },
  { id: "girl7", emoji: "🧔🏽‍♀️" },
  { id: "boy8", emoji: "🧔🏽‍♂️" },
  { id: "girl8", emoji: "👸🏽" },
];

export function AvatarSelector({ selectedAvatar, onSelect }: AvatarSelectorProps) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-cyan-400 font-rajdhani">
        Choose Your Vibe ✨
      </h3>
      
      <div className="grid grid-cols-4 gap-3 max-h-48 overflow-y-auto">
        {FACE_AVATARS.map((avatar) => (
          <motion.button
            key={avatar.id}
            onClick={() => onSelect(avatar.id)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className={`
              relative p-3 rounded-xl border-2 transition-all duration-300
              ${selectedAvatar === avatar.id 
                ? 'border-cyan-400 bg-cyan-400/20' 
                : 'border-gray-600 hover:border-gray-400 bg-black/30'
              }
            `}
          >
            <div className="text-3xl">{avatar.emoji}</div>
            
            {selectedAvatar === avatar.id && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-400 rounded-full flex items-center justify-center"
              >
                <span className="text-black text-xs">✓</span>
              </motion.div>
            )}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

export function getAvatarEmoji(avatarId: string): string {
  const avatar = FACE_AVATARS.find(a => a.id === avatarId);
  return avatar?.emoji || "🧑🏽";
}
