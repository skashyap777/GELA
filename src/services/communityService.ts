// src/services/communityService.ts
import { Community, Post, Comment } from '../types/community';

// Mock data for communities
const mockCommunities: Community[] = [
  {
    id: 'comm1',
    name: 'Guwahati Tech Enthusiasts',
    slug: 'guwahati-tech',
    description: 'A community for tech lovers in Guwahati',
    avatar: '/api/placeholder/100/100',
    banner: '/api/placeholder/800/200',
    membersCount: 124,
    postsCount: 42,
    createdAt: new Date('2023-05-15'),
    updatedAt: new Date(),
    category: 'Technology',
    isPublic: true,
    isMember: true,
    isModerator: false,
    isOwner: false,
    rules: [
      'Be respectful to fellow members',
      'Share relevant tech content',
      'No spam or promotional posts'
    ],
    tags: ['tech', 'programming', 'local']
  },
  {
    id: 'comm2',
    name: 'Food Lovers Guwahati',
    slug: 'food-lovers-guwahati',
    description: 'Discover and share delicious food experiences in Guwahati',
    avatar: '/api/placeholder/100/100',
    banner: '/api/placeholder/800/200',
    membersCount: 89,
    postsCount: 31,
    createdAt: new Date('2023-03-22'),
    updatedAt: new Date(),
    category: 'Food',
    isPublic: true,
    isMember: false,
    isModerator: false,
    isOwner: false,
    tags: ['food', 'local', 'reviews']
  },
  {
    id: 'comm3',
    name: 'Startup Network Assam',
    slug: 'startup-network-assam',
    description: 'Connecting entrepreneurs and startups in Assam',
    avatar: '/api/placeholder/100/100',
    banner: '/api/placeholder/800/200',
    membersCount: 67,
    postsCount: 18,
    createdAt: new Date('2023-07-10'),
    updatedAt: new Date(),
    category: 'Business',
    isPublic: true,
    isMember: false,
    isModerator: false,
    isOwner: false,
    tags: ['startups', 'business', 'networking']
  }
];

const mockPosts: Post[] = [
  {
    id: 'post1',
    title: 'New JavaScript Framework Released',
    content: 'Just discovered an amazing new JavaScript framework that simplifies state management...',
    authorId: 'user1',
    authorName: 'Samudra Das',
    authorAvatar: '/api/placeholder/50/50',
    communityId: 'comm1',
    communityName: 'Guwahati Tech Enthusiasts',
    createdAt: new Date('2024-02-10'),
    updatedAt: new Date('2024-02-10'),
    likesCount: 24,
    commentsCount: 5,
    isLiked: true,
    isBookmarked: false,
    tags: ['javascript', 'framework', 'tech']
  },
  {
    id: 'post2',
    title: 'Best Places to Eat Momos in Guwahati',
    content: 'Looking for recommendations for the best momo places in the city...',
    authorId: 'user2',
    authorName: 'Priya Sharma',
    authorAvatar: '/api/placeholder/50/50',
    communityId: 'comm2',
    communityName: 'Food Lovers Guwahati',
    createdAt: new Date('2024-02-11'),
    updatedAt: new Date('2024-02-11'),
    likesCount: 18,
    commentsCount: 12,
    isLiked: false,
    isBookmarked: true,
    tags: ['food', 'momos', 'recommendations']
  }
];

const mockComments: Comment[] = [
  {
    id: 'comment1',
    content: 'This looks amazing! Thanks for sharing.',
    authorId: 'user3',
    authorName: 'Raj Patel',
    authorAvatar: '/api/placeholder/40/40',
    postId: 'post1',
    createdAt: new Date('2024-02-10'),
    updatedAt: new Date('2024-02-10'),
    likesCount: 3,
    isLiked: false
  },
  {
    id: 'comment2',
    content: 'I\'ve been using this framework too, great choice!',
    authorId: 'user4',
    authorName: 'Ananya Dutta',
    authorAvatar: '/api/placeholder/40/40',
    postId: 'post1',
    createdAt: new Date('2024-02-10'),
    updatedAt: new Date('2024-02-10'),
    likesCount: 5,
    isLiked: true
  }
];

export const getCommunities = async (filters?: { category?: string; search?: string }): Promise<Community[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  let filtered = [...mockCommunities];
  
  if (filters?.category) {
    filtered = filtered.filter(comm => comm.category.toLowerCase().includes(filters.category!.toLowerCase()));
  }
  
  if (filters?.search) {
    filtered = filtered.filter(comm => 
      comm.name.toLowerCase().includes(filters.search!.toLowerCase()) ||
      comm.description.toLowerCase().includes(filters.search!.toLowerCase())
    );
  }
  
  return filtered;
};

export const getCommunityById = async (id: string): Promise<Community> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const community = mockCommunities.find(comm => comm.id === id);
  if (!community) {
    throw new Error('Community not found');
  }
  
  return community;
};

export const joinCommunity = async (communityId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const community = mockCommunities.find(comm => comm.id === communityId);
  if (community) {
    community.membersCount += 1;
    community.isMember = true;
  }
};

export const leaveCommunity = async (communityId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const community = mockCommunities.find(comm => comm.id === communityId);
  if (community) {
    community.membersCount = Math.max(0, community.membersCount - 1);
    community.isMember = false;
  }
};

export const getCommunityPosts = async (communityId: string, page?: number, limit?: number): Promise<Post[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  return mockPosts.filter(post => post.communityId === communityId);
};

export const createPost = async (postData: Omit<Post, 'id' | 'createdAt' | 'updatedAt' | 'likesCount' | 'commentsCount' | 'isLiked' | 'isBookmarked'>): Promise<Post> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const newPost: Post = {
    ...postData,
    id: `post${mockPosts.length + 1}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    likesCount: 0,
    commentsCount: 0,
    isLiked: false,
    isBookmarked: false
  };
  
  mockPosts.unshift(newPost);
  
  // Update community post count
  const community = mockCommunities.find(comm => comm.id === postData.communityId);
  if (community) {
    community.postsCount += 1;
  }
  
  return newPost;
};

export const getPostComments = async (postId: string): Promise<Comment[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  return mockComments.filter(comment => comment.postId === postId);
};

export const addComment = async (commentData: Omit<Comment, 'id' | 'createdAt' | 'updatedAt' | 'likesCount' | 'isLiked'>): Promise<Comment> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 400));
  
  const newComment: Comment = {
    ...commentData,
    id: `comment${mockComments.length + 1}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    likesCount: 0,
    isLiked: false
  };
  
  mockComments.push(newComment);
  
  // Update post comment count
  const post = mockPosts.find(p => p.id === commentData.postId);
  if (post) {
    post.commentsCount += 1;
  }
  
  return newComment;
};