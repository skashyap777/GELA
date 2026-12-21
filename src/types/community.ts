// src/types/community.ts
export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  avatar: string;
  banner?: string;
  membersCount: number;
  postsCount: number;
  createdAt: Date;
  updatedAt: Date;
  category: string;
  isPublic: boolean;
  isMember: boolean;
  isModerator: boolean;
  isOwner: boolean;
  rules?: string[];
  tags: string[];
}

export interface CommunityMember {
  id: string;
  userId: string;
  communityId: string;
  role: 'member' | 'moderator' | 'admin' | 'owner';
  joinedAt: Date;
  isActive: boolean;
}

export interface Post {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  communityId: string;
  communityName: string;
  createdAt: Date;
  updatedAt: Date;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isBookmarked: boolean;
  tags: string[];
  location?: {
    lat: number;
    lng: number;
    address: string;
  };
}

export interface Comment {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  postId: string;
  parentId?: string;
  createdAt: Date;
  updatedAt: Date;
  likesCount: number;
  isLiked: boolean;
  replies?: Comment[];
}