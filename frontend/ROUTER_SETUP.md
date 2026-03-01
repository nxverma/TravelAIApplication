# React Router Setup

This document describes the React Router v6 configuration for the Travel AI application.

## Overview

The application uses React Router v6 with a centralized router configuration that includes:
- Public routes (landing, search, auth pages)
- Protected routes (dashboard, booking)
- 404 not found page
- Layout with navigation

## Route Structure

```
/                           - Landing page
/search                     - Search results page
/trips/:tripId              - Trip details page
/trips/:tripId/book         - Booking page (protected)
/dashboard                  - User dashboard (protected)
/login                      - Login page
/register                   - Registration page
/forgot-password            - Password reset page
*                           - 404 Not Found page
```

## Components

### Layout Component
- Located at: `src/components/Layout.tsx`
- Provides consistent navigation across all pages
- Shows different navigation items based on authentication state
- Uses React Router's `<Outlet />` to render child routes

### Protected Route Component
- Located at: `src/components/ProtectedRoute.tsx`
- Wraps routes that require authentication
- Redirects to `/login` if user is not authenticated
- Currently uses placeholder authentication check (to be replaced with actual auth store)

### Page Components
All page components are located in `src/pages/`:
- `LandingPage.tsx` - Home page with hero section
- `SearchResultsPage.tsx` - Search results display
- `TripDetailsPage.tsx` - Individual trip details
- `BookingPage.tsx` - Booking flow
- `DashboardPage.tsx` - User dashboard
- `LoginPage.tsx` - Login form
- `RegisterPage.tsx` - Registration form
- `ForgotPasswordPage.tsx` - Password reset form
- `NotFoundPage.tsx` - 404 error page

## Router Configuration

The router is configured in `src/router.tsx` using `createBrowserRouter`:

```typescript
import { createBrowserRouter } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
// ... page imports

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      // routes...
    ],
  },
]);
```

## Usage in App

The router is used in `src/App.tsx`:

```typescript
import { RouterProvider } from 'react-router-dom';
import { router } from './router';

function App() {
  return <RouterProvider router={router} />;
}
```

## Testing

Router tests are located in `src/router.test.tsx` and verify:
- All routes render correctly
- Protected routes redirect to login when not authenticated
- 404 page displays for unknown routes

Run tests with:
```bash
npm test
```

## Next Steps

1. **Authentication Integration**: Update `ProtectedRoute.tsx` to use actual authentication state from the auth store (Zustand)
2. **Navigation State**: Update `Layout.tsx` to use actual authentication state
3. **Route Guards**: Add additional route guards as needed (e.g., redirect authenticated users away from login page)
4. **Loading States**: Add loading indicators during route transitions
5. **Error Boundaries**: Add error boundaries for route-level error handling

## Notes

- All routes use the Layout component which provides consistent navigation
- Protected routes automatically redirect to login
- The router uses browser history mode (not hash mode)
- All page components are placeholder implementations ready for feature development
