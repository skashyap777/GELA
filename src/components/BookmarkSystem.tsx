// src/components/BookmarkSystem.tsx
import React, { useState, useEffect } from 'react';
import { Bookmark, BookmarkFolder } from '../types/bookmark';
import { 
  getBookmarks, 
  createBookmark, 
  deleteBookmark, 
  toggleBookmarkArchive,
  getBookmarkFolders,
  isBookmarked,
  addBookmarkToFolder
} from '../services/bookmarkService';
import LoadingWrapper from './ui/LoadingWrapper';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark as BookmarkIcon, Folder, Plus, X, Archive, Unarchive, Tag, MoreHorizontal } from 'lucide-react';

interface BookmarkSystemProps {
  userId: string;
  entityId?: string;
  entityType?: 'post' | 'comment' | 'community' | 'event';
  title?: string;
  description?: string;
  url?: string;
}

const BookmarkSystem: React.FC<BookmarkSystemProps> = ({ 
  userId, 
  entityId, 
  entityType, 
  title,
  description,
  url
}) => {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBookmarkedEntity, setIsBookmarkedEntity] = useState(false);
  const [showFolders, setShowFolders] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderDescription, setNewFolderDescription] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'archived'>('all');

  useEffect(() => {
    fetchBookmarks();
    fetchFolders();
    
    if (entityId && entityType) {
      checkIfBookmarked();
    }
  }, [userId, entityId, entityType, activeTab]);

  const fetchBookmarks = async () => {
    try {
      setLoading(true);
      const data = await getBookmarks(userId, { 
        archived: activeTab === 'archived' ? true : false 
      });
      setBookmarks(data);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const data = await getBookmarkFolders(userId);
      setFolders(data);
    } catch (error) {
      console.error('Error fetching folders:', error);
    }
  };

  const checkIfBookmarked = async () => {
    if (!entityId || !entityType) return;
    
    try {
      const bookmarked = await isBookmarked(userId, entityId, entityType);
      setIsBookmarkedEntity(bookmarked);
    } catch (error) {
      console.error('Error checking bookmark status:', error);
    }
  };

  const handleToggleBookmark = async () => {
    if (!entityId || !entityType || !title) return;
    
    if (isBookmarkedEntity) {
      // Find the bookmark to delete
      const bookmarkToDelete = bookmarks.find(
        b => b.entityId === entityId && b.entityType === entityType
      );
      
      if (bookmarkToDelete) {
        await deleteBookmark(bookmarkToDelete.id);
        setBookmarks(prev => prev.filter(b => b.id !== bookmarkToDelete.id));
        setIsBookmarkedEntity(false);
      }
    } else {
      // Create new bookmark
      const newBookmark = await createBookmark({
        userId,
        entityId,
        entityType,
        title,
        description,
        url,
        tags: [],
        isArchived: false
      });
      
      setBookmarks(prev => [newBookmark, ...prev]);
      setIsBookmarkedEntity(true);
    }
  };

  const handleArchive = async (id: string) => {
    try {
      const updatedBookmark = await toggleBookmarkArchive(id);
      setBookmarks(prev => 
        prev.map(b => b.id === id ? updatedBookmark : b)
      );
    } catch (error) {
      console.error('Error archiving bookmark:', error);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteBookmark(id);
      setBookmarks(prev => prev.filter(b => b.id !== id));
    } catch (error) {
      console.error('Error deleting bookmark:', error);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    
    try {
      const newFolder = await createBookmarkFolder({
        name: newFolderName,
        description: newFolderDescription,
        userId
      });
      
      setFolders(prev => [...prev, newFolder]);
      setNewFolderName('');
      setNewFolderDescription('');
      setShowCreateFolder(false);
    } catch (error) {
      console.error('Error creating folder:', error);
    }
  };

  const handleMoveToFolder = async (bookmarkId: string, folderId: string) => {
    try {
      await addBookmarkToFolder(bookmarkId, folderId);
      setShowFolders(false);
    } catch (error) {
      console.error('Error moving bookmark to folder:', error);
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (loading && !entityId) {
    return <LoadingWrapper loading={true} skeleton={true} skeletonCount={3} />;
  }

  return (
    <div className="space-y-6">
      {/* Bookmark Toggle Button */}
      {entityId && entityType && (
        <div className="flex justify-end">
          <AnimatedButton
            variant={isBookmarkedEntity ? 'primary' : 'outline'}
            size="sm"
            onClick={handleToggleBookmark}
          >
            <BookmarkIcon 
              size={16} 
              className={isBookmarkedEntity ? 'fill-current mr-1' : 'mr-1'} 
            />
            {isBookmarkedEntity ? 'Bookmarked' : 'Bookmark'}
          </AnimatedButton>
        </div>
      )}

      {/* Bookmarks List */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-white flex items-center">
            <BookmarkIcon className="mr-2" size={24} />
            Saved Items
          </h2>
          
          <div className="flex space-x-2">
            <div className="flex border border-cyan-500/30 rounded-lg overflow-hidden">
              <button
                className={`px-3 py-1 text-sm ${
                  activeTab === 'all' 
                    ? 'bg-primary text-purple-900' 
                    : 'text-white hover:bg-cyan-500/10'
                }`}
                onClick={() => setActiveTab('all')}
              >
                All
              </button>
              <button
                className={`px-3 py-1 text-sm ${
                  activeTab === 'archived' 
                    ? 'bg-primary text-purple-900' 
                    : 'text-white hover:bg-cyan-500/10'
                }`}
                onClick={() => setActiveTab('archived')}
              >
                Archived
              </button>
            </div>
            
            <AnimatedButton 
              variant="ghost" 
              size="sm"
              onClick={() => setShowCreateFolder(true)}
            >
              <Folder size={16} className="mr-1" />
              New Folder
            </AnimatedButton>
          </div>
        </div>

        {loading ? (
          <LoadingWrapper loading={true} skeleton={true} skeletonCount={3} />
        ) : bookmarks.length === 0 ? (
          <div className="text-center py-12">
            <BookmarkIcon className="mx-auto text-neutral-600 mb-2" size={48} />
            <p className="text-neutral-400">
              {activeTab === 'archived' 
                ? 'No archived bookmarks' 
                : 'No bookmarks yet'}
            </p>
            <p className="text-sm text-neutral-500 mt-1">
              {activeTab === 'archived' 
                ? 'Your archived bookmarks will appear here' 
                : 'Start bookmarking content to save it for later'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {bookmarks.map((bookmark, index) => (
                <motion.div
                  key={bookmark.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="relative"
                >
                  <AnimatedCard className="p-4 h-full flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-white line-clamp-2">{bookmark.title}</h3>
                      <div className="flex space-x-1">
                        <button 
                          className="text-neutral-500 hover:text-white"
                          onClick={() => setShowFolders(!showFolders)}
                        >
                          <MoreHorizontal size={16} />
                        </button>
                        <button 
                          className="text-neutral-500 hover:text-white"
                          onClick={() => handleArchive(bookmark.id)}
                        >
                          {bookmark.isArchived ? <Unarchive size={16} /> : <Archive size={16} />}
                        </button>
                        <button 
                          className="text-neutral-500 hover:text-error"
                          onClick={() => handleDelete(bookmark.id)}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                    
                    {bookmark.description && (
                      <p className="text-sm text-neutral-300 mb-3 line-clamp-2">
                        {bookmark.description}
                      </p>
                    )}
                    
                    <div className="mt-auto pt-3 border-t border-cyan-500/20">
                      <div className="flex justify-between items-center text-xs text-neutral-400 mb-2">
                        <span className="capitalize">{bookmark.entityType}</span>
                        <span>{formatDate(bookmark.createdAt)}</span>
                      </div>
                      
                      {bookmark.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {bookmark.tags.map((tag, idx) => (
                            <span 
                              key={idx} 
                              className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full flex items-center"
                            >
                              <Tag size={10} className="mr-1" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </AnimatedCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Folders Modal */}
      {showFolders && (
        <motion.div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => setShowFolders(false)}
        >
          <motion.div 
            className="bg-black border border-cyan-500/30 rounded-xl w-full max-w-md p-6"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Move to Folder</h2>
              <button 
                className="text-neutral-400 hover:text-white"
                onClick={() => setShowFolders(false)}
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {folders.map(folder => (
                <div 
                  key={folder.id}
                  className="p-3 bg-black/30 border border-cyan-500/20 rounded-lg flex justify-between items-center"
                >
                  <div>
                    <h3 className="font-medium text-white">{folder.name}</h3>
                    <p className="text-xs text-neutral-400">{folder.bookmarkCount} items</p>
                  </div>
                  <AnimatedButton 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleMoveToFolder('temp_id', folder.id)} // Replace with actual bookmark ID
                  >
                    Move
                  </AnimatedButton>
                </div>
              ))}
              
              {folders.length === 0 && (
                <div className="text-center py-8 text-neutral-500">
                  No folders created yet
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Create Folder Modal */}
      {showCreateFolder && (
        <motion.div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => setShowCreateFolder(false)}
        >
          <motion.div 
            className="bg-black border border-cyan-500/30 rounded-xl w-full max-w-md p-6"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Create New Folder</h2>
              <button 
                className="text-neutral-400 hover:text-white"
                onClick={() => setShowCreateFolder(false)}
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-1">Folder Name</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                  placeholder="Enter folder name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-white mb-1">Description (Optional)</label>
                <textarea
                  value={newFolderDescription}
                  onChange={(e) => setNewFolderDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
                  placeholder="Describe your folder"
                  rows={3}
                />
              </div>
            </div>
            
            <div className="mt-6 flex justify-end space-x-3">
              <AnimatedButton 
                variant="ghost" 
                onClick={() => setShowCreateFolder(false)}
              >
                Cancel
              </AnimatedButton>
              <AnimatedButton 
                variant="primary"
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim()}
              >
                Create Folder
              </AnimatedButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default BookmarkSystem;