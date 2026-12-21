// src/services/notificationService.ts
import { Notification, NotificationPreferences, NotificationType } from '../types/notification';

// Mock data for notifications
const mockNotifications: Notification[] = [
  {
    id: 'notif1',
    userId: 'user1',
    type: 'mention',
    title: 'You were mentioned',
    message: 'Samudra mentioned you in a post',
    read: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 5), // 5 minutes ago
    relatedEntity: {
      type: 'post',
      id: 'post1'
    },
    sender: {
      id: 'user2',
      name: 'Samudra Das',
      avatar: '/api/placeholder/40/40'
    }
  },
  {
    id: 'notif2',
    userId: 'user1',
    type: 'comment',
    title: 'New comment',
    message: 'Priya commented on your post',
    read: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 15), // 15 minutes ago
    relatedEntity: {
      type: 'post',
      id: 'post1'
    },
    sender: {
      id: 'user3',
      name: 'Priya Sharma',
      avatar: '/api/placeholder/40/40'
    }
  },
  {
    id: 'notif3',
    userId: 'user1',
    type: 'like',
    title: 'Post liked',
    message: 'Raj liked your post',
    read: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    relatedEntity: {
      type: 'post',
      id: 'post2'
    },
    sender: {
      id: 'user4',
      name: 'Raj Patel',
      avatar: '/api/placeholder/40/40'
    }
  },
  {
    id: 'notif4',
    userId: 'user1',
    type: 'follow',
    title: 'New follower',
    message: 'Ananya started following you',
    read: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
    relatedEntity: {
      type: 'user',
      id: 'user5'
    },
    sender: {
      id: 'user5',
      name: 'Ananya Dutta',
      avatar: '/api/placeholder/40/40'
    }
  }
];

const mockPreferences: NotificationPreferences = {
  email: {
    enabled: true,
    frequency: 'immediate'
  },
  push: {
    enabled: true,
    types: ['mention', 'comment', 'like', 'follow']
  },
  inApp: {
    enabled: true,
    types: ['mention', 'comment', 'like', 'follow', 'community_update']
  }
};

export const getNotifications = async (userId: string, filters?: { 
  unread?: boolean; 
  type?: NotificationType;
  limit?: number;
}): Promise<Notification[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  let filtered = [...mockNotifications].filter(notif => notif.userId === userId);
  
  if (filters?.unread) {
    filtered = filtered.filter(notif => !notif.read);
  }
  
  if (filters?.type) {
    filtered = filtered.filter(notif => notif.type === filters.type);
  }
  
  if (filters?.limit) {
    filtered = filtered.slice(0, filters.limit);
  }
  
  // Sort by newest first
  return filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const markNotificationAsRead = async (notificationId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const notification = mockNotifications.find(notif => notif.id === notificationId);
  if (notification) {
    notification.read = true;
  }
};

export const markAllNotificationsAsRead = async (userId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  mockNotifications
    .filter(notif => notif.userId === userId)
    .forEach(notif => notif.read = true);
};

export const deleteNotification = async (notificationId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const index = mockNotifications.findIndex(notif => notif.id === notificationId);
  if (index !== -1) {
    mockNotifications.splice(index, 1);
  }
};

export const getUnreadNotificationCount = async (userId: string): Promise<number> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  return mockNotifications.filter(
    notif => notif.userId === userId && !notif.read
  ).length;
};

export const getNotificationPreferences = async (userId: string): Promise<NotificationPreferences> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  return mockPreferences;
};

export const updateNotificationPreferences = async (
  userId: string, 
  preferences: Partial<NotificationPreferences>
): Promise<NotificationPreferences> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  Object.assign(mockPreferences, preferences);
  
  return mockPreferences;
};