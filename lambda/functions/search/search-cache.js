/**
 * Search Cache Module
 * 
 * Provides in-memory caching for search results with TTL (Time To Live)
 * Reduces load on Kendra and DynamoDB for frequent searches
 */

// Cache configuration
const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_SIZE = 1000; // Maximum number of cached entries

// In-memory cache store
const cache = new Map();

/**
 * Generate cache key from search parameters
 * @param {string} query - Search query
 * @param {Object} filters - Search filters
 * @param {string} sortBy - Sort field
 * @param {string} sortOrder - Sort order
 * @param {number} pageSize - Page size
 * @param {number} pageNumber - Page number
 * @returns {string} Cache key
 */
function generateCacheKey(query, filters, sortBy, sortOrder, pageSize, pageNumber) {
  const keyObject = {
    q: query.toLowerCase().trim(),
    f: filters,
    s: sortBy,
    o: sortOrder,
    ps: pageSize,
    pn: pageNumber,
  };
  
  return JSON.stringify(keyObject);
}

/**
 * Get cached search results
 * @param {string} cacheKey - Cache key
 * @returns {Object|null} Cached results or null if not found/expired
 */
function get(cacheKey) {
  const entry = cache.get(cacheKey);
  
  if (!entry) {
    return null;
  }
  
  // Check if entry has expired
  const now = Date.now();
  if (now > entry.expiresAt) {
    cache.delete(cacheKey);
    return null;
  }
  
  // Update access time for LRU tracking
  entry.lastAccessed = now;
  entry.hitCount++;
  
  return entry.data;
}

/**
 * Set search results in cache
 * @param {string} cacheKey - Cache key
 * @param {Object} data - Search results to cache
 * @param {number} ttlMs - Time to live in milliseconds (optional)
 */
function set(cacheKey, data, ttlMs = DEFAULT_TTL_MS) {
  // Enforce cache size limit using LRU eviction
  if (cache.size >= MAX_CACHE_SIZE) {
    evictLRU();
  }
  
  const now = Date.now();
  const entry = {
    data,
    createdAt: now,
    expiresAt: now + ttlMs,
    lastAccessed: now,
    hitCount: 0,
  };
  
  cache.set(cacheKey, entry);
}

/**
 * Evict least recently used cache entry
 */
function evictLRU() {
  let oldestKey = null;
  let oldestTime = Infinity;
  
  for (const [key, entry] of cache.entries()) {
    if (entry.lastAccessed < oldestTime) {
      oldestTime = entry.lastAccessed;
      oldestKey = key;
    }
  }
  
  if (oldestKey) {
    cache.delete(oldestKey);
  }
}

/**
 * Clear all cache entries
 */
function clear() {
  cache.clear();
}

/**
 * Get cache statistics
 * @returns {Object} Cache statistics
 */
function getStats() {
  const now = Date.now();
  let validEntries = 0;
  let expiredEntries = 0;
  let totalHits = 0;
  
  for (const entry of cache.values()) {
    if (now > entry.expiresAt) {
      expiredEntries++;
    } else {
      validEntries++;
      totalHits += entry.hitCount;
    }
  }
  
  return {
    totalEntries: cache.size,
    validEntries,
    expiredEntries,
    totalHits,
    maxSize: MAX_CACHE_SIZE,
    defaultTTL: DEFAULT_TTL_MS,
  };
}

/**
 * Remove expired entries from cache
 * Should be called periodically to clean up
 */
function cleanup() {
  const now = Date.now();
  const keysToDelete = [];
  
  for (const [key, entry] of cache.entries()) {
    if (now > entry.expiresAt) {
      keysToDelete.push(key);
    }
  }
  
  keysToDelete.forEach(key => cache.delete(key));
  
  return keysToDelete.length;
}

module.exports = {
  generateCacheKey,
  get,
  set,
  clear,
  getStats,
  cleanup,
  DEFAULT_TTL_MS,
  MAX_CACHE_SIZE,
};
