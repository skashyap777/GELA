// src/components/AchievementSystem.tsx
import React, { useState, useEffect } from 'react';
import { Achievement, Badge } from '../types/achievement';
import { getAchievements, getBadges, getUserPoints } from '../services/achievementService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Star, Award, Target, Sparkles } from 'lucide-react';

interface AchievementSystemProps {
  userId: string;
}

const AchievementSystem: React.FC<AchievementSystemProps> = ({ userId }) => {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [points, setPoints] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'earned' | 'available'>('all');

  useEffect(() => {
    fetchAchievements();
  }, [userId, activeTab]);

  const fetchAchievements = async () => {
    try {
      setLoading(true);
      const [achievementsData, badgesData, pointsData] = await Promise.all([
        getAchievements(userId),
        getBadges(userId),
        getUserPoints(userId)
      ]);
      
      setAchievements(achievementsData);
      setBadges(badgesData);
      setPoints(pointsData);
    } catch (error) {
      console.error('Error fetching achievements:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'from-gray-400 to-gray-600';
      case 'uncommon': return 'from-green-400 to-green-600';
      case 'rare': return 'from-blue-400 to-blue-600';
      case 'epic': return 'from-purple-400 to-purple-600';
      case 'legendary': return 'from-yellow-400 to-orange-500';
      default: return 'from-gray-400 to-gray-600';
    }
  };

  const getRarityBorder = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'border-gray-500';
      case 'uncommon': return 'border-green-500';
      case 'rare': return 'border-blue-500';
      case 'epic': return 'border-purple-500';
      case 'legendary': return 'border-yellow-400';
      default: return 'border-gray-500';
    }
  };

  const getRarityIcon = (rarity: string) => {
    switch (rarity) {
      case 'legendary': return <Sparkles className="text-yellow-400" size={16} />;
      case 'epic': return <Star className="text-purple-400" size={16} />;
      case 'rare': return <Target className="text-blue-400" size={16} />;
      default: return <Trophy className="text-gray-400" size={16} />;
    }
  };

  const filteredAchievements = achievements.filter(ach => {
    if (activeTab === 'earned') return ach.isEarned;
    if (activeTab === 'available') return !ach.isEarned;
    return true;
  });

  if (loading) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-white flex items-center">
          <Trophy className="mr-2" size={24} />
          Achievements & Badges
        </h2>
        <div className="bg-gradient-to-r from-primary to-magenta-500 text-purple-900 px-4 py-2 rounded-full font-bold">
          {points} Points
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AnimatedCard className="text-center p-4">
          <div className="text-3xl font-bold text-primary">{points}</div>
          <div className="text-sm text-neutral-400">Total Points</div>
        </AnimatedCard>
        
        <AnimatedCard className="text-center p-4">
          <div className="text-3xl font-bold text-primary">{badges.length}</div>
          <div className="text-sm text-neutral-400">Badges Earned</div>
        </AnimatedCard>
        
        <AnimatedCard className="text-center p-4">
          <div className="text-3xl font-bold text-primary">
            {achievements.filter(a => a.isEarned).length}/{achievements.length}
          </div>
          <div className="text-sm text-neutral-400">Achievements</div>
        </AnimatedCard>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-cyan-500/30">
        <button
          className={`pb-2 px-4 font-medium ${
            activeTab === 'all' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-neutral-400 hover:text-white'
          }`}
          onClick={() => setActiveTab('all')}
        >
          All ({achievements.length})
        </button>
        <button
          className={`pb-2 px-4 font-medium ${
            activeTab === 'earned' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-neutral-400 hover:text-white'
          }`}
          onClick={() => setActiveTab('earned')}
        >
          Earned ({achievements.filter(a => a.isEarned).length})
        </button>
        <button
          className={`pb-2 px-4 font-medium ${
            activeTab === 'available' 
              ? 'text-primary border-b-2 border-primary' 
              : 'text-neutral-400 hover:text-white'
          }`}
          onClick={() => setActiveTab('available')}
        >
          Available ({achievements.filter(a => !a.isEarned).length})
        </button>
      </div>

      {/* Badges Showcase */}
      {badges.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-white mb-3 flex items-center">
            <Award className="mr-2" size={20} />
            Your Badges
          </h3>
          <div className="flex flex-wrap gap-4">
            {badges.map((badge, index) => (
              <motion.div
                key={badge.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className="flex flex-col items-center"
              >
                <div className="relative">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                    <Trophy className="text-purple-900" size={24} />
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-primary text-purple-900 text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                    {index + 1}
                  </div>
                </div>
                <div className="mt-2 text-center">
                  <p className="text-xs font-medium text-white truncate max-w-[80px]">{badge.name}</p>
                  <p className="text-xs text-neutral-400">{badge.awardedAt.toLocaleDateString()}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Achievements List */}
      <div>
        <h3 className="text-lg font-bold text-white mb-3">Achievements</h3>
        <div className="space-y-4">
          <AnimatePresence>
            {filteredAchievements.map((achievement, index) => (
              <motion.div
                key={achievement.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <AnimatedCard className={`p-4 border-2 ${getRarityBorder(achievement.rarity)}`}>
                  <div className="flex items-start">
                    <div className={`w-16 h-16 rounded-lg bg-gradient-to-br ${getRarityColor(achievement.rarity)} flex items-center justify-center flex-shrink-0`}>
                      {getRarityIcon(achievement.rarity)}
                    </div>
                    
                    <div className="ml-4 flex-1">
                      <div className="flex justify-between">
                        <h4 className="font-bold text-white flex items-center">
                          {achievement.name}
                          {achievement.isEarned && (
                            <span className="ml-2 text-xs bg-primary text-purple-900 px-2 py-1 rounded-full">
                              Earned
                            </span>
                          )}
                        </h4>
                        <span className="text-sm font-bold text-primary">+{achievement.points}</span>
                      </div>
                      
                      <p className="text-sm text-neutral-300 mt-1">{achievement.description}</p>
                      
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-neutral-400 mb-1">
                          <span>Progress</span>
                          <span>
                            {achievement.requirements[0].currentValue} / {achievement.requirements[0].targetValue}
                          </span>
                        </div>
                        <div className="w-full bg-neutral-700 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r h-2 rounded-full" 
                            style={{ 
                              width: `${Math.min(100, (achievement.requirements[0].currentValue / achievement.requirements[0].targetValue) * 100)}%`,
                              backgroundImage: `linear-gradient(to right, ${achievement.isEarned ? '#00FFFF' : '#6B7280'}, ${achievement.isEarned ? '#FF00FF' : '#9CA3AF'})`
                            }}
                          ></div>
                        </div>
                      </div>
                      
                      <div className="mt-2">
                        <span className="inline-block bg-black/30 text-xs px-2 py-1 rounded-full text-neutral-400">
                          {achievement.category}
                        </span>
                        <span className="inline-block bg-black/30 text-xs px-2 py-1 rounded-full text-neutral-400 ml-2 capitalize">
                          {achievement.rarity}
                        </span>
                      </div>
                    </div>
                  </div>
                </AnimatedCard>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default AchievementSystem;