import React, { ReactNode } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { useNavigate } from 'react-router-dom';

/**
 * Page Error Boundary Props
 */
export interface PageErrorBoundaryProps {
  children: ReactNode;
  pageName?: string;
}

/**
 * Page Error Boundary
 * 
 * Wraps individual pages to catch page-level errors.
 * Provides error fallback with navigation options.
 * 
 * @example
 * <PageErrorBoundary pageName="Dashboard">
 *   <DashboardPage />
 * </PageErrorBoundary>
 */
export function PageErrorBoundary({ children, pageName }: PageErrorBoundaryProps): JSX.Element {
  return (
    <ErrorBoundary
      level="page"
      fallback={(error, errorInfo, reset) => (
        <PageErrorFallback
          error={error}
          errorInfo={errorInfo}
          reset={reset}
          pageName={pageName}
        />
      )}
      onError={(error, errorInfo) => {
        console.error(`Page error (${pageName || 'unknown'}):`, error, errorInfo);
        
        // TODO: Send to error tracking service with page context
      }}
    >
      {children}
    </ErrorBoundary>
  );
}

/**
 * Page Error Fallback Component
 */
interface PageErrorFallbackProps {
  error: Error;
  errorInfo: React.ErrorInfo;
  reset: () => void;
  pageName?: string;
}

function PageErrorFallback({ error, reset, pageName }: PageErrorFallbackProps): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
        {/* Error Icon */}
        <div className="flex justify-center mb-4">
          <svg
            className="h-16 w-16 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        {/* Error Title */}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Page Error
        </h1>

        {/* Error Message */}
        <p className="text-gray-600 mb-6">
          {pageName
            ? `The ${pageName} page encountered an error and couldn't be displayed.`
            : 'This page encountered an error and couldn\'t be displayed.'}
        </p>

        {/* Error Details */}
        <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-6 text-left">
          <p className="text-sm text-red-800">
            {error.message || 'An unexpected error occurred'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={reset}
            className="w-full px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
          >
            Try Again
          </button>
          
          <button
            onClick={() => navigate(-1)}
            className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
          >
            Go Back
          </button>
          
          <button
            onClick={() => navigate('/')}
            className="w-full px-4 py-2 bg-white text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
          >
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}

export default PageErrorBoundary;
