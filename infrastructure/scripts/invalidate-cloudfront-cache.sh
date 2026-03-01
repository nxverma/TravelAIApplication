#!/bin/bash

# invalidate-cloudfront-cache.sh
# Script to invalidate CloudFront cache for Amplify deployments
# This is useful when you need to force cache refresh after deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to display usage
usage() {
    echo "Usage: $0 <environment> [paths]"
    echo ""
    echo "Arguments:"
    echo "  environment    Environment name (dev, staging, production)"
    echo "  paths          Optional: Specific paths to invalidate (default: /*)"
    echo ""
    echo "Examples:"
    echo "  $0 dev                    # Invalidate all files in dev"
    echo "  $0 production             # Invalidate all files in production"
    echo "  $0 dev /index.html        # Invalidate specific file"
    echo "  $0 staging '/assets/*'    # Invalidate all assets"
    echo ""
    exit 1
}

# Check if environment is provided
if [ -z "$1" ]; then
    echo -e "${RED}Error: Environment required${NC}"
    usage
fi

ENVIRONMENT=$1
PATHS=${2:-"/*"}

echo -e "${BLUE}🔄 CloudFront Cache Invalidation${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "   Environment: ${ENVIRONMENT}"
echo -e "   Paths: ${PATHS}"
echo ""

# Get Amplify App ID from CloudFormation outputs
echo -e "${BLUE}📋 Getting Amplify App ID...${NC}"
APP_ID=$(aws cloudformation describe-stacks \
    --stack-name "TravelAIStack-${ENVIRONMENT}" \
    --query "Stacks[0].Outputs[?OutputKey=='AmplifyAppId'].OutputValue" \
    --output text 2>/dev/null || echo "")

if [ -z "$APP_ID" ]; then
    echo -e "${RED}❌ Could not find Amplify App ID${NC}"
    echo -e "   ℹ️  Make sure the stack is deployed: TravelAIStack-${ENVIRONMENT}"
    exit 1
fi

echo -e "   ${GREEN}✅ Amplify App ID: ${APP_ID}${NC}"
echo ""

# Get CloudFront Distribution ID
echo -e "${BLUE}🔍 Finding CloudFront Distribution...${NC}"

# Method 1: Try to get from Amplify app
DISTRIBUTION_ID=$(aws amplify get-app --app-id "$APP_ID" \
    --query "app.defaultDomain" \
    --output text 2>/dev/null | cut -d. -f1 || echo "")

if [ -z "$DISTRIBUTION_ID" ]; then
    # Method 2: Search CloudFront distributions for Amplify origin
    echo -e "   ℹ️  Searching CloudFront distributions..."
    DISTRIBUTION_ID=$(aws cloudfront list-distributions \
        --query "DistributionList.Items[?contains(Origins.Items[0].DomainName, 'amplifyapp')].Id" \
        --output text 2>/dev/null | head -1 || echo "")
fi

if [ -z "$DISTRIBUTION_ID" ]; then
    echo -e "${RED}❌ Could not find CloudFront Distribution${NC}"
    echo -e "   ℹ️  CloudFront may not be provisioned yet"
    echo -e "   ℹ️  Wait a few minutes after first deployment"
    exit 1
fi

echo -e "   ${GREEN}✅ Distribution ID: ${DISTRIBUTION_ID}${NC}"
echo ""

# Create invalidation
echo -e "${BLUE}🚀 Creating cache invalidation...${NC}"

CALLER_REFERENCE="invalidation-$(date +%s)"

INVALIDATION_OUTPUT=$(aws cloudfront create-invalidation \
    --distribution-id "$DISTRIBUTION_ID" \
    --paths "$PATHS" \
    --query "Invalidation.{Id:Id,Status:Status,CreateTime:CreateTime}" \
    --output json 2>&1)

if [ $? -eq 0 ]; then
    INVALIDATION_ID=$(echo "$INVALIDATION_OUTPUT" | jq -r '.Id')
    STATUS=$(echo "$INVALIDATION_OUTPUT" | jq -r '.Status')
    CREATE_TIME=$(echo "$INVALIDATION_OUTPUT" | jq -r '.CreateTime')
    
    echo -e "   ${GREEN}✅ Invalidation created successfully${NC}"
    echo ""
    echo -e "   📋 Invalidation ID: ${INVALIDATION_ID}"
    echo -e "   📊 Status: ${STATUS}"
    echo -e "   🕐 Created: ${CREATE_TIME}"
    echo ""
    
    # Wait for invalidation to complete (optional)
    echo -e "${BLUE}⏳ Waiting for invalidation to complete...${NC}"
    echo -e "   ℹ️  This typically takes 5-15 minutes"
    echo ""
    
    # Poll status every 30 seconds
    WAIT_COUNT=0
    MAX_WAIT=20  # 10 minutes max
    
    while [ $WAIT_COUNT -lt $MAX_WAIT ]; do
        CURRENT_STATUS=$(aws cloudfront get-invalidation \
            --distribution-id "$DISTRIBUTION_ID" \
            --id "$INVALIDATION_ID" \
            --query "Invalidation.Status" \
            --output text 2>/dev/null || echo "Unknown")
        
        if [ "$CURRENT_STATUS" = "Completed" ]; then
            echo -e "   ${GREEN}✅ Invalidation completed!${NC}"
            break
        elif [ "$CURRENT_STATUS" = "Unknown" ]; then
            echo -e "   ${YELLOW}⚠️  Could not check status${NC}"
            break
        else
            echo -e "   ⏳ Status: ${CURRENT_STATUS} (waiting...)"
            sleep 30
            ((WAIT_COUNT++))
        fi
    done
    
    if [ $WAIT_COUNT -ge $MAX_WAIT ]; then
        echo -e "   ${YELLOW}⚠️  Invalidation still in progress${NC}"
        echo -e "   ℹ️  Check status later with:"
        echo -e "   aws cloudfront get-invalidation --distribution-id $DISTRIBUTION_ID --id $INVALIDATION_ID"
    fi
    
else
    echo -e "${RED}❌ Failed to create invalidation${NC}"
    echo -e "   Error: $INVALIDATION_OUTPUT"
    exit 1
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ Cache invalidation process complete${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Cost information
echo -e "${YELLOW}💰 Cost Information:${NC}"
echo -e "   • First 1,000 invalidation paths per month: FREE"
echo -e "   • Additional paths: \$0.005 per path"
echo -e "   • Wildcard paths (/*) count as 1 path"
echo ""

# Verification
echo -e "${BLUE}🔍 Verification:${NC}"
echo -e "   • Wait 5-15 minutes for invalidation to complete"
echo -e "   • Clear your browser cache"
echo -e "   • Test with: curl -I https://your-domain.com"
echo -e "   • Look for 'X-Cache: Miss from cloudfront' on first request"
echo ""

exit 0
