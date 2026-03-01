import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import UpcomingTripCard from './UpcomingTripCard';
import type { Booking } from '../types';

const mockBooking: Booking = {
  bookingId: 'booking-123',
  userId: 'user-123',
  type: 'hotel',
  status: 'confirmed',
  details: {
    destination: 'Paris, France',
    startDate: '2025-06-15',
    endDate: '2025-06-22',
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

const renderCard = (booking: Booking = mockBooking) => {
  return render(
    <BrowserRouter>
      <UpcomingTripCard booking={booking} />
    </BrowserRouter>
  );
};

describe('UpcomingTripCard', () => {
  describe('Destination Display', () => {
    it('should display destination name', () => {
      renderCard();
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    it('should display destination in header with gradient background', () => {
      const { container } = renderCard();
      const header = container.querySelector('.bg-gradient-to-br');
      expect(header).toBeInTheDocument();
    });
  });

  describe('Date Display', () => {
    it('should display formatted date range', () => {
      renderCard();
      expect(screen.getByText(/Jun 15 - Jun 22/i)).toBeInTheDocument();
    });

    it('should show calendar icon for dates', () => {
      const { container } = renderCard();
      const calendarIcons = container.querySelectorAll('svg');
      expect(calendarIcons.length).toBeGreaterThan(0);
    });
  });

  describe('Days Until Departure', () => {
    it('should calculate and display days until departure', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      
      const booking = {
        ...mockBooking,
        details: {
          ...mockBooking.details,
          startDate: futureDate.toISOString().split('T')[0],
        },
      };

      renderCard(booking);
      expect(screen.getByText(/10 days/i)).toBeInTheDocument();
    });

    it('should display "Tomorrow" for trips starting tomorrow', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const booking = {
        ...mockBooking,
        details: {
          ...mockBooking.details,
          startDate: tomorrow.toISOString().split('T')[0],
        },
      };

      renderCard(booking);
      expect(screen.getByText('Tomorrow')).toBeInTheDocument();
    });

    it('should not display days badge for past trips', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 5);
      
      const booking = {
        ...mockBooking,
        details: {
          ...mockBooking.details,
          startDate: pastDate.toISOString().split('T')[0],
        },
      };

      const { container } = renderCard(booking);
      const badge = container.querySelector('.bg-white.rounded-full');
      expect(badge).not.toBeInTheDocument();
    });
  });

  describe('Traveler Information', () => {
    it('should display number of travelers with singular form', () => {
      const booking = {
        ...mockBooking,
        details: {
          ...mockBooking.details,
          travelers: 1,
        },
      };

      renderCard(booking);
      expect(screen.getByText('1 traveler')).toBeInTheDocument();
    });

    it('should display number of travelers with plural form', () => {
      renderCard();
      expect(screen.getByText('2 travelers')).toBeInTheDocument();
    });

    it('should show travelers icon', () => {
      const { container } = renderCard();
      const icons = container.querySelectorAll('svg');
      expect(icons.length).toBeGreaterThan(0);
    });
  });

  describe('Trip Type Display', () => {
    it('should display hotel type with icon', () => {
      renderCard();
      expect(screen.getByText(/hotel/i)).toBeInTheDocument();
    });

    it('should display flight type with icon', () => {
      const booking = { ...mockBooking, type: 'flight' as const };
      renderCard(booking);
      expect(screen.getByText(/flight/i)).toBeInTheDocument();
    });

    it('should display rail type with icon', () => {
      const booking = { ...mockBooking, type: 'rail' as const };
      renderCard(booking);
      expect(screen.getByText(/rail/i)).toBeInTheDocument();
    });

    it('should display bus type with icon', () => {
      const booking = { ...mockBooking, type: 'bus' as const };
      renderCard(booking);
      expect(screen.getByText(/bus/i)).toBeInTheDocument();
    });

    it('should display package type with icon', () => {
      const booking = { ...mockBooking, type: 'package' as const };
      renderCard(booking);
      expect(screen.getByText(/package/i)).toBeInTheDocument();
    });
  });

  describe('Status Badge', () => {
    it('should display confirmed status with green styling', () => {
      renderCard();
      const badge = screen.getByText('Confirmed');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-green-100', 'text-green-800');
    });

    it('should display pending status with yellow styling', () => {
      const booking = { ...mockBooking, status: 'pending' as const };
      renderCard(booking);
      const badge = screen.getByText('Pending');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });

    it('should display cancelled status with gray styling', () => {
      const booking = { ...mockBooking, status: 'cancelled' as const };
      renderCard(booking);
      const badge = screen.getByText('Cancelled');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass('bg-gray-100', 'text-gray-800');
    });

    it('should show checkmark icon for confirmed status', () => {
      renderCard();
      const badge = screen.getByText('Confirmed').parentElement;
      const checkIcon = badge?.querySelector('svg');
      expect(checkIcon).toBeInTheDocument();
    });
  });

  describe('Action Buttons', () => {
    it('should render view details button with correct link', () => {
      renderCard();
      const viewButton = screen.getByRole('link', { name: /view details/i });
      expect(viewButton).toBeInTheDocument();
      expect(viewButton).toHaveAttribute('href', '/bookings/booking-123');
    });

    it('should render more options button', () => {
      renderCard();
      const moreButton = screen.getByRole('button', { name: /more options/i });
      expect(moreButton).toBeInTheDocument();
    });

    it('should have proper styling for action buttons', () => {
      renderCard();
      const viewButton = screen.getByRole('link', { name: /view details/i });
      expect(viewButton).toHaveClass('bg-blue-600', 'text-white');
    });
  });

  describe('Responsive Design', () => {
    it('should have proper card structure', () => {
      const { container } = renderCard();
      const card = container.querySelector('.bg-white.border.rounded-lg');
      expect(card).toBeInTheDocument();
    });

    it('should have hover effects', () => {
      const { container } = renderCard();
      const card = container.querySelector('.hover\\:shadow-md');
      expect(card).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for icons', () => {
      const { container } = renderCard();
      const icons = container.querySelectorAll('svg[aria-hidden="true"]');
      expect(icons.length).toBeGreaterThan(0);
    });

    it('should have accessible button labels', () => {
      renderCard();
      const moreButton = screen.getByRole('button', { name: /more options/i });
      expect(moreButton).toHaveAttribute('aria-label', 'More options');
    });

    it('should have proper link structure', () => {
      renderCard();
      const viewButton = screen.getByRole('link', { name: /view details/i });
      expect(viewButton).toBeInTheDocument();
    });
  });

  describe('Visual Elements', () => {
    it('should render gradient background for destination header', () => {
      const { container } = renderCard();
      const gradient = container.querySelector('.bg-gradient-to-br.from-blue-500.to-purple-600');
      expect(gradient).toBeInTheDocument();
    });

    it('should render overlay on header image', () => {
      const { container } = renderCard();
      const overlay = container.querySelector('.bg-black.bg-opacity-20');
      expect(overlay).toBeInTheDocument();
    });
  });
});
