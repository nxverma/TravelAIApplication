/**
 * Recommendation Engine Lambda Function
 * 
 * Generates AI-powered personalized travel recommendations using Amazon Bedrock
 * 
 * Endpoints:
 *   - GET /recommendations - Get personalized recommendations for authenticated user
 *   - POST /recommendations/generate - Generate new recommendations with custom parameters
 * 
 * Query Parameters (GET):
 *   - limit: Number of recommendations to return (default: 5, max: 20)
 *   - category: Filter by category (destination|hotel|activity)
 *   - refresh: Force refresh recommendations (default: false)
 * 
 * Request Body (POST):
 *   - preferences: User preferences override
 *   - context: Additional context for recommendations
 *   - limit: Number of recommendations to return
 */

const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { getPromptTemplate, validateContext } = require('./prompt-templates');
const { analyzeUserPreferences, generatePreferenceSummary } = require('./user-preference-analyzer');
const { personalizeRecommendations } = require('./personalization-engine');
const recommendationCache = require('./recommendation-cache');

// Environment variables
const USERS_TABLE = process.env.USERS_TABLE;
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;
const TRAVEL_DATA_TABLE = process.env.TRAVEL_DATA_TABLE;
const BEDROCK_MODEL_ID = process.env.BEDROCK_RECOMMENDATION_MODEL || 'us.amazon.nova-premier-v1:0';
const BEDROCK_REGION = process.env.BEDROCK_REGION || process.env.AWS_REGION || 'us-east-1';
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 20;

// Initialize AWS clients
const bedrockClient = new BedrockRuntimeClient({ region: BEDROCK_REGION });
const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

/**
 * Lambda handler for recommendation engine
 */
exports.handler = async (event) => {
  console.log('Recommendation request received:', JSON.stringify(event, null, 2));
  const startTime = Date.now();

  try {
    // Extract user ID from authorizer context (optional for anonymous users)
    const userId = getUserId(event);
    console.log('User ID:', userId || 'anonymous');

    // Determine request type (GET or POST)
    const httpMethod = event.httpMethod || event.requestContext?.http?.method || 'GET';
    
    let params;
    if (httpMethod === 'POST') {
      params = parsePostRequest(event);
    } else {
      params = parseGetRequest(event);
    }

    console.log('Request parameters:', params);

    // Fetch user profile and preferences (skip if no userId)
    let userProfile = null;
    let preferences = params.preferences || {};
    
    if (userId) {
      console.log('Fetching user profile...');
      userProfile = await getUserProfile(userId);
      
      if (userProfile) {
        // Merge user preferences with request parameters
        preferences = {
          ...userProfile.preferences,
          ...params.preferences,
        };
      } else {
        console.warn('User profile not found, using anonymous context');
      }
    } else {
      console.log('Anonymous user - using generic context');
    }

    // Generate cache key (use 'anonymous' if no userId)
    const cacheKey = recommendationCache.generateCacheKey(
      userId || 'anonymous',
      preferences,
      params.category,
      params.limit,
      params.context
    );

    // Check cache unless refresh is requested
    let recommendations;
    let fromCache = false;
    
    if (!params.refresh) {
      console.log('Checking cache...');
      const cachedData = recommendationCache.get(cacheKey);
      
      if (cachedData) {
        console.log('Cache hit! Returning cached recommendations');
        recommendations = cachedData.recommendations;
        fromCache = true;
        
        const processingTime = Date.now() - startTime;
        return successResponse({
          recommendations,
          userId: userId || null,
          preferences,
          processingTimeMs: processingTime,
          cached: true,
          cachedAt: cachedData.cachedAt,
        });
      }
      
      console.log('Cache miss. Generating new recommendations...');
    } else {
      console.log('Refresh requested. Bypassing cache...');
    }

    // Fetch user travel history (skip if no userId)
    let travelHistory = [];
    if (userId) {
      console.log('Fetching travel history...');
      travelHistory = await getTravelHistory(userId);
      console.log(`Found ${travelHistory.length} past bookings`);
    } else {
      console.log('Anonymous user - no travel history available');
    }

    // Build context for AI recommendation
    const context = buildRecommendationContext(
      userProfile,
      travelHistory,
      preferences,
      params.context
    );

    console.log('Generating recommendations with Bedrock...');
    const rawRecommendations = await generateRecommendations(
      context,
      params.limit * 2, // Request more to allow for filtering
      params.category
    );

    // Apply personalization logic (only if user profile exists)
    console.log('Applying personalization logic...');
    let personalizedRecommendations;
    
    if (userProfile && travelHistory.length > 0) {
      const preferenceAnalysis = analyzeUserPreferences(userProfile, travelHistory);
      personalizedRecommendations = personalizeRecommendations(
        rawRecommendations,
        userProfile,
        travelHistory,
        preferenceAnalysis
      );
    } else {
      console.log('Skipping personalization - using generic recommendations');
      personalizedRecommendations = rawRecommendations;
    }

    // Limit to requested number after personalization
    recommendations = personalizedRecommendations.slice(0, params.limit);

    // Cache the results
    const cachedAt = new Date().toISOString();
    recommendationCache.set(cacheKey, {
      recommendations,
      cachedAt,
    });
    console.log('Recommendations cached successfully');

    const processingTime = Date.now() - startTime;
    console.log(`Recommendations generated and personalized in ${processingTime}ms`);

    return successResponse({
      recommendations,
      userId: userId || null,
      preferences,
      processingTimeMs: processingTime,
      cached: false,
    });

  } catch (error) {
    console.error('Recommendation generation failed:', error);
    return errorResponse(
      error.message || 'Failed to generate recommendations',
      error.statusCode || 500,
      error.code || 'INTERNAL_ERROR'
    );
  }
};

/**
 * Extract user ID from Cognito authorizer context
 */
function getUserId(event) {
  return event.requestContext?.authorizer?.claims?.sub || null;
}

/**
 * Parse GET request parameters
 */
function parseGetRequest(event) {
  const queryParams = event.queryStringParameters || {};
  
  let limit = parseInt(queryParams.limit || DEFAULT_LIMIT, 10);
  limit = Math.min(Math.max(limit, 1), MAX_LIMIT);
  
  const category = queryParams.category || null;
  const refresh = queryParams.refresh === 'true';

  return {
    limit,
    category,
    refresh,
    preferences: {},
    context: null,
  };
}

/**
 * Parse POST request body
 */
function parsePostRequest(event) {
  try {
    const body = event.body ? JSON.parse(event.body) : {};
    
    let limit = parseInt(body.limit || DEFAULT_LIMIT, 10);
    limit = Math.min(Math.max(limit, 1), MAX_LIMIT);
    
    return {
      limit,
      category: body.category || null,
      refresh: true, // POST always generates fresh recommendations
      preferences: body.preferences || {},
      context: body.context || null,
    };
  } catch (error) {
    throw new Error('Invalid JSON in request body');
  }
}

/**
 * Fetch user profile from DynamoDB
 */
async function getUserProfile(userId) {
  try {
    const command = new GetCommand({
      TableName: USERS_TABLE,
      Key: { userId },
    });

    const response = await docClient.send(command);
    return response.Item || null;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    throw new Error(`Failed to fetch user profile: ${error.message}`);
  }
}

/**
 * Fetch user travel history from DynamoDB
 */
async function getTravelHistory(userId, limit = 10) {
  try {
    const command = new QueryCommand({
      TableName: BOOKINGS_TABLE,
      IndexName: 'UserIdIndex',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId,
      },
      ScanIndexForward: false, // Sort by createdAt descending (most recent first)
      Limit: limit,
    });

    const response = await docClient.send(command);
    return response.Items || [];
  } catch (error) {
    console.error('Error fetching travel history:', error);
    // Don't fail if travel history is unavailable
    console.warn('Continuing without travel history');
    return [];
  }
}

/**
 * Build context for AI recommendation generation
 */
function buildRecommendationContext(userProfile, travelHistory, preferences, additionalContext) {
  // For anonymous users, use generic context
  if (!userProfile) {
    return {
      user: {
        name: 'Traveler',
        preferences: preferences || {},
      },
      travelHistory: [],
      preferenceAnalysis: null,
      preferenceSummary: 'Generic travel recommendations',
      additionalContext: additionalContext || null,
    };
  }
  
  // Analyze user preferences comprehensively
  const preferenceAnalysis = analyzeUserPreferences(userProfile, travelHistory);
  
  // Generate a summary for the AI prompt
  const preferenceSummary = generatePreferenceSummary(preferenceAnalysis);
  
  const context = {
    user: {
      name: userProfile.name || 'Traveler',
      preferences: preferences || {},
    },
    travelHistory: travelHistory.map(booking => ({
      destination: booking.details?.destination,
      type: booking.type,
      startDate: booking.details?.startDate,
      endDate: booking.details?.endDate,
      travelers: booking.details?.travelers,
      status: booking.status,
    })),
    // Include comprehensive preference analysis
    preferenceAnalysis,
    preferenceSummary,
    additionalContext: additionalContext || null,
  };

  // Validate context before returning
  const validation = validateContext(context);
  if (!validation.isValid) {
    console.warn('Context validation warnings:', validation.errors);
  }

  return context;
}

/**
 * Generate recommendations using Amazon Bedrock
 */
async function generateRecommendations(context, limit, category) {
  try {
    // Build prompt
    const prompt = buildPrompt(context, limit, category);
    console.log('Prompt length:', prompt.length);
    console.log('Using model:', BEDROCK_MODEL_ID);

    // Determine request format based on model type
    let requestBody;
    const isClaudeModel = BEDROCK_MODEL_ID.includes('anthropic');
    const isNovaModel = BEDROCK_MODEL_ID.includes('nova');

    if (isClaudeModel) {
      // Claude models use Messages API format
      requestBody = {
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        temperature: 0.7,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      };
    } else if (isNovaModel) {
      // Amazon Nova models use different format
      requestBody = {
        messages: [
          {
            role: 'user',
            content: [
              {
                text: prompt,
              },
            ],
          },
        ],
        inferenceConfig: {
          max_new_tokens: 4000,
          temperature: 0.7,
        },
      };
    } else {
      // Fallback to Claude format
      requestBody = {
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        temperature: 0.7,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      };
    }

    // Invoke Bedrock model
    const command = new InvokeModelCommand({
      modelId: BEDROCK_MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(requestBody),
    });

    const response = await bedrockClient.send(command);
    
    // Parse response
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    console.log('Bedrock response:', JSON.stringify(responseBody, null, 2));

    // Extract recommendations from response
    const recommendations = parseRecommendations(responseBody, isNovaModel);
    
    return recommendations;

  } catch (error) {
    console.error('Bedrock invocation error:', error);
    throw new Error(`Failed to generate recommendations: ${error.message}`);
  }
}

/**
 * Build prompt for Claude to generate travel recommendations
 * Uses the prompt-templates module for structured prompts
 */
function buildPrompt(context, limit, category) {
  // Use the template system to generate appropriate prompt
  return getPromptTemplate(category || 'general', context, limit);
}

/**
 * Parse recommendations from Bedrock response
 */
function parseRecommendations(responseBody, isNovaModel = false) {
  try {
    let content = '';
    
    if (isNovaModel) {
      // Nova models return output in different format
      content = responseBody.output?.message?.content?.[0]?.text || '';
    } else {
      // Claude models return content array
      content = responseBody.content?.[0]?.text || '';
    }
    
    if (!content) {
      console.error('No content in Bedrock response');
      return [];
    }

    // Try to extract JSON from the response
    // Models might wrap JSON in markdown code blocks
    let jsonText = content;
    
    // Remove markdown code blocks if present
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonText = jsonMatch[1];
    } else {
      // Try to find JSON object in the text
      const objectMatch = content.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        jsonText = objectMatch[0];
      }
    }

    // Parse JSON
    const parsed = JSON.parse(jsonText);
    
    // Validate structure
    if (!parsed.recommendations || !Array.isArray(parsed.recommendations)) {
      console.error('Invalid recommendations structure:', parsed);
      return [];
    }

    // Validate and enrich each recommendation
    const recommendations = parsed.recommendations.map((rec, index) => ({
      id: `rec-${Date.now()}-${index}`,
      title: rec.title || 'Untitled',
      category: rec.category || 'destination',
      location: rec.location || 'Unknown',
      description: rec.description || '',
      highlights: Array.isArray(rec.highlights) ? rec.highlights : [],
      bestTimeToVisit: rec.bestTimeToVisit || 'Year-round',
      estimatedBudget: rec.estimatedBudget || 'Contact for pricing',
      duration: rec.duration || 'Flexible',
      matchReason: rec.matchReason || 'Based on your preferences',
      generatedAt: new Date().toISOString(),
    }));

    return recommendations;

  } catch (error) {
    console.error('Error parsing recommendations:', error);
    console.error('Response body:', JSON.stringify(responseBody, null, 2));
    
    // Return empty array if parsing fails
    return [];
  }
}

/**
 * Success response helper
 */
function successResponse(data, statusCode = 200) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    },
    body: JSON.stringify({
      success: true,
      data,
    }),
  };
}

/**
 * Error response helper
 */
function errorResponse(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    },
    body: JSON.stringify({
      success: false,
      error: {
        code: errorCode,
        message,
      },
    }),
  };
}

// Export functions for testing
exports.getUserProfile = getUserProfile;
exports.getTravelHistory = getTravelHistory;
exports.buildRecommendationContext = buildRecommendationContext;
exports.buildPrompt = buildPrompt;
exports.parseRecommendations = parseRecommendations;
exports.generateRecommendations = generateRecommendations;
exports.recommendationCache = recommendationCache;
