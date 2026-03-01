import React from 'react';
import { LoadingSpinner } from './LoadingSpinner';
import { useLoadingOverlay } from '../hooks/useLoading';

export interface LoadingOverlayProps {
  message?: string;
  isVisible?: boolean;
  onCancel?: () => void;
  showCancelButton?: boolean;
}

/**
 * Full-page loading overlay component
 * Can be controlled directly via props or through the useLoadingOverlay hook
 */
export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  message: propMessage,
  isVisible: propIsVisible,
  onCancel,
  showCancelButton = false,
}) => {
  const { isVisible: storeIsVisible, message: storeMessage } = useLoadingOverlay();

  // Use props if provided, otherwise use store values
  const isVisible = propIsVisible !== undefined ? propIsVisible : storeIsVisible;
  const message = propMessage !== undefined ? propMessage : storeMessage;

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 max-w-sm w-full mx-4">
        <div className="flex flex-col items-center space-y-4">
          <LoadingSpinner size="xl" color="primary" />
          {message && (
            <p className="text-center text-gray-700 dark:text-gray-300 font-medium">
              {message}
            </p>
          )}
          {showCancelButton && onCancel && (
            <button
              onClick={onCancel}
              className="mt-4 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Global loading overlay that reads from the UI store
 */
export const GlobalLoadingOverlay: React.FC = () => {
  return <LoadingOverlay />;
};
