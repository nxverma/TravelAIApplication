#!/bin/bash

# Upload Indian Travel Data to Production S3 and Sync with Kendra
# This script uploads travel data to S3 and triggers Kendra data source sync

set -e

# Configuration
AWS_PROFILE="awsaihack"
AWS_REGION="us-east-1"
S3_BUCKET="travel-ai-kendra-data-production"
KENDRA_INDEX_ID="be5ae66b-732e-4bce-94eb-f166706a25d9"

echo "========================================="
echo "Travel Data Upload to Production"
echo "========================================="
echo ""
echo "AWS Profile: $AWS_PROFILE"
echo "AWS Region: $AWS_REGION"
echo "S3 Bucket: $S3_BUCKET"
echo "Kendra Index: $KENDRA_INDEX_ID"
echo ""

# Check if AWS CLI is configured
if ! aws sts get-caller-identity --profile $AWS_PROFILE &> /dev/null; then
    echo "Error: AWS CLI not configured for profile $AWS_PROFILE"
    exit 1
fi

echo "Step 1: Uploading travel data to S3..."
echo "---------------------------------------"

# Upload destinations
echo "Uploading destinations..."
aws s3 sync travel-data/destinations/ s3://$S3_BUCKET/destinations/ \
    --profile $AWS_PROFILE \
    --region $AWS_REGION \
    --exclude "*.md" \
    --exclude "paris*" \
    --exclude "tokyo*"

# Upload hotels
echo "Uploading hotels..."
aws s3 sync travel-data/hotels/ s3://$S3_BUCKET/hotels/ \
    --profile $AWS_PROFILE \
    --region $AWS_REGION \
    --exclude "*.md" \
    --exclude "paris*"

# Upload activities (if exists)
if [ -d "travel-data/activities" ]; then
    echo "Uploading activities..."
    aws s3 sync travel-data/activities/ s3://$S3_BUCKET/activities/ \
        --profile $AWS_PROFILE \
        --region $AWS_REGION \
        --exclude "*.md"
fi

echo ""
echo "Step 2: Listing uploaded files..."
echo "---------------------------------------"
aws s3 ls s3://$S3_BUCKET/ --recursive --profile $AWS_PROFILE --region $AWS_REGION

echo ""
echo "Step 3: Getting Kendra data source ID..."
echo "---------------------------------------"

DATA_SOURCE_ID=$(aws kendra list-data-sources \
    --index-id $KENDRA_INDEX_ID \
    --profile $AWS_PROFILE \
    --region $AWS_REGION \
    --query 'SummaryItems[0].Id' \
    --output text)

if [ -z "$DATA_SOURCE_ID" ] || [ "$DATA_SOURCE_ID" == "None" ]; then
    echo "Error: Could not find Kendra data source"
    exit 1
fi

echo "Data Source ID: $DATA_SOURCE_ID"

echo ""
echo "Step 4: Starting Kendra data source sync..."
echo "---------------------------------------"

SYNC_JOB_ID=$(aws kendra start-data-source-sync-job \
    --index-id $KENDRA_INDEX_ID \
    --id $DATA_SOURCE_ID \
    --profile $AWS_PROFILE \
    --region $AWS_REGION \
    --query 'ExecutionId' \
    --output text)

echo "Sync Job ID: $SYNC_JOB_ID"

echo ""
echo "Step 5: Monitoring sync status..."
echo "---------------------------------------"
echo "This may take several minutes..."
echo ""

# Wait for sync to complete
MAX_ATTEMPTS=60
ATTEMPT=0
SLEEP_TIME=10

while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    SYNC_STATUS=$(aws kendra list-data-source-sync-jobs \
        --index-id $KENDRA_INDEX_ID \
        --id $DATA_SOURCE_ID \
        --profile $AWS_PROFILE \
        --region $AWS_REGION \
        --query "History[?ExecutionId=='$SYNC_JOB_ID'].Status" \
        --output text)
    
    echo "[$ATTEMPT/$MAX_ATTEMPTS] Sync Status: $SYNC_STATUS"
    
    if [ "$SYNC_STATUS" == "SUCCEEDED" ]; then
        echo ""
        echo "✓ Sync completed successfully!"
        
        # Get sync statistics
        echo ""
        echo "Sync Statistics:"
        echo "---------------------------------------"
        aws kendra list-data-source-sync-jobs \
            --index-id $KENDRA_INDEX_ID \
            --id $DATA_SOURCE_ID \
            --profile $AWS_PROFILE \
            --region $AWS_REGION \
            --query "History[?ExecutionId=='$SYNC_JOB_ID'].[StartTime,EndTime,Metrics]" \
            --output table
        
        break
    elif [ "$SYNC_STATUS" == "FAILED" ] || [ "$SYNC_STATUS" == "ABORTED" ]; then
        echo ""
        echo "✗ Sync failed with status: $SYNC_STATUS"
        
        # Get error details
        aws kendra list-data-source-sync-jobs \
            --index-id $KENDRA_INDEX_ID \
            --id $DATA_SOURCE_ID \
            --profile $AWS_PROFILE \
            --region $AWS_REGION \
            --query "History[?ExecutionId=='$SYNC_JOB_ID']" \
            --output json
        
        exit 1
    fi
    
    ATTEMPT=$((ATTEMPT + 1))
    sleep $SLEEP_TIME
done

if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then
    echo ""
    echo "⚠ Sync is still in progress after $((MAX_ATTEMPTS * SLEEP_TIME)) seconds"
    echo "Check status manually with:"
    echo "aws kendra list-data-source-sync-jobs --index-id $KENDRA_INDEX_ID --id $DATA_SOURCE_ID --profile $AWS_PROFILE --region $AWS_REGION"
fi

echo ""
echo "========================================="
echo "Upload Complete!"
echo "========================================="
echo ""
echo "Next Steps:"
echo "1. Test search queries in the application"
echo "2. Verify documents appear in search results"
echo "3. Check Kendra console for indexing status"
echo ""
echo "Example search queries to try:"
echo "- 'romantic destinations in India'"
echo "- 'luxury hotels in Rajasthan'"
echo "- 'beach destinations'"
echo "- 'tiger safari'"
echo "- 'yoga and spiritual places'"
echo ""
