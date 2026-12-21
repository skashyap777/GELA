// src/types/notification.ts
export type NotificationType = 
  | 'mention'
  | 'comment'
  | 'like'
  | 'follow'
  | 'event_invite'
  | 'community_update'
  | 'system_message'
  | 'achievement';

export interface Notification {
  id: string;
  userId: string; // Recipient
  type: NotificationType;
  title: string;
  message: string;
  icon?: string; // URL to icon
  read: boolean;
  createdAt: Date;
  relatedEntity?: {
    type: 'post' | 'comment' | 'user' | 'community' | 'event';
    id: string;
  };
  sender?: {
    id: string;
    name: string;
    avatar: string;
  };
}

export interface NotificationPreferences {
  email: {
    enabled: boolean;
    frequency: 'immediate' | 'daily' | 'weekly';
  };
  push: {
    enabled: boolean;
    types: NotificationType[];
  };
  inApp: {
    enabled: boolean;
    types: NotificationType[];
  };
}