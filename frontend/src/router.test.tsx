import { describe, it, expect } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { router } from './router';

describe('Router Configuration', () => {
  it('renders landing page at root path', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/'],
    });
    render(<RouterProvider router={testRouter} />);
    expect(screen.getByRole('heading', { name: 'Travel AI' })).toBeInTheDocument();
    expect(screen.getByText('Your AI-Powered Travel Companion')).toBeInTheDocument();
  });

  it('renders search results page at /search', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/search'],
    });
    render(<RouterProvider router={testRouter} />);
    expect(screen.getByRole('heading', { name: 'Search Results' })).toBeInTheDocument();
  });

  it('renders login page at /login', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/login'],
    });
    render(<RouterProvider router={testRouter} />);
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('renders register page at /register', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/register'],
    });
    render(<RouterProvider router={testRouter} />);
    expect(screen.getByRole('heading', { name: 'Create Account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toBeInTheDocument();
  });

  it('renders 404 page for unknown routes', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/unknown-route'],
    });
    render(<RouterProvider router={testRouter} />);
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('Page Not Found')).toBeInTheDocument();
  });

  it('redirects to login for protected dashboard route when not authenticated', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/dashboard'],
    });
    render(<RouterProvider router={testRouter} />);
    // Should redirect to login page
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('redirects to login for protected booking route when not authenticated', () => {
    const testRouter = createMemoryRouter(router.routes, {
      initialEntries: ['/trips/123/book'],
    });
    render(<RouterProvider router={testRouter} />);
    // Should redirect to login page
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
  });
});
