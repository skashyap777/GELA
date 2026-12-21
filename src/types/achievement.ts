// src/types/achievement.ts
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string; // URL to icon
  points: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  category: 'engagement' | 'community' | 'content' | 'milestone' | 'social';
  earnedAt?: Date;
  isEarned: boolean;
  requirements: AchievementRequirement[];
}

export interface AchievementRequirement {
  type: 'post_count' | 'comment_count' | 'like_received' | 'follow_count' | 'event_attended' | 'community_joined' | 'time_spent';
  targetValue: number;
  currentValue: number;
}

export interface UserAchievement {
  userId: string;
  achievementId: string;
  earnedAt: Date;
  progress: number; // Progress toward next achievement of same category
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  awardedAt: Date;
}