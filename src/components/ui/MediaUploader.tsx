// src/components/ui/MediaUploader.tsx
import React, { useState, useRef, useCallback } from 'react';
import { MediaUploadResult, uploadMedia, validateMedia, MediaUploadOptions } from '../../services/mediaService';
import LoadingSpinner from './LoadingSpinner';
import AnimatedButton from './AnimatedButton';
import { motion } from 'framer-motion';
import { X, Image as ImageIcon, Video, FileText, Upload } from 'lucide-react';

interface MediaUploaderProps {
  onUpload: (result: MediaUploadResult) => void;
  onError?: (error: string) => void;
  options?: MediaUploadOptions;
  multiple?: boolean;
  className?: string;
}

const MediaUploader: React.FC<MediaUploaderProps> = ({ 
  onUpload, 
  onError, 
  options, 
  multiple = false,
  className = '' 
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = async (files: FileList) => {
    const filesArray = Array.from(files);
    
    if (!multiple && filesArray.length > 1) {
      onError?.('Only one file can be uploaded at a time');
      return;
    }
    
    for (const file of filesArray) {
      const validation = validateMedia(file, options);
      
      if (!validation.isValid) {
        onError?.(validation.errors.join(', '));
        continue;
      }
      
      setUploading(true);
      setProgress(0);
      
      try {
        // Simulate progress
        const interval = setInterval(() => {
          setProgress(prev => {
            if (prev >= 90) {
              clearInterval(interval);
              return 90;
            }
            return prev + 10;
          });
        }, 100);
        
        const result = await uploadMedia(file, options);
        clearInterval(interval);
        setProgress(100);
        
        onUpload(result);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Upload failed';
        onError?.(errorMessage);
      } finally {
        setUploading(false);
        setProgress(0);
      }
    }
  };

  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) {
      return <ImageIcon className="text-primary" size={24} />;
    } else if (mimeType.startsWith('video/')) {
      return <Video className="text-primary" size={24} />;
    } else {
      return <FileText className="text-primary" size={24} />;
    }
  };

  return (
    <div 
      className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
        isDragging ? 'border-primary bg-primary/10' : 'border-cyan-500/30 hover:border-cyan-400'
      } ${className}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={triggerFileSelect}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
        multiple={multiple}
        accept={options?.allowedTypes?.join(',')}
      />
      
      <div className="flex flex-col items-center justify-center">
        <motion.div
          animate={{ scale: isDragging ? 1.1 : 1 }}
          transition={{ type: "spring", stiffness: 300 }}
        >
          <Upload size={48} className="mx-auto text-neutral-500" />
        </motion.div>
        
        <p className="mt-2 text-white font-medium">
          {isDragging ? 'Drop your files here' : 'Click or drag files to upload'}
        </p>
        <p className="text-sm text-neutral-500 mt-1">
          Supported formats: JPEG, PNG, GIF, MP4, MOV, PDF
        </p>
        
        {uploading && (
          <div className="mt-4 w-full max-w-xs">
            <div className="w-full bg-neutral-700 rounded-full h-2">
              <motion.div 
                className="bg-primary h-2 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              ></motion.div>
            </div>
            <p className="text-xs text-neutral-400 mt-1">Uploading... {Math.round(progress)}%</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MediaUploader;