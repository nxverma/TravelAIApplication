# Search Caching Implementation

## Overview

The search service now includes in-memory caching to improve performance for frequent searches. This reduces load on Amazon Kendra and DynamoDB by caching search results with a configurable TTL (Time To Live).

## Features

- **In-Memory Caching**: Fast, Lambda-local cache using JavaScript Map
- **TTL Support**: Configurable expiration time (default: 5 minutes)
- **LRU Eviction**: Least Recently Used eviction when cache reaches max size
- **Cache Key Generation**: Intelligent key generation based on query parameters
- **Hit Tracking**: Monitors cache hits for performance analysis
- **Configurable**: Can be enabled/disabled via environment variables

## Configuration

### Environment Variables

- `CACHE_ENABLED`: Enable/disable caching (default: `true`)
- `CACHE_TTL_MS`: Cache TTL in milliseconds (default: `300000` = 5 minutes)

### Cache Settings

- **Max Cache Size**: 1000 entries
- **Default TTL**: 5 minutes (300,000 ms)
- **Eviction Strategy**: LRU (Least Recently Used)

## How It Works

### 1. Cache Key Generation

Cache keys are generated from search parameters:
- Query text (normalized to lowercase and trimmed)
- Filters (category, location, region, price range, etc.)
- Sort parameters (sortBy, sortOrder)
- Pagination (pageSize, pageNumber)

Example cache key:
```json
{
  "q": "beach destinations",
  "f": { "category": "destination", "region": "Caribbean" },
  "s": "rating",
  "o": "desc",
  "ps": 10,
  "pn": 1
}
```

### 2. Cache Lookup Flow

```
1. User makes search request
2. Generate cache key from parameters
3. Check if cached result exists and is not expired
4. If cache hit:
   - Return cached results immediately
   - Update access time and hit count
5. If cache miss:
   - Execute Kendra search
   - Enrich results with DynamoDB data
   - Store results in cache
   - Return results
```

### 3. Cache Entry Structure

Each cache entry contains:
```javascript
{
  data: { /* search results */ },
  createdAt: 1234567890,
  expiresAt: 1234867890,
  lastAccessed: 1234567890,
  hitCount: 0
}
```

### 4. LRU Eviction

When the cache reaches max size (1000 entries):
- Find the least recently accessed entry
- Remove it from cache
- Add new entry

## Performance Benefits

### Before Caching
- Kendra query: ~200-500ms
- DynamoDB enrichment: ~50-100ms
- **Total: ~250-600ms**

### After Caching (Cache Hit)
- Cache lookup: ~1-5ms
- **Total: ~1-5ms**
- **Improvement: 50-600x faster**

## API Response

Cached responses include a `cached` field:

```json
{
  "results": [...],
  "totalResults": 42,
  "pageSize": 10,
  "pageNumber": 1,
  "query": "beach destinations",
  "filters": {...},
  "sortBy": "relevance",
  "sortOrder": "desc",
  "cached": true,
  "processingTimeMs": 2
}
```

## Cache Statistics

The cache module provides statistics:

```javascript
const stats = searchCache.getStats();
// Returns:
{
  totalEntries: 150,
  validEntries: 145,
  expiredEntries: 5,
  totalHits: 1234,
  maxSize: 1000,
  defaultTTL: 300000
}
```

## Cache Cleanup

Expired entries are automatically removed on access. For manual cleanup:

```javascript
const removedCount = searchCache.cleanup();
// Removes all expired entries
```

## Testing

### Unit Tests

- `search-cache.test.js`: 24 tests covering all cache functionality
- `search-orchestrator.test.js`: 5 additional tests for cache integration

### Test Coverage

- Cache key generation
- Get/set operations
- TTL expiration
- Hit tracking
- LRU eviction
- Statistics
- Integration with search orchestrator

## Limitations

### Lambda Constraints

- **Cold Starts**: Cache is lost on Lambda cold starts
- **Concurrency**: Each Lambda instance has its own cache
- **Memory**: Limited by Lambda memory allocation

### When to Use

✅ **Good for:**
- Frequent, identical searches
- Popular destinations/queries
- Reducing Kendra costs
- Improving response times

❌ **Not ideal for:**
- Unique, one-time searches
- Real-time data requirements
- Cross-instance cache sharing

## Future Enhancements

Potential improvements:
1. **ElastiCache Integration**: Shared cache across Lambda instances
2. **API Gateway Caching**: CDN-level caching for public endpoints
3. **Intelligent TTL**: Vary TTL based on query popularity
4. **Cache Warming**: Pre-populate cache with popular searches
5. **Cache Metrics**: CloudWatch metrics for hit rate, size, etc.

## Monitoring

### Recommended CloudWatch Metrics

- Cache hit rate
- Average response time (cached vs uncached)
- Cache size
- Eviction rate

### Logging

Cache operations are logged:
```
Cache hit! Returning cached results in 2ms
Cache miss, executing search...
Results cached successfully
```

## Disabling Cache

To disable caching:

```bash
# Set environment variable
CACHE_ENABLED=false

# Or in CDK/CloudFormation
environment: {
  CACHE_ENABLED: 'false'
}
```

## Related Files

- `search-cache.js`: Cache module implementation
- `search-cache.test.js`: Cache unit tests
- `search-orchestrator.js`: Search handler with cache integration
- `search-orchestrator.test.js`: Integration tests
