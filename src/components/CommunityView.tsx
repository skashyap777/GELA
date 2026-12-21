// src/components/CommunityView.tsx
import React, { useState, useEffect } from 'react';
import { Community, Post } from '../types/community';
import { getCommunityById, getCommunityPosts, joinCommunity, leaveCommunity } from '../services/communityService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion } from 'framer-motion';
import { slideInLeft, slideInRight } from '../utils/animations';

interface CommunityViewProps {
  communityId: string;
  userId?: string;
}

const CommunityView: React.FC<CommunityViewProps> = ({ communityId, userId }) => {
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinLoading, setJoinLoading] = useState(false);

  useEffect(() => {
    const fetchCommunityData = async () => {
      try {
        setLoading(true);
        const [communityData, postsData] = await Promise.all([
          getCommunityById(communityId),
          getCommunityPosts(communityId)
        ]);
        
        setCommunity(communityData);
        setPosts(postsData);
      } catch (error) {
        console.error('Error fetching community data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCommunityData();
  }, [communityId]);

  const handleJoinLeave = async () => {
    if (!community) return;
    
    setJoinLoading(true);
    
    try {
      if (community.isMember) {
        await leaveCommunity(community.id);
        setCommunity({ ...community, isMember: false, membersCount: Math.max(0, community.membersCount - 1) });
      } else {
        await joinCommunity(community.id);
        setCommunity({ ...community, isMember: true, membersCount: community.membersCount + 1 });
      }
    } catch (error) {
      console.error('Error joining/leaving community:', error);
    } finally {
      setJoinLoading(false);
    }
  };

  if (loading || !community) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={5} />;
  }

  return (
    <div className="space-y-6">
      {/* Community Header */}
      <motion.div 
        className="relative rounded-xl overflow-hidden"
        variants={slideInLeft}
        initial="hidden"
        animate="visible"
      >
        {community.banner && (
          <img 
            src={community.banner} 
            alt={community.name} 
            className="w-full h-48 object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
        
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div className="flex items-end space-x-4">
            <img
              src={community.avatar}
              alt={community.name}
              className="w-24 h-24 rounded-xl border-4 border-primary object-cover"
            />
            
            <div className="pb-2">
              <h1 className="text-2xl font-bold text-white">{community.name}</h1>
              <p className="text-primary">{community.membersCount} members • {community.postsCount} posts</p>
            </div>
            
            <div className="ml-auto">
              <AnimatedButton
                variant={community.isMember ? 'outline' : 'primary'}
                onClick={handleJoinLeave}
                isLoading={joinLoading}
              >
                {community.isMember ? 'Joined' : 'Join Community'}
              </AnimatedButton>
            </div>
          </div>
        </div>
      </motion.div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Community Info Sidebar */}
        <motion.div 
          className="lg:col-span-1"
          variants={slideInLeft}
          initial="hidden"
          animate="visible"
        >
          <AnimatedCard>
            <h2 className="text-lg font-bold text-white mb-4">About</h2>
            <p className="text-neutral-300 mb-4">{community.description}</p>
            
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-neutral-400">Category</h3>
                <p className="text-white">{community.category}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-neutral-400">Created</h3>
                <p className="text-white">{community.createdAt.toLocaleDateString()}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-neutral-400">Members</h3>
                <p className="text-white">{community.membersCount}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-neutral-400">Privacy</h3>
                <p className="text-white capitalize">{community.isPublic ? 'Public' : 'Private'}</p>
              </div>
            </div>
            
            {community.rules && community.rules.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-neutral-400 mb-2">Rules</h3>
                <ul className="space-y-2">
                  {community.rules.map((rule, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-primary mr-2">•</span>
                      <span className="text-neutral-300 text-sm">{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            <div className="mt-6">
              <h3 className="text-sm font-medium text-neutral-400 mb-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {community.tags.map((tag, index) => (
                  <span 
                    key={index} 
                    className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </AnimatedCard>
        </motion.div>
        
        {/* Posts Feed */}
        <motion.div 
          className="lg:col-span-2 space-y-4"
          variants={slideInRight}
          initial="hidden"
          animate="visible"
        >
          {posts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-neutral-400">No posts yet in this community</p>
              {community.isMember && (
                <p className="text-sm text-neutral-500 mt-2">Be the first to create a post!</p>
              )}
            </div>
          ) : (
            posts.map(post => (
              <AnimatedCard key={post.id}>
                <div className="flex items-start space-x-3">
                  <img
                    src={post.authorAvatar}
                    alt={post.authorName}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-bold text-white">{post.authorName}</h3>
                      <span className="text-xs text-neutral-500">{post.createdAt.toLocaleDateString()}</span>
                    </div>
                    
                    <h4 className="font-bold text-lg text-white mt-1">{post.title}</h4>
                    
                    <p className="text-neutral-300 mt-2 line-clamp-3">{post.content}</p>
                    
                    <div className="flex items-center mt-3 space-x-4">
                      <span className="text-xs text-neutral-500">{post.likesCount} likes</span>
                      <span className="text-xs text-neutral-500">{post.commentsCount} comments</span>
                      
                      <div className="flex flex-wrap gap-1 ml-auto">
                        {post.tags.slice(0, 3).map((tag, index) => (
                          <span 
                            key={index} 
                            className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </AnimatedCard>
            ))
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default CommunityView;