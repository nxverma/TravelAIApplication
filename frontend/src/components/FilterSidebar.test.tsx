import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FilterSidebar from './FilterSidebar';
import { useSearchStore } from '../store/searchStore';
import type { SearchFilters } from '../types';

// Mock the search store
vi.mock('../store/searchStore', () => ({
  useSearchStore: vi.fn(),
}));

describe('FilterSidebar', () => {
  const mockSetFilters = vi.fn();
  const mockUpdateFilters = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default mock implementation
    (useSearchStore as any).mockReturnValue({
      filters: {},
      setFilters: mockSetFilters,
      updateFilters: mockUpdateFilters,
    });
  });

  describe('Rendering', () => {
    it('renders the filter sidebar with all sections', () => {
      render(<FilterSidebar />);

      expect(screen.getByText('Filters')).toBeInTheDocument();
      expect(screen.getByText('Budget')).toBeInTheDocument();
      expect(screen.getByText('Duration')).toBeInTheDocument();
      expect(screen.getByText('Interests')).toBeInTheDocument();
      expect(screen.getByText('Region')).toBeInTheDocument();
      expect(screen.getByText('Apply Filters')).toBeInTheDocument();
    });

    it('renders all budget options', () => {
      render(<FilterSidebar />);

      expect(screen.getByText('Budget ($-$$)')).toBeInTheDocument();
      expect(screen.getByText('Moderate ($$$)')).toBeInTheDocument();
      expect(screen.getByText('Luxury ($$$$)')).toBeInTheDocument();
    });

    it('renders all duration options', () => {
      render(<FilterSidebar />);

      expect(screen.getByText('1-3 days')).toBeInTheDocument();
      expect(screen.getByText('4-7 days')).toBeInTheDocument();
      expect(screen.getByText('8-14 days')).toBeInTheDocument();
      expect(screen.getByText('15+ days')).toBeInTheDocument();
    });

    it('renders all interest options', () => {
      render(<FilterSidebar />);

      expect(screen.getByText('Adventure')).toBeInTheDocument();
      expect(screen.getByText('Culture')).toBeInTheDocument();
      expect(screen.getByText('Relaxation')).toBeInTheDocument();
      expect(screen.getByText('Food & Dining')).toBeInTheDocument();
      expect(screen.getByText('Nature')).toBeInTheDocument();
      expect(screen.getByText('History')).toBeInTheDocument();
      expect(screen.getByText('Shopping')).toBeInTheDocument();
      expect(screen.getByText('Nightlife')).toBeInTheDocument();
    });

    it('renders all region options', () => {
      render(<FilterSidebar />);

      expect(screen.getByText('North America')).toBeInTheDocument();
      expect(screen.getByText('South America')).toBeInTheDocument();
      expect(screen.getByText('Europe')).toBeInTheDocument();
      expect(screen.getByText('Asia')).toBeInTheDocument();
      expect(screen.getByText('Africa')).toBeInTheDocument();
      expect(screen.getByText('Oceania')).toBeInTheDocument();
    });

    it('does not render clear filters button when no filters are active', () => {
      render(<FilterSidebar />);

      expect(screen.queryByText('Clear All Filters')).not.toBeInTheDocument();
    });

    it('renders clear filters button when filters are active', () => {
      (useSearchStore as any).mockReturnValue({
        filters: { budget: 'luxury' },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      expect(screen.getByText('Clear All Filters')).toBeInTheDocument();
    });
  });

  describe('Budget Filter', () => {
    it('selects a budget option', () => {
      render(<FilterSidebar />);

      const budgetRadio = screen.getByLabelText('Budget ($-$$)');
      fireEvent.click(budgetRadio);

      expect(budgetRadio).toBeChecked();
    });

    it('switches between budget options', () => {
      render(<FilterSidebar />);

      const moderateRadio = screen.getByLabelText('Moderate ($$$)');
      const luxuryRadio = screen.getByLabelText('Luxury ($$$$)');
      
      // Select moderate
      fireEvent.click(moderateRadio);
      expect(moderateRadio).toBeChecked();
      expect(luxuryRadio).not.toBeChecked();

      // Switch to luxury
      fireEvent.click(luxuryRadio);
      expect(luxuryRadio).toBeChecked();
      expect(moderateRadio).not.toBeChecked();
    });

    it('reflects existing budget filter from store', () => {
      (useSearchStore as any).mockReturnValue({
        filters: { budget: 'luxury' },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      const luxuryRadio = screen.getByLabelText('Luxury ($$$$)');
      expect(luxuryRadio).toBeChecked();
    });
  });

  describe('Duration Filter', () => {
    it('selects a duration option', () => {
      render(<FilterSidebar />);

      const durationRadio = screen.getByLabelText('4-7 days');
      fireEvent.click(durationRadio);

      expect(durationRadio).toBeChecked();
    });

    it('switches between duration options', () => {
      render(<FilterSidebar />);

      const shortDuration = screen.getByLabelText('1-3 days');
      const longDuration = screen.getByLabelText('8-14 days');
      
      // Select short duration
      fireEvent.click(shortDuration);
      expect(shortDuration).toBeChecked();
      expect(longDuration).not.toBeChecked();

      // Switch to long duration
      fireEvent.click(longDuration);
      expect(longDuration).toBeChecked();
      expect(shortDuration).not.toBeChecked();
    });

    it('reflects existing duration filter from store', () => {
      (useSearchStore as any).mockReturnValue({
        filters: { duration: '15+' },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      const durationRadio = screen.getByLabelText('15+ days');
      expect(durationRadio).toBeChecked();
    });
  });

  describe('Interests Filter', () => {
    it('selects multiple interest options', () => {
      render(<FilterSidebar />);

      const adventureCheckbox = screen.getByLabelText('Adventure');
      const cultureCheckbox = screen.getByLabelText('Culture');

      fireEvent.click(adventureCheckbox);
      fireEvent.click(cultureCheckbox);

      expect(adventureCheckbox).toBeChecked();
      expect(cultureCheckbox).toBeChecked();
    });

    it('deselects an interest option', () => {
      render(<FilterSidebar />);

      const natureCheckbox = screen.getByLabelText('Nature');

      fireEvent.click(natureCheckbox);
      expect(natureCheckbox).toBeChecked();

      fireEvent.click(natureCheckbox);
      expect(natureCheckbox).not.toBeChecked();
    });

    it('reflects existing interests filter from store', () => {
      (useSearchStore as any).mockReturnValue({
        filters: { interests: ['food', 'history'] },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      expect(screen.getByLabelText('Food & Dining')).toBeChecked();
      expect(screen.getByLabelText('History')).toBeChecked();
      expect(screen.getByLabelText('Adventure')).not.toBeChecked();
    });
  });

  describe('Region Filter', () => {
    it('selects a region option', () => {
      render(<FilterSidebar />);

      const regionRadio = screen.getByLabelText('Europe');
      fireEvent.click(regionRadio);

      expect(regionRadio).toBeChecked();
    });

    it('switches between region options', () => {
      render(<FilterSidebar />);

      const europeRadio = screen.getByLabelText('Europe');
      const asiaRadio = screen.getByLabelText('Asia');
      
      // Select Europe
      fireEvent.click(europeRadio);
      expect(europeRadio).toBeChecked();
      expect(asiaRadio).not.toBeChecked();

      // Switch to Asia
      fireEvent.click(asiaRadio);
      expect(asiaRadio).toBeChecked();
      expect(europeRadio).not.toBeChecked();
    });

    it('reflects existing region filter from store', () => {
      (useSearchStore as any).mockReturnValue({
        filters: { region: 'africa' },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      const africaRadio = screen.getByLabelText('Africa');
      expect(africaRadio).toBeChecked();
    });
  });

  describe('Apply Filters', () => {
    it('applies filters when clicking Apply Filters button', () => {
      render(<FilterSidebar />);

      // Select some filters
      fireEvent.click(screen.getByLabelText('Budget ($-$$)'));
      fireEvent.click(screen.getByLabelText('4-7 days'));
      fireEvent.click(screen.getByLabelText('Adventure'));
      fireEvent.click(screen.getByLabelText('Europe'));

      // Apply filters
      fireEvent.click(screen.getByText('Apply Filters'));

      expect(mockSetFilters).toHaveBeenCalledWith({
        budget: 'budget',
        duration: '4-7',
        interests: ['adventure'],
        region: 'europe',
      });
    });

    it('applies only selected filters', () => {
      render(<FilterSidebar />);

      fireEvent.click(screen.getByLabelText('Luxury ($$$$)'));
      fireEvent.click(screen.getByText('Apply Filters'));

      expect(mockSetFilters).toHaveBeenCalledWith({
        budget: 'luxury',
      });
    });

    it('calls onClose when provided after applying filters', () => {
      const mockOnClose = vi.fn();
      render(<FilterSidebar onClose={mockOnClose} />);

      fireEvent.click(screen.getByLabelText('Budget ($-$$)'));
      fireEvent.click(screen.getByText('Apply Filters'));

      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('Clear Filters', () => {
    it('clears all filters when clicking Clear All Filters button', () => {
      (useSearchStore as any).mockReturnValue({
        filters: {
          budget: 'luxury',
          duration: '8-14',
          interests: ['adventure', 'culture'],
          region: 'europe',
        },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      fireEvent.click(screen.getByText('Clear All Filters'));

      expect(mockSetFilters).toHaveBeenCalledWith({});
    });

    it('unchecks all filter options after clearing', () => {
      (useSearchStore as any).mockReturnValue({
        filters: {
          budget: 'luxury',
          duration: '8-14',
          interests: ['adventure'],
          region: 'europe',
        },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      render(<FilterSidebar />);

      fireEvent.click(screen.getByText('Clear All Filters'));

      // Wait for state update
      waitFor(() => {
        expect(screen.getByLabelText('Luxury ($$$$)')).not.toBeChecked();
        expect(screen.getByLabelText('8-14 days')).not.toBeChecked();
        expect(screen.getByLabelText('Adventure')).not.toBeChecked();
        expect(screen.getByLabelText('Europe')).not.toBeChecked();
      });
    });
  });

  describe('Responsive Behavior', () => {
    it('renders close button when onClose is provided', () => {
      const mockOnClose = vi.fn();
      render(<FilterSidebar onClose={mockOnClose} />);

      const closeButton = screen.getByLabelText('Close filters');
      expect(closeButton).toBeInTheDocument();
    });

    it('does not render close button when onClose is not provided', () => {
      render(<FilterSidebar />);

      expect(screen.queryByLabelText('Close filters')).not.toBeInTheDocument();
    });

    it('calls onClose when clicking close button', () => {
      const mockOnClose = vi.fn();
      render(<FilterSidebar onClose={mockOnClose} />);

      fireEvent.click(screen.getByLabelText('Close filters'));

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('applies correct classes when isOpen is true', () => {
      const { container } = render(<FilterSidebar isOpen={true} />);

      const sidebar = container.querySelector('aside');
      expect(sidebar).toHaveClass('translate-x-0');
    });

    it('applies correct classes when isOpen is false', () => {
      const { container } = render(<FilterSidebar isOpen={false} />);

      const sidebar = container.querySelector('aside');
      expect(sidebar).toHaveClass('-translate-x-full');
    });

    it('renders overlay when isOpen and onClose are provided', () => {
      const mockOnClose = vi.fn();
      const { container } = render(<FilterSidebar isOpen={true} onClose={mockOnClose} />);

      const overlay = container.querySelector('.fixed.inset-0.bg-black');
      expect(overlay).toBeInTheDocument();
    });

    it('calls onClose when clicking overlay', () => {
      const mockOnClose = vi.fn();
      const { container } = render(<FilterSidebar isOpen={true} onClose={mockOnClose} />);

      const overlay = container.querySelector('.fixed.inset-0.bg-black');
      if (overlay) {
        fireEvent.click(overlay);
      }

      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('has proper aria-label for the sidebar', () => {
      render(<FilterSidebar />);

      const sidebar = screen.getByLabelText('Search filters');
      expect(sidebar).toBeInTheDocument();
    });

    it('has proper aria-label for close button', () => {
      const mockOnClose = vi.fn();
      render(<FilterSidebar onClose={mockOnClose} />);

      expect(screen.getByLabelText('Close filters')).toBeInTheDocument();
    });

    it('all filter inputs are keyboard accessible', () => {
      render(<FilterSidebar />);

      const budgetRadio = screen.getByLabelText('Budget ($-$$)');
      const interestCheckbox = screen.getByLabelText('Adventure');

      budgetRadio.focus();
      expect(document.activeElement).toBe(budgetRadio);

      interestCheckbox.focus();
      expect(document.activeElement).toBe(interestCheckbox);
    });
  });

  describe('Filter Combinations', () => {
    it('handles all filters selected together', () => {
      render(<FilterSidebar />);

      fireEvent.click(screen.getByLabelText('Moderate ($$$)'));
      fireEvent.click(screen.getByLabelText('8-14 days'));
      fireEvent.click(screen.getByLabelText('Adventure'));
      fireEvent.click(screen.getByLabelText('Culture'));
      fireEvent.click(screen.getByLabelText('Nature'));
      fireEvent.click(screen.getByLabelText('Asia'));

      fireEvent.click(screen.getByText('Apply Filters'));

      expect(mockSetFilters).toHaveBeenCalledWith({
        budget: 'moderate',
        duration: '8-14',
        interests: ['adventure', 'culture', 'nature'],
        region: 'asia',
      });
    });

    it('handles partial filter selection', () => {
      render(<FilterSidebar />);

      fireEvent.click(screen.getByLabelText('Relaxation'));
      fireEvent.click(screen.getByLabelText('South America'));

      fireEvent.click(screen.getByText('Apply Filters'));

      expect(mockSetFilters).toHaveBeenCalledWith({
        interests: ['relaxation'],
        region: 'south-america',
      });
    });
  });

  describe('State Synchronization', () => {
    it('syncs local state with store when filters change externally', () => {
      const { rerender } = render(<FilterSidebar />);

      // Update store filters
      (useSearchStore as any).mockReturnValue({
        filters: { budget: 'luxury', region: 'europe' },
        setFilters: mockSetFilters,
        updateFilters: mockUpdateFilters,
      });

      rerender(<FilterSidebar />);

      expect(screen.getByLabelText('Luxury ($$$$)')).toBeChecked();
      expect(screen.getByLabelText('Europe')).toBeChecked();
    });
  });
});
