// src/components/ui/MediaPreview.tsx
import React from 'react';
import { MediaUploadResult } from '../../services/mediaService';
import { X, Image as ImageIcon, Video, FileText } from 'lucide-react';
import AnimatedButton from './AnimatedButton';

interface MediaPreviewProps {
  media: MediaUploadResult;
  onRemove?: (id: string) => void;
  className?: string;
}

const MediaPreview: React.FC<MediaPreviewProps> = ({ 
  media, 
  onRemove, 
  className = '' 
}) => {
  const handleRemove = () => {
    onRemove?.(media.id);
  };

  const renderMedia = () => {
    if (media.mimeType.startsWith('image/')) {
      return (
        <div className="relative group">
          <img
            src={media.url}
            alt={media.fileName}
            className="w-full h-full object-cover rounded-lg"
          />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
            <span className="text-white text-sm">{media.fileName}</span>
          </div>
        </div>
      );
    } else if (media.mimeType.startsWith('video/')) {
      return (
        <div className="relative">
          <video
            src={media.url}
            className="w-full h-full object-contain rounded-lg"
            controls
          />
          <div className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
            {media.duration}s
          </div>
        </div>
      );
    } else {
      return (
        <div className="flex flex-col items-center justify-center p-4 bg-black/20 rounded-lg">
          <FileText className="text-primary mb-2" size={32} />
          <p className="text-white text-sm text-center truncate max-w-full">
            {media.fileName}
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            {(media.fileSize / 1024 / 1024).toFixed(2)} MB
          </p>
        </div>
      );
    }
  };

  return (
    <div className={`relative group ${className}`}>
      <div className="w-32 h-32 rounded-lg overflow-hidden border border-cyan-500/30">
        {renderMedia()}
      </div>
      
      {onRemove && (
        <AnimatedButton
          variant="ghost"
          size="sm"
          className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-red-500 hover:bg-red-600"
          onClick={handleRemove}
        >
          <X size={16} />
        </AnimatedButton>
      )}
      
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
        <p className="text-white text-xs truncate">{media.fileName}</p>
      </div>
    </div>
  );
};

export default MediaPreview;