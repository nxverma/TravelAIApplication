import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import LandingPage from './LandingPage';
import { useAuthStore } from '../store/authStore';

// Mock the SearchInput component
vi.mock('../components/SearchInput', () => ({
  default: () => <div data-testid="search-input">Search Input Component</div>,
}));

// Mock the stores
vi.mock('../store/authStore');

describe('LandingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup default mock implementations
    vi.mocked(useAuthStore).mockReturnValue(false);
  });

  const renderLandingPage = () => {
    return render(
      <BrowserRouter>
        <LandingPage />
      </BrowserRouter>
    );
  };

  describe('Hero Section', () => {
    it('renders hero section with main heading', () => {
      renderLandingPage();
      
      expect(screen.getByText('Your AI-Powered Travel Companion')).toBeInTheDocument();
    });

    it('renders hero description', () => {
      renderLandingPage();
      
      expect(
        screen.getByText(/Discover amazing destinations with personalized recommendations/i)
      ).toBeInTheDocument();
    });

    it('renders search input with placeholder', () => {
      renderLandingPage();
      
      const searchInput = screen.getByTestId('search-input');
      expect(searchInput).toBeInTheDocument();
    });
  });

  describe('Authentication State', () => {
    it('shows sign up and sign in buttons when not authenticated', () => {
      vi.mocked(useAuthStore).mockReturnValue(false);
      renderLandingPage();

      expect(screen.getByText('Get Started Free')).toBeInTheDocument();
      expect(screen.getAllByText('Sign In')[0]).toBeInTheDocument();
    });

    it('shows dashboard button when authenticated', () => {
      vi.mocked(useAuthStore).mockReturnValue(true);
      renderLandingPage();

      expect(screen.getByText('Go to Dashboard')).toBeInTheDocument();
      expect(screen.queryByText('Get Started Free')).not.toBeInTheDocument();
    });
  });

  describe('Featured Destinations', () => {
    it('renders featured destinations section', () => {
      renderLandingPage();
      
      expect(screen.getByText('Featured Destinations')).toBeInTheDocument();
    });

    it('displays all featured destination cards', () => {
      renderLandingPage();
      
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText('Tokyo, Japan')).toBeInTheDocument();
      expect(screen.getByText('Bali, Indonesia')).toBeInTheDocument();
    });

    it('displays destination prices', () => {
      renderLandingPage();
      
      expect(screen.getByText('From $899')).toBeInTheDocument();
      expect(screen.getByText('From $1,299')).toBeInTheDocument();
      expect(screen.getByText('From $699')).toBeInTheDocument();
    });
  });

  describe('Features Section', () => {
    it('renders features section', () => {
      renderLandingPage();
      
      expect(screen.getByText('Why Choose Travel AI?')).toBeInTheDocument();
    });

    it('displays all feature cards', () => {
      renderLandingPage();
      
      expect(screen.getByText('AI-Powered Recommendations')).toBeInTheDocument();
      expect(screen.getByText('Smart Search')).toBeInTheDocument();
      expect(screen.getByText('Complete Booking')).toBeInTheDocument();
      expect(screen.getByText('Best Prices')).toBeInTheDocument();
    });
  });

  describe('How It Works Section', () => {
    it('renders how it works section', () => {
      renderLandingPage();
      
      expect(screen.getByText('How It Works')).toBeInTheDocument();
    });

    it('displays all steps', () => {
      renderLandingPage();
      
      expect(screen.getByText('Tell Us Your Preferences')).toBeInTheDocument();
      expect(screen.getByText('Get Personalized Recommendations')).toBeInTheDocument();
      expect(screen.getByText('Book Your Dream Trip')).toBeInTheDocument();
    });
  });

  describe('Final CTA Section', () => {
    it('renders final CTA section', () => {
      renderLandingPage();
      
      expect(screen.getByText('Ready to Start Your Adventure?')).toBeInTheDocument();
    });

    it('shows appropriate CTAs for unauthenticated users', () => {
      vi.mocked(useAuthStore).mockReturnValue(false);
      renderLandingPage();

      expect(screen.getByText('Sign Up Now')).toBeInTheDocument();
      expect(screen.getByText('Browse Without Account')).toBeInTheDocument();
    });

    it('shows search CTA for authenticated users', () => {
      vi.mocked(useAuthStore).mockReturnValue(true);
      renderLandingPage();

      expect(screen.getByText('Start Searching')).toBeInTheDocument();
    });
  });

  describe('Footer', () => {
    it('renders footer with company name', () => {
      renderLandingPage();
      
      const footerHeadings = screen.getAllByText('Travel AI');
      expect(footerHeadings.length).toBeGreaterThan(0);
    });

    it('displays footer navigation sections', () => {
      renderLandingPage();
      
      expect(screen.getByText('Product')).toBeInTheDocument();
      expect(screen.getByText('Company')).toBeInTheDocument();
      expect(screen.getByText('Legal')).toBeInTheDocument();
    });

    it('displays copyright notice', () => {
      renderLandingPage();
      
      const currentYear = new Date().getFullYear();
      expect(screen.getByText(new RegExp(`${currentYear}.*Travel AI.*All rights reserved`))).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('renders SearchInput component', () => {
      renderLandingPage();
      
      const searchInput = screen.getByTestId('search-input');
      expect(searchInput).toBeInTheDocument();
    });

    it('has accessible destination cards', () => {
      renderLandingPage();
      
      const parisCard = screen.getByLabelText('Featured destination: Paris, France');
      expect(parisCard).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('renders all sections without errors', () => {
      const { container } = renderLandingPage();
      
      // Check that main sections are present
      expect(container.querySelector('section')).toBeInTheDocument();
      expect(container.querySelector('footer')).toBeInTheDocument();
    });
  });
});
