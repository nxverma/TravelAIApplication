import { ReactNode } from 'react';
import { ErrorBoundary } from './ErrorBoundary';

/**
 * Global Error Boundary Props
 */
export interface GlobalErrorBoundaryProps {
  children: ReactNode;
}

/**
 * Global Error Boundary
 * 
 * Wraps the entire application to catch any unhandled errors.
 * Provides a full-page error fallback with reload option.
 * 
 * @example
 * <GlobalErrorBoundary>
 *   <App />
 * </GlobalErrorBoundary>
 */
export function GlobalErrorBoundary({ children }: GlobalErrorBoundaryProps): JSX.Element {
  return (
    <ErrorBoundary
      level="global"
      onError={(error, errorInfo) => {
        // Log to external service in production
        console.error('Global error caught:', error, errorInfo);
        
        // TODO: Send to error tracking service (e.g., Sentry, CloudWatch)
        // Example:
        // Sentry.captureException(error, {
        //   contexts: {
        //     react: {
        //       componentStack: errorInfo.componentStack,
        //     },
        //   },
        // });
      }}
    >
      {children}
    </ErrorBoundary>
  );
}

export default GlobalErrorBoundary;
