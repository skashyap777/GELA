// src/services/achievementService.ts
import { Achievement, UserAchievement, Badge } from '../types/achievement';

// Mock data for achievements
const mockAchievements: Achievement[] = [
  {
    id: 'ach_first_post',
    name: 'First Post',
    description: 'Make your first post',
    icon: '/api/placeholder/50/50',
    points: 10,
    rarity: 'common',
    category: 'content',
    isEarned: false,
    requirements: [
      {
        type: 'post_count',
        targetValue: 1,
        currentValue: 0
      }
    ]
  },
  {
    id: 'ach_first_like',
    name: 'First Like Received',
    description: 'Receive your first like on a post',
    icon: '/api/placeholder/50/50',
    points: 15,
    rarity: 'common',
    category: 'engagement',
    isEarned: false,
    requirements: [
      {
        type: 'like_received',
        targetValue: 1,
        currentValue: 0
      }
    ]
  },
  {
    id: 'ach_community_builder',
    name: 'Community Builder',
    description: 'Join 5 communities',
    icon: '/api/placeholder/50/50',
    points: 50,
    rarity: 'uncommon',
    category: 'community',
    isEarned: false,
    requirements: [
      {
        type: 'community_joined',
        targetValue: 5,
        currentValue: 2
      }
    ]
  },
  {
    id: 'ach_comment_king',
    name: 'Comment King',
    description: 'Make 50 comments',
    icon: '/api/placeholder/50/50',
    points: 100,
    rarity: 'rare',
    category: 'engagement',
    isEarned: false,
    requirements: [
      {
        type: 'comment_count',
        targetValue: 50,
        currentValue: 12
      }
    ]
  },
  {
    id: 'ach_networker',
    name: 'Networker',
    description: 'Follow 25 people',
    icon: '/api/placeholder/50/50',
    points: 75,
    rarity: 'uncommon',
    category: 'social',
    isEarned: false,
    requirements: [
      {
        type: 'follow_count',
        targetValue: 25,
        currentValue: 8
      }
    ]
  }
];

const mockUserAchievements: UserAchievement[] = [];

export const getAchievements = async (userId: string): Promise<Achievement[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // In a real app, we would fetch user-specific progress
  return mockAchievements;
};

export const getUserAchievements = async (userId: string): Promise<UserAchievement[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  return mockUserAchievements.filter(ua => ua.userId === userId);
};

export const getBadges = async (userId: string): Promise<Badge[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Return earned achievements as badges
  const userAchievements = await getUserAchievements(userId);
  const earnedAchievementIds = userAchievements.map(ua => ua.achievementId);
  
  return mockAchievements
    .filter(ach => ach.isEarned || earnedAchievementIds.includes(ach.id))
    .map(ach => ({
      id: ach.id,
      name: ach.name,
      description: ach.description,
      icon: ach.icon,
      color: getRarityColor(ach.rarity),
      awardedAt: userAchievements.find(ua => ua.achievementId === ach.id)?.earnedAt || new Date()
    }));
};

export const awardAchievement = async (userId: string, achievementId: string): Promise<Achievement> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const achievement = mockAchievements.find(ach => ach.id === achievementId);
  if (!achievement) {
    throw new Error('Achievement not found');
  }
  
  // Mark as earned
  achievement.isEarned = true;
  
  // Add to user achievements
  const userAchievement: UserAchievement = {
    userId,
    achievementId,
    earnedAt: new Date(),
    progress: 0
  };
  
  mockUserAchievements.push(userAchievement);
  
  return achievement;
};

export const updateAchievementProgress = async (
  userId: string, 
  requirementType: string, 
  increment: number
): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  // Update progress for matching requirements
  mockAchievements.forEach(achievement => {
    achievement.requirements.forEach(req => {
      if (req.type === requirementType) {
        req.currentValue += increment;
        
        // Check if achievement is now earned
        if (!achievement.isEarned && req.currentValue >= req.targetValue) {
          // Award the achievement
          achievement.isEarned = true;
          
          const userAchievement: UserAchievement = {
            userId,
            achievementId: achievement.id,
            earnedAt: new Date(),
            progress: 0
          };
          
          mockUserAchievements.push(userAchievement);
        }
      }
    });
  });
};

export const getUserPoints = async (userId: string): Promise<number> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const userAchievements = await getUserAchievements(userId);
  return userAchievements.reduce((total, ua) => {
    const achievement = mockAchievements.find(ach => ach.id === ua.achievementId);
    return total + (achievement ? achievement.points : 0);
  }, 0);
};

const getRarityColor = (rarity: string): string => {
  switch (rarity) {
    case 'common': return '#9CA3AF'; // gray
    case 'uncommon': return '#10B981'; // green
    case 'rare': return '#3B82F6'; // blue
    case 'epic': return '#8B5CF6'; // violet
    case 'legendary': return '#F59E0B'; // amber
    default: return '#9CA3AF';
  }
};