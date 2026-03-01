#!/bin/bash

# Deploy CloudWatch Logs Insights Saved Queries
# This script creates saved queries in CloudWatch Logs Insights for log analysis

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default values
STAGE="${1:-dev}"
REGION="${AWS_REGION:-us-east-1}"
CONFIG_FILE="infrastructure/config/logs-insights-queries.json"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}CloudWatch Logs Insights Query Deployment${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Stage: $STAGE"
echo "Region: $REGION"
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo -e "${RED}Error: AWS CLI is not installed${NC}"
    exit 1
fi

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${RED}Error: jq is not installed. Please install jq to parse JSON.${NC}"
    exit 1
fi

# Check if config file exists
if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${RED}Error: Configuration file not found: $CONFIG_FILE${NC}"
    exit 1
fi

# Verify AWS credentials
echo "Verifying AWS credentials..."
if ! aws sts get-caller-identity --region "$REGION" &> /dev/null; then
    echo -e "${RED}Error: AWS credentials not configured or invalid${NC}"
    exit 1
fi
echo -e "${GREEN}✓ AWS credentials verified${NC}"
echo ""

# Get AWS account ID
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo "AWS Account ID: $ACCOUNT_ID"
echo ""

# Function to create or update a query
create_query() {
    local name="$1"
    local description="$2"
    local query_string="$3"
    local log_groups="$4"
    
    # Replace {stage} placeholder with actual stage
    log_groups=$(echo "$log_groups" | sed "s/{stage}/$STAGE/g")
    
    echo "Creating query: $name"
    
    # Check if query already exists
    existing_query=$(aws logs describe-query-definitions \
        --region "$REGION" \
        --query "queryDefinitions[?name=='$name'].queryDefinitionId" \
        --output text 2>/dev/null || echo "")
    
    if [ -n "$existing_query" ]; then
        echo "  Query already exists (ID: $existing_query), updating..."
        
        aws logs put-query-definition \
            --name "$name" \
            --query-definition-id "$existing_query" \
            --query-string "$query_string" \
            --log-group-names $log_groups \
            --region "$REGION" \
            > /dev/null
        
        echo -e "  ${GREEN}✓ Query updated${NC}"
    else
        echo "  Creating new query..."
        
        aws logs put-query-definition \
            --name "$name" \
            --query-string "$query_string" \
            --log-group-names $log_groups \
            --region "$REGION" \
            > /dev/null
        
        echo -e "  ${GREEN}✓ Query created${NC}"
    fi
}

# Parse and deploy queries
echo "Deploying saved queries..."
echo ""

query_count=$(jq '.queries | length' "$CONFIG_FILE")
echo "Found $query_count queries to deploy"
echo ""

for i in $(seq 0 $((query_count - 1))); do
    name=$(jq -r ".queries[$i].name" "$CONFIG_FILE")
    description=$(jq -r ".queries[$i].description" "$CONFIG_FILE")
    query_string=$(jq -r ".queries[$i].queryString" "$CONFIG_FILE")
    log_groups=$(jq -r ".queries[$i].logGroupNames | join(\" \")" "$CONFIG_FILE")
    
    create_query "$name" "$description" "$query_string" "$log_groups"
    echo ""
done

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "All queries have been deployed to CloudWatch Logs Insights."
echo "You can access them in the AWS Console:"
echo "  CloudWatch > Logs > Insights > Saved queries"
echo ""
echo "To run a query:"
echo "  1. Go to CloudWatch Logs Insights"
echo "  2. Select a saved query from the dropdown"
echo "  3. Select the time range"
echo "  4. Click 'Run query'"
echo ""
