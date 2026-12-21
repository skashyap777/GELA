import React from 'react';
import LoadingSpinner from './LoadingSpinner';
import Skeleton from './Skeleton';

interface LoadingWrapperProps {
  loading: boolean;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  skeleton?: boolean;
  skeletonCount?: number;
}

const LoadingWrapper: React.FC<LoadingWrapperProps> = ({
  loading,
  children,
  fallback,
  skeleton = false,
  skeletonCount = 1
}) => {
  if (loading) {
    if (fallback) {
      return <>{fallback}</>;
    }
    
    if (skeleton) {
      return (
        <div className="space-y-4">
          {Array.from({ length: skeletonCount }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      );
    }
    
    return <LoadingSpinner />;
  }

  return <>{children}</>;
};

export default LoadingWrapper;