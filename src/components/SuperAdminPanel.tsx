import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";
import { getAvatarEmoji } from "./AvatarSelector";
import { useState } from "react";

interface SuperAdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  adminUserId: Id<"users">;
}

export function SuperAdminPanel({ isOpen, onClose, adminUserId }: SuperAdminPanelProps) {
  const [activeTab, setActiveTab] = useState<"users" | "posts">("users");
  
  const allPosts = useQuery(api.posts.getPosts, {}) || [];
  const deleteUser = useMutation(api.superadmin.deleteUser);
  const deletePost = useMutation(api.superadmin.deletePost);

  const handleDeleteUser = async (targetUserId: Id<"users">, displayName: string) => {
    if (confirm(`Are you sure you want to delete user "${displayName}"? This action cannot be undone and will delete all their posts, comments, and data.`)) {
      try {
        await deleteUser({ adminUserId, targetUserId });
        toast.success("User deleted successfully");
      } catch (error) {
        toast.error("Failed to delete user");
      }
    }
  };

  const handleDeletePost = async (postId: Id<"posts">, location: string) => {
    if (confirm(`Are you sure you want to delete the post at "${location}"? This action cannot be undone.`)) {
      try {
        await deletePost({ adminUserId, postId });
        toast.success("Post deleted successfully");
      } catch (error) {
        toast.error("Failed to delete post");
      }
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  // Get unique users from posts
  const uniqueUsers = Array.from(
    new Map(
      allPosts
        .filter(post => post.author)
        .map(post => [post.author!._id, post.author!])
    ).values()
  );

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
            className="relative w-full max-w-4xl bg-black/80 backdrop-blur-xl border border-red-400/30 rounded-2xl shadow-2xl max-h-[80vh] overflow-hidden"
          >
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-red-400 font-orbitron flex items-center space-x-2">
                  <span>⚡</span>
                  <span>SuperAdmin Panel</span>
                </h2>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>
              
              {/* Tabs */}
              <div className="flex space-x-4 mt-4">
                <button
                  onClick={() => setActiveTab("users")}
                  className={`px-4 py-2 rounded-lg transition-all ${
                    activeTab === "users"
                      ? "bg-red-500/20 border border-red-400/50 text-red-300"
                      : "bg-black/40 border border-gray-600 text-gray-400 hover:text-white"
                  }`}
                >
                  👥 Users ({uniqueUsers.length})
                </button>
                <button
                  onClick={() => setActiveTab("posts")}
                  className={`px-4 py-2 rounded-lg transition-all ${
                    activeTab === "posts"
                      ? "bg-red-500/20 border border-red-400/50 text-red-300"
                      : "bg-black/40 border border-gray-600 text-gray-400 hover:text-white"
                  }`}
                >
                  📝 Posts ({allPosts.length})
                </button>
              </div>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto">
              {activeTab === "users" && (
                <div className="space-y-3">
                  {uniqueUsers.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                      <p>No users found</p>
                    </div>
                  ) : (
                    uniqueUsers.map((user) => (
                      <motion.div
                        key={user._id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center justify-between p-4 bg-black/40 border border-gray-700 rounded-xl hover:border-red-400/30 transition-colors"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="text-3xl">
                            {getAvatarEmoji(user.avatar || "boy1")}
                          </div>
                          <div>
                            <p className="font-semibold text-white">
                              {user.displayName}
                            </p>
                            <p className="text-sm text-gray-400">
                              @{user.username}
                            </p>
                            <p className="text-xs text-gray-500">
                              Last active: {formatTime(user.lastActive)}
                            </p>
                          </div>
                        </div>
                        
                        <button
                          onClick={() => handleDeleteUser(user._id, user.displayName)}
                          className="px-4 py-2 bg-red-500/20 border border-red-400/50 text-red-300 rounded-lg hover:bg-red-500/30 transition-all text-sm font-semibold"
                        >
                          🗑️ Delete User
                        </button>
                      </motion.div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "posts" && (
                <div className="space-y-3">
                  {allPosts.length === 0 ? (
                    <div className="text-center py-12 text-gray-400">
                      <p>No posts found</p>
                    </div>
                  ) : (
                    allPosts.map((post) => (
                      <motion.div
                        key={post._id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="p-4 bg-black/40 border border-gray-700 rounded-xl hover:border-red-400/30 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <div className="text-2xl">
                              {getAvatarEmoji(post.author?.avatar || "boy1")}
                            </div>
                            <div>
                              <p className="font-semibold text-white text-sm">
                                {post.author?.displayName || "Anonymous"}
                              </p>
                              <p className="text-xs text-gray-400">
                                {formatTime(post.timestamp)}
                              </p>
                            </div>
                          </div>
                          
                          <button
                            onClick={() => handleDeletePost(post._id, post.location)}
                            className="px-3 py-1 bg-red-500/20 border border-red-400/50 text-red-300 rounded-lg hover:bg-red-500/30 transition-all text-xs font-semibold"
                          >
                            🗑️ Delete
                          </button>
                        </div>
                        
                        <div className="mb-2">
                          <div className="flex items-center space-x-2 text-cyan-300 text-sm mb-2">
                            <span>📍</span>
                            <span className="font-semibold">{post.location}</span>
                          </div>
                          <p className="text-gray-200 text-sm">
                            {post.content}
                          </p>
                        </div>
                        
                        <div className="flex items-center space-x-4 text-xs text-gray-400">
                          <span>👥 {post.participantCount}</span>
                          <span>💬 {post.commentCount}</span>
                          <span>📤 {post.shareCount}</span>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
