// src/components/UserProfile.tsx
import React, { useState, useEffect } from 'react';
import { UserProfile, UserStats } from '../types/user';
import { getUserProfile, getUserStats, updateUserProfile } from '../services/userService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion } from 'framer-motion';
import { slideInLeft, slideInRight } from '../utils/animations';

interface UserProfileProps {
  userId: string;
  editable?: boolean;
}

const UserProfile: React.FC<UserProfileProps> = ({ userId, editable = false }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<UserProfile>>({});

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setLoading(true);
        const userData = await getUserProfile(userId);
        const userStats = await getUserStats(userId);
        
        setUser(userData);
        setStats(userStats);
        setEditForm({
          displayName: userData.displayName,
          bio: userData.bio,
          location: userData.location,
          website: userData.website
        });
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [userId]);

  const handleSaveProfile = async () => {
    if (!user) return;
    
    try {
      const updatedUser = await updateUserProfile(userId, editForm);
      setUser(updatedUser);
      setEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  if (loading || !user || !stats) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={5} />;
  }

  return (
    <AnimatedCard className="max-w-4xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Profile Picture Section */}
        <motion.div 
          className="flex flex-col items-center"
          variants={slideInLeft}
          initial="hidden"
          animate="visible"
        >
          <div className="relative mb-4">
            <img
              src={user.avatar}
              alt={user.displayName}
              className="w-32 h-32 rounded-full object-cover border-4 border-primary"
            />
            {user.isOnline && (
              <div className="absolute bottom-2 right-2 w-6 h-6 bg-green-500 rounded-full border-2 border-black"></div>
            )}
          </div>
          
          {editable && (
            <AnimatedButton 
              variant="outline" 
              size="sm"
              onClick={() => setEditing(!editing)}
            >
              {editing ? 'Cancel' : 'Edit Profile'}
            </AnimatedButton>
          )}
          
          <div className="mt-4 text-center">
            <p className="text-primary font-bold">@{user.username}</p>
            <p className="text-sm text-neutral-400">
              {user.isOnline ? 'Online' : `Last active: ${user.lastActive.toLocaleDateString()}`}
            </p>
          </div>
        </motion.div>
        
        {/* Profile Info Section */}
        <motion.div 
          className="md:col-span-2"
          variants={slideInRight}
          initial="hidden"
          animate="visible"
        >
          {editing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Display Name</label>
                <input
                  type="text"
                  value={editForm.displayName || ''}
                  onChange={(e) => setEditForm({...editForm, displayName: e.target.value})}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Bio</label>
                <textarea
                  value={editForm.bio || ''}
                  onChange={(e) => setEditForm({...editForm, bio: e.target.value})}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                  rows={3}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                <input
                  type="text"
                  value={editForm.location || ''}
                  onChange={(e) => setEditForm({...editForm, location: e.target.value})}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Website</label>
                <input
                  type="text"
                  value={editForm.website || ''}
                  onChange={(e) => setEditForm({...editForm, website: e.target.value})}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                />
              </div>
              
              <AnimatedButton onClick={handleSaveProfile}>
                Save Changes
              </AnimatedButton>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-white">{user.displayName}</h1>
                <p className="text-primary">{user.email}</p>
              </div>
              
              {user.bio && (
                <div>
                  <h2 className="text-lg font-semibold text-white mb-2">About</h2>
                  <p className="text-neutral-300">{user.bio}</p>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4">
                {user.location && (
                  <div>
                    <h3 className="text-sm font-medium text-neutral-400">Location</h3>
                    <p className="text-white">{user.location}</p>
                  </div>
                )}
                
                {user.website && (
                  <div>
                    <h3 className="text-sm font-medium text-neutral-400">Website</h3>
                    <a 
                      href={user.website} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {user.website}
                    </a>
                  </div>
                )}
              </div>
              
              <div className="pt-4">
                <h2 className="text-lg font-semibold text-white mb-3">Statistics</h2>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">{stats.postsCount}</p>
                    <p className="text-sm text-neutral-400">Posts</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">{stats.followersCount}</p>
                    <p className="text-sm text-neutral-400">Followers</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">{stats.followingCount}</p>
                    <p className="text-sm text-neutral-400">Following</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
      
      {/* Badges Section */}
      {stats.badges.length > 0 && (
        <motion.div 
          className="mt-8 pt-6 border-t border-cyan-500/30"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-lg font-semibold text-white mb-3">Badges</h2>
          <div className="flex flex-wrap gap-2">
            {stats.badges.map((badge, index) => (
              <span 
                key={index}
                className="px-3 py-1 bg-gradient-to-r from-cyan-500 to-magenta-500 rounded-full text-xs font-bold text-purple-900"
              >
                {badge}
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatedCard>
  );
};

export default UserProfile;