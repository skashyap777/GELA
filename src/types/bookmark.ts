// src/types/bookmark.ts
export interface Bookmark {
  id: string;
  userId: string;
  entityId: string;
  entityType: 'post' | 'comment' | 'community' | 'event';
  title: string;
  description?: string;
  url?: string;
  createdAt: Date;
  tags: string[];
  isArchived: boolean;
}

export interface BookmarkFolder {
  id: string;
  name: string;
  description?: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  bookmarkCount: number;
}