import { useState } from "react";
import { motion } from "framer-motion";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";

interface PostComposerProps {
  userId: Id<"users">;
}

const GUWAHATI_LOCATIONS = [
  "Fancy Bazaar", "Pan Bazaar", "Paltan Bazaar", "Uzan Bazaar",
  "Ganeshguri", "Six Mile", "Dispur", "Kahilipara", "Beltola",
  "Hatigaon", "Jalukbari", "Adabari", "Maligaon", "Chandmari",
  "Zoo Road", "GS Road", "Rajgarh Road", "VIP Road", "NH Road",
  "Lokhra", "Khanapara", "Basistha", "Garchuk", "Narengi"
];

export function PostComposer({ userId }: PostComposerProps) {
  const [content, setContent] = useState("");
  const [location, setLocation] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);

  const createPost = useMutation(api.posts.createPost);

  const handlePost = async () => {
    if (!content.trim()) {
      toast.error("Write something for the adda!");
      return;
    }

    if (!location.trim()) {
      toast.error("Select your adda location!");
      return;
    }

    let scheduledTimestamp = undefined;
    if (scheduledDate && scheduledTime) {
      const dateTime = new Date(`${scheduledDate}T${scheduledTime}`);
      if (dateTime.getTime() < Date.now()) {
        toast.error("Scheduled time must be in the future!");
        return;
      }
      scheduledTimestamp = dateTime.getTime();
    }

    setIsPosting(true);
    try {
      await createPost({
        authorId: userId,
        content: content.trim(),
        location: location.trim(),
        scheduledTime: scheduledTimestamp,
      });
      setContent("");
      setLocation("");
      setScheduledDate("");
      setScheduledTime("");
      toast.success("Adda posted! Others can join now 🔥");
    } catch (error) {
      toast.error("Failed to post. Try again!");
    } finally {
      setIsPosting(false);
    }
  };

  const getCurrentDateTime = () => {
    const now = new Date();
    return now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  };

  const getMinDateTime = () => {
    const now = new Date();
    return now.toISOString().slice(0, 16);
  };

  const filteredLocations = GUWAHATI_LOCATIONS.filter(loc =>
    loc.toLowerCase().includes(location.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/40 backdrop-blur-xl border border-cyan-400/30 rounded-2xl p-6 mb-8"
    >
      <h2 className="text-xl font-bold text-cyan-400 mb-4 font-rajdhani">
        Start an Adda ☕
      </h2>
      
      <div className="space-y-4">
        {/* Date/Time Display */}
        <div className="flex items-center space-x-2 text-sm text-gray-400">
          <span>📅</span>
          <span>{getCurrentDateTime()}</span>
        </div>

        {/* Location Input */}
        <div className="relative">
          <input
            type="text"
            placeholder="Aji Kot Guys?"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setShowLocationDropdown(true);
            }}
            onFocus={() => setShowLocationDropdown(true)}
            className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors"
            disabled={isPosting}
          />
          
          {/* Location Dropdown */}
          {showLocationDropdown && location && filteredLocations.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-black/90 border border-cyan-400/30 rounded-lg max-h-40 overflow-y-auto">
              {filteredLocations.slice(0, 5).map((loc) => (
                <button
                  key={loc}
                  onClick={() => {
                    setLocation(loc);
                    setShowLocationDropdown(false);
                  }}
                  className="w-full px-4 py-2 text-left text-white hover:bg-cyan-400/20 transition-colors"
                >
                  📍 {loc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Schedule Time */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Date (Optional)</label>
            <input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white focus:border-cyan-400 focus:outline-none transition-colors"
              disabled={isPosting}
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Time (Optional)</label>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white focus:border-cyan-400 focus:outline-none transition-colors"
              disabled={isPosting}
            />
          </div>
        </div>

        {/* Content Input */}
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What's the plan? Chai? Food? Just chill? Let others know..."
          className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors resize-none"
          rows={3}
          maxLength={280}
          disabled={isPosting}
        />
        
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-400 space-y-1">
            <div>{content.length}/280 characters</div>
            <div className="text-xs text-orange-300">⏰ Expires in 7 days</div>
            {scheduledDate && scheduledTime && (
              <div className="text-xs text-green-300">
                📅 Scheduled for {new Date(`${scheduledDate}T${scheduledTime}`).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  dateStyle: 'short',
                  timeStyle: 'short'
                })}
              </div>
            )}
          </div>
          
          <button
            onClick={handlePost}
            disabled={isPosting || !content.trim() || !location.trim()}
            className="px-6 py-2 bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-bold rounded-lg hover:from-cyan-400 hover:to-blue-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPosting ? "Posting..." : "Start Adda"}
          </button>
        </div>
      </div>
      
      {/* Click outside to close dropdown */}
      {showLocationDropdown && (
        <div 
          className="fixed inset-0 z-5" 
          onClick={() => setShowLocationDropdown(false)}
        />
      )}
    </motion.div>
  );
}
