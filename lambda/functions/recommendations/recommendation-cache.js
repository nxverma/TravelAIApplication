/**
 * Recommendation Cache Module
 * 
 * Provides in-memory caching for AI-generated recommendations with TTL (Time To Live)
 * Reduces load on Amazon Bedrock and improves response times for repeated requests
 * 
 * Features:
 * - In-memory storage with configurable TTL
 * - LRU (Least Recently Used) eviction policy
 * - Cache keys based on user preferences and request parameters
 * - Cache statistics and monitoring
 */

// Cache configuration
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes (longer than search due to AI generation cost)
const MAX_CACHE_SIZE = 500; // Maximum number of cached entries

// In-memory cache store
const cache = new Map();

/**
 * Generate cache key from recommendation parameters
 * @param {string} userId - User ID
 * @param {Object} preferences - User preferences
 * @param {string|null} category - Recommendation category
 * @param {number} limit - Number of recommendations
 * @param {Object|null} context - Additional context
 * @returns {string} Cache key
 */
function generateCacheKey(userId, preferences, category, limit, context) {
  // Create a normalized key object
  const keyObject = {
    uid: userId,
    pref: normalizePreferences(preferences),
    cat: category || 'all',
    lim: limit,
    ctx: context ? JSON.stringify(context) : null,
  };
  
  return JSON.stringify(keyObject);
}

/**
 * Normalize preferences for consistent cache keys
 * @param {Object} preferences - User preferences
 * @returns {Object} Normalized preferences
 */
function normalizePreferences(preferences) {
  if (!preferences || typeof preferences !== 'object') {
    return {};
  }
  
  // Sort keys and normalize values for consistent hashing
  const normalized = {};
  const keys = Object.keys(preferences).sort();
  
  for (const key of keys) {
    const value = preferences[key];
    
    // Normalize arrays
    if (Array.isArray(value)) {
      normalized[key] = [...value].sort();
    }
    // Normalize strings (lowercase, trim)
    else if (typeof value === 'string') {
      normalized[key] = value.toLowerCase().trim();
    }
    // Keep other types as-is
    else {
      normalized[key] = value;
    }
  }
  
  return normalized;
}

/**
 * Get cached recommendations
 * @param {string} cacheKey - Cache key
 * @returns {Object|null} Cached recommendations or null if not found/expired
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
 * Set recommendations in cache
 * @param {string} cacheKey - Cache key
 * @param {Object} data - Recommendations to cache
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
 * Invalidate cache entries for a specific user
 * Useful when user preferences change
 * @param {string} userId - User ID
 * @returns {number} Number of entries invalidated
 */
function invalidateUser(userId) {
  const keysToDelete = [];
  
  for (const [key, entry] of cache.entries()) {
    try {
      const keyObject = JSON.parse(key);
      if (keyObject.uid === userId) {
        keysToDelete.push(key);
      }
    } catch (error) {
      // Skip invalid keys
      console.warn('Invalid cache key format:', key);
    }
  }
  
  keysToDelete.forEach(key => cache.delete(key));
  
  return keysToDelete.length;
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
  let totalAge = 0;
  
  for (const entry of cache.values()) {
    if (now > entry.expiresAt) {
      expiredEntries++;
    } else {
      validEntries++;
      totalHits += entry.hitCount;
      totalAge += (now - entry.createdAt);
    }
  }
  
  const avgAge = validEntries > 0 ? totalAge / validEntries : 0;
  const hitRate = validEntries > 0 ? totalHits / validEntries : 0;
  
  return {
    totalEntries: cache.size,
    validEntries,
    expiredEntries,
    totalHits,
    avgAgeMs: Math.round(avgAge),
    avgHitRate: hitRate.toFixed(2),
    maxSize: MAX_CACHE_SIZE,
    defaultTTL: DEFAULT_TTL_MS,
    utilizationPercent: ((cache.size / MAX_CACHE_SIZE) * 100).toFixed(1),
  };
}

/**
 * Remove expired entries from cache
 * Should be called periodically to clean up
 * @returns {number} Number of entries removed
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
  normalizePreferences,
  get,
  set,
  invalidateUser,
  clear,
  getStats,
  cleanup,
  DEFAULT_TTL_MS,
  MAX_CACHE_SIZE,
};
