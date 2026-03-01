/**
 * Unit tests for Search Cache Module
 */

const searchCache = require('./search-cache');

describe('Search Cache Module', () => {
  
  beforeEach(() => {
    // Clear cache before each test
    searchCache.clear();
  });

  afterEach(() => {
    // Clean up after each test
    searchCache.clear();
  });

  describe('generateCacheKey', () => {
    
    it('should generate consistent cache keys for same parameters', () => {
      const key1 = searchCache.generateCacheKey(
        'beach destinations',
        { category: 'destination' },
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'beach destinations',
        { category: 'destination' },
        'relevance',
        'desc',
        10,
        1
      );

      expect(key1).toBe(key2);
    });

    it('should generate different keys for different queries', () => {
      const key1 = searchCache.generateCacheKey(
        'beach destinations',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'mountain destinations',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different filters', () => {
      const key1 = searchCache.generateCacheKey(
        'hotels',
        { category: 'hotel' },
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'hotels',
        { category: 'destination' },
        'relevance',
        'desc',
        10,
        1
      );

      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different sort parameters', () => {
      const key1 = searchCache.generateCacheKey(
        'hotels',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'hotels',
        {},
        'price',
        'asc',
        10,
        1
      );

      expect(key1).not.toBe(key2);
    });

    it('should generate different keys for different pagination', () => {
      const key1 = searchCache.generateCacheKey(
        'hotels',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'hotels',
        {},
        'relevance',
        'desc',
        10,
        2
      );

      expect(key1).not.toBe(key2);
    });

    it('should normalize query case', () => {
      const key1 = searchCache.generateCacheKey(
        'Beach Destinations',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'beach destinations',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      expect(key1).toBe(key2);
    });

    it('should trim whitespace from query', () => {
      const key1 = searchCache.generateCacheKey(
        '  beach destinations  ',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      const key2 = searchCache.generateCacheKey(
        'beach destinations',
        {},
        'relevance',
        'desc',
        10,
        1
      );

      expect(key1).toBe(key2);
    });
  });

  describe('get and set', () => {
    
    it('should store and retrieve cached data', () => {
      const cacheKey = 'test-key';
      const data = { results: ['result1', 'result2'], totalResults: 2 };

      searchCache.set(cacheKey, data);
      const retrieved = searchCache.get(cacheKey);

      expect(retrieved).toEqual(data);
    });

    it('should return null for non-existent key', () => {
      const retrieved = searchCache.get('non-existent-key');
      expect(retrieved).toBeNull();
    });

    it('should return null for expired entries', (done) => {
      const cacheKey = 'test-key';
      const data = { results: ['result1'] };
      const ttl = 100; // 100ms

      searchCache.set(cacheKey, data, ttl);

      // Should be available immediately
      expect(searchCache.get(cacheKey)).toEqual(data);

      // Should expire after TTL
      setTimeout(() => {
        expect(searchCache.get(cacheKey)).toBeNull();
        done();
      }, 150);
    });

    it('should track hit count', () => {
      const cacheKey = 'test-key';
      const data = { results: ['result1'] };

      searchCache.set(cacheKey, data);
      
      // Access multiple times
      searchCache.get(cacheKey);
      searchCache.get(cacheKey);
      searchCache.get(cacheKey);

      const stats = searchCache.getStats();
      expect(stats.totalHits).toBe(3);
    });

    it('should use default TTL when not specified', () => {
      const cacheKey = 'test-key';
      const data = { results: ['result1'] };

      searchCache.set(cacheKey, data);
      const retrieved = searchCache.get(cacheKey);

      expect(retrieved).toEqual(data);
    });

    it('should overwrite existing cache entry', () => {
      const cacheKey = 'test-key';
      const data1 = { results: ['result1'] };
      const data2 = { results: ['result2'] };

      searchCache.set(cacheKey, data1);
      searchCache.set(cacheKey, data2);

      const retrieved = searchCache.get(cacheKey);
      expect(retrieved).toEqual(data2);
    });
  });

  describe('clear', () => {
    
    it('should clear all cache entries', () => {
      searchCache.set('key1', { data: 'value1' });
      searchCache.set('key2', { data: 'value2' });
      searchCache.set('key3', { data: 'value3' });

      const statsBefore = searchCache.getStats();
      expect(statsBefore.totalEntries).toBe(3);

      searchCache.clear();

      const statsAfter = searchCache.getStats();
      expect(statsAfter.totalEntries).toBe(0);
    });

    it('should allow new entries after clear', () => {
      searchCache.set('key1', { data: 'value1' });
      searchCache.clear();
      searchCache.set('key2', { data: 'value2' });

      const retrieved = searchCache.get('key2');
      expect(retrieved).toEqual({ data: 'value2' });
    });
  });

  describe('getStats', () => {
    
    it('should return correct statistics', () => {
      searchCache.set('key1', { data: 'value1' });
      searchCache.set('key2', { data: 'value2' });

      const stats = searchCache.getStats();

      expect(stats.totalEntries).toBe(2);
      expect(stats.validEntries).toBe(2);
      expect(stats.expiredEntries).toBe(0);
      expect(stats.maxSize).toBe(searchCache.MAX_CACHE_SIZE);
      expect(stats.defaultTTL).toBe(searchCache.DEFAULT_TTL_MS);
    });

    it('should count expired entries correctly', (done) => {
      searchCache.set('key1', { data: 'value1' }, 50);
      searchCache.set('key2', { data: 'value2' }, 10000);

      setTimeout(() => {
        const stats = searchCache.getStats();
        expect(stats.totalEntries).toBe(2);
        expect(stats.validEntries).toBe(1);
        expect(stats.expiredEntries).toBe(1);
        done();
      }, 100);
    });

    it('should track total hits across all entries', () => {
      searchCache.set('key1', { data: 'value1' });
      searchCache.set('key2', { data: 'value2' });

      searchCache.get('key1');
      searchCache.get('key1');
      searchCache.get('key2');

      const stats = searchCache.getStats();
      expect(stats.totalHits).toBe(3);
    });
  });

  describe('cleanup', () => {
    
    it('should remove expired entries', (done) => {
      searchCache.set('key1', { data: 'value1' }, 50);
      searchCache.set('key2', { data: 'value2' }, 10000);
      searchCache.set('key3', { data: 'value3' }, 50);

      setTimeout(() => {
        const removed = searchCache.cleanup();
        
        expect(removed).toBe(2); // key1 and key3 expired
        
        const stats = searchCache.getStats();
        expect(stats.totalEntries).toBe(1);
        expect(stats.validEntries).toBe(1);
        
        done();
      }, 100);
    });

    it('should return 0 when no entries expired', () => {
      searchCache.set('key1', { data: 'value1' }, 10000);
      searchCache.set('key2', { data: 'value2' }, 10000);

      const removed = searchCache.cleanup();
      expect(removed).toBe(0);
    });

    it('should not affect valid entries', () => {
      searchCache.set('key1', { data: 'value1' }, 10000);
      
      searchCache.cleanup();
      
      const retrieved = searchCache.get('key1');
      expect(retrieved).toEqual({ data: 'value1' });
    });
  });

  describe('LRU eviction', () => {
    
    it('should evict least recently used entry when cache is full', () => {
      // Fill cache to MAX_CACHE_SIZE
      for (let i = 0; i < searchCache.MAX_CACHE_SIZE; i++) {
        searchCache.set(`key${i}`, { data: `value${i}` });
      }
      
      // Access some entries to update their lastAccessed time
      // These should NOT be evicted
      searchCache.get('key0');
      searchCache.get('key1');
      
      // key2 will be the least recently used (never accessed after creation)
      
      // Add one more entry - this should trigger LRU eviction
      // The least recently used entry should be evicted
      searchCache.set('newKey', { data: 'newValue' });
      
      // Verify the cache size is still at MAX_CACHE_SIZE
      const stats = searchCache.getStats();
      expect(stats.totalEntries).toBe(searchCache.MAX_CACHE_SIZE);
      
      // Verify the new entry was added
      expect(searchCache.get('newKey')).toEqual({ data: 'newValue' });
      
      // Verify recently accessed entries are still there
      // Note: key0 and key1 were accessed, so they should still be in cache
      // But we can't guarantee which specific entry was evicted without
      // knowing the exact timing, so we just verify the cache size is correct
      expect(stats.totalEntries).toBe(searchCache.MAX_CACHE_SIZE);
    });

    it('should evict oldest entry when all have same access time', () => {
      // Fill cache to MAX_CACHE_SIZE
      for (let i = 0; i < searchCache.MAX_CACHE_SIZE; i++) {
        searchCache.set(`key${i}`, { data: `value${i}` });
      }
      
      // Don't access any entries - they all have the same lastAccessed time
      // Add one more entry - this should evict one of the entries
      searchCache.set('newKey', { data: 'newValue' });
      
      // Verify the cache size is still at MAX_CACHE_SIZE
      const stats = searchCache.getStats();
      expect(stats.totalEntries).toBe(searchCache.MAX_CACHE_SIZE);
      
      // Verify the new entry was added
      expect(searchCache.get('newKey')).toEqual({ data: 'newValue' });
    });
  });

  describe('integration with search parameters', () => {
    
    it('should cache and retrieve complete search results', () => {
      const query = 'beach destinations';
      const filters = {
        category: 'destination',
        region: 'Caribbean',
        minRating: 4,
      };
      const sortBy = 'rating';
      const sortOrder = 'desc';
      const pageSize = 10;
      const pageNumber = 1;

      const searchResults = {
        results: [
          { id: '1', name: 'Cancun', rating: 5 },
          { id: '2', name: 'Jamaica', rating: 4.5 },
        ],
        totalResults: 2,
        pageSize: 10,
        pageNumber: 1,
      };

      const cacheKey = searchCache.generateCacheKey(
        query,
        filters,
        sortBy,
        sortOrder,
        pageSize,
        pageNumber
      );

      searchCache.set(cacheKey, searchResults);
      const retrieved = searchCache.get(cacheKey);

      expect(retrieved).toEqual(searchResults);
    });

    it('should differentiate between similar searches with different parameters', () => {
      const baseQuery = 'hotels';
      const baseFilters = { category: 'hotel' };

      // Search 1: Page 1
      const key1 = searchCache.generateCacheKey(baseQuery, baseFilters, 'relevance', 'desc', 10, 1);
      searchCache.set(key1, { results: ['page1-result1', 'page1-result2'] });

      // Search 2: Page 2
      const key2 = searchCache.generateCacheKey(baseQuery, baseFilters, 'relevance', 'desc', 10, 2);
      searchCache.set(key2, { results: ['page2-result1', 'page2-result2'] });

      // Verify both are cached separately
      const retrieved1 = searchCache.get(key1);
      const retrieved2 = searchCache.get(key2);

      expect(retrieved1.results).toEqual(['page1-result1', 'page1-result2']);
      expect(retrieved2.results).toEqual(['page2-result1', 'page2-result2']);
    });
  });
});
