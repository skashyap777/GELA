import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";
import { getAvatarEmoji } from "./AvatarSelector";

interface JoinRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: Id<"users">;
}

export function JoinRequestsModal({ isOpen, onClose, userId }: JoinRequestsModalProps) {
  const pendingRequests = useQuery(api.joinRequests.getPendingRequests, { userId }) || [];
  const respondToRequest = useMutation(api.joinRequests.respondToJoinRequest);

  const handleResponse = async (requestId: Id<"joinRequests">, response: "approved" | "rejected") => {
    try {
      await respondToRequest({ requestId, response });
      toast.success(response === "approved" ? "Request approved! 🎉" : "Request declined");
    } catch (error) {
      toast.error("Failed to respond to request");
    }
  };

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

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
                  Join Requests ({pendingRequests.length})
                </h2>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              {pendingRequests.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <span className="text-6xl mb-4 block">🤝</span>
                  <p className="text-lg mb-2">No pending requests</p>
                  <p className="text-sm">Join requests will appear here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingRequests.map((request) => (
                    <motion.div
                      key={request._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-black/40 border border-gray-700 rounded-xl p-4"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className="text-3xl">
                            {getAvatarEmoji(request.requester?.avatar || "boy1")}
                          </div>
                          <div>
                            <p className="font-semibold text-white">
                              {request.requester?.displayName || "Anonymous"}
                            </p>
                            <p className="text-sm text-gray-400">
                              @{request.requester?.username || "unknown"}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-gray-500">
                          {formatTime(request.timestamp)}
                        </span>
                      </div>

                      <div className="mb-4">
                        <p className="text-sm text-gray-300 mb-2">
                          Wants to join your adda:
                        </p>
                        <div className="bg-black/50 rounded-lg p-3">
                          <div className="flex items-center space-x-2 mb-2">
                            <span>📍</span>
                            <span className="text-cyan-300 font-semibold">
                              {request.post.location}
                            </span>
                          </div>
                          <p className="text-gray-200 text-sm">
                            {request.post.content}
                          </p>
                        </div>
                      </div>

                      <div className="flex space-x-3">
                        <button
                          onClick={() => handleResponse(request._id, "approved")}
                          className="flex-1 py-2 px-4 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-400/50 text-green-300 rounded-lg hover:from-green-500/30 hover:to-emerald-500/30 transition-all duration-300 text-sm font-semibold"
                        >
                          ✓ Approve
                        </button>
                        <button
                          onClick={() => handleResponse(request._id, "rejected")}
                          className="flex-1 py-2 px-4 bg-gradient-to-r from-red-500/20 to-pink-500/20 border border-red-400/50 text-red-300 rounded-lg hover:from-red-500/30 hover:to-pink-500/30 transition-all duration-300 text-sm font-semibold"
                        >
                          ✗ Decline
                        </button>
                      </div>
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
