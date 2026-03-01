import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Booking, BookingDetails } from '../types';

interface BookingState {
  // State
  currentBooking: Partial<BookingDetails> | null;
  bookings: Booking[];
  selectedBooking: Booking | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setCurrentBooking: (booking: Partial<BookingDetails> | null) => void;
  updateCurrentBooking: (updates: Partial<BookingDetails>) => void;
  setBookings: (bookings: Booking[]) => void;
  addBooking: (booking: Booking) => void;
  updateBooking: (bookingId: string, updates: Partial<Booking>) => void;
  removeBooking: (bookingId: string) => void;
  setSelectedBooking: (booking: Booking | null) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  clearCurrentBooking: () => void;
  clearError: () => void;
}

export const useBookingStore = create<BookingState>()(
  persist(
    (set) => ({
      // Initial state
      currentBooking: null,
      bookings: [],
      selectedBooking: null,
      isLoading: false,
      error: null,

      // Actions
      setCurrentBooking: (booking) =>
        set({
          currentBooking: booking,
        }),

      updateCurrentBooking: (updates) =>
        set((state) => ({
          currentBooking: state.currentBooking ? { ...state.currentBooking, ...updates } : updates,
        })),

      setBookings: (bookings) =>
        set({
          bookings,
        }),

      addBooking: (booking) =>
        set((state) => ({
          bookings: [booking, ...state.bookings],
        })),

      updateBooking: (bookingId, updates) =>
        set((state) => ({
          bookings: state.bookings.map((booking) =>
            booking.bookingId === bookingId ? { ...booking, ...updates } : booking
          ),
          selectedBooking:
            state.selectedBooking?.bookingId === bookingId
              ? { ...state.selectedBooking, ...updates }
              : state.selectedBooking,
        })),

      removeBooking: (bookingId) =>
        set((state) => ({
          bookings: state.bookings.filter((booking) => booking.bookingId !== bookingId),
          selectedBooking:
            state.selectedBooking?.bookingId === bookingId ? null : state.selectedBooking,
        })),

      setSelectedBooking: (booking) =>
        set({
          selectedBooking: booking,
        }),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setError: (error) =>
        set({
          error,
        }),

      clearCurrentBooking: () =>
        set({
          currentBooking: null,
        }),

      clearError: () =>
        set({
          error: null,
        }),
    }),
    {
      name: 'booking-storage',
      partialize: (state) => ({
        currentBooking: state.currentBooking,
        bookings: state.bookings,
      }),
    }
  )
);
