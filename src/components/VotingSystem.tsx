// src/components/VotingSystem.tsx
import React, { useState, useEffect } from 'react';
import { VoteType, EntityVoteStats, EntityRatingStats } from '../types/voting';
import { 
  getVoteStats, 
  getRatingStats, 
  submitVote, 
  submitRating,
  removeVote,
  removeRating
} from '../services/votingService';
import { motion } from 'framer-motion';
import { ThumbsUp, ThumbsDown, Star, X } from 'lucide-react';

interface VotingSystemProps {
  entityId: string;
  entityType: 'post' | 'comment' | 'reply' | 'community' | 'event';
  userId: string;
  initialVote?: VoteType;
  initialRating?: number;
  onVoteChange?: (voteType: VoteType | null) => void;
  onRatingChange?: (rating: number | null) => void;
  className?: string;
}

const VotingSystem: React.FC<VotingSystemProps> = ({ 
  entityId, 
  entityType, 
  userId,
  initialVote,
  initialRating,
  onVoteChange,
  onRatingChange,
  className = '' 
}) => {
  const [voteStats, setVoteStats] = useState<EntityVoteStats | null>(null);
  const [ratingStats, setRatingStats] = useState<EntityRatingStats | null>(null);
  const [userVote, setUserVote] = useState<VoteType | null>(initialVote || null);
  const [userRating, setUserRating] = useState<number | null>(initialRating || null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStats();
  }, [entityId, entityType]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const [voteData, ratingData] = await Promise.all([
        getVoteStats(entityId, entityType as 'post' | 'comment' | 'reply'),
        getRatingStats(entityId, entityType as 'post' | 'comment' | 'community' | 'event')
      ]);
      
      setVoteStats(voteData);
      setRatingStats(ratingData);
    } catch (error) {
      console.error('Error fetching vote/rating stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (voteType: VoteType) => {
    if (loading) return;
    
    setLoading(true);
    
    try {
      if (userVote === voteType) {
        // Remove vote if clicking the same vote again
        await removeVote(userId, entityId, entityType as 'post' | 'comment' | 'reply');
        setUserVote(null);
        onVoteChange?.(null);
      } else {
        // Submit new vote
        await submitVote(userId, entityId, entityType as 'post' | 'comment' | 'reply', voteType);
        setUserVote(voteType);
        onVoteChange?.(voteType);
      }
      
      // Refresh stats
      const voteData = await getVoteStats(entityId, entityType as 'post' | 'comment' | 'reply');
      setVoteStats(voteData);
    } catch (error) {
      console.error('Error submitting vote:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRating = async (rating: number) => {
    if (loading) return;
    
    setLoading(true);
    
    try {
      if (userRating === rating) {
        // Remove rating if clicking the same rating again
        await removeRating(userId, entityId, entityType as 'post' | 'comment' | 'community' | 'event');
        setUserRating(null);
        onRatingChange?.(null);
      } else {
        // Submit new rating
        await submitRating(userId, entityId, entityType as 'post' | 'comment' | 'community' | 'event', rating);
        setUserRating(rating);
        onRatingChange?.(rating);
      }
      
      // Refresh stats
      const ratingData = await getRatingStats(entityId, entityType as 'post' | 'comment' | 'community' | 'event');
      setRatingStats(ratingData);
    } catch (error) {
      console.error('Error submitting rating:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderVoteButtons = () => {
    if (!voteStats) return null;
    
    return (
      <div className="flex items-center space-x-2">
        <motion.button
          className={`p-2 rounded-full ${
            userVote === 'up' 
              ? 'bg-primary text-purple-900' 
              : 'bg-neutral-800 text-neutral-400 hover:text-white'
          }`}
          onClick={() => handleVote('up')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          disabled={loading}
        >
          <ThumbsUp size={18} />
        </motion.button>
        
        <span className="text-white font-medium min-w-[20px] text-center">
          {voteStats.totalScore}
        </span>
        
        <motion.button
          className={`p-2 rounded-full ${
            userVote === 'down' 
              ? 'bg-primary text-purple-900' 
              : 'bg-neutral-800 text-neutral-400 hover:text-white'
          }`}
          onClick={() => handleVote('down')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          disabled={loading}
        >
          <ThumbsDown size={18} />
        </motion.button>
      </div>
    );
  };

  const renderRatingStars = () => {
    if (!ratingStats) return null;
    
    return (
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <motion.button
            key={star}
            className={`p-1 ${
              (hoverRating !== null ? hoverRating >= star : userRating !== null && userRating >= star)
                ? 'text-yellow-400'
                : 'text-neutral-600 hover:text-neutral-400'
            }`}
            onClick={() => handleRating(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(null)}
            whileHover={{ scale: 1.2 }}
            whileTap={{ scale: 0.9 }}
            disabled={loading}
          >
            <Star 
              size={20} 
              fill={
                (hoverRating !== null ? hoverRating >= star : userRating !== null && userRating >= star)
                  ? 'currentColor'
                  : 'none'
              } 
            />
          </motion.button>
        ))}
        
        {ratingStats.averageRating > 0 && (
          <span className="ml-2 text-sm text-neutral-400">
            ({ratingStats.averageRating.toFixed(1)})
          </span>
        )}
      </div>
    );
  };

  return (
    <div className={`flex items-center space-x-4 ${className}`}>
      {renderVoteButtons()}
      {renderRatingStars()}
    </div>
  );
};

export default VotingSystem;