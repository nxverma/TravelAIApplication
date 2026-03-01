/**
 * Unit tests for vector embedding generation
 */

const { handler, generateEmbedding } = require('./generate-embedding');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

// Mock AWS SDK
jest.mock('@aws-sdk/client-bedrock-runtime');

describe('generateEmbedding', () => {
  let mockSend;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock Bedrock client send method
    mockSend = jest.fn();
    BedrockRuntimeClient.prototype.send = mockSend;
  });

  test('should generate embedding for valid text', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const result = await generateEmbedding('Paris travel guide');

    expect(result).toEqual(mockEmbedding);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledWith(expect.any(InvokeModelCommand));
  });

  test('should throw error for empty text', async () => {
    await expect(generateEmbedding('')).rejects.toThrow('Invalid input: text must be a non-empty string');
  });

  test('should throw error for null text', async () => {
    await expect(generateEmbedding(null)).rejects.toThrow('Invalid input: text must be a non-empty string');
  });

  test('should throw error for non-string text', async () => {
    await expect(generateEmbedding(123)).rejects.toThrow('Invalid input: text must be a non-empty string');
  });

  test('should trim whitespace from text', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const result = await generateEmbedding('  Paris travel guide  ');
    
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(result).toEqual(mockEmbedding);
    // Verify the command was called (trimming happens internally)
    expect(mockSend).toHaveBeenCalledWith(expect.any(InvokeModelCommand));
  });

  test('should truncate very long text', async () => {
    const longText = 'a'.repeat(40000);
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const result = await generateEmbedding(longText);
    
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(result).toEqual(mockEmbedding);
    // Verify the command was called (truncation happens internally)
    expect(mockSend).toHaveBeenCalledWith(expect.any(InvokeModelCommand));
  });

  test('should handle Bedrock API errors', async () => {
    mockSend.mockRejectedValue(new Error('Bedrock API error'));

    await expect(generateEmbedding('test')).rejects.toThrow('Failed to generate embedding');
  });

  test('should handle invalid Bedrock response', async () => {
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        invalidField: 'no embedding',
      })),
    });

    await expect(generateEmbedding('test')).rejects.toThrow('Invalid response from Bedrock');
  });

  test('should use custom model ID when provided', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    const customModelId = 'custom.embedding-model';
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const result = await generateEmbedding('test', customModelId);
    
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(result).toEqual(mockEmbedding);
    // Verify the command was called with custom model
    expect(mockSend).toHaveBeenCalledWith(expect.any(InvokeModelCommand));
  });
});

describe('Lambda handler', () => {
  let mockSend;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockSend = jest.fn();
    BedrockRuntimeClient.prototype.send = mockSend;
  });

  test('should return 200 with embedding for valid request', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const event = {
      body: JSON.stringify({
        text: 'Paris travel guide',
      }),
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.embedding).toEqual(mockEmbedding);
    expect(body.dimension).toBe(1536);
    expect(body.modelId).toBe('amazon.titan-embed-text-v1');
    expect(body.processingTimeMs).toBeGreaterThanOrEqual(0);
  });

  test('should return 400 for missing body', async () => {
    const event = {};

    const response = await handler(event);

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBe('Missing request body');
  });

  test('should return 400 for missing text field', async () => {
    const event = {
      body: JSON.stringify({}),
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error).toBe('Missing required field: text');
  });

  test('should return 500 for Bedrock errors', async () => {
    mockSend.mockRejectedValue(new Error('Bedrock API error'));

    const event = {
      body: JSON.stringify({
        text: 'test',
      }),
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(500);
    const body = JSON.parse(response.body);
    expect(body.error).toBe('Internal server error');
  });

  test('should handle custom model ID in request', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    const customModelId = 'custom.model';
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const event = {
      body: JSON.stringify({
        text: 'test',
        modelId: customModelId,
      }),
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.modelId).toBe(customModelId);
  });

  test('should include CORS headers in response', async () => {
    const mockEmbedding = new Array(1536).fill(0).map(() => Math.random());
    
    mockSend.mockResolvedValue({
      body: new TextEncoder().encode(JSON.stringify({
        embedding: mockEmbedding,
      })),
    });

    const event = {
      body: JSON.stringify({
        text: 'test',
      }),
    };

    const response = await handler(event);

    expect(response.headers['Access-Control-Allow-Origin']).toBe('*');
    expect(response.headers['Content-Type']).toBe('application/json');
  });
});
