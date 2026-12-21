import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import { getAvatarEmoji } from "./AvatarSelector";

interface NotificationBellProps {
  userId: Id<"users">;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  
  const notifications = useQuery(api.notifications.getNotifications, { userId }) || [];
  const unreadCount = useQuery(api.notifications.getUnreadCount, { userId }) || 0;
  
  const markAsRead = useMutation(api.notifications.markAsRead);
  const markAllAsRead = useMutation(api.notifications.markAllAsRead);

  const handleNotificationClick = async (notificationId: Id<"notifications">) => {
    await markAsRead({ notificationId });
  };

  const handleMarkAllRead = async () => {
    await markAllAsRead({ userId });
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
    <div className="relative">
      <button
        onClick={() => setShowNotifications(!showNotifications)}
        className="relative p-2 text-cyan-400 hover:text-cyan-300 transition-colors"
      >
        <span className="text-xl">🔔</span>
        {unreadCount > 0 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </motion.div>
        )}
      </button>

      <AnimatePresence>
        {showNotifications && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setShowNotifications(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="absolute right-0 top-12 z-50 w-80 bg-black/90 backdrop-blur-xl border border-cyan-400/30 rounded-xl shadow-2xl max-h-96 overflow-hidden"
            >
              <div className="p-4 border-b border-gray-700">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-cyan-400">Notifications</h3>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      className="text-xs text-gray-400 hover:text-white transition-colors"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-gray-400">
                    <span className="text-4xl mb-2 block">🔕</span>
                    <p>No notifications yet</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <motion.div
                      key={notification._id}
                      onClick={() => handleNotificationClick(notification._id)}
                      className={`p-4 border-b border-gray-800 cursor-pointer hover:bg-white/5 transition-colors ${
                        !notification.read ? 'bg-cyan-400/5 border-l-4 border-l-cyan-400' : ''
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="text-2xl">
                          {notification.type === "new_post" && "🔥"}
                          {notification.type === "join_request" && "🤝"}
                          {notification.type === "request_approved" && "🎉"}
                          {notification.type === "request_rejected" && "😔"}
                          {notification.type === "monthly_winner" && "🏆"}
                        </div>
                        <div className="flex-1">
                          <p className="text-white font-semibold text-sm">
                            {notification.title}
                          </p>
                          <p className="text-gray-300 text-xs mt-1">
                            {notification.message}
                          </p>
                          <p className="text-gray-500 text-xs mt-2">
                            {formatTime(notification.timestamp)}
                          </p>
                        </div>
                        {!notification.read && (
                          <div className="w-2 h-2 bg-cyan-400 rounded-full"></div>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
