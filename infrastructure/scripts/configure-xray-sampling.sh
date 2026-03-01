#!/bin/bash

# Script to configure AWS X-Ray sampling rules for Travel AI application
# This script creates or updates X-Ray sampling rules to optimize costs while maintaining visibility

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get the directory of this script
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
CONFIG_DIR="$SCRIPT_DIR/../config"
SAMPLING_RULES_FILE="$CONFIG_DIR/xray-sampling-rules.json"

echo -e "${GREEN}AWS X-Ray Sampling Rules Configuration${NC}"
echo "========================================"
echo ""

# Check if sampling rules file exists
if [ ! -f "$SAMPLING_RULES_FILE" ]; then
    echo -e "${RED}Error: Sampling rules file not found at $SAMPLING_RULES_FILE${NC}"
    exit 1
fi

echo "Sampling rules file: $SAMPLING_RULES_FILE"
echo ""

# Validate JSON
echo "Validating sampling rules JSON..."
if ! jq empty "$SAMPLING_RULES_FILE" 2>/dev/null; then
    echo -e "${RED}Error: Invalid JSON in sampling rules file${NC}"
    exit 1
fi
echo -e "${GREEN}✓ JSON validation passed${NC}"
echo ""

# Get AWS region
AWS_REGION=${AWS_REGION:-us-east-1}
echo "AWS Region: $AWS_REGION"
echo ""

# Function to create or update a sampling rule
create_or_update_rule() {
    local rule_json=$1
    local rule_name=$(echo "$rule_json" | jq -r '.RuleName // .description')
    
    echo "Processing rule: $rule_name"
    
    # Check if rule exists
    existing_rule=$(aws xray get-sampling-rules \
        --region "$AWS_REGION" \
        --query "SamplingRuleRecords[?SamplingRule.RuleName=='$rule_name'].SamplingRule" \
        --output json 2>/dev/null || echo "[]")
    
    if [ "$(echo "$existing_rule" | jq length)" -gt 0 ]; then
        echo "  Rule exists, updating..."
        
        # Update existing rule
        if aws xray update-sampling-rule \
            --region "$AWS_REGION" \
            --cli-input-json "$rule_json" 2>/dev/null; then
            echo -e "  ${GREEN}✓ Rule updated successfully${NC}"
        else
            echo -e "  ${YELLOW}⚠ Failed to update rule (may not have changed)${NC}"
        fi
    else
        echo "  Rule does not exist, creating..."
        
        # Create new rule
        if aws xray create-sampling-rule \
            --region "$AWS_REGION" \
            --cli-input-json "$rule_json" 2>/dev/null; then
            echo -e "  ${GREEN}✓ Rule created successfully${NC}"
        else
            echo -e "  ${RED}✗ Failed to create rule${NC}"
        fi
    fi
    echo ""
}

# Parse and process each rule
echo "Processing sampling rules..."
echo ""

# Extract rules array from the JSON file
rules=$(jq -c '.rules[]' "$SAMPLING_RULES_FILE")

# Counter for rules
rule_count=0

# Process each rule
while IFS= read -r rule; do
    ((rule_count++))
    
    # Convert rule to AWS CLI format
    rule_name="TravelAI-Rule-$rule_count"
    
    # Extract rule properties
    priority=$(echo "$rule" | jq -r '.priority')
    description=$(echo "$rule" | jq -r '.description')
    service_name=$(echo "$rule" | jq -r '.serviceName')
    http_method=$(echo "$rule" | jq -r '.httpMethod')
    url_path=$(echo "$rule" | jq -r '.urlPath')
    reservoir_size=$(echo "$rule" | jq -r '.reservoirSize')
    fixed_rate=$(echo "$rule" | jq -r '.fixedRate')
    host=$(echo "$rule" | jq -r '.host')
    service_type=$(echo "$rule" | jq -r '.serviceType')
    resource_arn=$(echo "$rule" | jq -r '.resourceARN')
    
    # Create AWS CLI compatible JSON
    aws_rule=$(cat <<EOF
{
  "SamplingRule": {
    "RuleName": "$rule_name",
    "Priority": $priority,
    "FixedRate": $fixed_rate,
    "ReservoirSize": $reservoir_size,
    "ServiceName": "$service_name",
    "ServiceType": "$service_type",
    "Host": "$host",
    "HTTPMethod": "$http_method",
    "URLPath": "$url_path",
    "Version": 1,
    "ResourceARN": "$resource_arn",
    "Attributes": {}
  }
}
EOF
)
    
    # Create or update the rule
    create_or_update_rule "$aws_rule"
    
done <<< "$rules"

echo -e "${GREEN}Sampling rules configuration complete!${NC}"
echo ""
echo "Summary:"
echo "  Total rules processed: $rule_count"
echo ""

# Display current sampling rules
echo "Current sampling rules:"
aws xray get-sampling-rules \
    --region "$AWS_REGION" \
    --query 'SamplingRuleRecords[?starts_with(SamplingRule.RuleName, `TravelAI`)].SamplingRule.[RuleName, Priority, FixedRate, URLPath]' \
    --output table

echo ""
echo -e "${GREEN}Done!${NC}"
echo ""
echo "To view sampling statistics:"
echo "  aws xray get-sampling-statistic-summaries --region $AWS_REGION"
echo ""
echo "To view in AWS Console:"
echo "  https://console.aws.amazon.com/xray/home?region=$AWS_REGION#/sampling"
