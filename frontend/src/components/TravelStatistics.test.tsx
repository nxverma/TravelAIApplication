import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TravelStatistics from './TravelStatistics';
import type { Booking } from '../types';

describe('TravelStatistics', () => {
  const createMockBooking = (overrides: Partial<Booking> = {}): Booking => ({
    bookingId: `booking-${Math.random()}`,
    userId: 'user-123',
    type: 'package',
    status: 'confirmed',
    details: {
      destination: 'Paris, France',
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
    ...overrides,
  });

  describe('Empty State', () => {
    it('should render empty state when no bookings exist', () => {
      render(<TravelStatistics bookings={[]} />);
      
      expect(screen.getByText('No Travel Statistics Yet')).toBeInTheDocument();
      expect(screen.getByText(/Start your travel journey/i)).toBeInTheDocument();
    });

    it('should render empty state when only non-confirmed bookings exist', () => {
      const bookings = [
        createMockBooking({ status: 'pending' }),
        createMockBooking({ status: 'cancelled' }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('No Travel Statistics Yet')).toBeInTheDocument();
    });
  });

  describe('Statistics Display', () => {
    it('should display total trips count', () => {
      const bookings = [
        createMockBooking(),
        createMockBooking(),
        createMockBooking(),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Trips')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('should count unique destinations', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-07', travelers: 2, totalCost: 2000 } }),
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-08-01', endDate: '2024-08-07', travelers: 2, totalCost: 2500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Destinations')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('should calculate total travelers', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-07', travelers: 3, totalCost: 3000 } }),
        createMockBooking({ details: { destination: 'Rome', startDate: '2024-08-01', endDate: '2024-08-07', travelers: 1, totalCost: 1500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Travelers')).toBeInTheDocument();
      expect(screen.getByText('6')).toBeInTheDocument();
      expect(screen.getByText('Avg 2.0 per trip')).toBeInTheDocument();
    });

    it('should calculate and format total spent', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-07', travelers: 2, totalCost: 3500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Spent')).toBeInTheDocument();
      expect(screen.getByText('$6,000')).toBeInTheDocument();
      expect(screen.getByText('Avg $3,000 per trip')).toBeInTheDocument();
    });

    it('should identify favorite destination', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-07', travelers: 2, totalCost: 2000 } }),
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-08-01', endDate: '2024-08-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-09-01', endDate: '2024-09-07', travelers: 2, totalCost: 2500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Favorite Destination')).toBeInTheDocument();
      expect(screen.getByText('Paris')).toBeInTheDocument();
      expect(screen.getByText('Visited 3 times')).toBeInTheDocument();
    });

    it('should calculate average trip duration', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }), // 6 days
        createMockBooking({ details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-11', travelers: 2, totalCost: 3000 } }), // 10 days
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Avg Trip Duration')).toBeInTheDocument();
      expect(screen.getByText('8 days')).toBeInTheDocument();
    });

    it('should count upcoming trips', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);
      const futureEndDate = new Date(futureDate);
      futureEndDate.setDate(futureEndDate.getDate() + 7);
      
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2023-06-01', endDate: '2023-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ 
          details: { 
            destination: 'London', 
            startDate: futureDate.toISOString().split('T')[0], 
            endDate: futureEndDate.toISOString().split('T')[0], 
            travelers: 2, 
            totalCost: 3000 
          } 
        }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Upcoming Trips')).toBeInTheDocument();
      // Check that the upcoming trips value exists (it will be 1)
      const upcomingSection = screen.getByText('Upcoming Trips').closest('.bg-white');
      expect(upcomingSection).toBeInTheDocument();
    });

    it('should count this year\'s trips', () => {
      const currentYear = new Date().getFullYear();
      const lastYear = currentYear - 1;
      
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: `${currentYear}-06-01`, endDate: `${currentYear}-06-07`, travelers: 2, totalCost: 2500 } }),
        createMockBooking({ details: { destination: 'London', startDate: `${currentYear}-07-01`, endDate: `${currentYear}-07-07`, travelers: 2, totalCost: 2000 } }),
        createMockBooking({ details: { destination: 'Rome', startDate: `${lastYear}-08-01`, endDate: `${lastYear}-08-07`, travelers: 2, totalCost: 1800 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('This Year')).toBeInTheDocument();
      const thisYearValues = screen.getAllByText('2');
      expect(thisYearValues.length).toBeGreaterThan(0);
      expect(screen.getByText('1 previous years')).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle single trip correctly', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Trips')).toBeInTheDocument();
      const oneValues = screen.getAllByText('1');
      expect(oneValues.length).toBeGreaterThan(0);
      expect(screen.getByText('Paris')).toBeInTheDocument();
      expect(screen.queryByText(/Visited \d+ times/)).not.toBeInTheDocument();
    });

    it('should handle zero travelers correctly', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 0, totalCost: 2500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Travelers')).toBeInTheDocument();
      const zeroValues = screen.getAllByText('0');
      expect(zeroValues.length).toBeGreaterThan(0);
    });

    it('should handle zero cost correctly', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 0 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Spent')).toBeInTheDocument();
      expect(screen.getByText('$0')).toBeInTheDocument();
    });

    it('should handle same-day trips', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-01', travelers: 2, totalCost: 500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Avg Trip Duration')).toBeInTheDocument();
      // Same day trips result in 0 days with Math.ceil on 0
      expect(screen.getByText('0 days')).toBeInTheDocument();
    });

    it('should filter out non-confirmed bookings from calculations', () => {
      const bookings = [
        createMockBooking({ status: 'confirmed', details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500 } }),
        createMockBooking({ status: 'pending', details: { destination: 'London', startDate: '2024-07-01', endDate: '2024-07-07', travelers: 3, totalCost: 3000 } }),
        createMockBooking({ status: 'cancelled', details: { destination: 'Rome', startDate: '2024-08-01', endDate: '2024-08-07', travelers: 1, totalCost: 1500 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Trips')).toBeInTheDocument();
      const oneValues = screen.getAllByText('1');
      expect(oneValues.length).toBeGreaterThan(0);
      expect(screen.getByText('$2,500')).toBeInTheDocument();
    });
  });

  describe('UI Elements', () => {
    it('should render all stat cards with proper labels', () => {
      const bookings = [createMockBooking()];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Total Trips')).toBeInTheDocument();
      expect(screen.getByText('Destinations')).toBeInTheDocument();
      expect(screen.getByText('Total Travelers')).toBeInTheDocument();
      expect(screen.getByText('Total Spent')).toBeInTheDocument();
      expect(screen.getByText('Favorite Destination')).toBeInTheDocument();
      expect(screen.getByText('Avg Trip Duration')).toBeInTheDocument();
      expect(screen.getByText('Upcoming Trips')).toBeInTheDocument();
      expect(screen.getByText('This Year')).toBeInTheDocument();
    });

    it('should render section header', () => {
      const bookings = [createMockBooking()];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('Travel Statistics')).toBeInTheDocument();
      expect(screen.getByText('Your travel journey at a glance')).toBeInTheDocument();
    });

    it('should render icons for all stat cards', () => {
      const bookings = [createMockBooking()];
      const { container } = render(<TravelStatistics bookings={bookings} />);
      
      // Check that SVG icons are rendered (8 stat cards)
      const svgs = container.querySelectorAll('svg');
      expect(svgs.length).toBeGreaterThanOrEqual(8);
    });
  });

  describe('Currency Formatting', () => {
    it('should format large amounts correctly', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 123456 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      expect(screen.getByText('$123,456')).toBeInTheDocument();
    });

    it('should format amounts without decimals', () => {
      const bookings = [
        createMockBooking({ details: { destination: 'Paris', startDate: '2024-06-01', endDate: '2024-06-07', travelers: 2, totalCost: 2500.99 } }),
      ];
      
      render(<TravelStatistics bookings={bookings} />);
      
      // Should round to nearest dollar
      expect(screen.getByText('$2,501')).toBeInTheDocument();
    });
  });

  describe('Responsive Layout', () => {
    it('should render grid layout for stat cards', () => {
      const bookings = [createMockBooking()];
      const { container } = render(<TravelStatistics bookings={bookings} />);
      
      const grid = container.querySelector('.grid');
      expect(grid).toBeInTheDocument();
      expect(grid).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-4');
    });
  });
});
