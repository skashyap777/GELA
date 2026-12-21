// src/services/bookmarkService.ts
import { Bookmark, BookmarkFolder } from '../types/bookmark';

// Mock data for bookmarks
const mockBookmarks: Bookmark[] = [
  {
    id: 'bookmark1',
    userId: 'user1',
    entityId: 'post1',
    entityType: 'post',
    title: 'New JavaScript Framework Released',
    description: 'Just discovered an amazing new JavaScript framework...',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
    tags: ['javascript', 'framework', 'tech'],
    isArchived: false
  },
  {
    id: 'bookmark2',
    userId: 'user1',
    entityId: 'event1',
    entityType: 'event',
    title: 'Tech Meetup: React Workshop',
    description: 'Learn the latest features in React...',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48), // 2 days ago
    tags: ['tech', 'react', 'workshop'],
    isArchived: false
  },
  {
    id: 'bookmark3',
    userId: 'user1',
    entityId: 'comm1',
    entityType: 'community',
    title: 'Guwahati Tech Enthusiasts',
    description: 'A community for tech lovers in Guwahati',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72), // 3 days ago
    tags: ['tech', 'community', 'local'],
    isArchived: false
  }
];

const mockFolders: BookmarkFolder[] = [
  {
    id: 'folder1',
    name: 'Technology',
    description: 'Tech articles and resources',
    userId: 'user1',
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date(),
    bookmarkCount: 12
  },
  {
    id: 'folder2',
    name: 'Events',
    description: 'Upcoming events to attend',
    userId: 'user1',
    createdAt: new Date('2024-01-20'),
    updatedAt: new Date(),
    bookmarkCount: 5
  }
];

export const getBookmarks = async (userId: string, filters?: { 
  archived?: boolean; 
  tags?: string[]; 
  folderId?: string;
  entityType?: 'post' | 'comment' | 'community' | 'event';
}): Promise<Bookmark[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  let filtered = [...mockBookmarks].filter(bookmark => bookmark.userId === userId);
  
  if (filters?.archived !== undefined) {
    filtered = filtered.filter(bookmark => bookmark.isArchived === filters.archived);
  }
  
  if (filters?.tags && filters.tags.length > 0) {
    filtered = filtered.filter(bookmark => 
      filters.tags!.every(tag => bookmark.tags.includes(tag))
    );
  }
  
  if (filters?.entityType) {
    filtered = filtered.filter(bookmark => bookmark.entityType === filters.entityType);
  }
  
  if (filters?.folderId) {
    // In a real app, bookmarks would have folder associations
    // For now, we'll just return all bookmarks
  }
  
  return filtered;
};

export const getBookmarkById = async (id: string): Promise<Bookmark> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const bookmark = mockBookmarks.find(b => b.id === id);
  if (!bookmark) {
    throw new Error('Bookmark not found');
  }
  
  return bookmark;
};

export const createBookmark = async (bookmarkData: Omit<Bookmark, 'id' | 'createdAt' | 'isArchived'>): Promise<Bookmark> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const newBookmark: Bookmark = {
    ...bookmarkData,
    id: `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date(),
    isArchived: false
  };
  
  mockBookmarks.push(newBookmark);
  
  return newBookmark;
};

export const updateBookmark = async (id: string, updates: Partial<Bookmark>): Promise<Bookmark> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const index = mockBookmarks.findIndex(b => b.id === id);
  if (index === -1) {
    throw new Error('Bookmark not found');
  }
  
  mockBookmarks[index] = {
    ...mockBookmarks[index],
    ...updates,
    updatedAt: new Date()
  };
  
  return mockBookmarks[index];
};

export const deleteBookmark = async (id: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const index = mockBookmarks.findIndex(b => b.id === id);
  if (index !== -1) {
    mockBookmarks.splice(index, 1);
  }
};

export const toggleBookmarkArchive = async (id: string): Promise<Bookmark> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const index = mockBookmarks.findIndex(b => b.id === id);
  if (index === -1) {
    throw new Error('Bookmark not found');
  }
  
  mockBookmarks[index].isArchived = !mockBookmarks[index].isArchived;
  
  return mockBookmarks[index];
};

export const addBookmarkToFolder = async (bookmarkId: string, folderId: string): Promise<void> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  // In a real app, this would associate the bookmark with the folder
  console.log(`Added bookmark ${bookmarkId} to folder ${folderId}`);
};

export const getBookmarkFolders = async (userId: string): Promise<BookmarkFolder[]> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 200));
  
  return mockFolders.filter(folder => folder.userId === userId);
};

export const createBookmarkFolder = async (folderData: Omit<BookmarkFolder, 'id' | 'createdAt' | 'updatedAt' | 'bookmarkCount'>): Promise<BookmarkFolder> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const newFolder: BookmarkFolder = {
    ...folderData,
    id: `folder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    bookmarkCount: 0
  };
  
  mockFolders.push(newFolder);
  
  return newFolder;
};

export const isBookmarked = async (userId: string, entityId: string, entityType: 'post' | 'comment' | 'community' | 'event'): Promise<boolean> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return mockBookmarks.some(
    bookmark => 
      bookmark.userId === userId && 
      bookmark.entityId === entityId && 
      bookmark.entityType === entityType
  );
};