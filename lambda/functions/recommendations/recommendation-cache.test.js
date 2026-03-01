/**
 * Unit tests for recommendation cache module
 */

const {
  generateCacheKey,
  normalizePreferences,
  get,
  set,
  invalidateUser,
  clear,
  getStats,
  cleanup,
  DEFAULT_TTL_MS,
  MAX_CACHE_SIZE,
} = require('./recommendation-cache');

describe('Recommendation Cache', () => {
  beforeEach(() => {
    // Clear cache before each test
    clear();
  });

  describe('generateCacheKey', () => {
    it('should generate consistent cache keys for same parameters', () => {
      const userId = 'user-123';
      const preferences = { budget: 'medium', interests: ['beach', 'culture'] };
      const category = 'destination';
      const limit = 5;
      const context = null;

      const key1 = generateCacheKey(userId, preferences, category, limit, context);
      const key2 = generateCacheKey(userId, preferences, category, limit, context);

      expect(key1).toBe(key2);
    });

    it('should generate different keys for different users', () => {
      const preferences = { budget: 'medium' };
      const category = 'destination';
      const limit = 5;

      const key1 = generateCacheKey('user-1', preferences, category, limit, null);
      const key2 = generateCacheKey('user-2', preferences, category, limit, null);

      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different preferences', () => {
      const userId = 'user-123';
      const category = 'destination';
      const limit = 5;

      const key1 = generateCacheKey(userId, { budget: 'low' }, category, limit, null);
      const key2 = generateCacheKey(userId, { budget: 'high' }, category, limit, null);

      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different categories', () => {
      const userId = 'user-123';
      const preferences = { budget: 'medium' };
      const limit = 5;

      const key1 = generateCacheKey(userId, preferences, 'destination', limit, null);
      const key2 = generateCacheKey(userId, preferences, 'hotel', limit, null);

      expect(key1).not.toBe(key2);
    });

    it('should handle null category as "all"', () => {
      const userId = 'user-123';
      const preferences = { budget: 'medium' };
      const limit = 5;

      const key1 = generateCacheKey(userId, preferences, null, limit, null);
      const key2 = generateCacheKey(userId, preferences, null, limit, null);

      expect(key1).toBe(key2);
      expect(key1).toContain('"cat":"all"');
    });
  });

  describe('normalizePreferences', () => {
    it('should normalize string values to lowercase', () => {
      const preferences = { budget: 'MEDIUM', style: 'Luxury' };
      const normalized = normalizePreferences(preferences);

      expect(normalized.budget).toBe('medium');
      expect(normalized.style).toBe('luxury');
    });

    it('should sort array values', () => {
      const preferences = { interests: ['culture', 'beach', 'adventure'] };
      const normalized = normalizePreferences(preferences);

      expect(normalized.interests).toEqual(['adventure', 'beach', 'culture']);
    });

    it('should sort object keys', () => {
      const preferences = { z: 1, a: 2, m: 3 };
      const normalized = normalizePreferences(preferences);
      const keys = Object.keys(normalized);

      expect(keys).toEqual(['a', 'm', 'z']);
    });

    it('should handle empty preferences', () => {
      const normalized = normalizePreferences({});
      expect(normalized).toEqual({});
    });

    it('should handle null preferences', () => {
      const normalized = normalizePreferences(null);
      expect(normalized).toEqual({});
    });

    it('should preserve numeric values', () => {
      const preferences = { maxBudget: 5000, travelers: 2 };
      const normalized = normalizePreferences(preferences);

      expect(normalized.maxBudget).toBe(5000);
      expect(normalized.travelers).toBe(2);
    });
  });

  describe('get and set', () => {
    it('should store and retrieve cached data', () => {
      const cacheKey = 'test-key';
      const data = { recommendations: [{ id: 1, title: 'Paris' }] };

      set(cacheKey, data);
      const retrieved = get(cacheKey);

      expect(retrieved).toEqual(data);
    });

    it('should return null for non-existent key', () => {
      const retrieved = get('non-existent-key');
      expect(retrieved).toBeNull();
    });

    it('should return null for expired entries', () => {
      const cacheKey = 'test-key';
      const data = { recommendations: [] };
      const shortTTL = 10; // 10ms

      set(cacheKey, data, shortTTL);

      // Wait for expiration
      return new Promise((resolve) => {
        setTimeout(() => {
          const retrieved = get(cacheKey);
          expect(retrieved).toBeNull();
          resolve();
        }, 20);
      });
    });

    it('should track hit count on repeated access', () => {
      const cacheKey = 'test-key';
      const data = { recommendations: [] };

      set(cacheKey, data);
      
      // Access multiple times
      get(cacheKey);
      get(cacheKey);
      get(cacheKey);

      const stats = getStats();
      expect(stats.totalHits).toBe(3);
    });

    it('should update last accessed time on get', () => {
      const cacheKey = 'test-key';
      const data = { recommendations: [] };

      set(cacheKey, data);
      
      // Wait a bit
      return new Promise((resolve) => {
        setTimeout(() => {
          get(cacheKey);
          const stats = getStats();
          expect(stats.avgAgeMs).toBeGreaterThan(0);
          resolve();
        }, 10);
      });
    });
  });

  describe('LRU eviction', () => {
    it('should evict an entry when cache is full', () => {
      // Fill cache to exactly MAX_CACHE_SIZE
      for (let i = 0; i < MAX_CACHE_SIZE; i++) {
        set(`key-${i}`, { data: i });
      }

      // Verify cache is full
      let stats = getStats();
      expect(stats.totalEntries).toBe(MAX_CACHE_SIZE);

      // Add one more entry to trigger eviction
      set('key-new', { data: 'new' });

      // Cache size should still be at max (one entry was evicted)
      stats = getStats();
      expect(stats.totalEntries).toBe(MAX_CACHE_SIZE);

      // New key should exist
      expect(get('key-new')).not.toBeNull();

      // At least one of the old keys should be evicted
      let evictedCount = 0;
      for (let i = 0; i < 10; i++) {
        if (get(`key-${i}`) === null) {
          evictedCount++;
        }
      }
      expect(evictedCount).toBeGreaterThan(0);
    });
  });

  describe('invalidateUser', () => {
    it('should invalidate all cache entries for a specific user', () => {
      const user1 = 'user-1';
      const user2 = 'user-2';
      const preferences = { budget: 'medium' };

      // Create cache entries for both users
      const key1 = generateCacheKey(user1, preferences, 'destination', 5, null);
      const key2 = generateCacheKey(user2, preferences, 'destination', 5, null);

      set(key1, { recommendations: ['Paris'] });
      set(key2, { recommendations: ['Tokyo'] });

      // Invalidate user1
      const invalidated = invalidateUser(user1);

      expect(invalidated).toBe(1);
      expect(get(key1)).toBeNull();
      expect(get(key2)).not.toBeNull();
    });

    it('should return 0 when no entries exist for user', () => {
      const invalidated = invalidateUser('non-existent-user');
      expect(invalidated).toBe(0);
    });

    it('should invalidate multiple entries for same user', () => {
      const userId = 'user-123';
      const preferences = { budget: 'medium' };

      // Create multiple cache entries for same user
      const key1 = generateCacheKey(userId, preferences, 'destination', 5, null);
      const key2 = generateCacheKey(userId, preferences, 'hotel', 5, null);
      const key3 = generateCacheKey(userId, preferences, 'activity', 5, null);

      set(key1, { recommendations: [] });
      set(key2, { recommendations: [] });
      set(key3, { recommendations: [] });

      const invalidated = invalidateUser(userId);

      expect(invalidated).toBe(3);
      expect(get(key1)).toBeNull();
      expect(get(key2)).toBeNull();
      expect(get(key3)).toBeNull();
    });
  });

  describe('clear', () => {
    it('should remove all cache entries', () => {
      set('key-1', { data: 1 });
      set('key-2', { data: 2 });
      set('key-3', { data: 3 });

      clear();

      expect(get('key-1')).toBeNull();
      expect(get('key-2')).toBeNull();
      expect(get('key-3')).toBeNull();

      const stats = getStats();
      expect(stats.totalEntries).toBe(0);
    });
  });

  describe('getStats', () => {
    it('should return accurate cache statistics', () => {
      set('key-1', { data: 1 });
      set('key-2', { data: 2 });

      const stats = getStats();

      expect(stats.totalEntries).toBe(2);
      expect(stats.validEntries).toBe(2);
      expect(stats.expiredEntries).toBe(0);
      expect(stats.maxSize).toBe(MAX_CACHE_SIZE);
      expect(stats.defaultTTL).toBe(DEFAULT_TTL_MS);
    });

    it('should calculate utilization percentage', () => {
      const numEntries = 10;
      for (let i = 0; i < numEntries; i++) {
        set(`key-${i}`, { data: i });
      }

      const stats = getStats();
      const expectedUtilization = ((numEntries / MAX_CACHE_SIZE) * 100).toFixed(1);

      expect(stats.utilizationPercent).toBe(expectedUtilization);
    });

    it('should count expired entries correctly', () => {
      const shortTTL = 10; // 10ms
      set('key-expired', { data: 1 }, shortTTL);
      set('key-valid', { data: 2 });

      return new Promise((resolve) => {
        setTimeout(() => {
          const stats = getStats();
          expect(stats.expiredEntries).toBe(1);
          expect(stats.validEntries).toBe(1);
          resolve();
        }, 20);
      });
    });
  });

  describe('cleanup', () => {
    it('should remove expired entries', () => {
      const shortTTL = 10; // 10ms
      set('key-expired-1', { data: 1 }, shortTTL);
      set('key-expired-2', { data: 2 }, shortTTL);
      set('key-valid', { data: 3 });

      return new Promise((resolve) => {
        setTimeout(() => {
          const removed = cleanup();
          
          expect(removed).toBe(2);
          expect(get('key-expired-1')).toBeNull();
          expect(get('key-expired-2')).toBeNull();
          expect(get('key-valid')).not.toBeNull();
          
          const stats = getStats();
          expect(stats.totalEntries).toBe(1);
          
          resolve();
        }, 20);
      });
    });

    it('should return 0 when no expired entries exist', () => {
      set('key-1', { data: 1 });
      set('key-2', { data: 2 });

      const removed = cleanup();
      expect(removed).toBe(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle very large preference objects', () => {
      const userId = 'user-123';
      const largePreferences = {};
      
      for (let i = 0; i < 100; i++) {
        largePreferences[`pref-${i}`] = `value-${i}`;
      }

      const key = generateCacheKey(userId, largePreferences, 'destination', 5, null);
      const data = { recommendations: [] };

      set(key, data);
      const retrieved = get(key);

      expect(retrieved).toEqual(data);
    });

    it('should handle special characters in preferences', () => {
      const userId = 'user-123';
      const preferences = {
        destination: 'São Paulo',
        interests: ['café', 'naïve'],
      };

      const key = generateCacheKey(userId, preferences, 'destination', 5, null);
      const data = { recommendations: [] };

      set(key, data);
      const retrieved = get(key);

      expect(retrieved).toEqual(data);
    });

    it('should handle undefined and null values in preferences', () => {
      const userId = 'user-123';
      const preferences = {
        budget: undefined,
        style: null,
        interests: ['beach'],
      };

      const key = generateCacheKey(userId, preferences, 'destination', 5, null);
      expect(key).toBeDefined();
    });
  });
});
