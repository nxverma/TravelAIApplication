import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBookingStore } from './bookingStore';
import type { Booking, BookingDetails } from '../types';

describe('bookingStore', () => {
  const mockBookingDetails: BookingDetails = {
    destination: 'Paris',
    startDate: '2024-06-01',
    endDate: '2024-06-07',
    travelers: 2,
    totalCost: 1500,
  };

  const mockBooking: Booking = {
    bookingId: 'booking-123',
    userId: 'user-123',
    type: 'package',
    status: 'confirmed',
    details: mockBookingDetails,
    providerInfo: {
      provider: 'TravelCo',
      confirmationCode: 'ABC123',
    },
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  beforeEach(() => {
    // Reset store to initial state
    useBookingStore.setState({
      currentBooking: null,
      bookings: [],
      selectedBooking: null,
      isLoading: false,
      error: null,
    });
  });

  it('should have initial state', () => {
    const { result } = renderHook(() => useBookingStore());

    expect(result.current.currentBooking).toBeNull();
    expect(result.current.bookings).toEqual([]);
    expect(result.current.selectedBooking).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should set current booking', () => {
    const { result } = renderHook(() => useBookingStore());

    act(() => {
      result.current.setCurrentBooking(mockBookingDetails);
    });

    expect(result.current.currentBooking).toEqual(mockBookingDetails);
  });

  it('should update current booking', () => {
    const { result } = renderHook(() => useBookingStore());

    // Set initial booking
    act(() => {
      result.current.setCurrentBooking(mockBookingDetails);
    });

    // Update travelers
    act(() => {
      result.current.updateCurrentBooking({ travelers: 3 });
    });

    expect(result.current.currentBooking?.travelers).toBe(3);
    expect(result.current.currentBooking?.destination).toBe('Paris');
  });

  it('should update current booking when null', () => {
    const { result } = renderHook(() => useBookingStore());

    act(() => {
      result.current.updateCurrentBooking({ travelers: 2 });
    });

    expect(result.current.currentBooking).toEqual({ travelers: 2 });
  });

  it('should set bookings', () => {
    const { result } = renderHook(() => useBookingStore());
    const bookings = [mockBooking];

    act(() => {
      result.current.setBookings(bookings);
    });

    expect(result.current.bookings).toEqual(bookings);
  });

  it('should add booking', () => {
    const { result } = renderHook(() => useBookingStore());

    act(() => {
      result.current.addBooking(mockBooking);
    });

    expect(result.current.bookings).toHaveLength(1);
    expect(result.current.bookings[0]).toEqual(mockBooking);
  });

  it('should add booking to beginning of list', () => {
    const { result } = renderHook(() => useBookingStore());
    const booking2 = { ...mockBooking, bookingId: 'booking-456' };

    act(() => {
      result.current.addBooking(mockBooking);
      result.current.addBooking(booking2);
    });

    expect(result.current.bookings).toHaveLength(2);
    expect(result.current.bookings[0]).toEqual(booking2);
    expect(result.current.bookings[1]).toEqual(mockBooking);
  });

  it('should update booking', () => {
    const { result } = renderHook(() => useBookingStore());

    // Add booking
    act(() => {
      result.current.addBooking(mockBooking);
    });

    // Update status
    act(() => {
      result.current.updateBooking('booking-123', { status: 'cancelled' });
    });

    expect(result.current.bookings[0].status).toBe('cancelled');
  });

  it('should update selected booking when updating booking', () => {
    const { result } = renderHook(() => useBookingStore());

    // Add and select booking
    act(() => {
      result.current.addBooking(mockBooking);
      result.current.setSelectedBooking(mockBooking);
    });

    // Update booking
    act(() => {
      result.current.updateBooking('booking-123', { status: 'cancelled' });
    });

    expect(result.current.selectedBooking?.status).toBe('cancelled');
  });

  it('should remove booking', () => {
    const { result } = renderHook(() => useBookingStore());

    // Add booking
    act(() => {
      result.current.addBooking(mockBooking);
    });

    expect(result.current.bookings).toHaveLength(1);

    // Remove booking
    act(() => {
      result.current.removeBooking('booking-123');
    });

    expect(result.current.bookings).toHaveLength(0);
  });

  it('should clear selected booking when removing it', () => {
    const { result } = renderHook(() => useBookingStore());

    // Add and select booking
    act(() => {
      result.current.addBooking(mockBooking);
      result.current.setSelectedBooking(mockBooking);
    });

    // Remove booking
    act(() => {
      result.current.removeBooking('booking-123');
    });

    expect(result.current.selectedBooking).toBeNull();
  });

  it('should set selected booking', () => {
    const { result } = renderHook(() => useBookingStore());

    act(() => {
      result.current.setSelectedBooking(mockBooking);
    });

    expect(result.current.selectedBooking).toEqual(mockBooking);
  });

  it('should set loading state', () => {
    const { result } = renderHook(() => useBookingStore());

    act(() => {
      result.current.setLoading(true);
    });

    expect(result.current.isLoading).toBe(true);

    act(() => {
      result.current.setLoading(false);
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should set error', () => {
    const { result } = renderHook(() => useBookingStore());
    const errorMessage = 'Booking failed';

    act(() => {
      result.current.setError(errorMessage);
    });

    expect(result.current.error).toBe(errorMessage);
  });

  it('should clear current booking', () => {
    const { result } = renderHook(() => useBookingStore());

    // Set booking
    act(() => {
      result.current.setCurrentBooking(mockBookingDetails);
    });

    expect(result.current.currentBooking).not.toBeNull();

    // Clear booking
    act(() => {
      result.current.clearCurrentBooking();
    });

    expect(result.current.currentBooking).toBeNull();
  });

  it('should clear error', () => {
    const { result } = renderHook(() => useBookingStore());

    // Set error
    act(() => {
      result.current.setError('Some error');
    });

    expect(result.current.error).toBe('Some error');

    // Clear error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});
