// src/components/NotificationPanel.tsx
import React, { useState, useEffect } from 'react';
import { Notification, NotificationType } from '../types/notification';
import { 
  getNotifications, 
  markNotificationAsRead, 
  markAllNotificationsAsRead, 
  deleteNotification, 
  getUnreadNotificationCount 
} from '../services/notificationService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bell, 
  BellRing, 
  X, 
  Check, 
  CheckAll, 
  MessageSquare, 
  Heart, 
  UserPlus, 
  Trophy,
  Calendar,
  Users
} from 'lucide-react';

interface NotificationPanelProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ 
  userId, 
  isOpen, 
  onClose 
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, activeTab]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const filters = activeTab === 'unread' ? { unread: true } : {};
      const data = await getNotifications(userId, filters);
      setNotifications(data);
      
      const unread = await getUnreadNotificationCount(userId);
      setUnreadCount(unread);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      await markNotificationAsRead(id);
      setNotifications(prev => 
        prev.map(notif => 
          notif.id === id ? { ...notif, read: true } : notif
        )
      );
      setUnreadCount(prev => prev - 1);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead(userId);
      setNotifications(prev => 
        prev.map(notif => ({ ...notif, read: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id);
      setNotifications(prev => prev.filter(notif => notif.id !== id));
      if (!notifications.find(n => n.id === id)?.read) {
        setUnreadCount(prev => prev - 1);
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'mention': return <MessageSquare className="text-primary" size={16} />;
      case 'comment': return <MessageSquare className="text-primary" size={16} />;
      case 'like': return <Heart className="text-primary" size={16} />;
      case 'follow': return <UserPlus className="text-primary" size={16} />;
      case 'event_invite': return <Calendar className="text-primary" size={16} />;
      case 'community_update': return <Users className="text-primary" size={16} />;
      case 'achievement': return <Trophy className="text-primary" size={16} />;
      default: return <Bell className="text-primary" size={16} />;
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  };

  if (!isOpen) return null;

  return (
    <motion.div 
      className="fixed inset-0 z-50 flex justify-end"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Backdrop */}
      <motion.div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      
      {/* Panel */}
      <motion.div 
        className="relative w-full max-w-md h-full bg-black border-l border-cyan-500/30 shadow-xl"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'tween', ease: 'easeInOut' }}
      >
        <div className="p-6 pb-20">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white flex items-center">
              <BellRing className="mr-2" size={20} />
              Notifications
              {unreadCount > 0 && (
                <span className="ml-2 bg-primary text-purple-900 text-xs font-bold px-2 py-1 rounded-full">
                  {unreadCount}
                </span>
              )}
            </h2>
            <button 
              className="text-neutral-400 hover:text-white"
              onClick={onClose}
            >
              <X size={20} />
            </button>
          </div>
          
          {/* Tabs */}
          <div className="flex border-b border-cyan-500/30 mb-4">
            <button
              className={`pb-2 px-4 font-medium ${
                activeTab === 'all' 
                  ? 'text-primary border-b-2 border-primary' 
                  : 'text-neutral-400 hover:text-white'
              }`}
              onClick={() => setActiveTab('all')}
            >
              All
            </button>
            <button
              className={`pb-2 px-4 font-medium ${
                activeTab === 'unread' 
                  ? 'text-primary border-b-2 border-primary' 
                  : 'text-neutral-400 hover:text-white'
              }`}
              onClick={() => setActiveTab('unread')}
            >
              Unread
              {unreadCount > 0 && (
                <span className="ml-1 bg-primary/20 text-primary text-xs px-1.5 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
          
          {/* Actions */}
          <div className="flex justify-between mb-4">
            <AnimatedButton 
              variant="ghost" 
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={unreadCount === 0}
            >
              <CheckAll size={16} className="mr-1" />
              Mark all as read
            </AnimatedButton>
          </div>
          
          {/* Notifications List */}
          <div className="space-y-3">
            <AnimatePresence>
              {loading ? (
                <LoadingWrapper loading={true} skeleton={true} skeletonCount={3} />
              ) : notifications.length === 0 ? (
                <div className="text-center py-12">
                  <Bell className="mx-auto text-neutral-600 mb-2" size={48} />
                  <p className="text-neutral-400">No notifications</p>
                  <p className="text-sm text-neutral-500 mt-1">
                    {activeTab === 'unread' 
                      ? 'All caught up!' 
                      : 'Your notifications will appear here'}
                  </p>
                </div>
              ) : (
                notifications.map(notification => (
                  <motion.div
                    key={notification.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className={`p-4 rounded-lg border ${
                      notification.read 
                        ? 'bg-black/20 border-cyan-500/20' 
                        : 'bg-primary/5 border-primary'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <div className="mt-0.5">
                        {getNotificationIcon(notification.type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between">
                          <h3 className={`font-medium ${
                            notification.read ? 'text-white' : 'text-primary'
                          }`}>
                            {notification.title}
                          </h3>
                          {!notification.read && (
                            <span className="bg-primary w-2 h-2 rounded-full flex-shrink-0 mt-1.5"></span>
                          )}
                        </div>
                        
                        <p className="text-sm text-neutral-300 mt-1">
                          {notification.message}
                        </p>
                        
                        {notification.sender && (
                          <div className="flex items-center mt-2">
                            <img
                              src={notification.sender.avatar}
                              alt={notification.sender.name}
                              className="w-6 h-6 rounded-full mr-2"
                            />
                            <span className="text-xs text-neutral-400">
                              {notification.sender.name}
                            </span>
                          </div>
                        )}
                        
                        <p className="text-xs text-neutral-500 mt-2">
                          {formatDate(notification.createdAt)}
                        </p>
                      </div>
                      
                      <div className="flex flex-col space-y-2">
                        {!notification.read && (
                          <AnimatedButton
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMarkAsRead(notification.id)}
                          >
                            <Check size={14} />
                          </AnimatedButton>
                        )}
                        <AnimatedButton
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(notification.id)}
                        >
                          <X size={14} />
                        </AnimatedButton>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default NotificationPanel;