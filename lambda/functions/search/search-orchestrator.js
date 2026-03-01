/**
 * Search Orchestrator Lambda Function
 * 
 * Coordinates travel search operations using Amazon Kendra for semantic search
 * and DynamoDB for data enrichment
 * 
 * Endpoint: GET /search?q={query}&filters={filters}
 * Query Parameters:
 *   - q: Search query (required)
 *   - category: Filter by category (destination|hotel|activity)
 *   - location: Filter by location
 *   - region: Filter by region
 *   - priceRange: Filter by price range (budget|moderate|luxury)
 *   - minRating: Minimum rating (1-5)
 *   - maxRating: Maximum rating (1-5)
 *   - minPrice: Minimum price
 *   - maxPrice: Maximum price
 *   - duration: Filter by duration in days
 *   - interests: Comma-separated list of interests (beach,adventure,culture,food)
 *   - startDate: Filter by availability start date (ISO 8601)
 *   - endDate: Filter by availability end date (ISO 8601)
 *   - sortBy: Sort field (relevance|rating|price|date) (default: relevance)
 *   - sortOrder: Sort order (asc|desc) (default: desc)
 *   - pageSize: Results per page (default: 10, max: 50)
 *   - pageNumber: Page number (default: 1)
 * 
 * Response: { results, totalResults, pageSize, pageNumber, processingTimeMs }
 */

const { KendraClient, QueryCommand } = require('@aws-sdk/client-kendra');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, BatchGetCommand } = require('@aws-sdk/lib-dynamodb');
const { generateEmbedding } = require('./generate-embedding');
const searchCache = require('./search-cache');

// Environment variables
const KENDRA_INDEX_ID = process.env.KENDRA_INDEX_ID;
const TRAVEL_DATA_TABLE = process.env.TRAVEL_DATA_TABLE;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const CACHE_ENABLED = process.env.CACHE_ENABLED !== 'false'; // Default to enabled
const CACHE_TTL_MS = parseInt(process.env.CACHE_TTL_MS || '300000', 10); // Default 5 minutes

// Initialize AWS clients
const kendraClient = new KendraClient({ region: AWS_REGION });
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Constants
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
const KENDRA_SCORE_THRESHOLD = 'MEDIUM'; // VERY_HIGH, HIGH, MEDIUM, LOW
const VALID_SORT_FIELDS = ['relevance', 'rating', 'price', 'date'];
const VALID_SORT_ORDERS = ['asc', 'desc'];
const DEFAULT_SORT_BY = 'relevance';
const DEFAULT_SORT_ORDER = 'desc';

/**
 * Lambda handler for search orchestration
 */
exports.handler = async (event) => {
  console.log('Search request received:', JSON.stringify(event, null, 2));
  const startTime = Date.now();

  try {
    // Parse query parameters
    const params = parseQueryParameters(event);
    console.log('Parsed parameters:', params);

    // Validate search query
    if (!params.query || params.query.trim().length === 0) {
      return errorResponse('Search query is required', 400);
    }

    // Generate cache key
    const cacheKey = searchCache.generateCacheKey(
      params.query,
      params.filters,
      params.sortBy,
      params.sortOrder,
      params.pageSize,
      params.pageNumber
    );

    // Check cache if enabled
    if (CACHE_ENABLED) {
      const cachedResults = searchCache.get(cacheKey);
      if (cachedResults) {
        const processingTime = Date.now() - startTime;
        console.log(`Cache hit! Returning cached results in ${processingTime}ms`);
        
        return successResponse({
          ...cachedResults,
          cached: true,
          processingTimeMs: processingTime,
        });
      }
      console.log('Cache miss, executing search...');
    }

    // Build Kendra attribute filters
    const attributeFilter = buildAttributeFilter(params);
    console.log('Attribute filter:', JSON.stringify(attributeFilter, null, 2));

    // Execute Kendra search
    console.log('Executing Kendra search...');
    const kendraResults = await searchKendra(
      params.query,
      attributeFilter,
      params.pageSize,
      params.pageNumber,
      params.sortBy,
      params.sortOrder
    );
    console.log(`Kendra returned ${kendraResults.results.length} results`);

    // Enrich results with DynamoDB data
    console.log('Enriching results with DynamoDB data...');
    const enrichedResults = await enrichResults(kendraResults.results);
    console.log(`Enriched ${enrichedResults.length} results`);

    // Apply client-side sorting if needed (for fields not supported by Kendra)
    const sortedResults = applySorting(enrichedResults, params.sortBy, params.sortOrder);

    const processingTime = Date.now() - startTime;
    console.log(`Search completed in ${processingTime}ms`);

    // Prepare response data
    const responseData = {
      results: sortedResults,
      totalResults: kendraResults.totalResults,
      pageSize: params.pageSize,
      pageNumber: params.pageNumber,
      query: params.query,
      filters: params.filters,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      cached: false,
      processingTimeMs: processingTime,
    };

    // Store in cache if enabled
    if (CACHE_ENABLED) {
      searchCache.set(cacheKey, responseData, CACHE_TTL_MS);
      console.log('Results cached successfully');
    }

    // Return success response
    return successResponse(responseData);

  } catch (error) {
    console.error('Search failed:', error);
    return errorResponse(
      error.message || 'Search failed. Please try again.',
      error.statusCode || 500
    );
  }
};

/**
 * Parse and validate query parameters
 */
function parseQueryParameters(event) {
  const queryParams = event.queryStringParameters || {};
  
  const query = queryParams.q || queryParams.query || '';
  const category = queryParams.category;
  const location = queryParams.location;
  const region = queryParams.region;
  const priceRange = queryParams.priceRange || queryParams.price_range;
  const minRating = queryParams.minRating ? parseFloat(queryParams.minRating) : null;
  const maxRating = queryParams.maxRating ? parseFloat(queryParams.maxRating) : null;
  const minPrice = queryParams.minPrice ? parseFloat(queryParams.minPrice) : null;
  const maxPrice = queryParams.maxPrice ? parseFloat(queryParams.maxPrice) : null;
  const duration = queryParams.duration ? parseInt(queryParams.duration, 10) : null;
  const interests = queryParams.interests ? queryParams.interests.split(',').map(i => i.trim()) : null;
  const startDate = queryParams.startDate;
  const endDate = queryParams.endDate;
  
  // Sorting parameters
  let sortBy = queryParams.sortBy || DEFAULT_SORT_BY;
  if (!VALID_SORT_FIELDS.includes(sortBy)) {
    sortBy = DEFAULT_SORT_BY;
  }
  
  let sortOrder = queryParams.sortOrder || DEFAULT_SORT_ORDER;
  if (!VALID_SORT_ORDERS.includes(sortOrder)) {
    sortOrder = DEFAULT_SORT_ORDER;
  }
  
  // Pagination parameters
  let pageSize = parseInt(queryParams.pageSize || DEFAULT_PAGE_SIZE, 10);
  pageSize = Math.min(Math.max(pageSize, 1), MAX_PAGE_SIZE);
  
  const pageNumber = Math.max(parseInt(queryParams.pageNumber || 1, 10), 1);

  return {
    query: query.trim(),
    category,
    location,
    region,
    priceRange,
    minRating,
    maxRating,
    minPrice,
    maxPrice,
    duration,
    interests,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    pageSize,
    pageNumber,
    filters: {
      category,
      location,
      region,
      priceRange,
      minRating,
      maxRating,
      minPrice,
      maxPrice,
      duration,
      interests,
      startDate,
      endDate,
    },
  };
}

/**
 * Build Kendra attribute filter from search parameters
 */
function buildAttributeFilter(params) {
  const filters = [];

  // Category filter
  if (params.category) {
    filters.push({
      EqualsTo: {
        Key: 'category',
        Value: { StringValue: params.category },
      },
    });
  }

  // Location filter
  if (params.location) {
    filters.push({
      ContainsAny: {
        Key: 'location',
        Value: { StringListValue: [params.location] },
      },
    });
  }

  // Region filter
  if (params.region) {
    filters.push({
      EqualsTo: {
        Key: 'region',
        Value: { StringValue: params.region },
      },
    });
  }

  // Price range filter
  if (params.priceRange) {
    filters.push({
      EqualsTo: {
        Key: 'price_range',
        Value: { StringValue: params.priceRange },
      },
    });
  }

  // Rating filters
  if (params.minRating !== null && params.minRating !== undefined && 
      params.maxRating !== null && params.maxRating !== undefined) {
    // Both min and max rating specified
    filters.push({
      AndAllFilters: [
        {
          GreaterThanOrEquals: {
            Key: 'rating',
            Value: { LongValue: params.minRating },
          },
        },
        {
          LessThanOrEquals: {
            Key: 'rating',
            Value: { LongValue: params.maxRating },
          },
        },
      ],
    });
  } else if (params.minRating !== null && params.minRating !== undefined) {
    // Only minimum rating specified
    filters.push({
      GreaterThanOrEquals: {
        Key: 'rating',
        Value: { LongValue: params.minRating },
      },
    });
  } else if (params.maxRating !== null && params.maxRating !== undefined) {
    // Only maximum rating specified
    filters.push({
      LessThanOrEquals: {
        Key: 'rating',
        Value: { LongValue: params.maxRating },
      },
    });
  }

  // Price filters
  if (params.minPrice !== null && params.minPrice !== undefined && 
      params.maxPrice !== null && params.maxPrice !== undefined) {
    // Both min and max price specified
    filters.push({
      AndAllFilters: [
        {
          GreaterThanOrEquals: {
            Key: 'price',
            Value: { LongValue: params.minPrice },
          },
        },
        {
          LessThanOrEquals: {
            Key: 'price',
            Value: { LongValue: params.maxPrice },
          },
        },
      ],
    });
  } else if (params.minPrice !== null && params.minPrice !== undefined) {
    // Only minimum price specified
    filters.push({
      GreaterThanOrEquals: {
        Key: 'price',
        Value: { LongValue: params.minPrice },
      },
    });
  } else if (params.maxPrice !== null && params.maxPrice !== undefined) {
    // Only maximum price specified
    filters.push({
      LessThanOrEquals: {
        Key: 'price',
        Value: { LongValue: params.maxPrice },
      },
    });
  }

  // Duration filter
  if (params.duration !== null && params.duration !== undefined) {
    filters.push({
      EqualsTo: {
        Key: 'duration',
        Value: { LongValue: params.duration },
      },
    });
  }

  // Interests filter (match any of the provided interests)
  if (params.interests && params.interests.length > 0) {
    filters.push({
      ContainsAny: {
        Key: 'interests',
        Value: { StringListValue: params.interests },
      },
    });
  }

  // Date range filters
  if (params.startDate) {
    filters.push({
      GreaterThanOrEquals: {
        Key: 'available_from',
        Value: { StringValue: params.startDate },
      },
    });
  }

  if (params.endDate) {
    filters.push({
      LessThanOrEquals: {
        Key: 'available_to',
        Value: { StringValue: params.endDate },
      },
    });
  }

  // Return combined filter or null if no filters
  if (filters.length === 0) {
    return null;
  }

  if (filters.length === 1) {
    return filters[0];
  }

  return {
    AndAllFilters: filters,
  };
}

/**
 * Execute semantic search using Amazon Kendra
 */
async function searchKendra(query, attributeFilter, pageSize, pageNumber, sortBy, sortOrder) {
  try {
    // Build sorting configuration for Kendra
    // Kendra only supports sorting by document attributes, not by relevance
    let sortingConfiguration = null;
    
    if (sortBy !== 'relevance') {
      // Map sortBy to Kendra document attribute key
      const attributeKeyMap = {
        rating: 'rating',
        price: 'price',
        date: 'created_date',
      };
      
      const attributeKey = attributeKeyMap[sortBy];
      
      if (attributeKey) {
        sortingConfiguration = {
          DocumentAttributeKey: attributeKey,
          SortOrder: sortOrder.toUpperCase(), // ASC or DESC
        };
      }
    }

    const command = new QueryCommand({
      IndexId: KENDRA_INDEX_ID,
      QueryText: query,
      AttributeFilter: attributeFilter,
      PageSize: pageSize,
      PageNumber: pageNumber,
      QueryResultTypeFilter: 'DOCUMENT', // Only return documents, not FAQ or answers
      SortingConfiguration: sortingConfiguration,
    });

    const response = await kendraClient.send(command);

    // Extract and format results
    const results = (response.ResultItems || [])
      .filter(item => {
        // Filter by score confidence threshold
        const confidence = item.ScoreAttributes?.ScoreConfidence;
        return confidence === 'VERY_HIGH' || confidence === 'HIGH' || confidence === 'MEDIUM';
      })
      .map(item => ({
        documentId: item.DocumentId,
        title: item.DocumentTitle?.Text || 'Untitled',
        excerpt: item.DocumentExcerpt?.Text || '',
        score: item.ScoreAttributes?.ScoreConfidence || 'UNKNOWN',
        attributes: extractAttributes(item.DocumentAttributes),
        highlights: extractHighlights(item.DocumentExcerpt?.Highlights),
      }));

    return {
      results,
      totalResults: response.TotalNumberOfResults || 0,
    };
  } catch (error) {
    console.error('Kendra search error:', error);
    throw new Error(`Kendra search failed: ${error.message}`);
  }
}

/**
 * Extract document attributes from Kendra result
 */
function extractAttributes(attributes) {
  if (!attributes || !Array.isArray(attributes)) {
    return {};
  }

  const extracted = {};
  
  attributes.forEach(attr => {
    const key = attr.Key;
    const value = attr.Value;

    if (value.StringValue) {
      extracted[key] = value.StringValue;
    } else if (value.LongValue !== undefined) {
      extracted[key] = value.LongValue;
    } else if (value.StringListValue) {
      extracted[key] = value.StringListValue;
    } else if (value.DateValue) {
      extracted[key] = value.DateValue;
    }
  });

  return extracted;
}

/**
 * Extract highlights from Kendra excerpt
 */
function extractHighlights(highlights) {
  if (!highlights || !Array.isArray(highlights)) {
    return [];
  }

  return highlights.map(h => ({
    beginOffset: h.BeginOffset,
    endOffset: h.EndOffset,
    topAnswer: h.TopAnswer || false,
  }));
}

/**
 * Enrich Kendra results with DynamoDB data
 */
async function enrichResults(results) {
  if (!results || results.length === 0) {
    return [];
  }

  try {
    // Extract location IDs and categories from document IDs
    // Expected format: locationId#category
    const keys = results
      .map(result => {
        const parts = result.documentId.split('#');
        if (parts.length === 2) {
          return {
            locationId: parts[0],
            category: parts[1],
          };
        }
        return null;
      })
      .filter(key => key !== null);

    if (keys.length === 0) {
      console.warn('No valid document IDs found for enrichment');
      return results;
    }

    // Batch get items from DynamoDB (max 100 items per request)
    const batchSize = 100;
    const batches = [];
    
    for (let i = 0; i < keys.length; i += batchSize) {
      batches.push(keys.slice(i, i + batchSize));
    }

    const dynamoResults = [];
    
    for (const batch of batches) {
      const command = new BatchGetCommand({
        RequestItems: {
          [TRAVEL_DATA_TABLE]: {
            Keys: batch,
          },
        },
      });

      const response = await docClient.send(command);
      const items = response.Responses?.[TRAVEL_DATA_TABLE] || [];
      dynamoResults.push(...items);
    }

    // Create a map of DynamoDB items by composite key
    const dataMap = new Map();
    dynamoResults.forEach(item => {
      const key = `${item.locationId}#${item.category}`;
      dataMap.set(key, item);
    });

    // Enrich Kendra results with DynamoDB data
    return results.map(result => {
      const dynamoData = dataMap.get(result.documentId);
      
      if (dynamoData) {
        return {
          ...result,
          name: dynamoData.name || result.title,
          description: dynamoData.description || result.excerpt,
          rating: dynamoData.ratings || result.attributes.rating,
          images: dynamoData.images || [],
          metadata: dynamoData.metadata || {},
          locationId: dynamoData.locationId,
          category: dynamoData.category,
        };
      }

      // Return original result if no DynamoDB data found
      return result;
    });

  } catch (error) {
    console.error('Error enriching results:', error);
    // Return original results if enrichment fails
    console.warn('Returning unenriched results due to error');
    return results;
  }
}

/**
 * Apply client-side sorting to results
 * Used for sorting by relevance or when Kendra sorting is not applicable
 */
function applySorting(results, sortBy, sortOrder) {
  if (!results || results.length === 0) {
    return results;
  }

  // Create a copy to avoid mutating the original array
  const sortedResults = [...results];

  // Define sort comparator based on sortBy field
  const comparator = (a, b) => {
    let aValue, bValue;

    switch (sortBy) {
      case 'relevance':
        // Sort by Kendra score confidence (VERY_HIGH > HIGH > MEDIUM > LOW)
        const scoreOrder = { VERY_HIGH: 4, HIGH: 3, MEDIUM: 2, LOW: 1, UNKNOWN: 0 };
        aValue = scoreOrder[a.score] || 0;
        bValue = scoreOrder[b.score] || 0;
        break;

      case 'rating':
        aValue = a.rating || a.attributes?.rating || 0;
        bValue = b.rating || b.attributes?.rating || 0;
        break;

      case 'price':
        aValue = a.price || a.attributes?.price || a.metadata?.price || 0;
        bValue = b.price || b.attributes?.price || b.metadata?.price || 0;
        break;

      case 'date':
        // Sort by created date or last updated date
        const aDate = a.createdDate || a.attributes?.created_date || a.metadata?.created_date || '1970-01-01';
        const bDate = b.createdDate || b.attributes?.created_date || b.metadata?.created_date || '1970-01-01';
        aValue = new Date(aDate).getTime();
        bValue = new Date(bDate).getTime();
        break;

      default:
        return 0;
    }

    // Apply sort order
    if (sortOrder === 'asc') {
      return aValue - bValue;
    } else {
      return bValue - aValue;
    }
  };

  sortedResults.sort(comparator);
  return sortedResults;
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
exports.buildAttributeFilter = buildAttributeFilter;
exports.extractAttributes = extractAttributes;
exports.searchKendra = searchKendra;
exports.enrichResults = enrichResults;
exports.applySorting = applySorting;
