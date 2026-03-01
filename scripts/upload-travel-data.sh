#!/bin/bash

# Upload Travel Data to Kendra S3 Bucket
# This script uploads sample travel data to the S3 bucket for Kendra indexing

set -e

# Configuration
STAGE=${1:-dev}
BUCKET_NAME="travel-ai-kendra-data-${STAGE}"
DATA_DIR="./sample-data/travel-data"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Travel Data Upload Script ===${NC}"
echo -e "Stage: ${YELLOW}${STAGE}${NC}"
echo -e "Bucket: ${YELLOW}${BUCKET_NAME}${NC}"
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo -e "${RED}Error: AWS CLI is not installed${NC}"
    echo "Please install AWS CLI: https://aws.amazon.com/cli/"
    exit 1
fi

# Check if data directory exists
if [ ! -d "$DATA_DIR" ]; then
    echo -e "${YELLOW}Warning: Data directory not found: ${DATA_DIR}${NC}"
    echo "Creating sample data directory..."
    mkdir -p "$DATA_DIR"/{destinations,hotels,activities}
    echo -e "${GREEN}Created sample data directory structure${NC}"
    echo ""
    echo "Please add your travel data JSON files to:"
    echo "  - $DATA_DIR/destinations/"
    echo "  - $DATA_DIR/hotels/"
    echo "  - $DATA_DIR/activities/"
    exit 0
fi

# Check if bucket exists
if ! aws s3 ls "s3://${BUCKET_NAME}" 2>&1 > /dev/null; then
    echo -e "${RED}Error: S3 bucket does not exist: ${BUCKET_NAME}${NC}"
    echo "Please deploy the infrastructure first: npm run deploy"
    exit 1
fi

# Upload data
echo -e "${GREEN}Uploading travel data to S3...${NC}"
aws s3 sync "$DATA_DIR" "s3://${BUCKET_NAME}/travel-data/" \
    --exclude "*.DS_Store" \
    --exclude "*.gitkeep" \
    --delete

echo ""
echo -e "${GREEN}✓ Upload complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Get the Kendra index ID:"
echo "   aws cloudformation describe-stacks --stack-name TravelAIStack-${STAGE} --query 'Stacks[0].Outputs[?OutputKey==\`KendraIndexId\`].OutputValue' --output text"
echo ""
echo "2. Get the data source ID:"
echo "   aws kendra list-data-sources --index-id <KENDRA_INDEX_ID>"
echo ""
echo "3. Start a sync job:"
echo "   aws kendra start-data-source-sync-job --index-id <KENDRA_INDEX_ID> --id <DATA_SOURCE_ID>"
echo ""
echo "4. Check sync status:"
echo "   aws kendra list-data-source-sync-jobs --index-id <KENDRA_INDEX_ID> --id <DATA_SOURCE_ID>"
