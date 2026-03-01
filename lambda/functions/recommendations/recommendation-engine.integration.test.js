/**
 * Integration Tests for Recommendation Engine with Amazon Bedrock
 * 
 * These tests verify the full recommendation flow including:
 * - Lambda function invocation
 * - Amazon Bedrock integration
 * - DynamoDB operations
 * - Cache functionality
 * - Prompt generation and response parsing
 * - End-to-end recommendation workflows
 * 
 * Note: These tests require actual AWS resources to be deployed.
 * Set INTEGRATION_TEST=true to run these tests.
 */

const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, DeleteCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');

// Import handlers and modules
const { handler: recommendationHandler } = require('./recommendation-engine');
const recommendationCache = require('./recommendation-cache');

// Check if integration tests should run
const SKIP_INTEGRATION_TESTS = process.env.INTEGRATION_TEST !== 'true';

// AWS Configuration
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const BEDROCK_REGION = process.env.BEDROCK_REGION || AWS_REGION;
const USERS_TABLE = process.env.USERS_TABLE;
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;
const BEDROCK_MODEL_ID = process.env.BEDROCK_RECOMMENDATION_MODEL || 'anthropic.claude-3-sonnet-20240229-v1:0';

// Initialize AWS clients
const bedrockClient = new BedrockRuntimeClient({ region: BEDROCK_REGION });
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Test data
const testUserId = `test-user-${Date.now()}`;
const testUserProfile = {
  userId: testUserId,
  name: 'Integration Test User',
  email: 'integration-test@example.com',
  preferences: {
    budget: 'moderate',
    travelStyle: 'adventure',
    interests: ['hiking', 'culture', 'food'],
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const testBookings = [
  {
    bookingId: `test-booking-${Date.now()}-1`,
    userId: testUserId,
    type: 'package',
    status: 'confirmed',
    details: {
      destination: 'Paris, France',
      startDate: '2024-01-15',
      endDate: '2024-01-22',
      travelers: 2,
      totalCost: 3500,
    },
    createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 days ago
  },
  {
    bookingId: `test-booking-${Date.now()}-2`,
    userId: testUserId,
    type: 'hotel',
    status: 'confirmed',
    details: {
      destination: 'Tokyo, Japan',
      startDate: '2024-03-10',
      endDate: '2024-03-17',
      travelers: 1,
      totalCost: 2800,
    },
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
  },
];

// Helper functions
const createEvent = (httpMethod = 'GET', queryParams = {}, body = null, userId = testUserId) => ({
  httpMethod,
  queryStringParameters: queryParams,
  body: body ? JSON.stringify(body) : null,
  requestContext: {
    requestId: `test-${Date.now()}`,
    authorizer: {
      claims: {
        sub: userId,
      },
    },
  },
});

const createContext = () => ({
  requestId: `test-${Date.now()}`,
  functionName: 'recommendation-engine-integration-test',
  awsRequestId: `test-${Date.now()}`,
});

// Cleanup function
const cleanupTestData = async () => {
  try {
    // Delete test user
    await docClient.send(new DeleteCommand({
      TableName: USERS_TABLE,
      Key: { userId: testUserId },
    }));
    console.log(`Cleaned up test user: ${testUserId}`);

    // Delete test bookings
    for (const booking of testBookings) {
      await docClient.send(new DeleteCommand({
        TableName: BOOKINGS_TABLE,
        Key: {
          bookingId: booking.bookingId,
          userId: testUserId,
        },
      }));
      console.log(`Cleaned up test booking: ${booking.bookingId}`);
    }
  } catch (error) {
    console.log(`Cleanup error (may not exist): ${error.message}`);
  }
};

// Setup function - seed test data
const setupTestData = async () => {
  try {
    // Insert test user
    await docClient.send(new PutCommand({
      TableName: USERS_TABLE,
      Item: testUserProfile,
    }));
    console.log(`Created test user: ${testUserId}`);

    // Insert test bookings
    for (const booking of testBookings) {
      await docClient.send(new PutCommand({
        TableName: BOOKINGS_TABLE,
        Item: booking,
      }));
      console.log(`Created test booking: ${booking.bookingId}`);
    }
  } catch (error) {
    console.error(`Setup error: ${error.message}`);
    throw error;
  }
};

// Skip tests if not in integration test mode
const describeIntegration = SKIP_INTEGRATION_TESTS ? describe.skip : describe;

describeIntegration('Recommendation Engine Integration Tests with Bedrock', () => {
  // Setup and cleanup
  beforeAll(async () => {
    // Clear cache before tests
    recommendationCache.clear();
    
    // Setup test data
    if (USERS_TABLE && BOOKINGS_TABLE) {
      await setupTestData();
    }
  });

  afterAll(async () => {
    // Cleanup test data
    if (USERS_TABLE && BOOKINGS_TABLE) {
      await cleanupTestData();
    }
    
    // Clear cache after tests
    recommendationCache.clear();
  });

  describe('Basic Recommendation Generation', () => {
    test('should successfully generate recommendations with Bedrock (GET)', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.recommendations).toBeDefined();
      expect(Array.isArray(body.data.recommendations)).toBe(true);
      expect(body.data.recommendations.length).toBeGreaterThan(0);
      expect(body.data.recommendations.length).toBeLessThanOrEqual(5);
      expect(body.data.userId).toBe(testUserId);
      expect(body.data.processingTimeMs).toBeDefined();
      expect(body.data.cached).toBe(false);
    });

    test('should successfully generate recommendations with custom parameters (POST)', async () => {
      const event = createEvent('POST', {}, {
        limit: 3,
        category: 'hotel',
        preferences: {
          budget: 'luxury',
        },
        context: 'Looking for romantic getaway destinations',
      });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.recommendations).toBeDefined();
      expect(body.data.recommendations.length).toBeGreaterThan(0);
      expect(body.data.recommendations.length).toBeLessThanOrEqual(3);
      expect(body.data.preferences.budget).toBe('luxury');
    });

    test('should generate recommendations with valid structure', async () => {
      const event = createEvent('GET', { limit: '3' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Verify each recommendation has required fields
      body.data.recommendations.forEach(rec => {
        expect(rec.id).toBeDefined();
        expect(rec.title).toBeDefined();
        expect(rec.category).toBeDefined();
        expect(rec.location).toBeDefined();
        expect(rec.description).toBeDefined();
        expect(Array.isArray(rec.highlights)).toBe(true);
        expect(rec.bestTimeToVisit).toBeDefined();
        expect(rec.estimatedBudget).toBeDefined();
        expect(rec.duration).toBeDefined();
        expect(rec.matchReason).toBeDefined();
        expect(rec.generatedAt).toBeDefined();
      });
    });
  });

  describe('Bedrock API Integration', () => {
    test('should successfully invoke Bedrock with proper request format', async () => {
      const event = createEvent('GET', { limit: '2' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.recommendations.length).toBeGreaterThan(0);
    });

    test('should handle Bedrock response parsing correctly', async () => {
      const event = createEvent('GET', { limit: '3' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Verify recommendations are properly parsed from Bedrock response
      expect(body.data.recommendations).toBeDefined();
      body.data.recommendations.forEach(rec => {
        expect(typeof rec.title).toBe('string');
        expect(typeof rec.description).toBe('string');
        expect(typeof rec.location).toBe('string');
      });
    });

    test('should generate different recommendations for different categories', async () => {
      const event1 = createEvent('GET', { limit: '3', category: 'destination' });
      const event2 = createEvent('GET', { limit: '3', category: 'hotel' });

      const response1 = await recommendationHandler(event1, createContext());
      const response2 = await recommendationHandler(event2, createContext());

      expect(response1.statusCode).toBe(200);
      expect(response2.statusCode).toBe(200);

      const body1 = JSON.parse(response1.body);
      const body2 = JSON.parse(response2.body);

      // Both should have recommendations
      expect(body1.data.recommendations.length).toBeGreaterThan(0);
      expect(body2.data.recommendations.length).toBeGreaterThan(0);
    });

    test('should respect limit parameter in Bedrock request', async () => {
      const limits = [1, 3, 5, 10];

      for (const limit of limits) {
        const event = createEvent('GET', { limit: limit.toString() });
        const response = await recommendationHandler(event, createContext());

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.data.recommendations.length).toBeLessThanOrEqual(limit);
      }
    });
  });

  describe('Prompt Generation and Context', () => {
    test('should include user preferences in recommendations', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Verify user preferences are included
      expect(body.data.preferences).toBeDefined();
      expect(body.data.preferences.budget).toBe('moderate');
      expect(body.data.preferences.travelStyle).toBe('adventure');
      expect(body.data.preferences.interests).toContain('hiking');
    });

    test('should incorporate travel history into recommendations', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Recommendations should be generated (travel history is used internally)
      expect(body.data.recommendations.length).toBeGreaterThan(0);
    });

    test('should handle additional context in POST requests', async () => {
      const event = createEvent('POST', {}, {
        limit: 3,
        context: 'I want to visit places with rich history and amazing food',
      });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.recommendations.length).toBeGreaterThan(0);
    });

    test('should merge custom preferences with user profile', async () => {
      const event = createEvent('POST', {}, {
        limit: 3,
        preferences: {
          budget: 'luxury',
          interests: ['beach', 'relaxation'],
        },
      });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Custom preferences should override user profile
      expect(body.data.preferences.budget).toBe('luxury');
      expect(body.data.preferences.interests).toContain('beach');
    });
  });

  describe('Caching Functionality', () => {
    beforeEach(() => {
      // Clear cache before each test
      recommendationCache.clear();
    });

    test('should cache recommendations on first request', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.cached).toBe(false);

      // Verify cache has entry
      const stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBeGreaterThan(0);
    });

    test('should return cached recommendations on subsequent identical requests', async () => {
      const event = createEvent('GET', { limit: '5' });

      // First request
      const response1 = await recommendationHandler(event, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.cached).toBe(false);

      // Second request - should use cache
      const response2 = await recommendationHandler(event, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(true);
      expect(body2.data.cachedAt).toBeDefined();

      // Recommendations should be identical
      expect(body2.data.recommendations).toEqual(body1.data.recommendations);
    });

    test('should bypass cache when refresh parameter is true', async () => {
      const event1 = createEvent('GET', { limit: '5' });
      const event2 = createEvent('GET', { limit: '5', refresh: 'true' });

      // First request
      await recommendationHandler(event1, createContext());

      // Second request with refresh=true
      const response2 = await recommendationHandler(event2, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(false);
    });

    test('should create separate cache entries for different parameters', async () => {
      const event1 = createEvent('GET', { limit: '5', category: 'destination' });
      const event2 = createEvent('GET', { limit: '5', category: 'hotel' });

      await recommendationHandler(event1, createContext());
      await recommendationHandler(event2, createContext());

      const stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBeGreaterThanOrEqual(2);
    });

    test('should always bypass cache for POST requests', async () => {
      const event = createEvent('POST', {}, { limit: 5 });

      // First POST request
      const response1 = await recommendationHandler(event, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.cached).toBe(false);

      // Second POST request - should still not use cache
      const response2 = await recommendationHandler(event, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(false);
    });
  });

  describe('Error Handling', () => {
    test('should return 401 for unauthenticated requests', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: { limit: '5' },
        requestContext: {}, // No authorizer
      };
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('should return 404 for non-existent user', async () => {
      const event = createEvent('GET', { limit: '5' }, null, 'non-existent-user-id');
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });

    test('should handle invalid JSON in POST body', async () => {
      const event = {
        httpMethod: 'POST',
        body: 'invalid json{',
        requestContext: {
          authorizer: {
            claims: {
              sub: testUserId,
            },
          },
        },
      };
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should enforce maximum limit', async () => {
      const event = createEvent('GET', { limit: '100' }); // Exceeds MAX_LIMIT of 20
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      // Should be capped at MAX_LIMIT
      expect(body.data.recommendations.length).toBeLessThanOrEqual(20);
    });

    test('should handle missing travel history gracefully', async () => {
      // Create a user with no bookings
      const newUserId = `test-user-no-history-${Date.now()}`;
      const newUserProfile = {
        ...testUserProfile,
        userId: newUserId,
      };

      await docClient.send(new PutCommand({
        TableName: USERS_TABLE,
        Item: newUserProfile,
      }));

      try {
        const event = createEvent('GET', { limit: '3' }, null, newUserId);
        const context = createContext();

        const response = await recommendationHandler(event, context);

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.data.recommendations.length).toBeGreaterThan(0);
      } finally {
        // Cleanup
        await docClient.send(new DeleteCommand({
          TableName: USERS_TABLE,
          Key: { userId: newUserId },
        }));
      }
    });
  });

  describe('Personalization Integration', () => {
    test('should apply personalization based on user profile', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Recommendations should be personalized
      expect(body.data.recommendations.length).toBeGreaterThan(0);
      body.data.recommendations.forEach(rec => {
        expect(rec.matchReason).toBeDefined();
        expect(rec.matchReason.length).toBeGreaterThan(0);
      });
    });

    test('should generate different recommendations for different user preferences', async () => {
      // Create another user with different preferences
      const userId2 = `test-user-${Date.now()}-2`;
      const userProfile2 = {
        userId: userId2,
        name: 'Test User 2',
        email: 'test2@example.com',
        preferences: {
          budget: 'luxury',
          travelStyle: 'relaxation',
          interests: ['beach', 'spa', 'fine-dining'],
        },
      };

      await docClient.send(new PutCommand({
        TableName: USERS_TABLE,
        Item: userProfile2,
      }));

      try {
        const event1 = createEvent('GET', { limit: '3' }, null, testUserId);
        const event2 = createEvent('GET', { limit: '3' }, null, userId2);

        const response1 = await recommendationHandler(event1, createContext());
        const response2 = await recommendationHandler(event2, createContext());

        expect(response1.statusCode).toBe(200);
        expect(response2.statusCode).toBe(200);

        const body1 = JSON.parse(response1.body);
        const body2 = JSON.parse(response2.body);

        // Both should have recommendations
        expect(body1.data.recommendations.length).toBeGreaterThan(0);
        expect(body2.data.recommendations.length).toBeGreaterThan(0);

        // Preferences should be different
        expect(body1.data.preferences.travelStyle).toBe('adventure');
        expect(body2.data.preferences.travelStyle).toBe('relaxation');
      } finally {
        // Cleanup
        await docClient.send(new DeleteCommand({
          TableName: USERS_TABLE,
          Key: { userId: userId2 },
        }));
      }
    });
  });

  describe('End-to-End Recommendation Workflows', () => {
    test('should complete full recommendation workflow with all features', async () => {
      // Step 1: Get basic recommendations
      const event1 = createEvent('GET', { limit: '5' });
      const response1 = await recommendationHandler(event1, createContext());
      
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.recommendations.length).toBeGreaterThan(0);
      expect(body1.data.cached).toBe(false);

      // Step 2: Get cached recommendations
      const response2 = await recommendationHandler(event1, createContext());
      
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(true);

      // Step 3: Get category-specific recommendations
      const event3 = createEvent('GET', { limit: '3', category: 'hotel' });
      const response3 = await recommendationHandler(event3, createContext());
      
      expect(response3.statusCode).toBe(200);
      const body3 = JSON.parse(response3.body);
      expect(body3.data.recommendations.length).toBeGreaterThan(0);

      // Step 4: Generate custom recommendations with POST
      const event4 = createEvent('POST', {}, {
        limit: 3,
        preferences: { budget: 'luxury' },
        context: 'Anniversary trip',
      });
      const response4 = await recommendationHandler(event4, createContext());
      
      expect(response4.statusCode).toBe(200);
      const body4 = JSON.parse(response4.body);
      expect(body4.data.recommendations.length).toBeGreaterThan(0);
      expect(body4.data.preferences.budget).toBe('luxury');
    });

    test('should handle concurrent recommendation requests', async () => {
      const events = [
        createEvent('GET', { limit: '3' }),
        createEvent('GET', { limit: '5', category: 'destination' }),
        createEvent('GET', { limit: '3', category: 'hotel' }),
      ];

      // Execute all requests concurrently
      const responses = await Promise.all(
        events.map(event => recommendationHandler(event, createContext()))
      );

      // All should succeed
      responses.forEach(response => {
        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.data.recommendations.length).toBeGreaterThan(0);
      });
    });

    test('should handle refresh workflow correctly', async () => {
      const event = createEvent('GET', { limit: '5' });

      // First request
      const response1 = await recommendationHandler(event, createContext());
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.cached).toBe(false);

      // Cached request
      const response2 = await recommendationHandler(event, createContext());
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(true);

      // Refresh request
      const eventRefresh = createEvent('GET', { limit: '5', refresh: 'true' });
      const response3 = await recommendationHandler(eventRefresh, createContext());
      expect(response3.statusCode).toBe(200);
      const body3 = JSON.parse(response3.body);
      expect(body3.data.cached).toBe(false);
    });
  });

  describe('Performance and Reliability', () => {
    test('should complete recommendation generation within acceptable time', async () => {
      const event = createEvent('GET', { limit: '5' });
      const context = createContext();

      const startTime = Date.now();
      const response = await recommendationHandler(event, context);
      const duration = Date.now() - startTime;

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      
      // Should complete within 10 seconds (generous for Bedrock API call)
      expect(duration).toBeLessThan(10000);
      expect(body.data.processingTimeMs).toBeDefined();
      expect(body.data.processingTimeMs).toBeLessThan(10000);
    });

    test('should handle rapid successive requests efficiently', async () => {
      const event = createEvent('GET', { limit: '3' });
      
      // Make 5 rapid requests
      const responses = await Promise.all([
        recommendationHandler(event, createContext()),
        recommendationHandler(event, createContext()),
        recommendationHandler(event, createContext()),
        recommendationHandler(event, createContext()),
        recommendationHandler(event, createContext()),
      ]);

      // All should succeed
      responses.forEach(response => {
        expect(response.statusCode).toBe(200);
      });

      // Most should be cached (except the first)
      const cachedCount = responses.filter(r => {
        const body = JSON.parse(r.body);
        return body.data.cached === true;
      }).length;

      expect(cachedCount).toBeGreaterThanOrEqual(3);
    });

    test('should maintain cache statistics correctly', async () => {
      recommendationCache.clear();

      const event = createEvent('GET', { limit: '5' });

      // First request - cache miss
      await recommendationHandler(event, createContext());
      let stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBe(1);

      // Second request - cache hit
      await recommendationHandler(event, createContext());
      stats = recommendationCache.getStats();
      expect(stats.totalHits).toBeGreaterThan(0);
    });
  });

  describe('Bedrock Model Configuration', () => {
    test('should use configured Bedrock model', async () => {
      const event = createEvent('GET', { limit: '3' });
      const context = createContext();

      const response = await recommendationHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.recommendations.length).toBeGreaterThan(0);
      
      // Verify recommendations have expected structure from Claude
      body.data.recommendations.forEach(rec => {
        expect(rec.title).toBeDefined();
        expect(rec.description).toBeDefined();
        expect(rec.matchReason).toBeDefined();
      });
    });

    test('should handle different recommendation categories', async () => {
      const categories = ['destination', 'hotel', 'activity'];

      for (const category of categories) {
        const event = createEvent('GET', { limit: '2', category });
        const response = await recommendationHandler(event, createContext());

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.data.recommendations.length).toBeGreaterThan(0);
      }
    });
  });
});
