import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TripCard from './TripCard';
import { SearchResult } from '../types';

const mockTrip: SearchResult = {
  id: 'trip-1',
  destination: 'Bali, Indonesia',
  description: 'Experience the beautiful beaches and rich culture of Bali',
  images: ['https://example.com/bali.jpg'],
  price: 1200,
  duration: 7,
  rating: 4.5,
  relevanceScore: 0.95,
};

describe('TripCard', () => {
  describe('Rendering', () => {
    it('renders trip information correctly', () => {
      render(<TripCard trip={mockTrip} />);

      expect(screen.getByText('Bali, Indonesia')).toBeInTheDocument();
      expect(screen.getByText('Experience the beautiful beaches and rich culture of Bali')).toBeInTheDocument();
      expect(screen.getByText('$1,200')).toBeInTheDocument();
      expect(screen.getByText('7 days')).toBeInTheDocument();
      expect(screen.getByText('4.5')).toBeInTheDocument();
    });

    it('renders image with correct src', () => {
      render(<TripCard trip={mockTrip} />);

      const image = screen.getByAltText('Bali, Indonesia');
      expect(image).toHaveAttribute('src', 'https://example.com/bali.jpg');
    });

    it('renders placeholder image when no images provided', () => {
      const tripWithoutImages = { ...mockTrip, images: [] };
      render(<TripCard trip={tripWithoutImages} />);

      const image = screen.getByAltText('Bali, Indonesia');
      expect(image).toHaveAttribute('src', expect.stringContaining('placeholder'));
    });

    it('renders singular "day" for 1 day duration', () => {
      const oneDayTrip = { ...mockTrip, duration: 1 };
      render(<TripCard trip={oneDayTrip} />);

      expect(screen.getByText('1 day')).toBeInTheDocument();
    });

    it('renders plural "days" for multiple days', () => {
      render(<TripCard trip={mockTrip} />);

      expect(screen.getByText('7 days')).toBeInTheDocument();
    });

    it('applies custom className', () => {
      const { container } = render(<TripCard trip={mockTrip} className="custom-class" />);

      const card = container.firstChild as HTMLElement;
      expect(card).toHaveClass('custom-class');
    });
  });

  describe('Rating Stars', () => {
    it('renders correct number of full stars', () => {
      const { container } = render(<TripCard trip={mockTrip} />);

      const stars = container.querySelectorAll('.text-yellow-400');
      // 4.5 rating should show 4 full stars and 1 half star
      expect(stars.length).toBeGreaterThanOrEqual(4);
    });

    it('does not render rating section for zero rating', () => {
      const noRatingTrip = { ...mockTrip, rating: 0 };
      render(<TripCard trip={noRatingTrip} />);

      // Should not render the rating section when rating is 0
      expect(screen.queryByText('0.0')).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Rating:/i)).not.toBeInTheDocument();
    });

    it('renders stars for perfect rating', () => {
      const perfectTrip = { ...mockTrip, rating: 5 };
      render(<TripCard trip={perfectTrip} />);

      expect(screen.getByText('5.0')).toBeInTheDocument();
    });

    it('includes accessible rating label', () => {
      render(<TripCard trip={mockTrip} />);

      expect(screen.getByLabelText(/Rating: 4.5 out of 5 stars/i)).toBeInTheDocument();
    });
  });

  describe('Click Interactions', () => {
    it('calls onClick handler when card is clicked', () => {
      const handleClick = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      fireEvent.click(card);

      expect(handleClick).toHaveBeenCalledWith(mockTrip);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('calls onClick when card is clicked anywhere', () => {
      const handleClick = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      fireEvent.click(card);

      expect(handleClick).toHaveBeenCalledWith(mockTrip);
    });

    it('does not throw error when clicked without onClick handler', () => {
      render(<TripCard trip={mockTrip} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      expect(() => fireEvent.click(card)).not.toThrow();
    });
  });

  describe('Favorite Functionality', () => {
    it('renders favorite button when onFavorite is provided', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      expect(screen.getByLabelText('Add to favorites')).toBeInTheDocument();
    });

    it('does not render favorite button when onFavorite is not provided', () => {
      render(<TripCard trip={mockTrip} />);

      expect(screen.queryByLabelText('Add to favorites')).not.toBeInTheDocument();
    });

    it('calls onFavorite handler when favorite button is clicked', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      fireEvent.click(favoriteButton);

      expect(handleFavorite).toHaveBeenCalledWith('trip-1');
      expect(handleFavorite).toHaveBeenCalledTimes(1);
    });

    it('does not trigger card onClick when favorite button is clicked', () => {
      const handleClick = vi.fn();
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} onFavorite={handleFavorite} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      fireEvent.click(favoriteButton);

      expect(handleFavorite).toHaveBeenCalledTimes(1);
      expect(handleClick).not.toHaveBeenCalled();
    });

    it('shows filled heart when isFavorite is true', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} isFavorite={true} />);

      const favoriteButton = screen.getByLabelText('Remove from favorites');
      expect(favoriteButton).toBeInTheDocument();
      expect(favoriteButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows empty heart when isFavorite is false', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} isFavorite={false} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      expect(favoriteButton).toHaveAttribute('aria-pressed', 'false');
    });
  });

  describe('Keyboard Navigation', () => {
    it('is keyboard accessible with tabIndex', () => {
      render(<TripCard trip={mockTrip} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      expect(card).toHaveAttribute('tabIndex', '0');
    });

    it('calls onClick when Enter key is pressed', () => {
      const handleClick = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      fireEvent.keyDown(card, { key: 'Enter' });

      expect(handleClick).toHaveBeenCalledWith(mockTrip);
    });

    it('calls onClick when Space key is pressed', () => {
      const handleClick = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      fireEvent.keyDown(card, { key: ' ' });

      expect(handleClick).toHaveBeenCalledWith(mockTrip);
    });

    it('does not call onClick for other keys', () => {
      const handleClick = vi.fn();
      render(<TripCard trip={mockTrip} onClick={handleClick} />);

      const card = screen.getByRole('button', { name: /View details for Bali, Indonesia/i });
      fireEvent.keyDown(card, { key: 'a' });

      expect(handleClick).not.toHaveBeenCalled();
    });

    it('calls onFavorite when Enter is pressed on favorite button', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      fireEvent.keyDown(favoriteButton, { key: 'Enter' });

      expect(handleFavorite).toHaveBeenCalledWith('trip-1');
    });

    it('calls onFavorite when Space is pressed on favorite button', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      fireEvent.keyDown(favoriteButton, { key: ' ' });

      expect(handleFavorite).toHaveBeenCalledWith('trip-1');
    });
  });

  describe('Hover Effects', () => {
    it('applies hover styles on mouse enter', () => {
      const { container } = render(<TripCard trip={mockTrip} />);

      const card = container.firstChild as HTMLElement;
      fireEvent.mouseEnter(card);

      expect(card).toHaveClass('shadow-xl');
      expect(card).toHaveClass('transform');
      expect(card).toHaveClass('-translate-y-1');
    });

    it('removes hover styles on mouse leave', () => {
      const { container } = render(<TripCard trip={mockTrip} />);

      const card = container.firstChild as HTMLElement;
      fireEvent.mouseEnter(card);
      fireEvent.mouseLeave(card);

      expect(card).not.toHaveClass('shadow-xl');
    });
  });

  describe('Image Error Handling', () => {
    it('shows placeholder when image fails to load', async () => {
      render(<TripCard trip={mockTrip} />);

      const image = screen.getByAltText('Bali, Indonesia') as HTMLImageElement;
      fireEvent.error(image);

      await waitFor(() => {
        expect(image).toHaveAttribute('src', expect.stringContaining('placeholder'));
      });
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels', () => {
      render(<TripCard trip={mockTrip} />);

      expect(screen.getByRole('button', { name: /View details for Bali, Indonesia/i })).toBeInTheDocument();
    });

    it('has proper ARIA label for favorite button', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      expect(screen.getByLabelText('Add to favorites')).toBeInTheDocument();
    });

    it('has proper ARIA pressed state for favorite button', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} isFavorite={true} />);

      const favoriteButton = screen.getByLabelText('Remove from favorites');
      expect(favoriteButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('has focus styles for keyboard navigation', () => {
      const handleFavorite = vi.fn();
      render(<TripCard trip={mockTrip} onFavorite={handleFavorite} />);

      const favoriteButton = screen.getByLabelText('Add to favorites');
      expect(favoriteButton).toHaveClass('focus:outline-none');
      expect(favoriteButton).toHaveClass('focus:ring-2');
    });
  });

  describe('Price Formatting', () => {
    it('formats price with thousands separator', () => {
      const expensiveTrip = { ...mockTrip, price: 12500 };
      render(<TripCard trip={expensiveTrip} />);

      expect(screen.getByText('$12,500')).toBeInTheDocument();
    });

    it('formats small prices correctly', () => {
      const cheapTrip = { ...mockTrip, price: 99 };
      render(<TripCard trip={cheapTrip} />);

      expect(screen.getByText('$99')).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('applies responsive height classes to image', () => {
      const { container } = render(<TripCard trip={mockTrip} />);

      const imageContainer = container.querySelector('.h-48');
      expect(imageContainer).toBeInTheDocument();
      expect(imageContainer).toHaveClass('sm:h-56');
    });
  });

  describe('Edge Cases', () => {
    it('handles missing description gracefully', () => {
      const tripWithoutDescription = { ...mockTrip, description: '' };
      render(<TripCard trip={tripWithoutDescription} />);

      expect(screen.getByText('Bali, Indonesia')).toBeInTheDocument();
    });

    it('handles very long destination names', () => {
      const longNameTrip = {
        ...mockTrip,
        destination: 'Very Long Destination Name That Should Still Display Properly',
      };
      render(<TripCard trip={longNameTrip} />);

      expect(screen.getByText('Very Long Destination Name That Should Still Display Properly')).toBeInTheDocument();
    });

    it('handles zero price', () => {
      const freeTrip = { ...mockTrip, price: 0 };
      render(<TripCard trip={freeTrip} />);

      expect(screen.getByText('$0')).toBeInTheDocument();
    });

    it('handles fractional ratings correctly', () => {
      const fractionalRatingTrip = { ...mockTrip, rating: 3.7 };
      render(<TripCard trip={fractionalRatingTrip} />);

      expect(screen.getByText('3.7')).toBeInTheDocument();
    });
  });
});
