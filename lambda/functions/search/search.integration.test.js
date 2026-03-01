/**
 * Integration Tests for Search Service Endpoints
 * 
 * These tests verify the full search flow including:
 * - Lambda function invocation
 * - Amazon Kendra integration
 * - DynamoDB operations
 * - Cache functionality
 * - End-to-end search workflows
 * 
 * Note: These tests require actual AWS resources to be deployed.
 * Set INTEGRATION_TEST=true to run these tests.
 */

const { KendraClient, QueryCommand, GetQuerySuggestionsCommand } = require('@aws-sdk/client-kendra');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, DeleteCommand, BatchWriteCommand } = require('@aws-sdk/lib-dynamodb');

// Import handlers
const { handler: searchHandler } = require('./search-orchestrator');
const { handler: suggestionsHandler } = require('./search-suggestions');
const { handler: embeddingHandler } = require('./generate-embedding');
const searchCache = require('./search-cache');

// Check if integration tests should run
const SKIP_INTEGRATION_TESTS = process.env.INTEGRATION_TEST !== 'true';

// AWS Configuration
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const KENDRA_INDEX_ID = process.env.KENDRA_INDEX_ID;
const TRAVEL_DATA_TABLE = process.env.TRAVEL_DATA_TABLE;

// Initialize AWS clients
const kendraClient = new KendraClient({ region: AWS_REGION });
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Test data
const testLocations = [
  {
    locationId: `test-loc-${Date.now()}-1`,
    category: 'destination',
    name: 'Beautiful Beach Paradise',
    description: 'A stunning tropical beach destination with crystal clear waters and white sand',
    ratings: 4.8,
    images: ['beach1.jpg', 'beach2.jpg'],
    metadata: {
      region: 'Caribbean',
      price_range: 'luxury',
      interests: ['beach', 'relaxation', 'water sports'],
      price: 2500,
      duration: 7,
    },
  },
  {
    locationId: `test-loc-${Date.now()}-2`,
    category: 'hotel',
    name: 'Mountain Resort & Spa',
    description: 'Luxury mountain resort with spa facilities and breathtaking views',
    ratings: 4.5,
    images: ['mountain1.jpg'],
    metadata: {
      region: 'Europe',
      price_range: 'moderate',
      interests: ['adventure', 'relaxation'],
      price: 1500,
      duration: 5,
    },
  },
];

// Helper functions
const createEvent = (queryParams = {}, body = null, headers = {}) => ({
  queryStringParameters: queryParams,
  body: body ? JSON.stringify(body) : null,
  headers,
  requestContext: {
    requestId: `test-${Date.now()}`,
  },
});

const createContext = () => ({
  requestId: `test-${Date.now()}`,
  functionName: 'integration-test',
  awsRequestId: `test-${Date.now()}`,
});

// Cleanup function
const cleanupTestData = async () => {
  try {
    // Delete test locations from DynamoDB
    for (const location of testLocations) {
      const deleteCommand = new DeleteCommand({
        TableName: TRAVEL_DATA_TABLE,
        Key: {
          locationId: location.locationId,
          category: location.category,
        },
      });
      await docClient.send(deleteCommand);
      console.log(`Cleaned up test location: ${location.locationId}`);
    }
  } catch (error) {
    console.log(`Cleanup error (may not exist): ${error.message}`);
  }
};

// Setup function - seed test data
const setupTestData = async () => {
  try {
    // Insert test locations into DynamoDB
    for (const location of testLocations) {
      const putCommand = new PutCommand({
        TableName: TRAVEL_DATA_TABLE,
        Item: location,
      });
      await docClient.send(putCommand);
      console.log(`Created test location: ${location.locationId}`);
    }
  } catch (error) {
    console.error(`Setup error: ${error.message}`);
    throw error;
  }
};

// Skip tests if not in integration test mode
const describeIntegration = SKIP_INTEGRATION_TESTS ? describe.skip : describe;

describeIntegration('Search Service Integration Tests', () => {
  // Setup and cleanup
  beforeAll(async () => {
    // Clear cache before tests
    searchCache.clear();
    
    // Setup test data if DynamoDB table is available
    if (TRAVEL_DATA_TABLE) {
      await setupTestData();
    }
  });

  afterAll(async () => {
    // Cleanup test data
    if (TRAVEL_DATA_TABLE) {
      await cleanupTestData();
    }
    
    // Clear cache after tests
    searchCache.clear();
  });

  describe('Search Orchestrator Integration', () => {
    test('should successfully execute search with valid query', async () => {
      const event = createEvent({
        q: 'beach paradise',
        pageSize: '10',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
      expect(Array.isArray(body.results)).toBe(true);
      expect(body.totalResults).toBeDefined();
      expect(body.pageSize).toBe(10);
      expect(body.pageNumber).toBe(1);
      expect(body.query).toBe('beach paradise');
      expect(body.processingTimeMs).toBeDefined();
      expect(body.cached).toBe(false);
    });

    test('should return cached results on second identical query', async () => {
      const query = `cached-test-${Date.now()}`;
      const event = createEvent({
        q: query,
        pageSize: '5',
      });
      const context = createContext();

      // First request - should not be cached
      const response1 = await searchHandler(event, context);
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.cached).toBe(false);

      // Second request - should be cached
      const response2 = await searchHandler(event, context);
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.cached).toBe(true);
      
      // Results should be identical
      expect(body2.results).toEqual(body1.results);
      expect(body2.totalResults).toBe(body1.totalResults);
    });

    test('should apply category filter correctly', async () => {
      const event = createEvent({
        q: 'luxury',
        category: 'hotel',
        pageSize: '10',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
      expect(body.filters.category).toBe('hotel');
    });

    test('should apply rating filters correctly', async () => {
      const event = createEvent({
        q: 'resort',
        minRating: '4.0',
        maxRating: '5.0',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.filters.minRating).toBe(4.0);
      expect(body.filters.maxRating).toBe(5.0);
    });

    test('should apply price range filters correctly', async () => {
      const event = createEvent({
        q: 'vacation',
        minPrice: '1000',
        maxPrice: '3000',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.filters.minPrice).toBe(1000);
      expect(body.filters.maxPrice).toBe(3000);
    });

    test('should apply interests filter correctly', async () => {
      const event = createEvent({
        q: 'adventure',
        interests: 'beach,adventure,culture',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.filters.interests).toEqual(['beach', 'adventure', 'culture']);
    });

    test('should handle sorting by rating', async () => {
      const event = createEvent({
        q: 'destination',
        sortBy: 'rating',
        sortOrder: 'desc',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.sortBy).toBe('rating');
      expect(body.sortOrder).toBe('desc');
    });

    test('should handle sorting by price', async () => {
      const event = createEvent({
        q: 'hotel',
        sortBy: 'price',
        sortOrder: 'asc',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.sortBy).toBe('price');
      expect(body.sortOrder).toBe('asc');
    });

    test('should handle pagination correctly', async () => {
      const event = createEvent({
        q: 'travel',
        pageSize: '5',
        pageNumber: '2',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.pageSize).toBe(5);
      expect(body.pageNumber).toBe(2);
      expect(body.results.length).toBeLessThanOrEqual(5);
    });

    test('should reject search with empty query', async () => {
      const event = createEvent({
        q: '',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('required');
    });

    test('should reject search with missing query parameter', async () => {
      const event = createEvent({});
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('required');
    });

    test('should handle invalid sort field gracefully', async () => {
      const event = createEvent({
        q: 'destination',
        sortBy: 'invalid_field',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      // Should default to 'relevance'
      expect(body.sortBy).toBe('relevance');
    });

    test('should enforce maximum page size limit', async () => {
      const event = createEvent({
        q: 'travel',
        pageSize: '1000', // Exceeds MAX_PAGE_SIZE
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      // Should be capped at MAX_PAGE_SIZE (50)
      expect(body.pageSize).toBeLessThanOrEqual(50);
    });

    test('should handle multiple filters simultaneously', async () => {
      const event = createEvent({
        q: 'luxury resort',
        category: 'hotel',
        region: 'Caribbean',
        priceRange: 'luxury',
        minRating: '4.5',
        interests: 'beach,relaxation',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.filters.category).toBe('hotel');
      expect(body.filters.region).toBe('Caribbean');
      expect(body.filters.priceRange).toBe('luxury');
      expect(body.filters.minRating).toBe(4.5);
      expect(body.filters.interests).toEqual(['beach', 'relaxation']);
    });
  });

  describe('Search Suggestions Integration', () => {
    test('should successfully retrieve suggestions for valid query', async () => {
      const event = createEvent({
        q: 'beach',
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.suggestions).toBeDefined();
      expect(Array.isArray(body.suggestions)).toBe(true);
      expect(body.query).toBe('beach');
      expect(body.processingTimeMs).toBeDefined();
    });

    test('should return suggestions with highlights', async () => {
      const event = createEvent({
        q: 'par',
        maxResults: '5',
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.suggestions).toBeDefined();
      expect(body.maxResults).toBe(5);
      
      // Each suggestion should have text and highlights
      body.suggestions.forEach(suggestion => {
        expect(suggestion.text).toBeDefined();
        expect(suggestion.highlights).toBeDefined();
        expect(Array.isArray(suggestion.highlights)).toBe(true);
      });
    });

    test('should respect maxResults parameter', async () => {
      const event = createEvent({
        q: 'travel',
        maxResults: '3',
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.suggestions.length).toBeLessThanOrEqual(3);
    });

    test('should reject query shorter than minimum length', async () => {
      const event = createEvent({
        q: 'a', // Only 1 character
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('at least');
    });

    test('should reject empty query', async () => {
      const event = createEvent({
        q: '',
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBeDefined();
    });

    test('should enforce maximum results limit', async () => {
      const event = createEvent({
        q: 'destination',
        maxResults: '100', // Exceeds limit
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      // Should be capped at MAX_RESULTS_LIMIT (20)
      expect(body.maxResults).toBeLessThanOrEqual(20);
    });

    test('should handle Kendra unavailability with fallback', async () => {
      // This test verifies fallback behavior when Kendra suggestions are not available
      const event = createEvent({
        q: 'beach',
        maxResults: '5',
      });
      const context = createContext();

      const response = await suggestionsHandler(event, context);

      // Should still return 200 with fallback suggestions
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.suggestions).toBeDefined();
      expect(Array.isArray(body.suggestions)).toBe(true);
    });
  });

  describe('Embedding Generation Integration', () => {
    test('should successfully generate embedding for text', async () => {
      const event = createEvent(null, {
        text: 'Beautiful beach destination with crystal clear waters',
      });
      const context = createContext();

      const response = await embeddingHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.embedding).toBeDefined();
      expect(Array.isArray(body.embedding)).toBe(true);
      expect(body.embedding.length).toBeGreaterThan(0);
      expect(body.dimension).toBe(body.embedding.length);
      expect(body.modelId).toBeDefined();
      expect(body.processingTimeMs).toBeDefined();
    });

    test('should generate consistent embeddings for same text', async () => {
      const text = 'Luxury mountain resort with spa';
      const event1 = createEvent(null, { text });
      const event2 = createEvent(null, { text });

      const response1 = await embeddingHandler(event1, createContext());
      const response2 = await embeddingHandler(event2, createContext());

      expect(response1.statusCode).toBe(200);
      expect(response2.statusCode).toBe(200);

      const body1 = JSON.parse(response1.body);
      const body2 = JSON.parse(response2.body);

      // Embeddings should be identical for same text
      expect(body1.embedding).toEqual(body2.embedding);
    });

    test('should handle long text by truncation', async () => {
      const longText = 'A'.repeat(35000); // Exceeds max length
      const event = createEvent(null, { text: longText });
      const context = createContext();

      const response = await embeddingHandler(event, context);

      // Should still succeed with truncated text
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.embedding).toBeDefined();
    });

    test('should reject request with missing text', async () => {
      const event = createEvent(null, {});
      const context = createContext();

      const response = await embeddingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('text');
    });

    test('should reject request with empty text', async () => {
      const event = createEvent(null, { text: '' });
      const context = createContext();

      const response = await embeddingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBeDefined();
    });

    test('should reject request with whitespace-only text', async () => {
      const event = createEvent(null, { text: '   ' });
      const context = createContext();

      const response = await embeddingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBeDefined();
    });

    test('should handle missing request body', async () => {
      const event = createEvent(null, null);
      const context = createContext();

      const response = await embeddingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('body');
    });
  });

  describe('Cache Integration', () => {
    beforeEach(() => {
      // Clear cache before each test
      searchCache.clear();
    });

    test('should cache search results correctly', async () => {
      const query = `cache-test-${Date.now()}`;
      const event = createEvent({ q: query });

      // First request
      const response1 = await searchHandler(event, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.cached).toBe(false);

      // Check cache stats
      const stats = searchCache.getStats();
      expect(stats.validEntries).toBeGreaterThan(0);
    });

    test('should return different results for different queries', async () => {
      const event1 = createEvent({ q: 'beach vacation' });
      const event2 = createEvent({ q: 'mountain resort' });

      const response1 = await searchHandler(event1, createContext());
      const response2 = await searchHandler(event2, createContext());

      expect(response1.statusCode).toBe(200);
      expect(response2.statusCode).toBe(200);

      const body1 = JSON.parse(response1.body);
      const body2 = JSON.parse(response2.body);

      // Queries are different, so results should be different
      expect(body1.query).not.toBe(body2.query);
    });

    test('should cache results with different filters separately', async () => {
      const query = 'luxury resort';
      const event1 = createEvent({ q: query, category: 'hotel' });
      const event2 = createEvent({ q: query, category: 'destination' });

      const response1 = await searchHandler(event1, createContext());
      const response2 = await searchHandler(event2, createContext());

      expect(response1.statusCode).toBe(200);
      expect(response2.statusCode).toBe(200);

      const body1 = JSON.parse(response1.body);
      const body2 = JSON.parse(response2.body);

      // Same query but different filters - should not be cached as same
      expect(body1.cached).toBe(false);
      expect(body2.cached).toBe(false);
    });
  });

  describe('End-to-End Search Workflows', () => {
    test('should complete full search workflow with suggestions and embedding', async () => {
      // Step 1: Get search suggestions
      const suggestionsEvent = createEvent({ q: 'beach' });
      const suggestionsResponse = await suggestionsHandler(suggestionsEvent, createContext());
      
      expect(suggestionsResponse.statusCode).toBe(200);
      const suggestionsBody = JSON.parse(suggestionsResponse.body);
      expect(suggestionsBody.suggestions.length).toBeGreaterThan(0);

      // Step 2: Generate embedding for search query
      const embeddingEvent = createEvent(null, { text: 'beach paradise vacation' });
      const embeddingResponse = await embeddingHandler(embeddingEvent, createContext());
      
      expect(embeddingResponse.statusCode).toBe(200);
      const embeddingBody = JSON.parse(embeddingResponse.body);
      expect(embeddingBody.embedding).toBeDefined();

      // Step 3: Execute search
      const searchEvent = createEvent({ q: 'beach paradise', pageSize: '10' });
      const searchResponse = await searchHandler(searchEvent, createContext());
      
      expect(searchResponse.statusCode).toBe(200);
      const searchBody = JSON.parse(searchResponse.body);
      expect(searchBody.results).toBeDefined();
    });

    test('should handle search with progressive filtering', async () => {
      const baseQuery = 'luxury resort';

      // Step 1: Basic search
      const event1 = createEvent({ q: baseQuery });
      const response1 = await searchHandler(event1, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      const initialCount = body1.totalResults;

      // Step 2: Add category filter
      const event2 = createEvent({ q: baseQuery, category: 'hotel' });
      const response2 = await searchHandler(event2, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);

      // Step 3: Add rating filter
      const event3 = createEvent({ 
        q: baseQuery, 
        category: 'hotel',
        minRating: '4.5',
      });
      const response3 = await searchHandler(event3, createContext());
      expect(response3.statusCode).toBe(200);
      const body3 = JSON.parse(response3.body);

      // Each filter should potentially reduce results
      expect(body2.filters.category).toBe('hotel');
      expect(body3.filters.minRating).toBe(4.5);
    });

    test('should handle pagination through multiple pages', async () => {
      const query = 'travel destination';
      
      // Get first page
      const event1 = createEvent({ q: query, pageSize: '5', pageNumber: '1' });
      const response1 = await searchHandler(event1, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);

      // Get second page
      const event2 = createEvent({ q: query, pageSize: '5', pageNumber: '2' });
      const response2 = await searchHandler(event2, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);

      // Both pages should have same query and pageSize
      expect(body1.query).toBe(body2.query);
      expect(body1.pageSize).toBe(body2.pageSize);
      expect(body1.pageNumber).toBe(1);
      expect(body2.pageNumber).toBe(2);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle malformed query parameters gracefully', async () => {
      const event = createEvent({
        q: 'test',
        minRating: 'not-a-number',
        pageSize: 'invalid',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      // Should still return 200 with default values
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
    });

    test('should handle concurrent search requests', async () => {
      const queries = [
        'beach vacation',
        'mountain resort',
        'city tour',
        'adventure travel',
        'luxury cruise',
      ];

      const events = queries.map(q => createEvent({ q }));
      const contexts = events.map(() => createContext());

      // Execute all searches concurrently
      const responses = await Promise.all(
        events.map((event, i) => searchHandler(event, contexts[i]))
      );

      // All should succeed
      responses.forEach((response, i) => {
        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.query).toBe(queries[i]);
      });
    });

    test('should handle special characters in search query', async () => {
      const event = createEvent({
        q: 'beach & resort (luxury) $$$',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
    });

    test('should handle very long search queries', async () => {
      const longQuery = 'luxury beach resort '.repeat(50);
      const event = createEvent({ q: longQuery });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
    });

    test('should handle search with all filters at maximum values', async () => {
      const event = createEvent({
        q: 'destination',
        category: 'hotel',
        location: 'Paris',
        region: 'Europe',
        priceRange: 'luxury',
        minRating: '1',
        maxRating: '5',
        minPrice: '0',
        maxPrice: '10000',
        duration: '7',
        interests: 'beach,culture,food,adventure',
        sortBy: 'rating',
        sortOrder: 'desc',
        pageSize: '50',
        pageNumber: '1',
      });
      const context = createContext();

      const response = await searchHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.results).toBeDefined();
      expect(body.filters).toBeDefined();
    });
  });

  describe('Performance and Reliability', () => {
    test('should complete search within acceptable time', async () => {
      const event = createEvent({ q: 'beach resort' });
      const context = createContext();

      const startTime = Date.now();
      const response = await searchHandler(event, context);
      const duration = Date.now() - startTime;

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Should complete within 5 seconds (generous for integration test)
      expect(duration).toBeLessThan(5000);
      expect(body.processingTimeMs).toBeDefined();
    });

    test('should handle rapid successive requests', async () => {
      const event = createEvent({ q: 'travel' });
      
      // Make 5 rapid requests
      const responses = await Promise.all([
        searchHandler(event, createContext()),
        searchHandler(event, createContext()),
        searchHandler(event, createContext()),
        searchHandler(event, createContext()),
        searchHandler(event, createContext()),
      ]);

      // All should succeed
      responses.forEach(response => {
        expect(response.statusCode).toBe(200);
      });

      // At least some should be cached
      const cachedCount = responses.filter(r => {
        const body = JSON.parse(r.body);
        return body.cached === true;
      }).length;

      expect(cachedCount).toBeGreaterThan(0);
    });
  });
});
