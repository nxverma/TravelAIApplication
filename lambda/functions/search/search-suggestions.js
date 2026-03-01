/**
 * Search Suggestions Lambda Function
 * 
 * Provides autocomplete/query suggestions as users type their search queries
 * Uses Amazon Kendra's GetQuerySuggestions API for intelligent suggestions
 * 
 * Endpoint: GET /search/suggestions?q={query}
 * Query Parameters:
 *   - q: Partial search query (required, min 2 characters)
 *   - maxResults: Maximum number of suggestions (default: 10, max: 20)
 * 
 * Response: { suggestions, query, processingTimeMs }
 */

const { KendraClient, GetQuerySuggestionsCommand } = require('@aws-sdk/client-kendra');

// Environment variables
const KENDRA_INDEX_ID = process.env.KENDRA_INDEX_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize AWS clients (can be overridden for testing)
let kendraClient = new KendraClient({ region: AWS_REGION });

// Allow client injection for testing
function setKendraClient(client) {
  kendraClient = client;
}

// Constants
const MIN_QUERY_LENGTH = 2;
const DEFAULT_MAX_RESULTS = 10;
const MAX_RESULTS_LIMIT = 20;

/**
 * Lambda handler for search suggestions
 */
exports.handler = async (event) => {
  console.log('Search suggestions request received:', JSON.stringify(event, null, 2));
  const startTime = Date.now();

  try {
    // Parse query parameters
    const params = parseQueryParameters(event);
    console.log('Parsed parameters:', params);

    // Validate query
    if (!params.query || params.query.trim().length < MIN_QUERY_LENGTH) {
      return errorResponse(
        `Query must be at least ${MIN_QUERY_LENGTH} characters`,
        400
      );
    }

    // Get suggestions from Kendra
    console.log('Fetching suggestions from Kendra...');
    const suggestions = await getQuerySuggestions(
      params.query,
      params.maxResults
    );
    console.log(`Retrieved ${suggestions.length} suggestions`);

    const processingTime = Date.now() - startTime;
    console.log(`Suggestions completed in ${processingTime}ms`);

    // Return success response
    return successResponse({
      suggestions,
      query: params.query,
      maxResults: params.maxResults,
      processingTimeMs: processingTime,
    });

  } catch (error) {
    console.error('Search suggestions failed:', error);
    return errorResponse(
      error.message || 'Failed to retrieve suggestions. Please try again.',
      error.statusCode || 500
    );
  }
};

/**
 * Parse and validate query parameters
 */
function parseQueryParameters(event) {
  const queryParams = event.queryStringParameters || {};
  
  const query = (queryParams.q || queryParams.query || '').trim();
  
  let maxResults = parseInt(queryParams.maxResults || DEFAULT_MAX_RESULTS, 10);
  maxResults = Math.min(Math.max(maxResults, 1), MAX_RESULTS_LIMIT);

  return {
    query,
    maxResults,
  };
}

/**
 * Get query suggestions from Amazon Kendra
 */
async function getQuerySuggestions(query, maxResults) {
  try {
    const command = new GetQuerySuggestionsCommand({
      IndexId: KENDRA_INDEX_ID,
      QueryText: query,
      MaxSuggestionsCount: maxResults,
    });

    const response = await kendraClient.send(command);

    // Handle undefined response
    if (!response) {
      throw new Error('No response from Kendra');
    }

    // Extract and format suggestions
    const suggestions = (response.Suggestions || []).map(suggestion => ({
      text: suggestion.Value?.Text?.Text || '',
      highlights: extractHighlights(suggestion.Value?.Text?.Highlights),
    }));

    return suggestions;

  } catch (error) {
    console.error('Kendra query suggestions error:', error);
    
    // If Kendra doesn't support suggestions or returns an error,
    // fall back to basic prefix matching
    if (error.name === 'ValidationException' || 
        error.message?.includes('not supported') ||
        error.message?.includes('not enabled')) {
      console.warn('Kendra suggestions not available, using fallback');
      return getFallbackSuggestions(query, maxResults);
    }
    
    throw new Error(`Failed to get suggestions: ${error.message}`);
  }
}

/**
 * Extract highlights from Kendra suggestion
 */
function extractHighlights(highlights) {
  if (!highlights || !Array.isArray(highlights)) {
    return [];
  }

  return highlights.map(h => ({
    beginOffset: h.BeginOffset,
    endOffset: h.EndOffset,
  }));
}

/**
 * Fallback suggestions when Kendra suggestions are not available
 * Provides common travel-related query suggestions
 */
function getFallbackSuggestions(query, maxResults) {
  const lowerQuery = query.toLowerCase();
  
  // Common travel search patterns
  const commonSuggestions = [
    'best beaches in Hawaii',
    'romantic destinations in Europe',
    'budget travel in Southeast Asia',
    'family-friendly resorts',
    'adventure activities in New Zealand',
    'luxury hotels in Paris',
    'cultural experiences in Japan',
    'food tours in Italy',
    'hiking trails in Switzerland',
    'beach resorts in Caribbean',
    'ski resorts in Colorado',
    'safari tours in Africa',
    'city breaks in Europe',
    'island hopping in Greece',
    'wine tasting in California',
    'historical sites in Rome',
    'shopping destinations in Dubai',
    'wellness retreats in Bali',
    'cruise destinations',
    'backpacking routes in South America',
  ];

  // Filter suggestions that start with or contain the query
  const matchingSuggestions = commonSuggestions
    .filter(suggestion => 
      suggestion.toLowerCase().includes(lowerQuery)
    )
    .slice(0, maxResults)
    .map(text => ({
      text,
      highlights: [],
    }));

  return matchingSuggestions;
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
      'Access-Control-Allow-Methods': 'GET,OPTIONS',
    },
    body: JSON.stringify(data),
  };
}

/**
 * Error response helper
 */
function errorResponse(message, statusCode = 500) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      'Access-Control-Allow-Methods': 'GET,OPTIONS',
    },
    body: JSON.stringify({
      error: message,
      statusCode,
    }),
  };
}

// Export for testing
exports.parseQueryParameters = parseQueryParameters;
exports.getQuerySuggestions = getQuerySuggestions;
exports.getFallbackSuggestions = getFallbackSuggestions;
exports.extractHighlights = extractHighlights;
exports.setKendraClient = setKendraClient;
