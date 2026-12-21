// src/components/NotificationBadge.tsx
import React, { useState, useEffect } from 'react';
import { getUnreadNotificationCount } from '../services/notificationService';
import { motion } from 'framer-motion';
import { Bell } from 'lucide-react';

interface NotificationBadgeProps {
  userId: string;
  onClick?: () => void;
  className?: string;
}

const NotificationBadge: React.FC<NotificationBadgeProps> = ({ 
  userId, 
  onClick,
  className = '' 
}) => {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCount = async () => {
      try {
        setLoading(true);
        const unreadCount = await getUnreadNotificationCount(userId);
        setCount(unreadCount);
      } catch (error) {
        console.error('Error fetching notification count:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCount();
    
    // Set up polling for updates (in a real app, you'd use WebSocket or Server-Sent Events)
    const interval = setInterval(fetchCount, 30000); // Every 30 seconds
    
    return () => clearInterval(interval);
  }, [userId]);

  return (
    <button 
      className={`relative p-2 rounded-full hover:bg-cyan-500/10 transition-colors ${className}`}
      onClick={onClick}
    >
      <Bell className="text-white" size={20} />
      
      {count > 0 && (
        <motion.span
          className="absolute top-0 right-0 bg-error text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          key={count}
        >
          {count > 99 ? '99+' : count}
        </motion.span>
      )}
    </button>
  );
};

export default NotificationBadge;