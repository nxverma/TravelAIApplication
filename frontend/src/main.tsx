import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { configureAmplify } from './config/amplify';
import { initializeAuthState } from './services/authService';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';

// Configure AWS Amplify with error handling
try {
  configureAmplify();
  console.log('Amplify configured successfully');
} catch (error) {
  console.error('Failed to configure AWS Amplify:', error);
  // Continue anyway - the app should still render
}

// Initialize auth state from stored session
initializeAuthState().catch((error) => {
  console.error('Failed to initialize auth state:', error);
  // Continue anyway - user can still use the app
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <App />
    </GlobalErrorBoundary>
  </React.StrictMode>
);
