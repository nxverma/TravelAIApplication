# Search Service Quick Start Guide

## Overview

The Travel AI Application uses Amazon Kendra for semantic search of travel destinations, hotels, and activities. This guide provides quick instructions for setting up and using the search service.

## Architecture Decision: Kendra vs Pinecone

**Decision**: Amazon Kendra ✅

**Rationale**:
- Native AWS integration with existing services (Lambda, DynamoDB, Bedrock)
- Serverless and fully managed
- Built-in security with IAM
- No external dependencies
- Better cost predictability
- Seamless integration with AWS Bedrock for AI features

## Quick Start

### 1. Deploy Infrastructure

```bash
cd infrastructure
npm install
npm run build
npm run deploy
```

This will create:
- Amazon Kendra index (Developer Edition for dev, Enterprise for prod)
- S3 bucket for data source
- IAM roles with appropriate permissions
- S3 data source connector

### 2. Upload Travel Data

```bash
# Upload sample data
./scripts/upload-travel-data.sh dev

# Or upload your own data
aws s3 sync ./your-data/ s3://travel-ai-kendra-data-dev/travel-data/
```

### 3. Sync Kendra Index

```bash
# Get the Kendra index ID
export KENDRA_INDEX_ID=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`KendraIndexId`].OutputValue' \
  --output text)

# Get the data source ID
export DATA_SOURCE_ID=$(aws kendra list-data-sources \
  --index-id $KENDRA_INDEX_ID \
  --query 'SummaryItems[0].Id' \
  --output text)

# Start sync job
aws kendra start-data-source-sync-job \
  --index-id $KENDRA_INDEX_ID \
  --id $DATA_SOURCE_ID

# Monitor sync status
aws kendra list-data-source-sync-jobs \
  --index-id $KENDRA_INDEX_ID \
  --id $DATA_SOURCE_ID
```

### 4. Test Search

```bash
# Query Kendra
aws kendra query \
  --index-id $KENDRA_INDEX_ID \
  --query-text "romantic destinations in Europe"
```

## Lambda Integration

### Environment Variables

Add these to your Lambda function:

```typescript
KENDRA_INDEX_ID=<from CloudFormation output>
AWS_REGION=us-east-1
```

### Example Lambda Code

```typescript
import { KendraClient, QueryCommand } from '@aws-sdk/client-kendra';

const kendra = new KendraClient({ region: process.env.AWS_REGION });

export async function searchTravel(query: string, filters?: any) {
  const command = new QueryCommand({
    IndexId: process.env.KENDRA_INDEX_ID,
    QueryText: query,
    AttributeFilter: filters,
    PageSize: 10,
  });

  const response = await kendra.send(command);
  
  return response.ResultItems?.map(item => ({
    id: item.DocumentId,
    title: item.DocumentTitle?.Text,
    excerpt: item.DocumentExcerpt?.Text,
    score: item.ScoreAttributes?.ScoreConfidence,
    attributes: item.DocumentAttributes,
  }));
}

// Example with filters
const results = await searchTravel('beach destinations', {
  AndAllFilters: [
    {
      EqualsTo: {
        Key: 'category',
        Value: { StringValue: 'destination' }
      }
    },
    {
      EqualsTo: {
        Key: 'price_range',
        Value: { StringValue: 'budget' }
      }
    }
  ]
});
```

## Document Format

Travel data documents should follow this structure:

```json
{
  "DocumentId": "unique-id",
  "Title": "Document Title",
  "ContentType": "PLAIN_TEXT",
  "Content": "Searchable text content...",
  "Attributes": {
    "_category": "document_category",
    "_source_uri": "https://example.com/source",
    "category": "destination|hotel|activity",
    "location": "City, Country",
    "rating": 5,
    "price_range": "budget|moderate|luxury",
    "region": "Europe"
  }
}
```

## Available Filters

Use these attributes for filtering search results:

- **category**: destination, hotel, activity
- **location**: City, Country
- **rating**: 1-5 (numeric)
- **price_range**: budget, moderate, luxury
- **region**: Europe, Asia, Americas, Africa, Oceania

## Cost Estimates

### Developer Edition (Dev/Staging)
- **Fixed Cost**: ~$810/month
- **Includes**: 750 hours, 10,000 documents
- **Best for**: Development and testing

### Enterprise Edition (Production)
- **Fixed Cost**: ~$1,008/month
- **Includes**: 730 hours, 100,000 documents
- **Additional**: $0.40 per 1,000 queries
- **Best for**: Production workloads

### Cost Optimization
1. Use Developer Edition for non-production
2. Implement API Gateway caching (5-minute TTL)
3. Batch document uploads
4. Monitor and optimize query patterns

## Monitoring

### Key Metrics

Monitor these CloudWatch metrics:

```bash
# Query count
aws cloudwatch get-metric-statistics \
  --namespace AWS/Kendra \
  --metric-name IndexQueryCount \
  --dimensions Name=IndexId,Value=$KENDRA_INDEX_ID \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Sum

# Document count
aws cloudwatch get-metric-statistics \
  --namespace AWS/Kendra \
  --metric-name IndexDocumentCount \
  --dimensions Name=IndexId,Value=$KENDRA_INDEX_ID \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Average
```

### CloudWatch Logs

View Kendra logs:

```bash
aws logs tail /aws/kendra/TravelSearchIndex --follow
```

## Troubleshooting

### Issue: Documents not appearing in search

**Solution**:
1. Check sync job status
2. Verify document format
3. Check S3 bucket permissions
4. Review CloudWatch logs

```bash
# Check sync status
aws kendra list-data-source-sync-jobs \
  --index-id $KENDRA_INDEX_ID \
  --id $DATA_SOURCE_ID

# View logs
aws logs tail /aws/kendra/TravelSearchIndex --since 1h
```

### Issue: High query latency

**Solution**:
1. Enable API Gateway caching
2. Optimize query filters
3. Check index capacity
4. Consider upgrading to Enterprise Edition

### Issue: Access denied errors

**Solution**:
1. Verify Lambda IAM role has Kendra permissions
2. Check Kendra index policy
3. Verify S3 bucket permissions

## Next Steps

1. **Implement Search Lambda**: Create the search orchestrator function (Task 4.3)
2. **Add Embeddings**: Implement vector embedding generation (Task 4.2)
3. **Add Filters**: Implement search filters and sorting (Task 4.4)
4. **Add Caching**: Implement API Gateway caching (Task 4.6)
5. **Write Tests**: Add unit and integration tests (Tasks 4.7-4.8)

## Resources

- [AI Stack Documentation](./ai-stack.md)
- [Kendra Developer Guide](https://docs.aws.amazon.com/kendra/)
- [Kendra API Reference](https://docs.aws.amazon.com/kendra/latest/APIReference/)
- [Sample Data README](../../sample-data/README.md)
