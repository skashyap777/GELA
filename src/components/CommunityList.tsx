// src/components/CommunityList.tsx
import React, { useState, useEffect } from 'react';
import { Community } from '../types/community';
import { getCommunities, joinCommunity, leaveCommunity } from '../services/communityService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion } from 'framer-motion';
import { staggerContainer, slideInLeft } from '../utils/animations';

interface CommunityListProps {
  userId?: string;
  categoryFilter?: string;
  searchQuery?: string;
}

const CommunityList: React.FC<CommunityListProps> = ({ 
  userId, 
  categoryFilter, 
  searchQuery 
}) => {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinLoading, setJoinLoading] = useState<string | null>(null);

  useEffect(() => {
    const fetchCommunities = async () => {
      try {
        setLoading(true);
        const filters = {
          category: categoryFilter,
          search: searchQuery
        };
        const data = await getCommunities(filters);
        setCommunities(data);
      } catch (error) {
        console.error('Error fetching communities:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCommunities();
  }, [categoryFilter, searchQuery]);

  const handleJoinLeave = async (communityId: string, isMember: boolean) => {
    setJoinLoading(communityId);
    
    try {
      if (isMember) {
        await leaveCommunity(communityId);
        setCommunities(prev => prev.map(comm => 
          comm.id === communityId 
            ? { ...comm, isMember: false, membersCount: Math.max(0, comm.membersCount - 1) } 
            : comm
        ));
      } else {
        await joinCommunity(communityId);
        setCommunities(prev => prev.map(comm => 
          comm.id === communityId 
            ? { ...comm, isMember: true, membersCount: comm.membersCount + 1 } 
            : comm
        ));
      }
    } catch (error) {
      console.error('Error joining/leaving community:', error);
    } finally {
      setJoinLoading(null);
    }
  };

  if (loading) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={3} />;
  }

  return (
    <motion.div 
      className="space-y-6"
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      {communities.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-neutral-400">No communities found</p>
        </div>
      ) : (
        communities.map(community => (
          <motion.div
            key={community.id}
            variants={slideInLeft}
          >
            <AnimatedCard className="p-4">
              <div className="flex items-start space-x-4">
                <img
                  src={community.avatar}
                  alt={community.name}
                  className="w-16 h-16 rounded-lg object-cover"
                />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-white truncate">{community.name}</h3>
                    <span className="text-xs px-2 py-1 bg-neutral-800 rounded-full text-neutral-300">
                      {community.category}
                    </span>
                  </div>
                  
                  <p className="text-neutral-400 text-sm mt-1 line-clamp-2">
                    {community.description}
                  </p>
                  
                  <div className="flex items-center mt-2 space-x-4 text-xs text-neutral-500">
                    <span>{community.membersCount} members</span>
                    <span>{community.postsCount} posts</span>
                    <span>{community.createdAt.toLocaleDateString()}</span>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mt-3">
                    {community.tags.slice(0, 3).map((tag, index) => (
                      <span 
                        key={index} 
                        className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="flex flex-col items-end">
                  <AnimatedButton
                    variant={community.isMember ? 'outline' : 'primary'}
                    size="sm"
                    onClick={() => handleJoinLeave(community.id, community.isMember)}
                    isLoading={joinLoading === community.id}
                  >
                    {community.isMember ? 'Joined' : 'Join'}
                  </AnimatedButton>
                  
                  <div className="mt-2 text-xs text-neutral-500">
                    {community.isPublic ? 'Public' : 'Private'}
                  </div>
                </div>
              </div>
            </AnimatedCard>
          </motion.div>
        ))
      )}
    </motion.div>
  );
};

export default CommunityList;