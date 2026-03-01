import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import SavedTrips from './SavedTrips';
import { useSavedTripsStore } from '../store/savedTripsStore';
import type { SavedTrip } from '../store/savedTripsStore';

// Mock the store
vi.mock('../store/savedTripsStore');

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('SavedTrips', () => {
  const mockSavedTrips: SavedTrip[] = [
    {
      id: '1',
      destination: 'Paris, France',
      description: 'Beautiful city',
      images: ['image1.jpg'],
      price: 2499,
      duration: 7,
      rating: 4.8,
      relevanceScore: 0.95,
      savedAt: '2024-01-15T10:00:00Z',
    },
    {
      id: '2',
      destination: 'Tokyo, Japan',
      description: 'Amazing culture',
      images: ['image2.jpg'],
      price: 3200,
      duration: 10,
      rating: 4.9,
      relevanceScore: 0.92,
      savedAt: '2024-01-14T10:00:00Z',
    },
    {
      id: '3',
      destination: 'New York, USA',
      description: 'The city that never sleeps',
      images: ['image3.jpg'],
      price: 1800,
      duration: 5,
      rating: 4.7,
      relevanceScore: 0.88,
      savedAt: '2024-01-13T10:00:00Z',
    },
  ];

  const mockUnsaveTrip = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  const renderComponent = (props = {}) => {
    return render(
      <BrowserRouter>
        <SavedTrips {...props} />
      </BrowserRouter>
    );
  };

  describe('Empty State', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: [],
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should render empty state when no trips are saved', () => {
      renderComponent();
      
      expect(screen.getByText('No saved trips yet')).toBeInTheDocument();
      expect(screen.getByText(/Start exploring destinations/)).toBeInTheDocument();
    });

    it('should show browse trips link in empty state', () => {
      renderComponent();
      
      const browseLink = screen.getByRole('link', { name: /Browse Trips/i });
      expect(browseLink).toBeInTheDocument();
      expect(browseLink).toHaveAttribute('href', '/search');
    });

    it('should display empty state icon', () => {
      renderComponent();
      
      // The icon has aria-hidden="true", so we check for its presence differently
      const iconContainer = screen.getByText('No saved trips yet').previousElementSibling;
      expect(iconContainer).toBeInTheDocument();
      expect(iconContainer?.querySelector('svg')).toBeInTheDocument();
    });
  });

  describe('With Saved Trips', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: mockSavedTrips,
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should render saved trips', () => {
      renderComponent();
      
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText('Tokyo, Japan')).toBeInTheDocument();
      expect(screen.getByText('New York, USA')).toBeInTheDocument();
    });

    it('should display trip count', () => {
      renderComponent();
      
      expect(screen.getByText('3 trips saved for later')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('should display saved date for each trip', () => {
      renderComponent();
      
      // Check that saved dates are displayed
      const savedDates = screen.getAllByText(/Saved/);
      expect(savedDates.length).toBeGreaterThan(0);
    });

    it('should render View Details button for each trip', () => {
      renderComponent();
      
      // Each trip has a View Details button (3 trips) + TripCard also has clickable area
      const viewButtons = screen.getAllByRole('button', { name: /View Details/i });
      expect(viewButtons.length).toBeGreaterThanOrEqual(3);
    });

    it('should render Book Now button for each trip', () => {
      renderComponent();
      
      const bookButtons = screen.getAllByRole('button', { name: /Book Now/i });
      expect(bookButtons).toHaveLength(3);
    });
  });

  describe('Navigation', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: mockSavedTrips,
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should navigate to trip details when View Details is clicked', () => {
      renderComponent();
      
      const viewButtons = screen.getAllByRole('button', { name: /View Details/i });
      fireEvent.click(viewButtons[0]);
      
      expect(mockNavigate).toHaveBeenCalledWith('/trip/1');
    });

    it('should navigate to booking page when Book Now is clicked', () => {
      renderComponent();
      
      const bookButtons = screen.getAllByRole('button', { name: /Book Now/i });
      fireEvent.click(bookButtons[0]);
      
      expect(mockNavigate).toHaveBeenCalledWith('/trip/1?action=book');
    });
  });

  describe('Remove Functionality', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: mockSavedTrips,
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should show confirmation modal when remove is clicked', () => {
      renderComponent();
      
      // Click the heart icon to remove
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      
      // Find the favorite button within the card's parent
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      expect(screen.getByText('Remove from saved trips?')).toBeInTheDocument();
      expect(screen.getByText(/This trip will be removed from your saved list/)).toBeInTheDocument();
    });

    it('should close modal when Cancel is clicked', () => {
      renderComponent();
      
      // Open modal
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      // Click cancel
      const cancelButton = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelButton);
      
      expect(screen.queryByText('Remove from saved trips?')).not.toBeInTheDocument();
    });

    it('should call unsaveTrip when Remove is confirmed', () => {
      renderComponent();
      
      // Open modal
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      // Click remove
      const removeButton = screen.getByRole('button', { name: /^Remove$/i });
      fireEvent.click(removeButton);
      
      expect(mockUnsaveTrip).toHaveBeenCalledWith('1');
    });

    it('should close modal after confirming removal', () => {
      renderComponent();
      
      // Open modal
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      // Click remove
      const removeButton = screen.getByRole('button', { name: /^Remove$/i });
      fireEvent.click(removeButton);
      
      expect(screen.queryByText('Remove from saved trips?')).not.toBeInTheDocument();
    });
  });

  describe('MaxDisplay Prop', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: mockSavedTrips,
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should limit displayed trips based on maxDisplay prop', () => {
      renderComponent({ maxDisplay: 2 });
      
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText('Tokyo, Japan')).toBeInTheDocument();
      expect(screen.queryByText('New York, USA')).not.toBeInTheDocument();
    });

    it('should show "View all" link when there are more trips than maxDisplay', () => {
      renderComponent({ maxDisplay: 2, showViewAll: true });
      
      const viewAllLink = screen.getByRole('link', { name: /View all 3 saved trips/i });
      expect(viewAllLink).toBeInTheDocument();
      expect(viewAllLink).toHaveAttribute('href', '/dashboard?tab=saved');
    });

    it('should not show "View all" link when showViewAll is false', () => {
      renderComponent({ maxDisplay: 2, showViewAll: false });
      
      expect(screen.queryByRole('link', { name: /View all/i })).not.toBeInTheDocument();
    });

    it('should not show "View all" link when all trips are displayed', () => {
      renderComponent({ maxDisplay: 5, showViewAll: true });
      
      expect(screen.queryByRole('link', { name: /View all/i })).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: mockSavedTrips,
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should have proper dialog role for confirmation modal', () => {
      renderComponent();
      
      // Open modal
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(dialog).toHaveAttribute('aria-modal', 'true');
    });

    it('should have proper heading for modal', () => {
      renderComponent();
      
      // Open modal
      const tripCards = screen.getAllByRole('button', { name: /View details for/i });
      const firstCard = tripCards[0];
      const favoriteButton = within(firstCard.parentElement!).getByRole('button', { name: /Remove from favorites/i });
      fireEvent.click(favoriteButton);
      
      const heading = screen.getByRole('heading', { name: /Remove from saved trips/i });
      expect(heading).toBeInTheDocument();
    });
  });

  describe('Custom ClassName', () => {
    beforeEach(() => {
      vi.mocked(useSavedTripsStore).mockReturnValue({
        savedTrips: [],
        unsaveTrip: mockUnsaveTrip,
        saveTrip: vi.fn(),
        isTripSaved: vi.fn(),
        clearSavedTrips: vi.fn(),
        isLoading: false,
      });
    });

    it('should apply custom className', () => {
      const { container } = renderComponent({ className: 'custom-class' });
      
      const mainDiv = container.firstChild;
      expect(mainDiv).toHaveClass('custom-class');
    });
  });
});
