# AI Stack Documentation

## Overview

The AI Stack provides semantic search and AI capabilities for the Travel AI Application using Amazon Kendra and Amazon Bedrock.

**Components**:
- Amazon Kendra: Semantic search engine for travel data
- Amazon Bedrock: Foundation models for AI recommendations
- S3 Data Source: Storage for Kendra documents
- IAM Roles: Access control for AI services

## Components

### 1. Amazon Kendra Index

**Purpose**: Semantic search engine for travel destinations, hotels, and activities

**Configuration**:
- **Edition**: 
  - Development: `DEVELOPER_EDITION` (lower cost, suitable for testing)
  - Production: `ENTERPRISE_EDITION` (higher capacity and performance)
- **User Context Policy**: `USER_TOKEN` for personalized search results

**Document Metadata Fields**:
- `category` (STRING): Type of travel data (destination, hotel, activity, transportation)
- `location` (STRING): Geographic location
- `rating` (LONG): User rating (1-5 scale)
- `price_range` (STRING): Budget category (budget, moderate, luxury)
- `region` (STRING): Geographic region for filtering

### 2. S3 Data Source Bucket

**Purpose**: Storage for travel data documents that Kendra will index

**Configuration**:
- Encryption: S3-managed encryption (SSE-S3)
- Versioning: Enabled for data history
- Lifecycle: Old versions deleted after 30 days
- Public Access: Blocked
- Removal Policy:
  - Development: `DESTROY` (auto-delete on stack deletion)
  - Production: `RETAIN` (preserve data)

**Data Structure**:
```
s3://travel-ai-kendra-data-{stage}/
└── travel-data/
    ├── destinations/
    │   ├── destination-001.json
    │   └── destination-002.json
    ├── hotels/
    │   ├── hotel-001.json
    │   └── hotel-002.json
    └── activities/
        ├── activity-001.json
        └── activity-002.json
```

### 3. Amazon Bedrock Models

**Purpose**: Foundation models for AI-powered travel recommendations

**Configured Models**:

1. **Claude 3 Sonnet** (`anthropic.claude-3-sonnet-20240229-v1:0`)
   - Primary model for travel recommendations
   - High-quality, nuanced responses
   - Best for complex travel planning queries

2. **Claude 3 Haiku** (`anthropic.claude-3-haiku-20240307-v1:0`)
   - Fast response model for quick queries
   - Cost-effective for high-volume requests
   - Good for search suggestions

3. **Titan Embeddings G1 - Text** (`amazon.titan-embed-text-v1`)
   - Generate vector embeddings for semantic search
   - 1,536-dimensional embeddings
   - Fast and cost-effective

4. **Titan Text G1 - Express** (`amazon.titan-text-express-v1`)
   - Backup model for text generation
   - Fast and cost-effective
   - Good for simple content generation

**Setup Required**: Model access must be enabled manually in the AWS Bedrock console. See [Bedrock Setup Guide](./bedrock-setup.md) for detailed instructions.

**Environment Variables**: The stack exports model IDs as environment variables for Lambda functions:
- `BEDROCK_RECOMMENDATION_MODEL`: Claude 3 Sonnet
- `BEDROCK_FAST_MODEL`: Claude 3 Haiku
- `BEDROCK_EMBEDDING_MODEL`: Titan Embeddings
- `BEDROCK_TEXT_MODEL`: Titan Text Express

### 4. IAM Roles

#### Kendra Index Role
**Purpose**: Allows Kendra to write logs and metrics

**Permissions**:
- CloudWatch Logs: Create log groups/streams, write logs
- CloudWatch Metrics: Put metric data
- S3: Read access to data source bucket

#### Kendra Data Source Role
**Purpose**: Allows Kendra to sync data from S3

**Permissions**:
- S3: Read access to data source bucket
- Kendra: BatchPutDocument, BatchDeleteDocument

## Usage

### Deploying the Stack

The AI Stack is automatically deployed as part of the main TravelAIStack:

```bash
# Deploy to development
cdk deploy --context stage=dev

# Deploy to production
cdk deploy --context stage=prod
```

### Uploading Travel Data

Upload JSON documents to the S3 bucket for indexing:

```bash
# Upload a destination document
aws s3 cp destination.json s3://travel-ai-kendra-data-dev/travel-data/destinations/

# Upload multiple documents
aws s3 sync ./travel-data/ s3://travel-ai-kendra-data-dev/travel-data/
```

### Document Format

Travel data documents should follow this format:

```json
{
  "DocumentId": "destination-paris-001",
  "Title": "Paris, France - The City of Light",
  "ContentType": "JSON",
  "Content": "Paris is the capital and most populous city of France...",
  "Attributes": {
    "category": "destination",
    "location": "Paris, France",
    "rating": 5,
    "price_range": "moderate",
    "region": "Europe"
  }
}
```

### Syncing Data Source

After uploading documents, trigger a data source sync:

```bash
# Get the data source ID
aws kendra list-data-sources --index-id <KENDRA_INDEX_ID>

# Start sync
aws kendra start-data-source-sync-job \
  --index-id <KENDRA_INDEX_ID> \
  --id <DATA_SOURCE_ID>

# Check sync status
aws kendra list-data-source-sync-jobs \
  --index-id <KENDRA_INDEX_ID> \
  --id <DATA_SOURCE_ID>
```

### Querying Kendra from Lambda

Example Lambda function code to query Kendra:

```typescript
import { KendraClient, QueryCommand } from '@aws-sdk/client-kendra';

const kendra = new KendraClient({ region: 'us-east-1' });

async function searchTravel(query: string, filters?: any) {
  const command = new QueryCommand({
    IndexId: process.env.KENDRA_INDEX_ID,
    QueryText: query,
    AttributeFilter: filters,
    PageSize: 10,
  });

  const response = await kendra.send(command);
  return response.ResultItems;
}

// Example usage
const results = await searchTravel('romantic beach destinations', {
  EqualsTo: {
    Key: 'category',
    Value: { StringValue: 'destination' }
  }
});
```

## Cost Considerations

### Kendra Pricing

**Developer Edition** (recommended for dev/staging):
- Fixed cost: ~$810/month
- Includes: 750 hours of usage, 10,000 documents
- Best for: Development and testing

**Enterprise Edition** (recommended for production):
- Fixed cost: ~$1,008/month
- Includes: 730 hours of usage, 100,000 documents
- Additional capacity: Pay per query and document
- Best for: Production workloads

### Cost Optimization Tips

1. **Use Developer Edition for non-production environments**
2. **Implement caching** for frequent queries (API Gateway cache)
3. **Batch document uploads** to reduce sync operations
4. **Monitor query volume** and optimize search patterns
5. **Clean up unused documents** regularly

## Monitoring

### CloudWatch Metrics

Kendra automatically publishes metrics to CloudWatch:

- `IndexQueryCount`: Number of queries
- `IndexDocumentCount`: Number of indexed documents
- `DataSourceSyncJobCount`: Number of sync jobs
- `DataSourceSyncJobDuration`: Sync job duration

### CloudWatch Logs

Kendra logs are available in CloudWatch Logs:
- Log Group: `/aws/kendra/<index-name>`
- Retention: 30 days (configurable)

### Alarms

Consider setting up alarms for:
- High query latency (> 2 seconds)
- Failed sync jobs
- Document indexing errors
- Query error rate

## Security

### Data Encryption

- **At Rest**: S3 bucket uses SSE-S3 encryption
- **In Transit**: All API calls use TLS 1.2+

### Access Control

- Kendra index is not publicly accessible
- Lambda functions use IAM roles with least privilege
- S3 bucket blocks all public access

### User Context

Kendra supports user context for personalized results:
- Pass user token in query requests
- Filter results based on user permissions
- Track user-specific search patterns

## Troubleshooting

### Common Issues

**Issue**: Documents not appearing in search results
- **Solution**: Check data source sync status, verify document format

**Issue**: High query latency
- **Solution**: Implement caching, optimize query filters, check index capacity

**Issue**: Sync job failures
- **Solution**: Verify S3 permissions, check document format, review CloudWatch logs

**Issue**: Access denied errors
- **Solution**: Verify IAM role permissions, check resource policies

### Debug Commands

```bash
# Check index status
aws kendra describe-index --id <KENDRA_INDEX_ID>

# List data sources
aws kendra list-data-sources --index-id <KENDRA_INDEX_ID>

# Check sync job status
aws kendra list-data-source-sync-jobs \
  --index-id <KENDRA_INDEX_ID> \
  --id <DATA_SOURCE_ID>

# View CloudWatch logs
aws logs tail /aws/kendra/<index-name> --follow
```

## Future Enhancements

1. **Multiple Data Sources**: Add web crawler, database connector
2. **Custom Synonyms**: Define travel-specific synonyms
3. **Query Suggestions**: Implement autocomplete
4. **Relevance Tuning**: Adjust ranking based on user feedback
5. **Multi-language Support**: Add language-specific indexes
6. **Real-time Indexing**: Use DynamoDB Streams for instant updates

## References

- [Amazon Kendra Documentation](https://docs.aws.amazon.com/kendra/)
- [Kendra API Reference](https://docs.aws.amazon.com/kendra/latest/APIReference/)
- [Kendra Best Practices](https://docs.aws.amazon.com/kendra/latest/dg/best-practices.html)
- [Kendra Pricing](https://aws.amazon.com/kendra/pricing/)
