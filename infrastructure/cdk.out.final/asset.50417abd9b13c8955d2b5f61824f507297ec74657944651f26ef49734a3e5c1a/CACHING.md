# Recommendation Caching

## Overview

The recommendation service implements an in-memory caching layer to reduce Amazon Bedrock API calls and improve response times for AI-generated travel recommendations.

## Features

- **In-Memory Storage**: Fast access using JavaScript Map
- **TTL (Time To Live)**: Configurable expiration (default: 15 minutes)
- **LRU Eviction**: Least Recently Used policy when cache is full
- **Smart Cache Keys**: Based on user ID, preferences, category, and context
- **Cache Statistics**: Monitoring and observability support

## Configuration

### Cache Parameters

```javascript
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_CACHE_SIZE = 500; // Maximum entries
```

### Why 15 Minutes?

The TTL is longer than search cache (5 minutes) because:
- AI generation is more expensive (Bedrock API costs)
- Recommendations are less time-sensitive than search results
- User preferences don't change frequently

## Cache Key Generation

Cache keys are generated from:
1. **User ID**: Ensures user-specific caching
2. **Preferences**: Budget, interests, travel style
3. **Category**: destination, hotel, activity, or null
4. **Limit**: Number of recommendations requested
5. **Context**: Additional context provided

### Normalization

Preferences are normalized for consistent cache keys:
- Strings: Lowercase and trimmed
- Arrays: Sorted alphabetically
- Objects: Keys sorted alphabetically

Example:
```javascript
// These generate the same cache key:
{ interests: ['beach', 'culture'], budget: 'MEDIUM' }
{ budget: 'medium', interests: ['culture', 'beach'] }
```

## Usage

### Automatic Caching

Caching is automatic for GET requests:

```javascript
// First request - cache miss, calls Bedrock
GET /recommendations?limit=5&category=destination

// Second request - cache hit, returns cached data
GET /recommendations?limit=5&category=destination
```

### Cache Bypass

Force refresh with the `refresh` parameter:

```javascript
// Bypasses cache and generates fresh recommendations
GET /recommendations?limit=5&refresh=true
```

POST requests always bypass cache:

```javascript
// Always generates fresh recommendations
POST /recommendations/generate
{
  "limit": 5,
  "preferences": { "budget": "luxury" }
}
```

## Response Format

Cached responses include metadata:

```json
{
  "success": true,
  "data": {
    "recommendations": [...],
    "userId": "user-123",
    "preferences": {...},
    "processingTimeMs": 5,
    "cached": true,
    "cachedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

Fresh responses:

```json
{
  "success": true,
  "data": {
    "recommendations": [...],
    "userId": "user-123",
    "preferences": {...},
    "processingTimeMs": 1250,
    "cached": false
  }
}
```

## Cache Management

### Invalidation

Invalidate all cache entries for a user:

```javascript
const recommendationCache = require('./recommendation-cache');

// When user preferences change
recommendationCache.invalidateUser(userId);
```

### Statistics

Monitor cache performance:

```javascript
const stats = recommendationCache.getStats();

console.log(stats);
// {
//   totalEntries: 150,
//   validEntries: 145,
//   expiredEntries: 5,
//   totalHits: 450,
//   avgAgeMs: 300000,
//   avgHitRate: "3.10",
//   maxSize: 500,
//   defaultTTL: 900000,
//   utilizationPercent: "30.0"
// }
```

### Cleanup

Remove expired entries:

```javascript
// Manually trigger cleanup
const removed = recommendationCache.cleanup();
console.log(`Removed ${removed} expired entries`);
```

## Performance Impact

### Before Caching

- Average response time: 1200-1500ms
- Bedrock API calls: Every request
- Cost: $0.003 per request (Claude 3 Sonnet)

### After Caching

- Cache hit response time: 5-10ms (99% faster)
- Cache miss response time: 1200-1500ms (unchanged)
- Expected cache hit rate: 60-70%
- Cost savings: ~60-70% reduction in Bedrock costs

### Example Calculation

For 1000 requests/day with 65% cache hit rate:
- Cached requests: 650 (5ms each)
- Fresh requests: 350 (1250ms each)
- Average response time: ~440ms (vs 1250ms without cache)
- Bedrock API calls: 350 (vs 1000 without cache)
- Daily cost: $1.05 (vs $3.00 without cache)

## Monitoring

### CloudWatch Metrics

Track these metrics in production:

1. **Cache Hit Rate**: `cachedRequests / totalRequests`
2. **Average Response Time**: Separate for cached vs fresh
3. **Cache Size**: Monitor utilization
4. **Eviction Rate**: Track LRU evictions

### Logging

Cache operations are logged:

```
Checking cache...
Cache hit! Returning cached recommendations
```

```
Cache miss. Generating new recommendations...
Recommendations cached successfully
```

## Best Practices

### When to Use Cache

✅ **Good for caching:**
- General recommendations
- Category-specific recommendations
- Repeated requests with same parameters

❌ **Don't cache:**
- Real-time personalized recommendations
- Context-specific queries
- Time-sensitive recommendations

### Cache Invalidation

Invalidate cache when:
- User updates preferences
- User completes a booking
- User provides feedback on recommendations

### Tuning

Adjust TTL based on:
- User behavior patterns
- Recommendation freshness requirements
- Bedrock API costs
- Memory constraints

## Testing

Run cache tests:

```bash
npm test -- recommendation-cache.test.js
```

Run integration tests:

```bash
npm test -- recommendation-engine.test.js
```

## Limitations

1. **In-Memory Only**: Cache is lost on Lambda cold starts
2. **Single Instance**: No shared cache across Lambda instances
3. **Memory Constraints**: Limited by Lambda memory allocation
4. **No Persistence**: Cache doesn't survive deployments

## Future Enhancements

Potential improvements:

1. **Redis/ElastiCache**: Shared cache across instances
2. **Distributed Cache**: Multi-region support
3. **Intelligent TTL**: Adjust based on recommendation quality
4. **Partial Cache**: Cache user profiles separately
5. **Cache Warming**: Pre-populate cache for popular queries

## Troubleshooting

### High Cache Miss Rate

Possible causes:
- TTL too short
- High variation in user preferences
- Frequent cold starts

Solution: Increase TTL or implement distributed cache

### Memory Issues

Symptoms:
- Lambda out of memory errors
- Slow performance

Solution: Reduce MAX_CACHE_SIZE or increase Lambda memory

### Stale Recommendations

Symptoms:
- Users see outdated recommendations
- Recommendations don't reflect recent changes

Solution: Reduce TTL or implement cache invalidation

## Related Documentation

- [Recommendation Engine](./README.md)
- [Search Caching](../search/CACHING.md)
- [AWS Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
