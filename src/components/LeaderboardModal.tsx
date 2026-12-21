import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { getAvatarEmoji } from "./AvatarSelector";

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LeaderboardModal({ isOpen, onClose }: LeaderboardModalProps) {
  const leaderboard = useQuery(api.leaderboard.getCurrentMonthLeaderboard) || [];
  const currentWinner = useQuery(api.leaderboard.getCurrentWinner);

  const currentMonth = new Date().toLocaleDateString('en-US', { 
    month: 'long', 
    year: 'numeric' 
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="relative w-full max-w-2xl bg-black/80 backdrop-blur-xl border border-cyan-400/30 rounded-2xl shadow-2xl max-h-[80vh] overflow-hidden"
          >
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-cyan-400 font-orbitron">
                  🏆 GELA Leaderboard
                </h2>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>
              <p className="text-gray-400 mt-2">{currentMonth}</p>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              {/* Current Winner Banner */}
              {currentWinner && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-400/50 rounded-xl p-4 mb-6"
                >
                  <div className="text-center">
                    <div className="text-6xl mb-2">🏆</div>
                    <h3 className="text-xl font-bold text-yellow-400 mb-2">
                      GELA Pro of the Month
                    </h3>
                    <div className="flex items-center justify-center space-x-3 mb-2">
                      <div className="text-4xl">
                        {getAvatarEmoji(currentWinner.user?.avatar || "boy1")}
                      </div>
                      <div>
                        <p className="text-lg font-bold text-white">
                          {currentWinner.user?.displayName || "Anonymous"}
                        </p>
                        <p className="text-sm text-gray-400">
                          @{currentWinner.user?.username || "unknown"}
                        </p>
                      </div>
                    </div>
                    <p className="text-yellow-300 font-semibold">
                      {currentWinner.addasJoined} Addas Joined! 🎉
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      Congratulations! You're the GELA Pro of the month!
                    </p>
                  </div>
                </motion.div>
              )}

              {/* Leaderboard List */}
              {leaderboard.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <span className="text-6xl mb-4 block">📊</span>
                  <p className="text-lg mb-2">No data yet</p>
                  <p className="text-sm">Start joining addas to appear on the leaderboard!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <h4 className="text-lg font-semibold text-magenta-400 mb-4">
                    Top GELA Members
                  </h4>
                  {leaderboard.map((entry, index) => (
                    <motion.div
                      key={entry._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={`flex items-center space-x-4 p-4 rounded-xl border transition-all duration-300 ${
                        entry.isWinner
                          ? 'bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border-yellow-400/30'
                          : index < 3
                          ? 'bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border-cyan-400/30'
                          : 'bg-black/40 border-gray-700'
                      }`}
                    >
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-black/50 text-sm font-bold">
                        {index === 0 && entry.isWinner ? "👑" : `#${index + 1}`}
                      </div>
                      
                      <div className="text-3xl">
                        {getAvatarEmoji(entry.user?.avatar || "boy1")}
                      </div>
                      
                      <div className="flex-1">
                        <p className="font-semibold text-white">
                          {entry.user?.displayName || "Anonymous"}
                        </p>
                        <p className="text-sm text-gray-400">
                          @{entry.user?.username || "unknown"}
                        </p>
                      </div>
                      
                      <div className="text-right">
                        <p className="text-lg font-bold text-cyan-400">
                          {entry.addasJoined}
                        </p>
                        <p className="text-xs text-gray-400">addas joined</p>
                      </div>
                      
                      {entry.isWinner && (
                        <div className="text-2xl">🏆</div>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
