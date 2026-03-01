import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import SearchResultsPage from './SearchResultsPage';
import { useSearchStore } from '../store/searchStore';
import type { SearchResult } from '../types';

// Mock the stores and components
vi.mock('../store/searchStore');
vi.mock('../components/SearchInput', () => ({
  default: () => <div data-testid="search-input">Search Input</div>,
}));
vi.mock('../components/TripCard', () => ({
  default: ({ trip, onClick, onFavorite, isFavorite }: any) => (
    <div data-testid={`trip-card-${trip.id}`}>
      <h3>{trip.destination}</h3>
      <p>{trip.description}</p>
      <button onClick={() => onClick(trip)}>View Details</button>
      <button onClick={() => onFavorite(trip.id)}>
        {isFavorite ? 'Remove Favorite' : 'Add Favorite'}
      </button>
    </div>
  ),
}));
vi.mock('../components/Pagination', () => ({
  default: ({ currentPage, totalPages, onPageChange }: any) => {
    // Don't render if totalPages <= 1 (matching real component behavior)
    if (totalPages <= 1) {
      return null;
    }
    
    return (
      <div data-testid="pagination">
        <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>
          Previous
        </button>
        <span>Page {currentPage} of {totalPages}</span>
        <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>
          Next
        </button>
      </div>
    );
  },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockSearchResults: SearchResult[] = [
  {
    id: '1',
    destination: 'Paris, France',
    description: 'The City of Light awaits with iconic landmarks',
    images: ['https://example.com/paris.jpg'],
    price: 1200,
    duration: 7,
    rating: 4.8,
    relevanceScore: 0.95,
  },
  {
    id: '2',
    destination: 'Tokyo, Japan',
    description: 'Experience the blend of tradition and modernity',
    images: ['https://example.com/tokyo.jpg'],
    price: 1500,
    duration: 10,
    rating: 4.9,
    relevanceScore: 0.92,
  },
];

describe('SearchResultsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock window.scrollTo for tests
    window.scrollTo = vi.fn();
  });

  const renderComponent = () => {
    return render(
      <BrowserRouter>
        <SearchResultsPage />
      </BrowserRouter>
    );
  };

  describe('Empty State', () => {
    it('should display empty state when no search query is entered', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: '',
        results: [],
        isLoading: false,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('Start Your Search')).toBeInTheDocument();
      expect(
        screen.getByText('Enter a destination or describe your dream vacation to get started')
      ).toBeInTheDocument();
    });
  });

  describe('Loading State', () => {
    it('should display loading spinner when search is in progress', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [],
        isLoading: true,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Searching for your perfect destination...')).toBeInTheDocument();
    });
  });

  describe('Error State', () => {
    it('should display error message when search fails', () => {
      const errorMessage = 'Failed to fetch search results';
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [],
        isLoading: false,
        error: errorMessage,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('Search Error')).toBeInTheDocument();
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });
  });

  describe('No Results State', () => {
    it('should display no results message when search returns empty', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'NonexistentPlace',
        results: [],
        isLoading: false,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('No results found')).toBeInTheDocument();
      expect(
        screen.getByText(/We couldn't find any destinations matching "NonexistentPlace"/)
      ).toBeInTheDocument();
    });

    it('should navigate to home when browse button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'NonexistentPlace',
        results: [],
        isLoading: false,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const browseButton = screen.getByText('Browse Featured Destinations');
      await user.click(browseButton);

      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  describe('Search Results Display', () => {
    it('should display search results with correct count', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('Search results for "Paris"')).toBeInTheDocument();
      expect(screen.getByText('Found 2 results')).toBeInTheDocument();
      expect(screen.getByTestId('trip-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('trip-card-2')).toBeInTheDocument();
    });

    it('should display singular result text for one result', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [mockSearchResults[0]],
        isLoading: false,
        error: null,
        totalResults: 1,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('Found 1 result')).toBeInTheDocument();
    });

    it('should render TripCard components for each result', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText('Tokyo, Japan')).toBeInTheDocument();
    });
  });

  describe('Trip Interactions', () => {
    it('should navigate to trip details when trip card is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const viewDetailsButtons = screen.getAllByText('View Details');
      await user.click(viewDetailsButtons[0]);

      expect(mockNavigate).toHaveBeenCalledWith('/trips/1');
    });

    it('should toggle favorite status when favorite button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const favoriteButton = screen.getAllByText('Add Favorite')[0];
      await user.click(favoriteButton);

      await waitFor(() => {
        expect(screen.getByText('Remove Favorite')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Remove Favorite'));

      await waitFor(() => {
        expect(screen.getAllByText('Add Favorite')[0]).toBeInTheDocument();
      });
    });

    it('should maintain separate favorite states for different trips', async () => {
      const user = userEvent.setup();
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const favoriteButtons = screen.getAllByText('Add Favorite');
      
      // Favorite first trip
      await user.click(favoriteButtons[0]);

      await waitFor(() => {
        expect(screen.getByText('Remove Favorite')).toBeInTheDocument();
        expect(screen.getByText('Add Favorite')).toBeInTheDocument();
      });
    });
  });

  describe('Responsive Layout', () => {
    it('should render search input in header', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByTestId('search-input')).toBeInTheDocument();
    });

    it('should apply responsive grid classes for results', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      const { container } = renderComponent();

      const grid = container.querySelector('.grid');
      expect(grid).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'lg:grid-cols-2', 'xl:grid-cols-3');
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for loading state', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [],
        isLoading: true,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const loadingSpinner = screen.getByRole('status');
      expect(loadingSpinner).toHaveAttribute('aria-label', 'Loading search results');
    });

    it('should have proper focus management for interactive elements', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'NonexistentPlace',
        results: [],
        isLoading: false,
        error: null,
        totalResults: 0,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const browseButton = screen.getByText('Browse Featured Destinations');
      expect(browseButton).toHaveClass('focus:outline-none', 'focus:ring-2');
    });
  });

  describe('Pagination', () => {
    it('should display pagination when there are multiple pages', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 50,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.getByTestId('pagination')).toBeInTheDocument();
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    it('should not display pagination when there is only one page', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 2,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.queryByTestId('pagination')).not.toBeInTheDocument();
    });

    it('should call setCurrentPage when page is changed', async () => {
      const user = userEvent.setup();
      const setCurrentPage = vi.fn();
      
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 50,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage,
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const nextButton = screen.getByText('Next');
      await user.click(nextButton);

      expect(setCurrentPage).toHaveBeenCalledWith(2);
    });

    it('should scroll to top when page changes', async () => {
      const user = userEvent.setup();
      const scrollToSpy = vi.fn();
      window.scrollTo = scrollToSpy;
      
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 50,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      const nextButton = screen.getByText('Next');
      await user.click(nextButton);

      await waitFor(() => {
        expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
      });
    });

    it('should calculate total pages correctly', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: mockSearchResults,
        isLoading: false,
        error: null,
        totalResults: 45,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      // 45 results / 20 per page = 3 pages (rounded up)
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    it('should not display pagination when loading', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [],
        isLoading: true,
        error: null,
        totalResults: 50,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.queryByTestId('pagination')).not.toBeInTheDocument();
    });

    it('should not display pagination when there is an error', () => {
      vi.mocked(useSearchStore).mockReturnValue({
        query: 'Paris',
        results: [],
        isLoading: false,
        error: 'Search failed',
        totalResults: 50,
        filters: {},
        suggestions: [],
        currentPage: 1,
        pageSize: 20,
        setQuery: vi.fn(),
        setFilters: vi.fn(),
        updateFilters: vi.fn(),
        setResults: vi.fn(),
        setSuggestions: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        setTotalResults: vi.fn(),
        setCurrentPage: vi.fn(),
        clearSearch: vi.fn(),
        clearError: vi.fn(),
      });

      renderComponent();

      expect(screen.queryByTestId('pagination')).not.toBeInTheDocument();
    });
  });
});
