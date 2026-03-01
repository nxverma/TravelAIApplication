import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import DashboardPage from './DashboardPage';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import { useSavedTripsStore } from '../store/savedTripsStore';
import type { User, Booking } from '../types';

// Mock stores
vi.mock('../store/authStore');
vi.mock('../store/bookingStore');
vi.mock('../store/savedTripsStore');

const mockUser: User = {
  userId: 'user-123',
  email: 'test@example.com',
  name: 'John Doe',
  preferences: {
    budget: 'medium',
    interests: ['adventure', 'culture'],
    travelStyle: 'explorer',
  },
  travelHistory: [],
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

const mockUpcomingBooking: Booking = {
  bookingId: 'booking-1',
  userId: 'user-123',
  type: 'hotel',
  status: 'confirmed',
  details: {
    destination: 'Paris, France',
    startDate: '2099-06-01',
    endDate: '2099-06-07',
    travelers: 2,
    totalCost: 1500,
  },
  providerInfo: {
    provider: 'Booking.com',
    confirmationCode: 'ABC123',
  },
  createdAt: '2024-01-15T00:00:00Z',
  updatedAt: '2024-01-15T00:00:00Z',
};

const mockPastBooking: Booking = {
  bookingId: 'booking-2',
  userId: 'user-123',
  type: 'flight',
  status: 'confirmed',
  details: {
    destination: 'Tokyo, Japan',
    startDate: '2023-12-01',
    endDate: '2023-12-10',
    travelers: 1,
    totalCost: 2000,
  },
  providerInfo: {
    provider: 'Expedia',
    confirmationCode: 'XYZ789',
  },
  createdAt: '2023-11-01T00:00:00Z',
  updatedAt: '2023-11-01T00:00:00Z',
};

const renderDashboard = () => {
  return render(
    <BrowserRouter>
      <DashboardPage />
    </BrowserRouter>
  );
};

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default mock implementations
    vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
      isLoading: false,
      tokens: null,
      isAuthenticated: true,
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

    vi.mocked(useBookingStore).mockReturnValue({
      bookings: [],
      currentBooking: null,
      selectedBooking: null,
      isLoading: false,
      error: null,
      setBookings: vi.fn(),
      addBooking: vi.fn(),
      updateBooking: vi.fn(),
      removeBooking: vi.fn(),
      setCurrentBooking: vi.fn(),
      updateCurrentBooking: vi.fn(),
      setSelectedBooking: vi.fn(),
      setLoading: vi.fn(),
      setError: vi.fn(),
      clearCurrentBooking: vi.fn(),
      clearError: vi.fn(),
    });

    vi.mocked(useSavedTripsStore).mockReturnValue({
      savedTrips: [],
      isLoading: false,
      saveTrip: vi.fn(),
      unsaveTrip: vi.fn(),
      isTripSaved: vi.fn(),
      clearSavedTrips: vi.fn(),
    });
  });

  describe('Loading State', () => {
    it('should display loading spinner when auth is loading', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: null,
        isLoading: true,
        tokens: null,
        isAuthenticated: false,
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

      renderDashboard();

      expect(screen.getByRole('status', { name: /loading dashboard/i })).toBeInTheDocument();
      expect(screen.getByText(/loading your dashboard/i)).toBeInTheDocument();
    });

    it('should display loading spinner when bookings are loading', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [],
        currentBooking: null,
        selectedBooking: null,
        isLoading: true,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      expect(screen.getByRole('status', { name: /loading dashboard/i })).toBeInTheDocument();
    });
  });

  describe('Header Section', () => {
    it('should display welcome message with user name', () => {
      renderDashboard();

      expect(screen.getByText(/welcome back, john doe!/i)).toBeInTheDocument();
    });

    it('should display default greeting when user name is not available', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: { ...mockUser, name: '' },
        isLoading: false,
        tokens: null,
        isAuthenticated: true,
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

      renderDashboard();

      expect(screen.getByText(/welcome back, traveler!/i)).toBeInTheDocument();
    });

    it('should display new user message when no bookings exist', () => {
      renderDashboard();

      const messages = screen.getAllByText(/start planning your next adventure/i);
      expect(messages.length).toBeGreaterThan(0);
    });

    it('should display activity message when bookings exist', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      expect(screen.getByText(/here's an overview of your travel activity/i)).toBeInTheDocument();
    });
  });

  describe('Quick Actions', () => {
    it('should render search trips button', () => {
      renderDashboard();

      const searchButton = screen.getByRole('link', { name: /search trips/i });
      expect(searchButton).toBeInTheDocument();
      expect(searchButton).toHaveAttribute('href', '/search');
    });

    it('should render view all bookings button', () => {
      renderDashboard();

      const bookingsButton = screen.getByRole('link', { name: /view all bookings/i });
      expect(bookingsButton).toBeInTheDocument();
      expect(bookingsButton).toHaveAttribute('href', '/dashboard?tab=trips');
    });
  });

  describe('Navigation Tabs', () => {
    it('should render all navigation tabs', () => {
      renderDashboard();

      expect(screen.getByRole('button', { name: /overview/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /my trips/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /saved/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /settings/i })).toBeInTheDocument();
    });

    it('should have overview tab active by default', () => {
      renderDashboard();

      const overviewTab = screen.getByRole('button', { name: /overview/i });
      expect(overviewTab).toHaveAttribute('aria-current', 'page');
    });

    it('should switch to trips tab when clicked', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const tripsTab = screen.getByRole('button', { name: /my trips/i });
      await user.click(tripsTab);

      expect(tripsTab).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('heading', { name: /my trips/i, level: 2 })).toBeInTheDocument();
    });

    it('should switch to saved tab when clicked', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const savedTab = screen.getByRole('button', { name: /saved/i });
      await user.click(savedTab);

      expect(savedTab).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('heading', { name: /saved trips/i, level: 2 })).toBeInTheDocument();
    });

    it('should switch to settings tab when clicked', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const settingsTab = screen.getByRole('button', { name: /settings/i });
      await user.click(settingsTab);

      expect(settingsTab).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('heading', { name: /settings/i, level: 2 })).toBeInTheDocument();
    });
  });

  describe('Overview Tab', () => {
    it('should display upcoming trips section', () => {
      renderDashboard();

      const headings = screen.getAllByRole('heading', { name: /upcoming trips/i });
      expect(headings.length).toBeGreaterThan(0);
    });

    it('should display enhanced upcoming trips header with subtitle', () => {
      renderDashboard();

      expect(screen.getByText(/your next adventures await/i)).toBeInTheDocument();
    });

    it('should display trip count badge', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      expect(screen.getByText('1 trip')).toBeInTheDocument();
    });

    it('should display plural trip count badge', () => {
      const secondBooking = {
        ...mockUpcomingBooking,
        bookingId: 'booking-2',
        details: {
          ...mockUpcomingBooking.details,
          startDate: '2099-07-01',
          endDate: '2099-07-07',
        },
      };

      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking, secondBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      expect(screen.getByText('2 trips')).toBeInTheDocument();
    });

    it('should display enhanced empty state with icon and CTA', () => {
      renderDashboard();

      expect(screen.getByText(/no upcoming trips/i)).toBeInTheDocument();
      expect(screen.getByText(/start planning your next adventure today!/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /search for trips/i })).toBeInTheDocument();
    });

    it('should sort upcoming trips by start date', () => {
      const trip1 = {
        ...mockUpcomingBooking,
        bookingId: 'booking-1',
        details: {
          ...mockUpcomingBooking.details,
          destination: 'Tokyo, Japan',
          startDate: '2099-08-01',
        },
      };

      const trip2 = {
        ...mockUpcomingBooking,
        bookingId: 'booking-2',
        details: {
          ...mockUpcomingBooking.details,
          destination: 'Paris, France',
          startDate: '2099-06-01',
        },
      };

      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [trip1, trip2],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      const { container } = renderDashboard();

      const destinations = container.querySelectorAll('h3');
      const destinationTexts = Array.from(destinations).map((h3) => h3.textContent);
      
      // Paris should come before Tokyo since it's earlier
      const parisIndex = destinationTexts.findIndex((text) => text?.includes('Paris'));
      const tokyoIndex = destinationTexts.findIndex((text) => text?.includes('Tokyo'));
      
      if (parisIndex !== -1 && tokyoIndex !== -1) {
        expect(parisIndex).toBeLessThan(tokyoIndex);
      }
    });

    it('should limit display to 5 upcoming trips', () => {
      const trips = Array.from({ length: 7 }, (_, i) => ({
        ...mockUpcomingBooking,
        bookingId: `booking-${i}`,
        details: {
          ...mockUpcomingBooking.details,
          destination: `Destination ${i}`,
          startDate: `2099-0${(i % 9) + 1}-01`,
        },
      }));

      vi.mocked(useBookingStore).mockReturnValue({
        bookings: trips,
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      const { container } = renderDashboard();

      // Count UpcomingTripCard components by looking for the specific card structure
      const upcomingSection = container.querySelector('.grid.grid-cols-1.md\\:grid-cols-2.lg\\:grid-cols-3');
      const tripCards = upcomingSection?.querySelectorAll('.bg-white.border.rounded-lg') || [];
      expect(tripCards.length).toBeLessThanOrEqual(5);
    });

    it('should show "view all" button when more than 5 trips', async () => {
      const trips = Array.from({ length: 7 }, (_, i) => ({
        ...mockUpcomingBooking,
        bookingId: `booking-${i}`,
        details: {
          ...mockUpcomingBooking.details,
          startDate: `2099-0${(i % 9) + 1}-01`,
        },
      }));

      vi.mocked(useBookingStore).mockReturnValue({
        bookings: trips,
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      const viewAllButton = screen.getByRole('button', { name: /view all 7 trips/i });
      expect(viewAllButton).toBeInTheDocument();
    });

    it('should not show "view all" button when 5 or fewer trips', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      const viewAllButton = screen.queryByRole('button', { name: /view all \d+ trips/i });
      expect(viewAllButton).not.toBeInTheDocument();
    });

    it('should use UpcomingTripCard component for each trip', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      // Check for elements that would be in UpcomingTripCard
      const parisElements = screen.getAllByText(/paris, france/i);
      expect(parisElements.length).toBeGreaterThan(0);
    });

    it('should display travel statistics section', () => {
      renderDashboard();

      expect(screen.getByRole('heading', { name: /travel statistics/i })).toBeInTheDocument();
    });

    it('should render TravelStatistics component with bookings data', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking, mockPastBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      // Check that TravelStatistics component is rendered with proper data
      expect(screen.getByText('Travel Statistics')).toBeInTheDocument();
      expect(screen.getByText('Total Trips')).toBeInTheDocument();
      expect(screen.getByText('Destinations')).toBeInTheDocument();
      expect(screen.getByText('Total Travelers')).toBeInTheDocument();
      expect(screen.getByText('Total Spent')).toBeInTheDocument();
    });

    it('should display personalized recommendations section', () => {
      renderDashboard();

      // Should render the PersonalizedRecommendations component
      expect(screen.getByRole('heading', { name: /recommended for you/i })).toBeInTheDocument();
    });

    it('should render PersonalizedRecommendations component with user preferences', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
      });

      renderDashboard();

      // Should show recommendations based on user preferences
      expect(screen.getByText(/based on your preferences and travel history/i)).toBeInTheDocument();
    });

    it('should display saved trips section', () => {
      renderDashboard();

      // Use getAllByRole since SavedTrips component has multiple headings
      const headings = screen.getAllByRole('heading', { name: /saved trips/i });
      expect(headings.length).toBeGreaterThan(0);
    });

    it('should display recent activity section', () => {
      renderDashboard();

      expect(screen.getByText(/recent activity/i)).toBeInTheDocument();
    });

    it('should show empty state when no upcoming trips', () => {
      renderDashboard();

      expect(screen.getByText(/no upcoming trips/i)).toBeInTheDocument();
    });

    it('should display upcoming trips when available', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      const parisElements = screen.getAllByText(/paris, france/i);
      expect(parisElements.length).toBeGreaterThan(0);
    });

    it('should display correct statistics', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking, mockPastBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      expect(screen.getByText(/total trips/i)).toBeInTheDocument();
      const statistics = screen.getAllByText('2');
      expect(statistics.length).toBeGreaterThan(0);
    });

    it('should display past bookings in recent activity', () => {
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockPastBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      const tokyoElements = screen.getAllByText(/tokyo, japan/i);
      expect(tokyoElements.length).toBeGreaterThan(0);
    });
  });

  describe('My Trips Tab', () => {
    it('should display empty state when no bookings', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const tripsTab = screen.getByRole('button', { name: /my trips/i });
      await user.click(tripsTab);

      expect(screen.getByText(/you haven't booked any trips yet/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /start searching/i })).toBeInTheDocument();
    });

    it('should display all bookings', async () => {
      const user = userEvent.setup();
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking, mockPastBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      const tripsTab = screen.getByRole('button', { name: /my trips/i });
      await user.click(tripsTab);

      expect(screen.getByText(/paris, france/i)).toBeInTheDocument();
      expect(screen.getByText(/tokyo, japan/i)).toBeInTheDocument();
    });

    it('should display booking status badges', async () => {
      const user = userEvent.setup();
      vi.mocked(useBookingStore).mockReturnValue({
        bookings: [mockUpcomingBooking],
        currentBooking: null,
        selectedBooking: null,
        isLoading: false,
        error: null,
        setBookings: vi.fn(),
        addBooking: vi.fn(),
        updateBooking: vi.fn(),
        removeBooking: vi.fn(),
        setCurrentBooking: vi.fn(),
        updateCurrentBooking: vi.fn(),
        setSelectedBooking: vi.fn(),
        clearCurrentBooking: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        clearError: vi.fn(),
        
      });

      renderDashboard();

      const tripsTab = screen.getByRole('button', { name: /my trips/i });
      await user.click(tripsTab);

      expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
    });
  });

  describe('Saved Tab', () => {
    it('should display empty state for saved trips', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const savedTab = screen.getByRole('button', { name: /saved/i });
      await user.click(savedTab);

      expect(screen.getByText(/no saved trips yet/i)).toBeInTheDocument();
    });
  });

  describe('Settings Tab', () => {
    it('should display profile information section', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const settingsTab = screen.getByRole('button', { name: /settings/i });
      await user.click(settingsTab);

      expect(screen.getByText(/profile information/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /edit profile/i })).toBeInTheDocument();
    });

    it('should display travel preferences', async () => {
      const user = userEvent.setup();
      renderDashboard();

      const settingsTab = screen.getByRole('button', { name: /settings/i });
      await user.click(settingsTab);

      expect(screen.getByText(/travel preferences/i)).toBeInTheDocument();
      expect(screen.getByText(/budget: medium/i)).toBeInTheDocument();
      expect(screen.getByText(/travel style: explorer/i)).toBeInTheDocument();
      expect(screen.getByText(/interests: adventure, culture/i)).toBeInTheDocument();
    });

    it('should display "not set" for missing preferences', async () => {
      const user = userEvent.setup();
      vi.mocked(useAuthStore).mockReturnValue({
        user: {
          ...mockUser,
          preferences: {
            budget: '',
            interests: [],
            travelStyle: '',
          },
        },
        isLoading: false,
        tokens: null,
        isAuthenticated: true,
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

      renderDashboard();

      const settingsTab = screen.getByRole('button', { name: /settings/i });
      await user.click(settingsTab);

      expect(screen.getByText(/budget: not set/i)).toBeInTheDocument();
      expect(screen.getByText(/travel style: not set/i)).toBeInTheDocument();
      expect(screen.getByText(/interests: not set/i)).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for loading state', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: null,
        isLoading: true,
        tokens: null,
        isAuthenticated: false,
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

      renderDashboard();

      expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading dashboard');
    });

    it('should have proper navigation structure', () => {
      renderDashboard();

      const nav = screen.getByRole('navigation', { name: /dashboard tabs/i });
      expect(nav).toBeInTheDocument();
    });

    it('should have proper heading hierarchy', () => {
      renderDashboard();

      const mainHeading = screen.getByRole('heading', { level: 1 });
      expect(mainHeading).toBeInTheDocument();

      const subHeadings = screen.getAllByRole('heading', { level: 2 });
      expect(subHeadings.length).toBeGreaterThan(0);
    });
  });

  describe('Responsive Layout', () => {
    it('should render grid layout for overview', () => {
      const { container } = renderDashboard();

      // Check for grid layout in the page (there are multiple grids now)
      const grids = container.querySelectorAll('.grid');
      expect(grids.length).toBeGreaterThan(0);
    });
  });
});
