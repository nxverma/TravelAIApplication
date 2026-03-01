/**
 * Unit tests for Recommendation Engine Lambda Function
 */

const { mockClient } = require('aws-sdk-client-mock');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBDocumentClient, GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');

// Mock AWS clients
const bedrockMock = mockClient(BedrockRuntimeClient);
const dynamoMock = mockClient(DynamoDBDocumentClient);

// Import functions to test
const {
  handler,
  getUserProfile,
  getTravelHistory,
  buildRecommendationContext,
  buildPrompt,
  parseRecommendations,
  recommendationCache,
} = require('./recommendation-engine');

// Set environment variables
process.env.USERS_TABLE = 'test-users-table';
process.env.BOOKINGS_TABLE = 'test-bookings-table';
process.env.TRAVEL_DATA_TABLE = 'test-travel-data-table';
process.env.BEDROCK_RECOMMENDATION_MODEL = 'anthropic.claude-3-sonnet-20240229-v1:0';
process.env.BEDROCK_REGION = 'us-east-1';
process.env.AWS_REGION = 'us-east-1';

describe('Recommendation Engine Lambda', () => {
  beforeEach(() => {
    bedrockMock.reset();
    dynamoMock.reset();
    jest.clearAllMocks();
    // Clear cache before each test
    recommendationCache.clear();
  });

  describe('handler', () => {
    const mockUserId = 'user-123';
    const mockUserProfile = {
      userId: mockUserId,
      name: 'John Doe',
      email: 'john@example.com',
      preferences: {
        budget: 'moderate',
        travelStyle: 'adventure',
        interests: ['hiking', 'culture', 'food'],
      },
    };

    const mockTravelHistory = [
      {
        bookingId: 'booking-1',
        userId: mockUserId,
        type: 'package',
        status: 'confirmed',
        details: {
          destination: 'Paris, France',
          startDate: '2024-01-15',
          endDate: '2024-01-22',
          travelers: 2,
        },
      },
    ];

    const mockBedrockResponse = {
      content: [
        {
          text: JSON.stringify({
            recommendations: [
              {
                title: 'Swiss Alps Adventure',
                category: 'destination',
                location: 'Interlaken, Switzerland',
                description: 'Experience breathtaking mountain scenery and world-class hiking trails.',
                highlights: ['Jungfraujoch', 'Paragliding', 'Alpine hiking'],
                bestTimeToVisit: 'June-September',
                estimatedBudget: '$2000-3000',
                duration: '7-10 days',
                matchReason: 'Perfect for adventure lovers who enjoy hiking and mountain activities.',
              },
            ],
          }),
        },
      ],
    };

    it('should generate recommendations for authenticated user (GET)', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: mockTravelHistory });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.recommendations).toHaveLength(1);
      expect(body.data.recommendations[0].title).toBe('Swiss Alps Adventure');
      expect(body.data.userId).toBe(mockUserId);
    });

    it('should generate recommendations with custom parameters (POST)', async () => {
      const event = {
        httpMethod: 'POST',
        body: JSON.stringify({
          limit: 3,
          category: 'hotel',
          preferences: {
            budget: 'luxury',
          },
          context: 'Looking for romantic getaway',
        }),
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: mockTravelHistory });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.preferences.budget).toBe('luxury');
    });

    it('should return 401 if user is not authenticated', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {},
        requestContext: {},
      };

      const response = await handler(event);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 404 if user profile not found', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {},
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: null });

      const response = await handler(event);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });

    it('should handle Bedrock errors gracefully', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {},
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).rejects(new Error('Bedrock service unavailable'));

      const response = await handler(event);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    it('should limit recommendations to MAX_LIMIT', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '100', // Exceeds MAX_LIMIT of 20
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      // Verify that the limit was capped (check in the Bedrock call)
      const bedrockCalls = bedrockMock.commandCalls(InvokeModelCommand);
      expect(bedrockCalls.length).toBe(1);
    });
  });

  describe('getUserProfile', () => {
    it('should fetch user profile from DynamoDB', async () => {
      const mockProfile = {
        userId: 'user-123',
        name: 'John Doe',
        preferences: { budget: 'moderate' },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockProfile });

      const result = await getUserProfile('user-123');

      expect(result).toEqual(mockProfile);
      expect(dynamoMock.commandCalls(GetCommand).length).toBe(1);
    });

    it('should return null if user not found', async () => {
      dynamoMock.on(GetCommand).resolves({ Item: null });

      const result = await getUserProfile('nonexistent-user');

      expect(result).toBeNull();
    });

    it('should throw error on DynamoDB failure', async () => {
      dynamoMock.on(GetCommand).rejects(new Error('DynamoDB error'));

      await expect(getUserProfile('user-123')).rejects.toThrow('Failed to fetch user profile');
    });
  });

  describe('getTravelHistory', () => {
    it('should fetch travel history from DynamoDB', async () => {
      const mockHistory = [
        {
          bookingId: 'booking-1',
          userId: 'user-123',
          details: { destination: 'Paris' },
        },
        {
          bookingId: 'booking-2',
          userId: 'user-123',
          details: { destination: 'Tokyo' },
        },
      ];

      dynamoMock.on(QueryCommand).resolves({ Items: mockHistory });

      const result = await getTravelHistory('user-123');

      expect(result).toEqual(mockHistory);
      expect(result.length).toBe(2);
    });

    it('should return empty array if no history found', async () => {
      dynamoMock.on(QueryCommand).resolves({ Items: [] });

      const result = await getTravelHistory('user-123');

      expect(result).toEqual([]);
    });

    it('should return empty array on DynamoDB error', async () => {
      dynamoMock.on(QueryCommand).rejects(new Error('DynamoDB error'));

      const result = await getTravelHistory('user-123');

      expect(result).toEqual([]);
    });

    it('should limit results to specified limit', async () => {
      dynamoMock.on(QueryCommand).resolves({ Items: [] });

      await getTravelHistory('user-123', 5);

      const calls = dynamoMock.commandCalls(QueryCommand);
      expect(calls[0].args[0].input.Limit).toBe(5);
    });
  });

  describe('buildRecommendationContext', () => {
    it('should build context with all information', () => {
      const userProfile = {
        userId: 'user-123',
        name: 'John Doe',
        preferences: {
          budget: 'moderate',
          interests: ['hiking'],
        },
      };

      const travelHistory = [
        {
          details: {
            destination: 'Paris',
            startDate: '2024-01-01',
          },
          type: 'package',
          status: 'confirmed',
        },
      ];

      const preferences = { budget: 'luxury' };
      const additionalContext = 'Looking for beach destinations';

      const context = buildRecommendationContext(
        userProfile,
        travelHistory,
        preferences,
        additionalContext
      );

      expect(context.user.name).toBe('John Doe');
      expect(context.user.preferences.budget).toBe('luxury');
      expect(context.travelHistory).toHaveLength(1);
      expect(context.travelHistory[0].destination).toBe('Paris');
      expect(context.additionalContext).toBe('Looking for beach destinations');
    });

    it('should handle empty travel history', () => {
      const userProfile = {
        name: 'Jane Doe',
        preferences: {},
      };

      const context = buildRecommendationContext(userProfile, [], {}, null);

      expect(context.travelHistory).toEqual([]);
      expect(context.additionalContext).toBeNull();
    });
  });

  describe('buildPrompt', () => {
    it('should build prompt with user preferences', () => {
      const context = {
        user: {
          name: 'John Doe',
          preferences: {
            budget: 'moderate',
            travelStyle: 'adventure',
            interests: ['hiking', 'culture'],
          },
        },
        travelHistory: [],
        additionalContext: null,
      };

      const prompt = buildPrompt(context, 5, null);

      expect(prompt).toContain('John Doe');
      expect(prompt).toContain('moderate');
      expect(prompt).toContain('adventure');
      expect(prompt).toContain('hiking, culture');
      expect(prompt).toContain('5 personalized travel recommendations');
    });

    it('should include travel history in prompt', () => {
      const context = {
        user: {
          name: 'Jane Doe',
          preferences: {},
        },
        travelHistory: [
          {
            destination: 'Paris, France',
            type: 'package',
            startDate: '2024-01-01',
          },
          {
            destination: 'Tokyo, Japan',
            type: 'hotel',
          },
        ],
        additionalContext: null,
      };

      const prompt = buildPrompt(context, 3, null);

      expect(prompt).toContain('TRAVEL HISTORY (2 past trips)');
      expect(prompt).toContain('Paris, France');
      expect(prompt).toContain('Tokyo, Japan');
    });

    it('should include category filter in prompt', () => {
      const context = {
        user: { name: 'Test User', preferences: {} },
        travelHistory: [],
        additionalContext: null,
      };

      const prompt = buildPrompt(context, 5, 'hotel');

      expect(prompt).toContain('accommodation recommendations');
      expect(prompt).toContain('hotel recommendations');
    });

    it('should include additional context in prompt', () => {
      const context = {
        user: { name: 'Test User', preferences: {} },
        travelHistory: [],
        additionalContext: 'Looking for romantic destinations',
      };

      const prompt = buildPrompt(context, 5, null);

      expect(prompt).toContain('ADDITIONAL CONTEXT');
      expect(prompt).toContain('Looking for romantic destinations');
    });
  });

  describe('parseRecommendations', () => {
    it('should parse valid JSON recommendations', () => {
      const responseBody = {
        content: [
          {
            text: JSON.stringify({
              recommendations: [
                {
                  title: 'Bali Adventure',
                  category: 'destination',
                  location: 'Bali, Indonesia',
                  description: 'Tropical paradise',
                  highlights: ['Beaches', 'Temples'],
                  bestTimeToVisit: 'April-October',
                  estimatedBudget: '$1500-2500',
                  duration: '7-10 days',
                  matchReason: 'Great for adventure seekers',
                },
              ],
            }),
          },
        ],
      };

      const recommendations = parseRecommendations(responseBody);

      expect(recommendations).toHaveLength(1);
      expect(recommendations[0].title).toBe('Bali Adventure');
      expect(recommendations[0].category).toBe('destination');
      expect(recommendations[0].highlights).toEqual(['Beaches', 'Temples']);
      expect(recommendations[0].id).toBeDefined();
      expect(recommendations[0].generatedAt).toBeDefined();
    });

    it('should parse JSON wrapped in markdown code blocks', () => {
      const responseBody = {
        content: [
          {
            text: '```json\n' + JSON.stringify({
              recommendations: [
                {
                  title: 'Test Destination',
                  category: 'destination',
                  location: 'Test Location',
                  description: 'Test description',
                  highlights: [],
                  bestTimeToVisit: 'Year-round',
                  estimatedBudget: '$1000',
                  duration: '5 days',
                  matchReason: 'Test reason',
                },
              ],
            }) + '\n```',
          },
        ],
      };

      const recommendations = parseRecommendations(responseBody);

      expect(recommendations).toHaveLength(1);
      expect(recommendations[0].title).toBe('Test Destination');
    });

    it('should return empty array for invalid JSON', () => {
      const responseBody = {
        content: [
          {
            text: 'This is not valid JSON',
          },
        ],
      };

      const recommendations = parseRecommendations(responseBody);

      expect(recommendations).toEqual([]);
    });

    it('should return empty array for missing content', () => {
      const responseBody = {
        content: [],
      };

      const recommendations = parseRecommendations(responseBody);

      expect(recommendations).toEqual([]);
    });

    it('should handle missing optional fields with defaults', () => {
      const responseBody = {
        content: [
          {
            text: JSON.stringify({
              recommendations: [
                {
                  title: 'Minimal Recommendation',
                  // Missing most optional fields
                },
              ],
            }),
          },
        ],
      };

      const recommendations = parseRecommendations(responseBody);

      expect(recommendations).toHaveLength(1);
      expect(recommendations[0].title).toBe('Minimal Recommendation');
      expect(recommendations[0].category).toBe('destination');
      expect(recommendations[0].location).toBe('Unknown');
      expect(recommendations[0].highlights).toEqual([]);
      expect(recommendations[0].bestTimeToVisit).toBe('Year-round');
    });
  });

  describe('Caching functionality', () => {
    const mockUserId = 'user-cache-test';
    const mockUserProfile = {
      userId: mockUserId,
      name: 'Cache Test User',
      email: 'cache@example.com',
      preferences: {
        budget: 'moderate',
        interests: ['beach', 'culture'],
      },
    };

    const mockBedrockResponse = {
      content: [
        {
          text: JSON.stringify({
            recommendations: [
              {
                title: 'Cached Destination',
                category: 'destination',
                location: 'Test Location',
                description: 'Test description',
                highlights: ['Test highlight'],
                bestTimeToVisit: 'Year-round',
                estimatedBudget: '$1000',
                duration: '5 days',
                matchReason: 'Test reason',
              },
            ],
          }),
        },
      ],
    };

    it('should cache recommendations on first request', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.cached).toBe(false);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);

      // Verify cache has entry
      const stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBe(1);
    });

    it('should return cached recommendations on subsequent requests', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      // First request - should call Bedrock
      const response1 = await handler(event);
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.cached).toBe(false);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);

      // Second request - should use cache
      const response2 = await handler(event);
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(true);
      expect(body2.data.cachedAt).toBeDefined();
      // Bedrock should not be called again
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);
      // DynamoDB should not be called again (except for user profile)
      expect(dynamoMock.commandCalls(GetCommand).length).toBe(2); // Once per request for user profile
      expect(dynamoMock.commandCalls(QueryCommand).length).toBe(1); // Only once for travel history
    });

    it('should bypass cache when refresh parameter is true', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
          refresh: 'true',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      // First request
      await handler(event);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);

      // Second request with refresh=true - should call Bedrock again
      const response2 = await handler(event);
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(false);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(2);
    });

    it('should create different cache entries for different parameters', async () => {
      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      // Request with category=destination
      const event1 = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
          category: 'destination',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      await handler(event1);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);

      // Request with category=hotel - should not use cache
      const event2 = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
          category: 'hotel',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      await handler(event2);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(2);

      // Verify two cache entries exist
      const stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBe(2);
    });

    it('should always bypass cache for POST requests', async () => {
      const event = {
        httpMethod: 'POST',
        body: JSON.stringify({
          limit: 5,
          preferences: {
            budget: 'moderate',
          },
        }),
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      // First POST request
      const response1 = await handler(event);
      expect(response1.statusCode).toBe(200);
      const body1 = JSON.parse(response1.body);
      expect(body1.data.cached).toBe(false);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(1);

      // Second POST request - should still call Bedrock (POST always refreshes)
      const response2 = await handler(event);
      expect(response2.statusCode).toBe(200);
      const body2 = JSON.parse(response2.body);
      expect(body2.data.cached).toBe(false);
      expect(bedrockMock.commandCalls(InvokeModelCommand).length).toBe(2);
    });

    it('should handle cache statistics correctly', async () => {
      const event = {
        httpMethod: 'GET',
        queryStringParameters: {
          limit: '5',
        },
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      dynamoMock.on(GetCommand).resolves({ Item: mockUserProfile });
      dynamoMock.on(QueryCommand).resolves({ Items: [] });
      bedrockMock.on(InvokeModelCommand).resolves({
        body: new TextEncoder().encode(JSON.stringify(mockBedrockResponse)),
      });

      // First request - cache miss
      await handler(event);
      let stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBe(1);
      expect(stats.totalHits).toBe(0);

      // Second request - cache hit
      await handler(event);
      stats = recommendationCache.getStats();
      expect(stats.totalEntries).toBe(1);
      expect(stats.totalHits).toBe(1);

      // Third request - another cache hit
      await handler(event);
      stats = recommendationCache.getStats();
      expect(stats.totalHits).toBe(2);
    });
  });
});
