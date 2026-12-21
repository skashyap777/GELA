// src/types/user.ts
export interface UserProfile {
  id: string;
  userId: string; // This would be the Convex-generated ID
  username: string;
  displayName: string;
  email: string;
  avatar: string;
  bio?: string;
  location?: string;
  website?: string;
  socialLinks?: {
    twitter?: string;
    github?: string;
    linkedin?: string;
  };
  joinDate: Date;
  lastActive: Date;
  isOnline: boolean;
  preferences: {
    notifications: {
      email: boolean;
      push: boolean;
      mentions: boolean;
    };
    privacy: {
      profileVisibility: 'public' | 'friends' | 'private';
      locationSharing: boolean;
    };
  };
}

export interface UserStats {
  postsCount: number;
  followersCount: number;
  followingCount: number;
  badges: string[];
  reputation: number;
}