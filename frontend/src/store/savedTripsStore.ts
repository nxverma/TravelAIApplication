import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SearchResult } from '../types';

export interface SavedTrip extends SearchResult {
  savedAt: string;
}

interface SavedTripsState {
  // State
  savedTrips: SavedTrip[];
  isLoading: boolean;

  // Actions
  saveTrip: (trip: SearchResult) => void;
  unsaveTrip: (tripId: string) => void;
  isTripSaved: (tripId: string) => boolean;
  clearSavedTrips: () => void;
}

export const useSavedTripsStore = create<SavedTripsState>()(
  persist(
    (set, get) => ({
      // Initial state
      savedTrips: [],
      isLoading: false,

      // Actions
      saveTrip: (trip) =>
        set((state) => {
          // Check if trip is already saved
          if (state.savedTrips.some((t) => t.id === trip.id)) {
            return state;
          }

          const savedTrip: SavedTrip = {
            ...trip,
            savedAt: new Date().toISOString(),
          };

          return {
            savedTrips: [savedTrip, ...state.savedTrips],
          };
        }),

      unsaveTrip: (tripId) =>
        set((state) => ({
          savedTrips: state.savedTrips.filter((trip) => trip.id !== tripId),
        })),

      isTripSaved: (tripId) => {
        const state = get();
        return state.savedTrips.some((trip) => trip.id === tripId);
      },

      clearSavedTrips: () =>
        set({
          savedTrips: [],
        }),
    }),
    {
      name: 'saved-trips-storage',
    }
  )
);
