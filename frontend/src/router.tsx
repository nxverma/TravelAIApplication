import { createBrowserRouter } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { PageErrorBoundary } from './components/PageErrorBoundary';
import LandingPage from './pages/LandingPage';
import SearchResultsPage from './pages/SearchResultsPage';
import TripDetailsPage from './pages/TripDetailsPage';
import BookingPage from './pages/BookingPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import NotFoundPage from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        index: true,
        element: (
          <PageErrorBoundary pageName="Landing">
            <LandingPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'search',
        element: (
          <PageErrorBoundary pageName="Search Results">
            <SearchResultsPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'trips/:tripId',
        element: (
          <PageErrorBoundary pageName="Trip Details">
            <TripDetailsPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'trips/:tripId/book',
        element: (
          <ProtectedRoute>
            <PageErrorBoundary pageName="Booking">
              <BookingPage />
            </PageErrorBoundary>
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute>
            <PageErrorBoundary pageName="Dashboard">
              <DashboardPage />
            </PageErrorBoundary>
          </ProtectedRoute>
        ),
      },
      {
        path: 'login',
        element: (
          <PageErrorBoundary pageName="Login">
            <LoginPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'register',
        element: (
          <PageErrorBoundary pageName="Register">
            <RegisterPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'verify-email',
        element: (
          <PageErrorBoundary pageName="Verify Email">
            <VerifyEmailPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: 'forgot-password',
        element: (
          <PageErrorBoundary pageName="Forgot Password">
            <ForgotPasswordPage />
          </PageErrorBoundary>
        ),
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
