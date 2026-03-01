import React from 'react';

export interface LoadingSkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  width?: string | number;
  height?: string | number;
  className?: string;
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  variant = 'text',
  width,
  height,
  className = '',
  count = 1,
}) => {
  const baseClasses = 'animate-pulse bg-gray-300 dark:bg-gray-700';

  const variantClasses = {
    text: 'h-4 rounded',
    circular: 'rounded-full',
    rectangular: 'rounded',
    card: 'rounded-lg',
  };

  const style: React.CSSProperties = {};
  if (width) style.width = typeof width === 'number' ? `${width}px` : width;
  if (height) style.height = typeof height === 'number' ? `${height}px` : height;

  // Default heights for variants if not specified
  if (!height) {
    if (variant === 'text') style.height = '1rem';
    if (variant === 'card') style.height = '12rem';
  }

  const skeletons = Array.from({ length: count }, (_, index) => (
    <div
      key={index}
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      style={style}
      role="status"
      aria-label="Loading content"
    >
      <span className="sr-only">Loading...</span>
    </div>
  ));

  return count > 1 ? <div className="space-y-2">{skeletons}</div> : skeletons[0];
};

/**
 * Pre-configured skeleton for trip cards
 */
export const TripCardSkeleton: React.FC = () => {
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 space-y-3">
      <LoadingSkeleton variant="rectangular" height="200px" />
      <LoadingSkeleton variant="text" width="80%" />
      <LoadingSkeleton variant="text" width="60%" />
      <div className="flex justify-between items-center">
        <LoadingSkeleton variant="text" width="100px" />
        <LoadingSkeleton variant="rectangular" width="80px" height="32px" />
      </div>
    </div>
  );
};

/**
 * Pre-configured skeleton for list items
 */
export const ListItemSkeleton: React.FC = () => {
  return (
    <div className="flex items-center space-x-4 p-4">
      <LoadingSkeleton variant="circular" width="48px" height="48px" />
      <div className="flex-1 space-y-2">
        <LoadingSkeleton variant="text" width="70%" />
        <LoadingSkeleton variant="text" width="50%" />
      </div>
    </div>
  );
};
