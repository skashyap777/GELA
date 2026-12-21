// src/components/CreatePostForm.tsx
import React, { useState } from 'react';
import { Post } from '../types/community';
import { createPost } from '../services/communityService';
import RichTextEditor from './ui/RichTextEditor';
import AnimatedCard from './ui/AnimatedCard';
import AnimatedButton from './ui/AnimatedButton';
import { motion } from 'framer-motion';
import { slideInBottom } from '../utils/animations';

interface CreatePostFormProps {
  communityId: string;
  communityName: string;
  onPostCreated?: (post: Post) => void;
  onCancel?: () => void;
}

const CreatePostForm: React.FC<CreatePostFormProps> = ({ 
  communityId, 
  communityName, 
  onPostCreated,
  onCancel 
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }
    
    if (title.length > 100) {
      newErrors.title = 'Title must be less than 100 characters';
    }
    
    if (!content.trim()) {
      newErrors.content = 'Content is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      const post = await createPost({
        title: title.trim(),
        content: content,
        authorId: 'current_user_id', // This would come from context
        authorName: 'Current User', // This would come from context
        authorAvatar: '/api/placeholder/50/50', // This would come from context
        communityId,
        communityName,
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag)
      });
      
      onPostCreated?.(post);
      setTitle('');
      setContent('');
      setTags('');
    } catch (error) {
      console.error('Error creating post:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={slideInBottom}
      className="mb-6"
    >
      <AnimatedCard>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="title" className="block text-sm font-medium text-white mb-1">
              Title
            </label>
            <input
              type="text"
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`w-full px-3 py-2 bg-black/30 border ${
                errors.title ? 'border-error' : 'border-cyan-500/30'
              } rounded-md text-white`}
              placeholder="What's your post about?"
            />
            {errors.title && (
              <p className="text-error text-xs mt-1">{errors.title}</p>
            )}
          </div>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-white mb-1">
              Content
            </label>
            <RichTextEditor
              content={content}
              onUpdate={setContent}
              placeholder="Write your post content here..."
            />
            {errors.content && (
              <p className="text-error text-xs mt-1">{errors.content}</p>
            )}
          </div>
          
          <div className="mb-4">
            <label htmlFor="tags" className="block text-sm font-medium text-white mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full px-3 py-2 bg-black/30 border border-cyan-500/30 rounded-md text-white"
              placeholder="tech, programming, javascript"
            />
          </div>
          
          <div className="flex justify-end space-x-3">
            {onCancel && (
              <AnimatedButton
                type="button"
                variant="ghost"
                onClick={onCancel}
              >
                Cancel
              </AnimatedButton>
            )}
            <AnimatedButton
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              Publish Post
            </AnimatedButton>
          </div>
        </form>
      </AnimatedCard>
    </motion.div>
  );
};

export default CreatePostForm;