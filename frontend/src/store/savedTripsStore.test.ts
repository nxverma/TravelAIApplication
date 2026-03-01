import { describe, it, expect, beforeEach } from 'vitest';
import { useSavedTripsStore } from './savedTripsStore';
import type { SearchResult } from '../types';

describe('savedTripsStore', () => {
  const mockTrip: SearchResult = {
    id: '1',
    destination: 'Paris, France',
    description: 'Beautiful city',
    images: ['image1.jpg'],
    price: 2499,
    duration: 7,
    rating: 4.8,
    relevanceScore: 0.95,
  };

  const mockTrip2: SearchResult = {
    id: '2',
    destination: 'Tokyo, Japan',
    description: 'Amazing culture',
    images: ['image2.jpg'],
    price: 3200,
    duration: 10,
    rating: 4.9,
    relevanceScore: 0.92,
  };

  beforeEach(() => {
    // Clear the store before each test
    useSavedTripsStore.getState().clearSavedTrips();
  });

  describe('saveTrip', () => {
    it('should save a trip', () => {
      const { saveTrip, savedTrips } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(1);
      expect(state.savedTrips[0].id).toBe(mockTrip.id);
      expect(state.savedTrips[0].destination).toBe(mockTrip.destination);
    });

    it('should add savedAt timestamp when saving a trip', () => {
      const { saveTrip } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips[0].savedAt).toBeDefined();
      expect(typeof state.savedTrips[0].savedAt).toBe('string');
    });

    it('should not save duplicate trips', () => {
      const { saveTrip } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      saveTrip(mockTrip);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(1);
    });

    it('should add new trips to the beginning of the list', () => {
      const { saveTrip } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      saveTrip(mockTrip2);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(2);
      expect(state.savedTrips[0].id).toBe(mockTrip2.id);
      expect(state.savedTrips[1].id).toBe(mockTrip.id);
    });
  });

  describe('unsaveTrip', () => {
    it('should remove a saved trip', () => {
      const { saveTrip, unsaveTrip } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      unsaveTrip(mockTrip.id);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(0);
    });

    it('should only remove the specified trip', () => {
      const { saveTrip, unsaveTrip } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      saveTrip(mockTrip2);
      unsaveTrip(mockTrip.id);
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(1);
      expect(state.savedTrips[0].id).toBe(mockTrip2.id);
    });

    it('should handle removing non-existent trip gracefully', () => {
      const { unsaveTrip } = useSavedTripsStore.getState();
      
      expect(() => unsaveTrip('non-existent')).not.toThrow();
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(0);
    });
  });

  describe('isTripSaved', () => {
    it('should return true for saved trips', () => {
      const { saveTrip, isTripSaved } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      
      expect(isTripSaved(mockTrip.id)).toBe(true);
    });

    it('should return false for unsaved trips', () => {
      const { isTripSaved } = useSavedTripsStore.getState();
      
      expect(isTripSaved(mockTrip.id)).toBe(false);
    });

    it('should return false after unsaving a trip', () => {
      const { saveTrip, unsaveTrip, isTripSaved } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      unsaveTrip(mockTrip.id);
      
      expect(isTripSaved(mockTrip.id)).toBe(false);
    });
  });

  describe('clearSavedTrips', () => {
    it('should clear all saved trips', () => {
      const { saveTrip, clearSavedTrips } = useSavedTripsStore.getState();
      
      saveTrip(mockTrip);
      saveTrip(mockTrip2);
      clearSavedTrips();
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(0);
    });

    it('should work when there are no saved trips', () => {
      const { clearSavedTrips } = useSavedTripsStore.getState();
      
      expect(() => clearSavedTrips()).not.toThrow();
      
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toHaveLength(0);
    });
  });

  describe('persistence', () => {
    it('should initialize with empty savedTrips array', () => {
      const state = useSavedTripsStore.getState();
      expect(state.savedTrips).toEqual([]);
    });

    it('should initialize with isLoading false', () => {
      const state = useSavedTripsStore.getState();
      expect(state.isLoading).toBe(false);
    });
  });
});
