# Sample Travel Data

This directory contains sample travel data in JSON format for Amazon Kendra indexing.

## Directory Structure

```
sample-data/travel-data/
├── destinations/     # Travel destination documents
├── hotels/          # Hotel and accommodation documents
└── activities/      # Activities and attractions documents
```

## Document Format

Each JSON file represents a document that will be indexed by Amazon Kendra. The format follows Kendra's document structure:

```json
{
  "DocumentId": "unique-document-id",
  "Title": "Document Title",
  "ContentType": "PLAIN_TEXT",
  "Content": "Full text content that will be searchable...",
  "Attributes": {
    "_category": "document_category",
    "_source_uri": "https://example.com/source",
    "category": "destination|hotel|activity",
    "location": "City, Country",
    "rating": 1-5,
    "price_range": "budget|moderate|luxury",
    "region": "Geographic region"
  }
}
```

## Field Descriptions

### Required Fields

- **DocumentId**: Unique identifier for the document (string)
- **Title**: Document title that appears in search results (string)
- **ContentType**: Content format, typically "PLAIN_TEXT" (string)
- **Content**: Full text content that will be indexed and searched (string)

### Attributes

Attributes are custom metadata fields that can be used for filtering and faceting:

- **_category**: Reserved Kendra field for document categorization
- **_source_uri**: Reserved Kendra field for source URL
- **category**: Travel data type (destination, hotel, activity)
- **location**: Geographic location (City, Country)
- **rating**: User rating on 1-5 scale (number)
- **price_range**: Budget category (budget, moderate, luxury)
- **region**: Geographic region (Europe, Asia, Americas, etc.)

## Adding New Documents

1. Create a new JSON file in the appropriate subdirectory
2. Follow the document format above
3. Ensure DocumentId is unique across all documents
4. Include relevant attributes for filtering
5. Write descriptive, searchable content

## Uploading to S3

Use the upload script to sync data to S3:

```bash
# Upload to development environment
./scripts/upload-travel-data.sh dev

# Upload to production environment
./scripts/upload-travel-data.sh prod
```

## Syncing with Kendra

After uploading to S3, trigger a Kendra data source sync:

```bash
# Get Kendra index ID
KENDRA_INDEX_ID=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`KendraIndexId`].OutputValue' \
  --output text)

# Get data source ID
DATA_SOURCE_ID=$(aws kendra list-data-sources \
  --index-id $KENDRA_INDEX_ID \
  --query 'SummaryItems[0].Id' \
  --output text)

# Start sync job
aws kendra start-data-source-sync-job \
  --index-id $KENDRA_INDEX_ID \
  --id $DATA_SOURCE_ID

# Check sync status
aws kendra list-data-source-sync-jobs \
  --index-id $KENDRA_INDEX_ID \
  --id $DATA_SOURCE_ID
```

## Best Practices

1. **Unique IDs**: Always use unique DocumentIds
2. **Descriptive Content**: Write detailed, searchable content
3. **Consistent Attributes**: Use consistent attribute values
4. **Regular Updates**: Keep data fresh and accurate
5. **Batch Uploads**: Upload multiple documents at once for efficiency
6. **Test Searches**: Verify documents appear in search results after syncing

## Example Queries

Once indexed, you can search for documents using natural language:

- "romantic destinations in Europe"
- "luxury hotels in Paris"
- "budget activities in Tokyo"
- "beach destinations for families"
- "5-star hotels with spa"

## Resources

- [Kendra Document Format](https://docs.aws.amazon.com/kendra/latest/dg/in-adding-documents.html)
- [Kendra Custom Attributes](https://docs.aws.amazon.com/kendra/latest/dg/custom-attributes.html)
- [Kendra Best Practices](https://docs.aws.amazon.com/kendra/latest/dg/best-practices.html)
