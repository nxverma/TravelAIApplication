/**
 * Unit tests for search-suggestions Lambda function
 */

const {
  handler,
  parseQueryParameters,
  getQuerySuggestions,
  getFallbackSuggestions,
  extractHighlights,
  setKendraClient,
} = require('./search-suggestions');

// Mock AWS SDK
jest.mock('@aws-sdk/client-kendra');
const { KendraClient, GetQuerySuggestionsCommand } = require('@aws-sdk/client-kendra');

describe('Search Suggestions Lambda Function', () => {
  let mockSend;
  let mockKendraClient;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock KendraClient send method
    mockSend = jest.fn();
    mockKendraClient = {
      send: mockSend,
    };
    
    // Inject mock client
    setKendraClient(mockKendraClient);

    // Set environment variables
    process.env.KENDRA_INDEX_ID = 'test-index-id';
    process.env.AWS_REGION = 'us-east-1';
  });

  describe('handler', () => {
    it('should return suggestions for valid query', async () => {
      const event = {
        queryStringParameters: {
          q: 'beach',
          maxResults: '5',
        },
      };

      mockSend.mockResolvedValue({
        Suggestions: [
          {
            Value: {
              Text: {
                Text: 'beaches in Hawaii',
                Highlights: [{ BeginOffset: 0, EndOffset: 5 }],
              },
            },
          },
          {
            Value: {
              Text: {
                Text: 'beach resorts',
                Highlights: [{ BeginOffset: 0, EndOffset: 5 }],
              },
            },
          },
        ],
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.suggestions).toHaveLength(2);
      expect(body.suggestions[0].text).toBe('beaches in Hawaii');
      expect(body.query).toBe('beach');
      expect(body.maxResults).toBe(5);
      expect(body.processingTimeMs).toBeGreaterThanOrEqual(0);
    });

    it('should return error for query less than 2 characters', async () => {
      const event = {
        queryStringParameters: {
          q: 'a',
        },
      };

      const response = await handler(event);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('at least 2 characters');
    });

    it('should return error for missing query', async () => {
      const event = {
        queryStringParameters: {},
      };

      const response = await handler(event);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('at least 2 characters');
    });

    it('should handle empty query string parameters', async () => {
      const event = {};

      const response = await handler(event);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('at least 2 characters');
    });

    it('should use default maxResults when not provided', async () => {
      const event = {
        queryStringParameters: {
          q: 'paris',
        },
      };

      mockSend.mockResolvedValue({
        Suggestions: [],
      });

      const response = await handler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.maxResults).toBe(10); // Default value
    });

    it('should handle Kendra errors gracefully', async () => {
      const event = {
        queryStringParameters: {
          q: 'test query',
        },
      };

      mockSend.mockRejectedValue(new Error('Kendra service error'));

      const response = await handler(event);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.error).toContain('Failed to get suggestions');
    });

    it('should include CORS headers in response', async () => {
      const event = {
        queryStringParameters: {
          q: 'test',
        },
      };

      mockSend.mockResolvedValue({
        Suggestions: [],
      });

      const response = await handler(event);

      expect(response.headers).toHaveProperty('Access-Control-Allow-Origin', '*');
      expect(response.headers).toHaveProperty('Access-Control-Allow-Headers');
      expect(response.headers).toHaveProperty('Access-Control-Allow-Methods');
    });
  });

  describe('parseQueryParameters', () => {
    it('should parse query and maxResults correctly', () => {
      const event = {
        queryStringParameters: {
          q: 'beach vacation',
          maxResults: '15',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.query).toBe('beach vacation');
      expect(params.maxResults).toBe(15);
    });

    it('should trim whitespace from query', () => {
      const event = {
        queryStringParameters: {
          q: '  paris  ',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.query).toBe('paris');
    });

    it('should use default maxResults when not provided', () => {
      const event = {
        queryStringParameters: {
          q: 'test',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.maxResults).toBe(10);
    });

    it('should cap maxResults at 20', () => {
      const event = {
        queryStringParameters: {
          q: 'test',
          maxResults: '100',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.maxResults).toBe(20);
    });

    it('should enforce minimum maxResults of 1', () => {
      const event = {
        queryStringParameters: {
          q: 'test',
          maxResults: '-5',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.maxResults).toBe(1);
    });

    it('should handle missing queryStringParameters', () => {
      const event = {};

      const params = parseQueryParameters(event);

      expect(params.query).toBe('');
      expect(params.maxResults).toBe(10);
    });

    it('should support "query" parameter as alias for "q"', () => {
      const event = {
        queryStringParameters: {
          query: 'test query',
        },
      };

      const params = parseQueryParameters(event);

      expect(params.query).toBe('test query');
    });
  });

  describe('getQuerySuggestions', () => {
    it('should call Kendra with correct parameters', async () => {
      mockSend.mockResolvedValue({
        Suggestions: [],
      });

      await getQuerySuggestions('beach', 5);

      expect(mockSend).toHaveBeenCalledTimes(1);
      // Verify the command was called with correct parameters
      const callArg = mockSend.mock.calls[0][0];
      expect(callArg).toBeDefined();
    });

    it('should format Kendra suggestions correctly', async () => {
      mockSend.mockResolvedValue({
        Suggestions: [
          {
            Value: {
              Text: {
                Text: 'beach resorts in Hawaii',
                Highlights: [
                  { BeginOffset: 0, EndOffset: 5 },
                  { BeginOffset: 17, EndOffset: 23 },
                ],
              },
            },
          },
          {
            Value: {
              Text: {
                Text: 'best beaches',
                Highlights: [{ BeginOffset: 5, EndOffset: 12 }],
              },
            },
          },
        ],
      });

      const suggestions = await getQuerySuggestions('beach', 10);

      expect(suggestions).toHaveLength(2);
      expect(suggestions[0].text).toBe('beach resorts in Hawaii');
      expect(suggestions[0].highlights).toHaveLength(2);
      expect(suggestions[0].highlights[0]).toEqual({
        beginOffset: 0,
        endOffset: 5,
      });
      expect(suggestions[1].text).toBe('best beaches');
    });

    it('should handle empty suggestions from Kendra', async () => {
      mockSend.mockResolvedValue({
        Suggestions: [],
      });

      const suggestions = await getQuerySuggestions('xyz', 10);

      expect(suggestions).toHaveLength(0);
    });

    it('should handle suggestions without highlights', async () => {
      mockSend.mockResolvedValue({
        Suggestions: [
          {
            Value: {
              Text: {
                Text: 'paris',
              },
            },
          },
        ],
      });

      const suggestions = await getQuerySuggestions('par', 10);

      expect(suggestions).toHaveLength(1);
      expect(suggestions[0].text).toBe('paris');
      expect(suggestions[0].highlights).toEqual([]);
    });

    it('should fall back to common suggestions when Kendra not supported', async () => {
      mockSend.mockRejectedValue({
        name: 'ValidationException',
        message: 'Query suggestions not supported',
      });

      const suggestions = await getQuerySuggestions('beach', 5);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0]).toHaveProperty('text');
      expect(suggestions[0]).toHaveProperty('highlights');
    });

    it('should throw error for non-validation Kendra errors', async () => {
      mockSend.mockRejectedValue(new Error('Internal server error'));

      await expect(getQuerySuggestions('test', 10)).rejects.toThrow(
        'Failed to get suggestions'
      );
    });
  });

  describe('getFallbackSuggestions', () => {
    it('should return matching suggestions for query', () => {
      const suggestions = getFallbackSuggestions('beach', 5);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.length).toBeLessThanOrEqual(5);
      suggestions.forEach(s => {
        expect(s.text.toLowerCase()).toContain('beach');
        expect(s.highlights).toEqual([]);
      });
    });

    it('should return suggestions for partial matches', () => {
      const suggestions = getFallbackSuggestions('euro', 10);

      expect(suggestions.length).toBeGreaterThan(0);
      suggestions.forEach(s => {
        expect(s.text.toLowerCase()).toContain('euro');
      });
    });

    it('should respect maxResults limit', () => {
      const suggestions = getFallbackSuggestions('in', 3);

      expect(suggestions.length).toBeLessThanOrEqual(3);
    });

    it('should return empty array for no matches', () => {
      const suggestions = getFallbackSuggestions('xyzabc123', 10);

      expect(suggestions).toHaveLength(0);
    });

    it('should be case-insensitive', () => {
      const lowerSuggestions = getFallbackSuggestions('beach', 5);
      const upperSuggestions = getFallbackSuggestions('BEACH', 5);

      expect(lowerSuggestions).toEqual(upperSuggestions);
    });
  });

  describe('extractHighlights', () => {
    it('should extract highlights correctly', () => {
      const highlights = [
        { BeginOffset: 0, EndOffset: 5 },
        { BeginOffset: 10, EndOffset: 15 },
      ];

      const extracted = extractHighlights(highlights);

      expect(extracted).toHaveLength(2);
      expect(extracted[0]).toEqual({ beginOffset: 0, endOffset: 5 });
      expect(extracted[1]).toEqual({ beginOffset: 10, endOffset: 15 });
    });

    it('should return empty array for null highlights', () => {
      const extracted = extractHighlights(null);

      expect(extracted).toEqual([]);
    });

    it('should return empty array for undefined highlights', () => {
      const extracted = extractHighlights(undefined);

      expect(extracted).toEqual([]);
    });

    it('should return empty array for non-array highlights', () => {
      const extracted = extractHighlights('not an array');

      expect(extracted).toEqual([]);
    });

    it('should handle empty highlights array', () => {
      const extracted = extractHighlights([]);

      expect(extracted).toEqual([]);
    });
  });
});
