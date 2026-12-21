// src/services/userService.ts
import { UserProfile, UserStats } from '../types/user';

// Mock user data - in a real app, this would come from Convex
const mockUsers: Record<string, UserProfile> = {
  'user1': {
    id: 'user1',
    userId: 'user1_convex_id',
    username: 'samudra_das',
    displayName: 'Samudra Das',
    email: 'samudra@example.com',
    avatar: '/api/placeholder/100/100',
    bio: 'Tech enthusiast and developer',
    location: 'Guwahati, India',
    website: 'https://samudra.dev',
    socialLinks: {
      twitter: '@samudra_das',
      github: 'samudra-das',
      linkedin: 'samudra-das'
    },
    joinDate: new Date('2023-01-15'),
    lastActive: new Date(),
    isOnline: true,
    preferences: {
      notifications: {
        email: true,
        push: true,
        mentions: true
      },
      privacy: {
        profileVisibility: 'public',
        locationSharing: false
      }
    }
  }
};

const mockUserStats: Record<string, UserStats> = {
  'user1': {
    postsCount: 42,
    followersCount: 128,
    followingCount: 89,
    badges: ['Early Adopter', 'Top Contributor'],
    reputation: 1250
  }
};

export const getUserProfile = async (userId: string): Promise<UserProfile> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  const user = mockUsers[userId];
  if (!user) {
    throw new Error('User not found');
  }
  
  return user;
};

export const updateUserProfile = async (userId: string, updates: Partial<UserProfile>): Promise<UserProfile> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  if (!mockUsers[userId]) {
    throw new Error('User not found');
  }
  
  mockUsers[userId] = { ...mockUsers[userId], ...updates };
  return mockUsers[userId];
};

export const getUserStats = async (userId: string): Promise<UserStats> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const stats = mockUserStats[userId];
  if (!stats) {
    throw new Error('User stats not found');
  }
  
  return stats;
};

export const followUser = async (followerId: string, targetUserId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // In a real app, this would update the database
  console.log(`User ${followerId} followed user ${targetUserId}`);
};

export const unfollowUser = async (followerId: string, targetUserId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // In a real app, this would update the database
  console.log(`User ${followerId} unfollowed user ${targetUserId}`);
};