import { ReactNode } from 'react';
import { ErrorBoundary } from './ErrorBoundary';

/**
 * Section Error Boundary Props
 */
export interface SectionErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
  fallbackMessage?: string;
}

/**
 * Section Error Boundary
 * 
 * Wraps specific sections or components to isolate errors.
 * Provides a compact error fallback that doesn't disrupt the entire page.
 * 
 * @example
 * <SectionErrorBoundary sectionName="Recommendations">
 *   <RecommendationsWidget />
 * </SectionErrorBoundary>
 */
export function SectionErrorBoundary({
  children,
  sectionName,
  fallbackMessage,
}: SectionErrorBoundaryProps): JSX.Element {
  return (
    <ErrorBoundary
      level="section"
      fallback={(error, errorInfo, reset) => (
        <SectionErrorFallback
          error={error}
          reset={reset}
          sectionName={sectionName}
          fallbackMessage={fallbackMessage}
        />
      )}
      onError={(error, errorInfo) => {
        /* @preserve */
        // CRITICAL: Add direct console logging for section errors
        // Use window.console to bypass potential overrides
        if (typeof console !== 'undefined' && console.error && typeof console.error === 'function') {
          try {
            window.console.error(`=== SectionErrorBoundary: Error in section "${sectionName || 'unknown'}" ===`);
            window.console.error('[SectionErrorBoundary] Error in section:', sectionName, error, errorInfo);
            
            // Serialize error object for better visibility
            const serializedError = {
              name: error.name,
              message: error.message,
              stack: error.stack,
            };
            window.console.error('[SectionErrorBoundary] Serialized error:', serializedError);
            window.console.error('[SectionErrorBoundary] Component stack:', errorInfo.componentStack);
            window.console.error('=== End SectionErrorBoundary Error ===');
          } catch (consoleError) {
            // Fallback if console.error fails
            if (import.meta.env.DEV) {
              alert(`Section "${sectionName || 'unknown'}" error: ${error.message}`);
            }
          }
        }
        
        // Keep existing console.error for backward compatibility
        console.error(`Section error (${sectionName || 'unknown'}):`, error, errorInfo);
        
        // TODO: Send to error tracking service with section context
      }}
    >
      {children}
    </ErrorBoundary>
  );
}

/**
 * Section Error Fallback Component
 */
interface SectionErrorFallbackProps {
  error: Error;
  reset: () => void;
  sectionName?: string;
  fallbackMessage?: string;
}

function SectionErrorFallback({
  error,
  reset,
  sectionName,
  fallbackMessage,
}: SectionErrorFallbackProps): JSX.Element {
  const isDevelopment = import.meta.env.DEV;

  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6">
      <div className="flex items-start space-x-3">
        {/* Error Icon */}
        <div className="flex-shrink-0">
          <svg
            className="h-6 w-6 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>

        {/* Error Content */}
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-red-800 mb-1">
            {sectionName ? `${sectionName} Error` : 'Section Error'}
          </h3>
          
          <p className="text-sm text-red-700 mb-3">
            {fallbackMessage ||
              'This section encountered an error. You can try reloading it or continue using other parts of the page.'}
          </p>

          {/* Error Message (Development) */}
          {isDevelopment && (
            <div className="bg-white border border-red-300 rounded p-2 mb-3">
              <p className="text-xs text-red-900 font-mono">
                {error.message || 'Unknown error'}
              </p>
            </div>
          )}

          {/* Action Button */}
          <button
            onClick={reset}
            className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors"
          >
            <svg
              className="h-4 w-4 mr-1.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}

export default SectionErrorBoundary;
