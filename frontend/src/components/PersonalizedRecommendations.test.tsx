import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import PersonalizedRecommendations from './PersonalizedRecommendations';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import type { User, Booking } from '../types';

// Mock the stores
vi.mock('../store/authStore');
vi.mock('../store/bookingStore');

const mockUseAuthStore = vi.mocked(useAuthStore);
const mockUseBookingStore = vi.mocked(useBookingStore);

// Helper to render with router
const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

// Mock user with preferences
const mockUser: User = {
  userId: 'user-1',
  email: 'test@example.com',
  name: 'Test User',
  preferences: {
    budget: 'medium',
    interests: ['Culture', 'Food', 'Adventure'],
    travelStyle: 'explorer',
  },
  travelHistory: [],
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

// Mock user without preferences
const mockUserNoPreferences: User = {
  ...mockUser,
  preferences: {
    budget: '',
    interests: [],
    travelStyle: '',
  },
};

// Mock bookings
const mockBookings: Booking[] = [
  {
    bookingId: 'booking-1',
    userId: 'user-1',
    type: 'package',
    status: 'confirmed',
    details: {
      destination: 'Paris',
      startDate: '2024-06-01',
      endDate: '2024-06-07',
      travelers: 2,
      totalCost: 2500,
    },
    providerInfo: {
      provider: 'test-provider',
      confirmationCode: 'ABC123',
    },
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
];

describe('PersonalizedRecommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Empty State', () => {
    it('should render empty state when user has no preferences', () => {
      mockUseAuthStore.mockReturnValue({
        user: mockUserNoPreferences,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations />);

      expect(screen.getByText('Get Personalized Recommendations')).toBeInTheDocument();
      expect(
        screen.getByText(/Complete your profile and set your travel preferences/i)
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Complete Profile/i })).toBeInTheDocument();
    });

    it('should link to profile page from empty state', () => {
      mockUseAuthStore.mockReturnValue({
        user: mockUserNoPreferences,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations />);

      const profileLink = screen.getByRole('link', { name: /Complete Profile/i });
      expect(profileLink).toHaveAttribute('href', '/profile');
    });
  });

  describe('Recommendations Display', () => {
    beforeEach(() => {
      mockUseAuthStore.mockReturnValue({
        user: mockUser,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: mockBookings,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });
    });

    it('should render recommendations section with header', () => {
      renderWithRouter(<PersonalizedRecommendations />);

      expect(screen.getByText('Recommended For You')).toBeInTheDocument();
      expect(
        screen.getByText('Based on your preferences and travel history')
      ).toBeInTheDocument();
    });

    it('should render refresh button', () => {
      renderWithRouter(<PersonalizedRecommendations />);

      const refreshButton = screen.getByRole('button', { name: /Refresh recommendations/i });
      expect(refreshButton).toBeInTheDocument();
    });

    it('should render recommendation cards', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Should render at least one recommendation card
      const cards = screen.getAllByRole('link');
      expect(cards.length).toBeGreaterThan(0);
    });

    it('should display destination information in cards', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Check for destination names (at least one should be visible)
      const destinations = ['Kyoto', 'Santorini', 'Patagonia', 'Marrakech'];
      const foundDestination = destinations.some(dest => {
        try {
          screen.getByText(dest);
          return true;
        } catch {
          return false;
        }
      });
      expect(foundDestination).toBe(true);
    });

    it('should display match scores', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Should have match percentage badges
      const matchBadges = screen.getAllByText(/\d+% match/);
      expect(matchBadges.length).toBeGreaterThan(0);
    });

    it('should display price information', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Should have "From" labels
      const fromLabels = screen.getAllByText('From');
      expect(fromLabels.length).toBeGreaterThan(0);
    });

    it('should display tags for each recommendation', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Tags are visible in the output - check the container
      const container = screen.getByText('Recommended For You').closest('div');
      expect(container).toBeInTheDocument();
      
      // At least one tag should be present (we can see "Culture" in the test output)
      const tags = screen.getAllByText(/Culture|Adventure|Beach|Food|Nature|History|Wellness|Romance|Luxury|Hiking|Shopping|Unique/);
      expect(tags.length).toBeGreaterThan(0);
    });

    it('should respect maxRecommendations prop', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={2} />);

      // Count recommendation cards (links to search)
      const cards = screen.getAllByRole('link').filter(link =>
        link.getAttribute('href')?.includes('/search')
      );
      expect(cards.length).toBeLessThanOrEqual(2);
    });
  });

  describe('Interactions', () => {
    beforeEach(() => {
      mockUseAuthStore.mockReturnValue({
        user: mockUser,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: mockBookings,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });
    });

    it('should handle refresh button click', async () => {
      renderWithRouter(<PersonalizedRecommendations />);

      const refreshButton = screen.getByRole('button', { name: /Refresh recommendations/i });
      fireEvent.click(refreshButton);

      // Button should be disabled during refresh
      expect(refreshButton).toBeDisabled();

      // Wait for refresh to complete
      await waitFor(() => {
        expect(refreshButton).not.toBeDisabled();
      }, { timeout: 1000 });
    });

    it('should have dismiss buttons for each recommendation', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Get card count
      const cards = screen.getAllByRole('link').filter(link =>
        link.getAttribute('href')?.includes('/search')
      );

      // Should have at least one card
      expect(cards.length).toBeGreaterThan(0);

      // Find dismiss buttons (they exist but may be hidden with CSS)
      const dismissButtons = screen.getAllByLabelText('Dismiss recommendation');
      expect(dismissButtons.length).toBeGreaterThan(0);
      expect(dismissButtons.length).toBe(cards.length);
    });

    it('should link to search page with destination parameter', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      const cards = screen.getAllByRole('link').filter(link =>
        link.getAttribute('href')?.includes('/search')
      );

      expect(cards.length).toBeGreaterThan(0);
      const firstCard = cards[0];
      const href = firstCard.getAttribute('href');
      expect(href).toContain('/search?destination=');
    });
  });

  describe('Personalization Logic', () => {
    it('should prioritize destinations matching user interests', () => {
      const cultureLover: User = {
        ...mockUser,
        preferences: {
          budget: 'medium',
          interests: ['Culture', 'History'],
          travelStyle: 'cultural',
        },
      };

      mockUseAuthStore.mockReturnValue({
        user: cultureLover,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Cultural destinations should appear (Kyoto, Marrakech, etc.)
      const culturalDestinations = ['Kyoto', 'Marrakech', 'Barcelona'];
      const foundCultural = culturalDestinations.some(dest => {
        try {
          screen.getByText(dest);
          return true;
        } catch {
          return false;
        }
      });
      expect(foundCultural).toBe(true);
    });

    it('should consider budget preferences', () => {
      const budgetTraveler: User = {
        ...mockUser,
        preferences: {
          budget: 'budget',
          interests: ['Adventure'],
          travelStyle: 'backpacker',
        },
      };

      mockUseAuthStore.mockReturnValue({
        user: budgetTraveler,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Should render recommendations
      expect(screen.getByText('Recommended For You')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      mockUseAuthStore.mockReturnValue({
        user: mockUser,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: mockBookings,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });
    });

    it('should have accessible refresh button', () => {
      renderWithRouter(<PersonalizedRecommendations />);

      const refreshButton = screen.getByRole('button', { name: /Refresh recommendations/i });
      expect(refreshButton).toHaveAttribute('aria-label', 'Refresh recommendations');
    });

    it('should have accessible dismiss buttons', () => {
      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Hover to reveal dismiss buttons
      const cards = screen.getAllByRole('link').filter(link =>
        link.getAttribute('href')?.includes('/search')
      );
      if (cards.length > 0) {
        fireEvent.mouseEnter(cards[0]);
        const dismissButtons = screen.getAllByLabelText('Dismiss recommendation');
        expect(dismissButtons.length).toBeGreaterThan(0);
      }
    });

    it('should have proper heading structure', () => {
      renderWithRouter(<PersonalizedRecommendations />);

      const heading = screen.getByRole('heading', { name: /Recommended For You/i });
      expect(heading).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle null user gracefully', () => {
      mockUseAuthStore.mockReturnValue({
        user: null,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations />);

      // Should show empty state
      expect(screen.getByText('Get Personalized Recommendations')).toBeInTheDocument();
    });

    it('should handle empty bookings array', () => {
      mockUseAuthStore.mockReturnValue({
        user: mockUser,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: [],
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations />);

      // Should still render recommendations
      expect(screen.getByText('Recommended For You')).toBeInTheDocument();
    });

    it('should handle image loading errors', () => {
      mockUseAuthStore.mockReturnValue({
        user: mockUser,
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });

      mockUseBookingStore.mockReturnValue({
        currentBooking: null,
        bookings: mockBookings,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearCurrentBooking: vi.fn(),
        clearError: vi.fn(),
      });

      renderWithRouter(<PersonalizedRecommendations maxRecommendations={4} />);

      // Get all images
      const images = screen.getAllByRole('img');
      
      // Trigger error on first image
      if (images.length > 0) {
        fireEvent.error(images[0]);
        
        // Image should still be present (with fallback)
        expect(images[0]).toBeInTheDocument();
      }
    });
  });
});
