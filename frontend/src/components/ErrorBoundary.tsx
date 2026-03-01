import React, { Component, ReactNode } from 'react';
import { logError, getErrorInfo, ErrorSeverity } from '../services/errorHandler';

/**
 * Error boundary props
 */
export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode | ((error: Error, errorInfo: React.ErrorInfo, reset: () => void) => ReactNode);
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
  level?: 'global' | 'page' | 'section';
}

/**
 * Error boundary state
 */
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

/**
 * Base Error Boundary Component
 * 
 * React error boundaries catch JavaScript errors in child component tree,
 * log error information, and display fallback UI.
 * 
 * Note: Error boundaries do NOT catch errors in:
 * - Event handlers (use try-catch instead)
 * - Asynchronous code (setTimeout, promises)
 * - Server-side rendering
 * - Errors thrown in the error boundary itself
 * 
 * @example
 * <ErrorBoundary fallback={<ErrorFallback />}>
 *   <MyComponent />
 * </ErrorBoundary>
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    // Update state so next render shows fallback UI
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    /* @preserve */
    // CRITICAL: Add direct console logging with defensive checks
    // This ensures errors are visible even if logError or other mechanisms fail
    
    // Check console availability
    if (typeof console !== 'undefined' && console.error && typeof console.error === 'function') {
      // Use window.console to bypass potential local overrides
      try {
        window.console.error('=== ErrorBoundary: Error caught ===');
        window.console.error('[ErrorBoundary] Error caught:', error);
        window.console.error('[ErrorBoundary] Error name:', error.name);
        window.console.error('[ErrorBoundary] Error message:', error.message);
        window.console.error('[ErrorBoundary] Error stack:', error.stack);
        window.console.error('[ErrorBoundary] Component stack:', errorInfo.componentStack);
        window.console.error('[ErrorBoundary] Full error object:', {
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
          errorInfo: {
            componentStack: errorInfo.componentStack,
          },
          level: this.props.level,
        });
        window.console.error('=== End ErrorBoundary Error ===');
      } catch (consoleError) {
        // If console.error fails, try alert in development
        if (import.meta.env.DEV) {
          alert(`ErrorBoundary caught error: ${error.message}\nCheck console for details.`);
        }
      }
    } else if (import.meta.env.DEV) {
      // Console not available - alert in development
      alert(`ErrorBoundary caught error but console is unavailable: ${error.message}`);
    }

    // Log error information through errorHandler with CRITICAL severity
    const context = `ErrorBoundary (${this.props.level || 'unknown'})`;
    logError(error, context, ErrorSeverity.CRITICAL);

    // Store error info in state
    this.setState({
      errorInfo,
    });

    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  resetError = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    // Call custom reset handler if provided
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render(): ReactNode {
    if (this.state.hasError && this.state.error) {
      // Render custom fallback if provided
      if (this.props.fallback) {
        if (typeof this.props.fallback === 'function') {
          return this.props.fallback(
            this.state.error,
            this.state.errorInfo!,
            this.resetError
          );
        }
        return this.props.fallback;
      }

      // Render default fallback UI
      return (
        <DefaultErrorFallback
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          reset={this.resetError}
          level={this.props.level}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Default Error Fallback Component
 */
interface DefaultErrorFallbackProps {
  error: Error;
  errorInfo: React.ErrorInfo | null;
  reset: () => void;
  level?: 'global' | 'page' | 'section';
}

function DefaultErrorFallback({ error, errorInfo, reset, level }: DefaultErrorFallbackProps): JSX.Element {
  const errorDetails = getErrorInfo(error);
  const isDevelopment = import.meta.env.DEV;

  return (
    <div className="flex items-center justify-center min-h-[400px] p-6">
      <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-8">
        <div className="flex items-start space-x-4">
          {/* Error Icon */}
          <div className="flex-shrink-0">
            <svg
              className="h-12 w-12 text-red-500"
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

          {/* Error Content */}
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {level === 'global' ? 'Application Error' : 'Something went wrong'}
            </h2>
            
            <p className="text-gray-600 mb-4">
              {level === 'global'
                ? 'We encountered an unexpected error. Please try refreshing the page.'
                : 'This section encountered an error. You can try again or continue using other parts of the application.'}
            </p>

            {/* Error Message */}
            <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
              <p className="text-sm font-medium text-red-800">
                {error.message || 'An unexpected error occurred'}
              </p>
            </div>

            {/* Development Details */}
            {isDevelopment && errorInfo && (
              <details className="mb-4">
                <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900">
                  Error Details (Development Only)
                </summary>
                <div className="mt-2 bg-gray-50 border border-gray-200 rounded-md p-4">
                  <div className="mb-2">
                    <p className="text-xs font-semibold text-gray-700">Error Type:</p>
                    <p className="text-xs text-gray-600">{error.name}</p>
                  </div>
                  <div className="mb-2">
                    <p className="text-xs font-semibold text-gray-700">Category:</p>
                    <p className="text-xs text-gray-600">{errorDetails.category}</p>
                  </div>
                  <div className="mb-2">
                    <p className="text-xs font-semibold text-gray-700">Severity:</p>
                    <p className="text-xs text-gray-600">{errorDetails.severity}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-700 mb-1">Component Stack:</p>
                    <pre className="text-xs text-gray-600 overflow-auto max-h-40 whitespace-pre-wrap">
                      {errorInfo.componentStack}
                    </pre>
                  </div>
                </div>
              </details>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3">
              <button
                onClick={reset}
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
              >
                Try Again
              </button>
              
              {level !== 'global' && (
                <button
                  onClick={() => window.location.href = '/'}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
                >
                  Go to Home
                </button>
              )}
              
              {level === 'global' && (
                <button
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
                >
                  Reload Page
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ErrorBoundary;
