/**
 * Vector Embedding Generation Lambda Function
 * 
 * Generates vector embeddings from text queries using Amazon Bedrock
 * Supports multiple embedding models for semantic search
 */

const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

// Initialize Bedrock client
const bedrockClient = new BedrockRuntimeClient({ 
  region: process.env.AWS_REGION || 'us-east-1' 
});

// Default embedding model - Amazon Titan Embeddings
const DEFAULT_EMBEDDING_MODEL = 'amazon.titan-embed-text-v1';

/**
 * Generate vector embedding from text using Amazon Bedrock
 * @param {string} text - Input text to generate embedding for
 * @param {string} modelId - Bedrock model ID (optional)
 * @returns {Promise<number[]>} Vector embedding array
 */
async function generateEmbedding(text, modelId = DEFAULT_EMBEDDING_MODEL) {
  if (!text || typeof text !== 'string') {
    throw new Error('Invalid input: text must be a non-empty string');
  }

  // Normalize text: trim whitespace and limit length
  const normalizedText = text.trim();
  if (normalizedText.length === 0) {
    throw new Error('Invalid input: text must be a non-empty string');
  }

  // Titan Embeddings has a max input of 8192 tokens (~32k characters)
  const maxLength = 30000;
  const truncatedText = normalizedText.length > maxLength 
    ? normalizedText.substring(0, maxLength) 
    : normalizedText;

  try {
    // Prepare request payload for Titan Embeddings
    const payload = {
      inputText: truncatedText,
    };

    const command = new InvokeModelCommand({
      modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(payload),
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));

    // Extract embedding vector from response
    if (!responseBody.embedding || !Array.isArray(responseBody.embedding)) {
      throw new Error('Invalid response from Bedrock: missing embedding array');
    }

    return responseBody.embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw new Error(`Failed to generate embedding: ${error.message}`);
  }
}

/**
 * Lambda handler for embedding generation
 * @param {Object} event - API Gateway event
 * @returns {Promise<Object>} API Gateway response
 */
exports.handler = async (event) => {
  console.log('Embedding generation request:', JSON.stringify(event, null, 2));

  try {
    // Parse request body
    let body;
    if (event.body) {
      body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
    } else {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          error: 'Missing request body',
        }),
      };
    }

    const { text, modelId } = body;

    // Validate input
    if (!text) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
        body: JSON.stringify({
          error: 'Missing required field: text',
        }),
      };
    }

    // Generate embedding
    const startTime = Date.now();
    const embedding = await generateEmbedding(text, modelId);
    const duration = Date.now() - startTime;

    console.log(`Embedding generated successfully in ${duration}ms, dimension: ${embedding.length}`);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        embedding,
        dimension: embedding.length,
        modelId: modelId || DEFAULT_EMBEDDING_MODEL,
        processingTimeMs: duration,
      }),
    };
  } catch (error) {
    console.error('Error in embedding generation handler:', error);

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal server error',
        message: error.message,
      }),
    };
  }
};

// Export for testing
exports.generateEmbedding = generateEmbedding;
