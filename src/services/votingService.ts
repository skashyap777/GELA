// src/services/votingService.ts
import { Vote, Rating, EntityVoteStats, EntityRatingStats, VoteType } from '../types/voting';

// Mock data for votes
const mockVotes: Vote[] = [
  {
    id: 'vote1',
    userId: 'user1',
    entityId: 'post1',
    entityType: 'post',
    voteType: 'like',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2) // 2 hours ago
  },
  {
    id: 'vote2',
    userId: 'user2',
    entityId: 'post1',
    entityType: 'post',
    voteType: 'like',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5) // 5 hours ago
  },
  {
    id: 'vote3',
    userId: 'user3',
    entityId: 'post1',
    entityType: 'post',
    voteType: 'up',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24) // 1 day ago
  }
];

// Mock data for ratings
const mockRatings: Rating[] = [
  {
    id: 'rating1',
    userId: 'user1',
    entityId: 'post1',
    entityType: 'post',
    rating: 5,
    review: 'Great post!',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3), // 3 hours ago
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 3)
  },
  {
    id: 'rating2',
    userId: 'user2',
    entityId: 'post1',
    entityType: 'post',
    rating: 4,
    review: 'Very informative',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 10), // 10 hours ago
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 10)
  }
];

export const getVoteStats = async (entityId: string, entityType: 'post' | 'comment' | 'reply'): Promise<EntityVoteStats> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const entityVotes = mockVotes.filter(v => v.entityId === entityId && v.entityType === entityType);
  
  const upvotes = entityVotes.filter(v => v.voteType === 'up').length;
  const downvotes = entityVotes.filter(v => v.voteType === 'down').length;
  const likes = entityVotes.filter(v => v.voteType === 'like').length;
  const dislikes = entityVotes.filter(v => v.voteType === 'dislike').length;
  
  return {
    entityId,
    entityType,
    upvotes,
    downvotes,
    likes,
    dislikes,
    totalScore: likes - dislikes + upvotes - downvotes
  };
};

export const getRatingStats = async (entityId: string, entityType: 'post' | 'comment' | 'community' | 'event'): Promise<EntityRatingStats> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const entityRatings = mockRatings.filter(r => r.entityId === entityId && r.entityType === entityType);
  
  if (entityRatings.length === 0) {
    return {
      entityId,
      entityType,
      averageRating: 0,
      totalRatings: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    };
  }
  
  const totalRatings = entityRatings.length;
  const sumRatings = entityRatings.reduce((sum, rating) => sum + rating.rating, 0);
  const averageRating = sumRatings / totalRatings;
  
  // Calculate rating distribution
  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  entityRatings.forEach(rating => {
    ratingDistribution[rating.rating]++;
  });
  
  return {
    entityId,
    entityType,
    averageRating: parseFloat(averageRating.toFixed(2)),
    totalRatings,
    ratingDistribution
  };
};

export const submitVote = async (
  userId: string, 
  entityId: string, 
  entityType: 'post' | 'comment' | 'reply', 
  voteType: VoteType
): Promise<Vote> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Check if user already voted on this entity
  const existingVoteIndex = mockVotes.findIndex(
    v => v.userId === userId && v.entityId === entityId && v.entityType === entityType
  );
  
  if (existingVoteIndex !== -1) {
    // Update existing vote
    mockVotes[existingVoteIndex] = {
      ...mockVotes[existingVoteIndex],
      voteType,
      createdAt: new Date()
    };
    return mockVotes[existingVoteIndex];
  } else {
    // Create new vote
    const newVote: Vote = {
      id: `vote_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      entityId,
      entityType,
      voteType,
      createdAt: new Date()
    };
    
    mockVotes.push(newVote);
    return newVote;
  }
};

export const submitRating = async (
  userId: string, 
  entityId: string, 
  entityType: 'post' | 'comment' | 'community' | 'event', 
  rating: number, 
  review?: string
): Promise<Rating> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  // Check if user already rated this entity
  const existingRatingIndex = mockRatings.findIndex(
    r => r.userId === userId && r.entityId === entityId && r.entityType === entityType
  );
  
  if (existingRatingIndex !== -1) {
    // Update existing rating
    mockRatings[existingRatingIndex] = {
      ...mockRatings[existingRatingIndex],
      rating,
      review: review || mockRatings[existingRatingIndex].review,
      updatedAt: new Date()
    };
    return mockRatings[existingRatingIndex];
  } else {
    // Create new rating
    const newRating: Rating = {
      id: `rating_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      entityId,
      entityType,
      rating,
      review,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    mockRatings.push(newRating);
    return newRating;
  }
};

export const removeVote = async (
  userId: string, 
  entityId: string, 
  entityType: 'post' | 'comment' | 'reply'
): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const index = mockVotes.findIndex(
    v => v.userId === userId && v.entityId === entityId && v.entityType === entityType
  );
  
  if (index !== -1) {
    mockVotes.splice(index, 1);
  }
};

export const removeRating = async (
  userId: string, 
  entityId: string, 
  entityType: 'post' | 'comment' | 'community' | 'event'
): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const index = mockRatings.findIndex(
    r => r.userId === userId && r.entityId === entityId && r.entityType === entityType
  );
  
  if (index !== -1) {
    mockRatings.splice(index, 1);
  }
};