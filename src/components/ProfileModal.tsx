import { sessionStorageKey } from "../lib/session";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";
import { AvatarSelector, getAvatarEmoji } from "./AvatarSelector";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    userId: Id<"users">;
    username: string;
    displayName: string;
    avatar: string;
  };
  onUpdate: (userData: { userId: Id<"users">; username: string; displayName: string; avatar: string }) => void;
}

export function ProfileModal({ isOpen, onClose, user, onUpdate }: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [selectedAvatar, setSelectedAvatar] = useState(user.avatar);
  const [isUpdating, setIsUpdating] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const updateProfile = useMutation(api.users.updateProfile);
  const deleteAccount = useMutation(api.users.deleteAccount);

  const handleUpdate = async () => {
    if (!displayName.trim()) {
      toast.error("Display name cannot be empty");
      return;
    }

    setIsUpdating(true);
    try {
      await updateProfile({
        userId: user.userId,
        displayName: displayName.trim(),
        avatar: selectedAvatar,
      });
      
      onUpdate({
        ...user,
        displayName: displayName.trim(),
        avatar: selectedAvatar,
      });
      
      toast.success("Profile updated! ✨");
      onClose();
    } catch (error) {
      toast.error("Failed to update profile");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount({ userId: user.userId });
      toast.success("Account deleted successfully");
      localStorage.removeItem(sessionStorageKey);
      window.location.reload();
    } catch (error) {
      toast.error("Failed to delete account");
      setIsDeleting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="relative w-full max-w-md bg-black/80 backdrop-blur-xl border border-cyan-400/30 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-cyan-400 font-orbitron">
                Edit Profile
              </h2>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {/* Current Avatar Display */}
              <div className="text-center">
                <div className="text-6xl mb-2">
                  {getAvatarEmoji(selectedAvatar)}
                </div>
                <p className="text-sm text-gray-400">Current Avatar</p>
              </div>

              {/* Avatar Selector */}
              <AvatarSelector 
                selectedAvatar={selectedAvatar}
                onSelect={setSelectedAvatar}
              />

              {/* Display Name */}
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-2">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-3 bg-black/50 border border-cyan-400/30 rounded-lg text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors"
                  disabled={isUpdating}
                />
              </div>

              {/* Username (Read-only) */}
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-2">
                  Username (Cannot be changed)
                </label>
                <input
                  type="text"
                  value={user.username}
                  disabled
                  className="w-full px-4 py-3 bg-gray-800/50 border border-gray-600 rounded-lg text-gray-400 cursor-not-allowed"
                />
              </div>

              {/* Actions */}
              <div className="flex space-x-4">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 px-6 border border-gray-600 text-gray-300 rounded-lg hover:border-gray-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdate}
                  disabled={isUpdating || !displayName.trim()}
                  className="flex-1 py-3 px-6 bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-bold rounded-lg hover:from-cyan-400 hover:to-blue-400 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdating ? "Updating..." : "Save Changes"}
                </button>
              </div>

              {/* Delete Account Section */}
              <div className="border-t border-gray-700 pt-6">
                <h3 className="text-lg font-semibold text-red-400 mb-3">Danger Zone</h3>
                
                {!showDeleteConfirm ? (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="w-full py-3 px-6 bg-red-600/20 border border-red-500/50 text-red-300 rounded-lg hover:bg-red-600/30 transition-colors"
                  >
                    Delete Account
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-red-500/10 border border-red-400/30 rounded-lg p-4">
                      <p className="text-red-300 text-sm mb-2">
                        ⚠️ This action cannot be undone. All your posts, comments, and data will be permanently deleted.
                      </p>
                    </div>
                    
                    <div className="flex space-x-3">
                      <button
                        onClick={() => setShowDeleteConfirm(false)}
                        className="flex-1 py-2 px-4 border border-gray-600 text-gray-300 rounded-lg hover:border-gray-400 transition-colors text-sm"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleDeleteAccount}
                        disabled={isDeleting}
                        className="flex-1 py-2 px-4 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 text-sm font-semibold"
                      >
                        {isDeleting ? "Deleting..." : "Yes, Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
