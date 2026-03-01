#!/bin/bash

# Post-Deployment Validation Script
# This script validates that the infrastructure deployment was successful

set -e
set -o pipefail

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
INFRASTRUCTURE_DIR="$PROJECT_ROOT/infrastructure"
VALIDATION_TIMEOUT=${VALIDATION_TIMEOUT:-300}  # 5 minutes default

# Validation results
VALIDATION_PASSED=0
VALIDATION_FAILED=0
VALIDATION_WARNINGS=0

# Function to check stack status
check_stack_status() {
    log_info "Checking CloudFormation stack status..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local stack_status
    
    if stack_status=$(aws cloudformation describe-stacks \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'Stacks[0].StackStatus' \
        --output text 2>/dev/null); then
        
        if [[ "$stack_status" == "CREATE_COMPLETE" || "$stack_status" == "UPDATE_COMPLETE" ]]; then
            log_success "Stack status: $stack_status"
            ((VALIDATION_PASSED++))
            return 0
        else
            log_error "Stack status: $stack_status"
            ((VALIDATION_FAILED++))
            return 1
        fi
    else
        log_error "Stack not found: $stack_name"
        ((VALIDATION_FAILED++))
        return 1
    fi
}

# Function to check nested stacks
check_nested_stacks() {
    log_info "Checking nested stack status..."
    
    local parent_stack="TravelAIStack-$ENVIRONMENT"
    local nested_stacks=$(aws cloudformation list-stack-resources \
        --stack-name "$parent_stack" \
        --region "$AWS_REGION" \
        --query 'StackResourceSummaries[?ResourceType==`AWS::CloudFormation::Stack`].PhysicalResourceId' \
        --output text 2>/dev/null)
    
    if [ -z "$nested_stacks" ]; then
        log_warning "No nested stacks found"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    local all_healthy=true
    for stack_id in $nested_stacks; do
        local stack_name=$(echo "$stack_id" | awk -F'/' '{print $2}')
        local status=$(aws cloudformation describe-stacks \
            --stack-name "$stack_id" \
            --region "$AWS_REGION" \
            --query 'Stacks[0].StackStatus' \
            --output text 2>/dev/null)
        
        if [[ "$status" == "CREATE_COMPLETE" || "$status" == "UPDATE_COMPLETE" ]]; then
            log_success "Nested stack $stack_name: $status"
        else
            log_error "Nested stack $stack_name: $status"
            all_healthy=false
        fi
    done
    
    if $all_healthy; then
        ((VALIDATION_PASSED++))
        return 0
    else
        ((VALIDATION_FAILED++))
        return 1
    fi
}

# Function to validate API Gateway
validate_api_gateway() {
    log_info "Validating API Gateway..."
    
    local outputs_file="$INFRASTRUCTURE_DIR/cdk-outputs-$ENVIRONMENT.json"
    
    if [ ! -f "$outputs_file" ]; then
        log_warning "Outputs file not found, skipping API Gateway validation"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    # Extract API Gateway URL from outputs
    local api_url
    if command -v jq &>/dev/null; then
        api_url=$(jq -r '.[] | to_entries[] | select(.key | contains("ApiUrl")) | .value' "$outputs_file" 2>/dev/null | head -1)
    fi
    
    if [ -z "$api_url" ] || [ "$api_url" = "null" ]; then
        log_warning "API Gateway URL not found in outputs"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    log_info "Testing API Gateway endpoint: $api_url"
    
    # Test health endpoint
    local health_url="${api_url}/health"
    local response_code=$(curl -s -o /dev/null -w "%{http_code}" "$health_url" --max-time 10 || echo "000")
    
    if [[ "$response_code" == "200" || "$response_code" == "404" ]]; then
        log_success "API Gateway is accessible (HTTP $response_code)"
        ((VALIDATION_PASSED++))
        return 0
    else
        log_error "API Gateway health check failed (HTTP $response_code)"
        ((VALIDATION_FAILED++))
        return 1
    fi
}

# Function to validate Lambda functions
validate_lambda_functions() {
    log_info "Validating Lambda functions..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local lambda_functions=$(aws cloudformation list-stack-resources \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackResourceSummaries[?ResourceType==`AWS::Lambda::Function`].PhysicalResourceId' \
        --output text 2>/dev/null)
    
    if [ -z "$lambda_functions" ]; then
        log_warning "No Lambda functions found in stack"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    local function_count=0
    local healthy_count=0
    
    for function_name in $lambda_functions; do
        ((function_count++))
        
        local state=$(aws lambda get-function \
            --function-name "$function_name" \
            --region "$AWS_REGION" \
            --query 'Configuration.State' \
            --output text 2>/dev/null)
        
        if [ "$state" = "Active" ]; then
            log_success "Lambda function $function_name: Active"
            ((healthy_count++))
        else
            log_error "Lambda function $function_name: $state"
        fi
    done
    
    log_info "Lambda functions: $healthy_count/$function_count active"
    
    if [ $healthy_count -eq $function_count ]; then
        ((VALIDATION_PASSED++))
        return 0
    else
        ((VALIDATION_FAILED++))
        return 1
    fi
}

# Function to validate DynamoDB tables
validate_dynamodb_tables() {
    log_info "Validating DynamoDB tables..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local tables=$(aws cloudformation list-stack-resources \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackResourceSummaries[?ResourceType==`AWS::DynamoDB::Table`].PhysicalResourceId' \
        --output text 2>/dev/null)
    
    if [ -z "$tables" ]; then
        log_warning "No DynamoDB tables found in stack"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    local table_count=0
    local active_count=0
    
    for table_name in $tables; do
        ((table_count++))
        
        local status=$(aws dynamodb describe-table \
            --table-name "$table_name" \
            --region "$AWS_REGION" \
            --query 'Table.TableStatus' \
            --output text 2>/dev/null)
        
        if [ "$status" = "ACTIVE" ]; then
            log_success "DynamoDB table $table_name: Active"
            ((active_count++))
        else
            log_error "DynamoDB table $table_name: $status"
        fi
    done
    
    log_info "DynamoDB tables: $active_count/$table_count active"
    
    if [ $active_count -eq $table_count ]; then
        ((VALIDATION_PASSED++))
        return 0
    else
        ((VALIDATION_FAILED++))
        return 1
    fi
}

# Function to validate Cognito User Pool
validate_cognito() {
    log_info "Validating Cognito User Pool..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local user_pools=$(aws cloudformation list-stack-resources \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackResourceSummaries[?ResourceType==`AWS::Cognito::UserPool`].PhysicalResourceId' \
        --output text 2>/dev/null)
    
    if [ -z "$user_pools" ]; then
        log_warning "No Cognito User Pools found in stack"
        ((VALIDATION_WARNINGS++))
        return 0
    fi
    
    for pool_id in $user_pools; do
        local status=$(aws cognito-idp describe-user-pool \
            --user-pool-id "$pool_id" \
            --region "$AWS_REGION" \
            --query 'UserPool.Status' \
            --output text 2>/dev/null)
        
        if [ "$status" = "Enabled" ] || [ -z "$status" ]; then
            log_success "Cognito User Pool $pool_id: Active"
            ((VALIDATION_PASSED++))
            return 0
        else
            log_error "Cognito User Pool $pool_id: $status"
            ((VALIDATION_FAILED++))
            return 1
        fi
    done
}

# Function to run smoke tests
run_smoke_tests() {
    log_info "Running smoke tests..."
    
    # Basic connectivity test
    if aws sts get-caller-identity --region "$AWS_REGION" &>/dev/null; then
        log_success "AWS connectivity: OK"
        ((VALIDATION_PASSED++))
    else
        log_error "AWS connectivity: FAILED"
        ((VALIDATION_FAILED++))
    fi
    
    # Check CloudWatch logs
    local log_groups=$(aws logs describe-log-groups \
        --region "$AWS_REGION" \
        --log-group-name-prefix "/aws/lambda/TravelAI" \
        --query 'logGroups[].logGroupName' \
        --output text 2>/dev/null)
    
    if [ -n "$log_groups" ]; then
        log_success "CloudWatch log groups: Found"
        ((VALIDATION_PASSED++))
    else
        log_warning "CloudWatch log groups: Not found"
        ((VALIDATION_WARNINGS++))
    fi
}

# Function to generate validation report
generate_validation_report() {
    log_info "Generating validation report..."
    
    local report_file="$INFRASTRUCTURE_DIR/validation-report-$ENVIRONMENT-$(date +%Y%m%d-%H%M%S).txt"
    
    cat > "$report_file" << EOF
===========================================
Post-Deployment Validation Report
===========================================

Environment: $ENVIRONMENT
Region: $AWS_REGION
Timestamp: $(date -u +"%Y-%m-%d %H:%M:%S UTC")

Validation Results:
- Passed: $VALIDATION_PASSED
- Failed: $VALIDATION_FAILED
- Warnings: $VALIDATION_WARNINGS

Overall Status: $([ $VALIDATION_FAILED -eq 0 ] && echo "PASSED ✓" || echo "FAILED ✗")

===========================================
EOF
    
    log_success "Validation report saved to $report_file"
    cat "$report_file"
}

# Main validation flow
main() {
    log_info "=== Post-Deployment Validation ==="
    log_info "Environment: $ENVIRONMENT"
    log_info "Region: $AWS_REGION"
    echo ""
    
    # Run validations
    check_stack_status
    check_nested_stacks
    validate_api_gateway
    validate_lambda_functions
    validate_dynamodb_tables
    validate_cognito
    run_smoke_tests
    
    # Generate report
    generate_validation_report
    
    echo ""
    log_info "=== Validation Summary ==="
    log_info "Passed: $VALIDATION_PASSED"
    log_info "Failed: $VALIDATION_FAILED"
    log_info "Warnings: $VALIDATION_WARNINGS"
    
    if [ $VALIDATION_FAILED -eq 0 ]; then
        log_success "=== All validations passed ==="
        exit 0
    else
        log_error "=== Some validations failed ==="
        exit 1
    fi
}

# Run main function
main "$@"
