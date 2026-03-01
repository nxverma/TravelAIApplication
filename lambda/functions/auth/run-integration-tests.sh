#!/bin/bash

# Integration Test Runner Script
# This script loads environment variables and runs integration tests

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Travel AI Authentication Integration Tests ===${NC}\n"

# Check if .env.integration exists
if [ ! -f .env.integration ]; then
    echo -e "${YELLOW}Warning: .env.integration file not found${NC}"
    echo -e "Creating from example file...\n"
    
    if [ -f .env.integration.example ]; then
        cp .env.integration.example .env.integration
        echo -e "${YELLOW}Please edit .env.integration with your AWS configuration${NC}"
        echo -e "${YELLOW}Then run this script again${NC}\n"
        exit 1
    else
        echo -e "${RED}Error: .env.integration.example not found${NC}"
        exit 1
    fi
fi

# Load environment variables
echo -e "${GREEN}Loading environment variables...${NC}"
export $(cat .env.integration | grep -v '^#' | xargs)

# Verify required variables
REQUIRED_VARS=("USER_POOL_ID" "USER_POOL_CLIENT_ID" "USERS_TABLE" "AWS_REGION")
MISSING_VARS=()

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
    echo -e "${RED}Error: Missing required environment variables:${NC}"
    for var in "${MISSING_VARS[@]}"; do
        echo -e "  - $var"
    done
    echo -e "\n${YELLOW}Please configure these in .env.integration${NC}\n"
    exit 1
fi

# Display configuration
echo -e "${GREEN}Configuration:${NC}"
echo -e "  AWS Region: ${AWS_REGION}"
echo -e "  User Pool ID: ${USER_POOL_ID}"
echo -e "  Users Table: ${USERS_TABLE}"
echo -e ""

# Check AWS credentials
echo -e "${GREEN}Checking AWS credentials...${NC}"
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "${RED}Error: AWS credentials not configured${NC}"
    echo -e "${YELLOW}Please run 'aws configure' or set AWS credentials${NC}\n"
    exit 1
fi

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo -e "${GREEN}AWS Account: ${ACCOUNT_ID}${NC}\n"

# Run integration tests
echo -e "${GREEN}Running integration tests...${NC}\n"
npm run test:integration

# Check exit code
if [ $? -eq 0 ]; then
    echo -e "\n${GREEN}✓ Integration tests passed!${NC}\n"
else
    echo -e "\n${RED}✗ Integration tests failed${NC}\n"
    exit 1
fi
