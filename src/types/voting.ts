// src/types/voting.ts
export type VoteType = 'up' | 'down' | 'like' | 'dislike';

export interface Vote {
  id: string;
  userId: string;
  entityId: string;
  entityType: 'post' | 'comment' | 'reply';
  voteType: VoteType;
  createdAt: Date;
}

export interface Rating {
  id: string;
  userId: string;
  entityId: string;
  entityType: 'post' | 'comment' | 'community' | 'event';
  rating: number; // 1-5 stars
  review?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface EntityVoteStats {
  entityId: string;
  entityType: 'post' | 'comment' | 'reply';
  upvotes: number;
  downvotes: number;
  likes: number;
  dislikes: number;
  totalScore: number; // upvotes - downvotes or likes - dislikes
  userVote?: VoteType; // The current user's vote
}

export interface EntityRatingStats {
  entityId: string;
  entityType: 'post' | 'comment' | 'community' | 'event';
  averageRating: number;
  totalRatings: number;
  ratingDistribution: { [key: number]: number }; // 1-5 star distribution
  userRating?: number; // The current user's rating
}