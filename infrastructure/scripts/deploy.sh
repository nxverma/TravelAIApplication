#!/bin/bash

# Infrastructure Deployment Script
# This script automates CDK deployment with proper validation and error handling

set -e  # Exit on error
set -o pipefail  # Exit on pipe failure

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
INFRASTRUCTURE_DIR="$PROJECT_ROOT/infrastructure"
DEPLOYMENT_TIMEOUT=${DEPLOYMENT_TIMEOUT:-1800}  # 30 minutes default

# Function to print colored messages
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

# Function to check required environment variables
check_environment() {
    log_info "Checking environment configuration..."
    
    local required_vars=("ENVIRONMENT" "AWS_REGION")
    local missing_vars=()
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -ne 0 ]; then
        log_error "Missing required environment variables: ${missing_vars[*]}"
        exit 1
    fi
    
    # Validate environment value
    if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|production)$ ]]; then
        log_error "Invalid ENVIRONMENT value: $ENVIRONMENT. Must be dev, staging, or production"
        exit 1
    fi
    
    log_success "Environment configuration validated"
}

# Function to verify AWS credentials
verify_aws_credentials() {
    log_info "Verifying AWS credentials..."
    
    if ! aws sts get-caller-identity &>/dev/null; then
        log_error "AWS credentials are not configured or invalid"
        exit 1
    fi
    
    local account_id=$(aws sts get-caller-identity --query Account --output text)
    local user_arn=$(aws sts get-caller-identity --query Arn --output text)
    
    log_success "AWS credentials verified"
    log_info "Account ID: $account_id"
    log_info "User/Role: $user_arn"
}

# Function to check CDK bootstrap status
check_cdk_bootstrap() {
    log_info "Checking CDK bootstrap status..."
    
    local bootstrap_stack="CDKToolkit"
    
    if aws cloudformation describe-stacks --stack-name "$bootstrap_stack" --region "$AWS_REGION" &>/dev/null; then
        log_success "CDK bootstrap stack found"
    else
        log_warning "CDK bootstrap stack not found"
        log_info "Bootstrapping CDK in region $AWS_REGION..."
        
        cd "$INFRASTRUCTURE_DIR"
        npm run cdk bootstrap -- aws://unknown-account/$AWS_REGION
        
        log_success "CDK bootstrap completed"
    fi
}

# Function to run CDK diff
run_cdk_diff() {
    log_info "Running CDK diff to check for changes..."
    
    cd "$INFRASTRUCTURE_DIR"
    
    local diff_output
    if diff_output=$(npm run diff 2>&1); then
        log_info "No infrastructure changes detected"
        return 0
    else
        log_warning "Infrastructure changes detected:"
        echo "$diff_output"
        
        # Check for breaking changes
        if echo "$diff_output" | grep -q "will be destroyed\|will be replaced"; then
            log_warning "BREAKING CHANGES DETECTED!"
            log_warning "Some resources will be destroyed or replaced"
            
            if [ "$SKIP_BREAKING_CHANGE_CHECK" != "true" ]; then
                read -p "Do you want to continue? (yes/no): " -r
                if [[ ! $REPLY =~ ^[Yy]es$ ]]; then
                    log_info "Deployment cancelled by user"
                    exit 0
                fi
            fi
        fi
        
        return 1
    fi
}

# Function to validate CloudFormation templates
validate_templates() {
    log_info "Validating CloudFormation templates..."
    
    cd "$INFRASTRUCTURE_DIR"
    
    # Synthesize templates
    npm run synth > /dev/null
    
    # Validate each template
    local template_dir="$INFRASTRUCTURE_DIR/cdk.out"
    local templates=$(find "$template_dir" -name "*.template.json" -not -name "*.assets.json")
    
    for template in $templates; do
        local template_name=$(basename "$template")
        log_info "Validating $template_name..."
        
        if aws cloudformation validate-template --template-body "file://$template" --region "$AWS_REGION" &>/dev/null; then
            log_success "$template_name is valid"
        else
            log_error "$template_name validation failed"
            exit 1
        fi
    done
    
    log_success "All templates validated successfully"
}

# Function to deploy infrastructure
deploy_infrastructure() {
    log_info "Starting infrastructure deployment to $ENVIRONMENT environment..."
    
    cd "$INFRASTRUCTURE_DIR"
    
    local start_time=$(date +%s)
    
    # Set CDK context for environment
    export CDK_DEPLOY_REGION="$AWS_REGION"
    export CDK_DEPLOY_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
    
    # Deploy with timeout
    log_info "Deploying CDK stacks (timeout: ${DEPLOYMENT_TIMEOUT}s)..."
    
    if timeout "$DEPLOYMENT_TIMEOUT" npm run deploy -- \
        --require-approval never \
        --context environment="$ENVIRONMENT" \
        --context region="$AWS_REGION" \
        --outputs-file "./cdk-outputs-$ENVIRONMENT.json" \
        --progress events; then
        
        local end_time=$(date +%s)
        local duration=$((end_time - start_time))
        
        log_success "Infrastructure deployment completed in ${duration}s"
        return 0
    else
        local exit_code=$?
        log_error "Infrastructure deployment failed with exit code $exit_code"
        
        if [ $exit_code -eq 124 ]; then
            log_error "Deployment timed out after ${DEPLOYMENT_TIMEOUT}s"
        fi
        
        return 1
    fi
}

# Function to capture deployment outputs
capture_outputs() {
    log_info "Capturing deployment outputs..."
    
    local outputs_file="$INFRASTRUCTURE_DIR/cdk-outputs-$ENVIRONMENT.json"
    
    if [ -f "$outputs_file" ]; then
        log_success "Deployment outputs saved to $outputs_file"
        
        # Display key outputs
        if command -v jq &>/dev/null; then
            log_info "Key deployment outputs:"
            jq -r 'to_entries[] | "\(.key): \(.value | to_entries[] | "\(.key) = \(.value)")"' "$outputs_file" | head -20
        fi
    else
        log_warning "No deployment outputs file found"
    fi
}

# Function to check stack drift
check_stack_drift() {
    log_info "Checking for stack drift..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    
    # Initiate drift detection
    local drift_id
    if drift_id=$(aws cloudformation detect-stack-drift \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query StackDriftDetectionId \
        --output text 2>/dev/null); then
        
        log_info "Drift detection initiated: $drift_id"
        
        # Wait for drift detection to complete (max 2 minutes)
        local max_attempts=24
        local attempt=0
        
        while [ $attempt -lt $max_attempts ]; do
            local status=$(aws cloudformation describe-stack-drift-detection-status \
                --stack-drift-detection-id "$drift_id" \
                --region "$AWS_REGION" \
                --query DetectionStatus \
                --output text)
            
            if [ "$status" = "DETECTION_COMPLETE" ]; then
                local drift_status=$(aws cloudformation describe-stack-drift-detection-status \
                    --stack-drift-detection-id "$drift_id" \
                    --region "$AWS_REGION" \
                    --query StackDriftStatus \
                    --output text)
                
                if [ "$drift_status" = "DRIFTED" ]; then
                    log_warning "Stack drift detected!"
                else
                    log_success "No stack drift detected"
                fi
                return 0
            fi
            
            sleep 5
            ((attempt++))
        done
        
        log_warning "Drift detection timed out"
    else
        log_warning "Could not initiate drift detection (stack may not exist yet)"
    fi
}

# Function to generate deployment summary
generate_summary() {
    log_info "Generating deployment summary..."
    
    local summary_file="$INFRASTRUCTURE_DIR/deployment-summary-$ENVIRONMENT-$(date +%Y%m%d-%H%M%S).txt"
    
    cat > "$summary_file" << EOF
===========================================
Infrastructure Deployment Summary
===========================================

Environment: $ENVIRONMENT
Region: $AWS_REGION
Timestamp: $(date -u +"%Y-%m-%d %H:%M:%S UTC")
Deployed by: $(aws sts get-caller-identity --query Arn --output text)

Stack Status:
$(aws cloudformation describe-stacks --region "$AWS_REGION" --query 'Stacks[?contains(StackName, `TravelAI`)].{Name:StackName,Status:StackStatus}' --output table 2>/dev/null || echo "Unable to retrieve stack status")

Deployment Outputs:
$(cat "$INFRASTRUCTURE_DIR/cdk-outputs-$ENVIRONMENT.json" 2>/dev/null || echo "No outputs available")

===========================================
EOF
    
    log_success "Deployment summary saved to $summary_file"
    cat "$summary_file"
}

# Main deployment flow
main() {
    log_info "=== Infrastructure Deployment Script ==="
    log_info "Environment: $ENVIRONMENT"
    log_info "Region: $AWS_REGION"
    echo ""
    
    # Run environment validation first
    if [ -f "$SCRIPT_DIR/validate-environment.sh" ]; then
        log_info "Running environment validation..."
        if ! "$SCRIPT_DIR/validate-environment.sh"; then
            log_error "Environment validation failed"
            exit 1
        fi
        echo ""
    else
        log_warning "Environment validation script not found, skipping..."
    fi
    
    # Pre-deployment checks
    check_environment
    verify_aws_credentials
    check_cdk_bootstrap
    
    # Validation
    validate_templates
    run_cdk_diff
    
    # Deployment
    if deploy_infrastructure; then
        # Post-deployment tasks
        capture_outputs
        check_stack_drift
        generate_summary
        
        log_success "=== Deployment completed successfully ==="
        exit 0
    else
        log_error "=== Deployment failed ==="
        log_error "Check the logs above for details"
        exit 1
    fi
}

# Run main function
main "$@"
