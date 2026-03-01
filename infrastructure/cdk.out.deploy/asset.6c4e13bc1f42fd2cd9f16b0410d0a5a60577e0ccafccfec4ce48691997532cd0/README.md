# Search Service Lambda Functions

This directory contains Lambda functions for the Travel AI search service, including vector embedding generation and semantic search capabilities.

## Functions

### generate-embedding.js

Generates vector embeddings from text queries using Amazon Bedrock's Titan Embeddings model.

**Purpose**: Convert natural language search queries into vector embeddings for semantic search in Amazon Kendra.

**Input**:
```json
{
  "text": "Best beaches in Hawaii for surfing",
  "modelId": "amazon.titan-embed-text-v1" // optional
}
```

**Output**:
```json
{
  "embedding": [0.123, -0.456, ...], // 1536-dimensional vector
  "dimension": 1536,
  "modelId": "amazon.titan-embed-text-v1",
  "processingTimeMs": 245
}
```

**Features**:
- Supports Amazon Titan Embeddings (default)
- Automatic text normalization and truncation
- Input validation and error handling
- CORS-enabled responses
- Performance metrics

**Environment Variables**:
- `AWS_REGION`: AWS region for Bedrock service (default: us-east-1)

### search-orchestrator.js

Coordinates travel search operations using Amazon Kendra for semantic search and DynamoDB for data enrichment.

**Purpose**: Main search endpoint that orchestrates semantic search, filtering, and result enrichment.

**Endpoint**: `GET /search?q={query}&filters={filters}`

**Query Parameters**:
- `q` (required): Search query text
- `category`: Filter by category (destination|hotel|activity)
- `location`: Filter by location (e.g., "Paris")
- `region`: Filter by region (e.g., "Europe")
- `priceRange`: Filter by price range (budget|moderate|luxury)
- `minRating`: Minimum rating (1-5)
- `pageSize`: Results per page (default: 10, max: 50)
- `pageNumber`: Page number (default: 1)

**Example Request**:
```
GET /search?q=romantic destinations in Europe&category=destination&region=Europe&minRating=4&pageSize=20
```

**Output**:
```json
{
  "results": [
    {
      "documentId": "paris-001#destination",
      "title": "Paris, France",
      "excerpt": "The city of lights and romance...",
      "score": "HIGH",
      "name": "Paris, France",
      "description": "Full description from DynamoDB",
      "rating": 5,
      "images": ["paris1.jpg", "paris2.jpg"],
      "metadata": { "country": "France" },
      "locationId": "paris-001",
      "category": "destination"
    }
  ],
  "totalResults": 42,
  "pageSize": 20,
  "pageNumber": 1,
  "query": "romantic destinations in Europe",
  "filters": {
    "category": "destination",
    "region": "Europe",
    "minRating": 4
  },
  "processingTimeMs": 345
}
```

**Features**:
- Semantic search using Amazon Kendra
- Advanced filtering (category, location, region, price, rating)
- Result enrichment with DynamoDB data
- Pagination support
- Score-based filtering (HIGH, MEDIUM confidence)
- Graceful degradation (returns results even if enrichment fails)
- CORS-enabled responses
- Performance metrics

**Environment Variables**:
- `KENDRA_INDEX_ID`: Amazon Kendra index ID (required)
- `TRAVEL_DATA_TABLE`: DynamoDB table name for travel data (required)
- `AWS_REGION`: AWS region (default: us-east-1)

**Search Flow**:
1. Parse and validate query parameters
2. Build Kendra attribute filters from parameters
3. Execute semantic search in Kendra
4. Filter results by confidence score (MEDIUM or higher)
5. Enrich results with DynamoDB data (locationId, category, images, etc.)
6. Return paginated, enriched results

**Error Handling**:
- Returns 400 for missing/invalid query
- Returns 500 for Kendra errors
- Gracefully handles DynamoDB enrichment failures
- All errors logged to CloudWatch

### search-suggestions.js

Provides autocomplete/query suggestions as users type their search queries using Amazon Kendra's GetQuerySuggestions API.

**Purpose**: Deliver intelligent search suggestions to improve user experience and search accuracy.

**Endpoint**: `GET /search/suggestions?q={query}`

**Query Parameters**:
- `q` (required): Partial search query (minimum 2 characters)
- `maxResults`: Maximum number of suggestions (default: 10, max: 20)

**Example Request**:
```
GET /search/suggestions?q=beach&maxResults=5
```

**Output**:
```json
{
  "suggestions": [
    {
      "text": "beaches in Hawaii",
      "highlights": [
        { "beginOffset": 0, "endOffset": 5 }
      ]
    },
    {
      "text": "beach resorts in Caribbean",
      "highlights": [
        { "beginOffset": 0, "endOffset": 5 }
      ]
    }
  ],
  "query": "beach",
  "maxResults": 5,
  "processingTimeMs": 123
}
```

**Features**:
- Real-time query suggestions from Kendra
- Intelligent fallback to common travel queries
- Highlight matching text segments
- Fast response times (<200ms typical)
- Input validation (minimum 2 characters)
- CORS-enabled responses
- Performance metrics

**Environment Variables**:
- `KENDRA_INDEX_ID`: Amazon Kendra index ID (required)
- `AWS_REGION`: AWS region (default: us-east-1)

**Fallback Behavior**:
If Kendra query suggestions are not available or not enabled, the function automatically falls back to a curated list of common travel-related search patterns, ensuring users always receive helpful suggestions.

**Error Handling**:
- Returns 400 for queries less than 2 characters
- Returns 500 for unexpected errors
- Gracefully falls back to common suggestions when Kendra unavailable
- All errors logged to CloudWatch

## Testing

Run unit tests:
```bash
npm test
```

Run tests with coverage:
```bash
npm run test:coverage
```

Watch mode for development:
```bash
npm run test:watch
```

Run specific test file:
```bash
npm test -- search-orchestrator.test.js
```

## Deployment

These functions are deployed as part of the AI Stack using AWS CDK. See `infrastructure/lib/ai-stack.ts` for deployment configuration.

## Integration

The search functions integrate with:
- **Amazon Bedrock**: For generating vector embeddings
- **Amazon Kendra**: For semantic search and query suggestions
- **DynamoDB**: For enriching search results with full travel data
- **API Gateway**: For REST API access

## Performance

### generate-embedding.js
- Average latency: 200-300ms
- Embedding dimension: 1536 (Titan Embeddings)
- Max input length: 30,000 characters
- Concurrent execution: Scales automatically with Lambda

### search-orchestrator.js
- Average latency: 300-500ms (including enrichment)
- Kendra query: ~200ms
- DynamoDB enrichment: ~100ms
- Supports pagination for large result sets
- Concurrent execution: Scales automatically with Lambda

### search-suggestions.js
- Average latency: 100-200ms
- Kendra suggestions: ~100ms
- Fallback suggestions: <10ms
- Minimum query length: 2 characters
- Concurrent execution: Scales automatically with Lambda

## Security

- IAM role-based access to Bedrock, Kendra, and DynamoDB
- Input validation and sanitization
- No sensitive data in logs
- Encrypted in transit and at rest
- CORS configuration for frontend access
