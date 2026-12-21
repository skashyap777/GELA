import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";
import { Id } from "../../convex/_generated/dataModel";
import { getAvatarEmoji } from "./AvatarSelector";

interface PostCardProps {
  post: {
    _id: Id<"posts">;
    authorId: Id<"users">;
    content: string;
    location: string;
    timestamp: number;
    participantCount: number;
    commentCount: number;
    shareCount: number;
    joinRequestsCount: number;
    daysLeft: number;
    distance?: number;
    scheduledTime?: number;
    author?: {
      _id: Id<"users">;
      _creationTime: number;
      username: string;
      displayName: string;
      avatar?: string;
      lastActive: number;
    } | null;
  };
  currentUserId: Id<"users">;
  isSuperAdmin?: boolean;
}

export function PostCard({ post, currentUserId, isSuperAdmin }: PostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [isCommenting, setIsCommenting] = useState(false);

  const comments = useQuery(api.posts.getComments, 
    showComments ? { postId: post._id } : "skip"
  ) || [];
  
  const joinAdda = useMutation(api.posts.joinAdda);
  const sharePost = useMutation(api.posts.sharePost);
  const addComment = useMutation(api.posts.addComment);
  const deletePost = useMutation(api.superadmin.deletePost);

  const isAuthor = post.authorId === currentUserId;

  const handleJoinAdda = async () => {
    if (isAuthor) {
      toast.info("You can't join your own adda!");
      return;
    }

    try {
      const result = await joinAdda({ postId: post._id, userId: currentUserId });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Join request sent! 🤝");
      }
    } catch (error) {
      toast.error("Failed to send join request");
    }
  };

  const handleShare = async () => {
    try {
      const result = await sharePost({ postId: post._id, userId: currentUserId });
      if (result.alreadyShared) {
        toast.info("Already shared this adda!");
      } else {
        toast.success("Adda shared! 📤");
      }
      
      // Create shareable link
      const shareLink = new URL(import.meta.env.BASE_URL, window.location.origin);
      shareLink.searchParams.set("adda", post._id);
      const shareUrl = shareLink.href;
      const shareText = `Join this adda at ${post.location}!\n\n"${post.content}"\n\n${shareUrl}`;
      
      // Try native sharing first, fallback to clipboard
      if (navigator.share) {
        await navigator.share({
          title: `Adda at ${post.location}`,
          text: post.content,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareText);
        toast.success("Link copied to clipboard!");
      }
    } catch (error) {
      toast.error("Failed to share");
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    setIsCommenting(true);
    try {
      await addComment({
        postId: post._id,
        authorId: currentUserId,
        content: newComment.trim(),
      });
      setNewComment("");
      toast.success("Comment added!");
    } catch (error) {
      toast.error("Failed to comment");
    } finally {
      setIsCommenting(false);
    }
  };

  const handleDeletePost = async () => {
    if (!isSuperAdmin) return;
    
    if (confirm("Are you sure you want to delete this post? This action cannot be undone.")) {
      try {
        await deletePost({ adminUserId: currentUserId, postId: post._id });
        toast.success("Post deleted successfully");
      } catch (error) {
        toast.error("Failed to delete post");
      }
    }
  };

  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const formatScheduledTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'short',
      timeStyle: 'short'
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/40 backdrop-blur-xl border border-magenta-400/20 rounded-xl p-6 hover:border-magenta-400/40 transition-colors"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="text-3xl">
            {getAvatarEmoji(post.author?.avatar || "boy1")}
          </div>
          <div>
            <p className="font-semibold text-white">
              {post.author?.displayName || "Anonymous"}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <div className="text-right text-sm text-gray-500">
            <div>{formatTime(post.timestamp)}</div>
            <div className="text-xs text-orange-400">
              {post.daysLeft}d left
            </div>
          </div>
          
          {/* Superadmin Delete Button */}
          {isSuperAdmin && (
            <button
              onClick={handleDeletePost}
              className="p-2 text-red-500 hover:text-red-400 transition-colors"
              title="Delete Post (Superadmin)"
            >
              <span className="text-xl">🗑️</span>
            </button>
          )}
        </div>
      </div>

      {/* Location */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => {
            const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(post.location + ', Guwahati, Assam')}`;
            window.open(mapsUrl, '_blank');
          }}
          className="flex items-center space-x-2 text-cyan-300 hover:text-cyan-200 transition-colors"
        >
          <span>📍</span>
          <span className="font-semibold underline">{post.location}</span>
        </button>
        {post.distance && (
          <span className="text-xs text-gray-400">
            ~{post.distance}km away
          </span>
        )}
      </div>

      {/* Scheduled Time */}
      {post.scheduledTime && (
        <div className="flex items-center space-x-2 mb-3 text-green-300">
          <span>⏰</span>
          <span className="text-sm">Scheduled for {formatScheduledTime(post.scheduledTime)}</span>
        </div>
      )}

      {/* Content */}
      <p className="text-gray-200 leading-relaxed mb-4">
        {post.content}
      </p>

      {/* Stats */}
      <div className="flex items-center space-x-6 mb-4 text-sm text-gray-400">
        <div className="flex items-center space-x-1">
          <span>👥</span>
          <span>{post.participantCount} joined</span>
        </div>
        <div className="flex items-center space-x-1">
          <span>💬</span>
          <span>{post.commentCount} comments</span>
        </div>
        <div className="flex items-center space-x-1">
          <span>📤</span>
          <span>{post.shareCount} shares</span>
        </div>
        {isAuthor && post.joinRequestsCount > 0 && (
          <div className="flex items-center space-x-1 text-yellow-400">
            <span>🤝</span>
            <span>{post.joinRequestsCount} requests</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center space-x-4 mb-4">
        <button
          onClick={handleJoinAdda}
          disabled={isAuthor}
          className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all duration-300 ${
            isAuthor
              ? 'bg-gray-500/20 border border-gray-500/50 text-gray-500 cursor-not-allowed'
              : 'bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-400/50 text-green-300 hover:from-green-500/30 hover:to-emerald-500/30'
          }`}
        >
          {isAuthor ? "Your Adda 👑" : "Request to Join 🤝"}
        </button>
        
        <button
          onClick={() => setShowComments(!showComments)}
          className="py-2 px-4 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border border-blue-400/50 text-blue-300 rounded-lg hover:from-blue-500/30 hover:to-cyan-500/30 transition-all duration-300 text-sm"
        >
          💬 Comment
        </button>
        
        <button
          onClick={handleShare}
          className="py-2 px-4 bg-gradient-to-r from-purple-500/20 to-magenta-500/20 border border-purple-400/50 text-purple-300 rounded-lg hover:from-purple-500/30 hover:to-magenta-500/30 transition-all duration-300 text-sm"
        >
          📤 Share
        </button>
      </div>

      {/* Comments Section */}
      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-gray-700 pt-4"
          >
            {/* Add Comment */}
            <div className="flex space-x-3 mb-4">
              <input
                type="text"
                placeholder="Add a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleAddComment()}
                className="flex-1 px-3 py-2 bg-black/50 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none transition-colors text-sm"
                disabled={isCommenting}
              />
              <button
                onClick={handleAddComment}
                disabled={isCommenting || !newComment.trim()}
                className="px-4 py-2 bg-cyan-500 text-black font-semibold rounded-lg hover:bg-cyan-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                Post
              </button>
            </div>

            {/* Comments List */}
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {comments.map((comment) => (
                <div key={comment._id} className="flex space-x-3">
                  <div className="text-lg">
                    {getAvatarEmoji(comment.author?.avatar || "boy1")}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="text-sm font-semibold text-white">
                        {comment.author?.displayName || "Anonymous"}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatTime(comment.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-300">
                      {comment.content}
                    </p>
                  </div>
                </div>
              ))}
              
              {comments.length === 0 && (
                <p className="text-center text-gray-500 text-sm py-4">
                  No comments yet. Be the first to comment!
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
