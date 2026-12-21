// src/services/mediaService.ts
export interface MediaUploadResult {
  id: string;
  url: string;
  thumbnailUrl?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width?: number;
  height?: number;
  duration?: number; // For videos
}

export interface MediaUploadOptions {
  maxSize?: number; // in bytes
  allowedTypes?: string[]; // MIME types
  maxWidth?: number;
  maxHeight?: number;
}

const DEFAULT_OPTIONS: MediaUploadOptions = {
  maxSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/mov',
    'video/avi',
    'application/pdf'
  ],
  maxWidth: 1920,
  maxHeight: 1080
};

export const uploadMedia = async (
  file: File, 
  options: MediaUploadOptions = {}
): Promise<MediaUploadResult> => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  // Validate file type
  if (opts.allowedTypes && !opts.allowedTypes.includes(file.type)) {
    throw new Error(`File type ${file.type} is not allowed`);
  }
  
  // Validate file size
  if (opts.maxSize && file.size > opts.maxSize) {
    throw new Error(`File size exceeds limit of ${opts.maxSize} bytes`);
  }
  
  // Simulate upload process
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // Generate a mock result - in a real app, this would come from an actual upload
      const result: MediaUploadResult = {
        id: `media_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        url: URL.createObjectURL(file), // For demo purposes
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        // Additional properties based on file type
        ...(file.type.startsWith('image/') && { width: 800, height: 600 }),
        ...(file.type.startsWith('video/') && { duration: 120 })
      };
      
      // For images, create a thumbnail
      if (file.type.startsWith('image/')) {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.onload = () => {
          result.thumbnailUrl = URL.createObjectURL(file);
          resolve(result);
        };
        img.onerror = () => reject(new Error('Failed to process image'));
      } else {
        resolve(result);
      }
    }, 1000); // Simulate network delay
  });
};

export const deleteMedia = async (mediaId: string): Promise<void> => {
  // Simulate deletion process
  return new Promise((resolve) => {
    setTimeout(() => {
      // In a real app, this would make an API call to delete the media
      console.log(`Deleted media with ID: ${mediaId}`);
      resolve();
    }, 500);
  });
};

export const validateMedia = (file: File, options: MediaUploadOptions = {}): { isValid: boolean; errors: string[] } => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const errors: string[] = [];
  
  if (opts.allowedTypes && !opts.allowedTypes.includes(file.type)) {
    errors.push(`File type ${file.type} is not allowed`);
  }
  
  if (opts.maxSize && file.size > opts.maxSize) {
    const maxSizeMB = opts.maxSize / (1024 * 1024);
    errors.push(`File size (${(file.size / (1024 * 1024)).toFixed(2)}MB) exceeds limit of ${maxSizeMB}MB`);
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};