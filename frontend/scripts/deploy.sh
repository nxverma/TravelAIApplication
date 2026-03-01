#!/bin/bash

################################################################################
# Frontend Deployment Script
# 
# This script handles deployment of the frontend application to various targets:
# - AWS S3 + CloudFront
# - AWS Amplify
# - Other hosting platforms
#
# Usage:
#   ENVIRONMENT=dev TARGET=s3 ./deploy.sh
#   ENVIRONMENT=staging TARGET=amplify ./deploy.sh
#   ENVIRONMENT=production TARGET=s3 ./deploy.sh
#
# Environment Variables:
#   ENVIRONMENT - Deployment environment (dev|staging|production)
#   TARGET - Deployment target (s3|amplify|custom)
#   AWS_REGION - AWS region (default: us-east-1)
#   S3_BUCKET - S3 bucket name (for S3 deployments)
#   CLOUDFRONT_DISTRIBUTION_ID - CloudFront distribution ID (for S3 deployments)
#   DRY_RUN - Set to 'true' to simulate deployment without making changes
################################################################################

set -e  # Exit on error
set -u  # Exit on undefined variable

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$(dirname "$SCRIPT_DIR")"
PROJECT_ROOT="$(dirname "$FRONTEND_DIR")"

# Default values
ENVIRONMENT="${ENVIRONMENT:-dev}"
TARGET="${TARGET:-s3}"
AWS_REGION="${AWS_REGION:-us-east-1}"
DRY_RUN="${DRY_RUN:-false}"
BUILD_DIR="${FRONTEND_DIR}/dist"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)

# Logging functions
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

# Validate environment
validate_environment() {
    log_info "Validating deployment environment..."
    
    if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|production)$ ]]; then
        log_error "Invalid ENVIRONMENT: $ENVIRONMENT. Must be dev, staging, or production."
        exit 1
    fi
    
    if [[ ! "$TARGET" =~ ^(s3|amplify|custom)$ ]]; then
        log_error "Invalid TARGET: $TARGET. Must be s3, amplify, or custom."
        exit 1
    fi
    
    log_success "Environment validation passed"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if build directory exists
    if [ ! -d "$BUILD_DIR" ]; then
        log_error "Build directory not found: $BUILD_DIR"
        log_error "Please run 'npm run build' first"
        exit 1
    fi
    
    # Check if build has files
    if [ -z "$(ls -A "$BUILD_DIR")" ]; then
        log_error "Build directory is empty: $BUILD_DIR"
        exit 1
    fi
    
    # Check AWS CLI for S3/Amplify deployments
    if [[ "$TARGET" == "s3" ]] || [[ "$TARGET" == "amplify" ]]; then
        if ! command -v aws &> /dev/null; then
            log_error "AWS CLI is not installed. Please install it first."
            exit 1
        fi
        
        # Verify AWS credentials
        if ! aws sts get-caller-identity &> /dev/null; then
            log_error "AWS credentials are not configured or invalid"
            exit 1
        fi
    fi
    
    log_success "Prerequisites check passed"
}

# Verify build artifacts
verify_build() {
    log_info "Verifying build artifacts..."
    
    local required_files=("index.html")
    local missing_files=()
    
    for file in "${required_files[@]}"; do
        if [ ! -f "$BUILD_DIR/$file" ]; then
            missing_files+=("$file")
        fi
    done
    
    if [ ${#missing_files[@]} -gt 0 ]; then
        log_error "Missing required files in build:"
        for file in "${missing_files[@]}"; do
            log_error "  - $file"
        done
        exit 1
    fi
    
    # Check for common issues
    if grep -r "localhost" "$BUILD_DIR"/*.js 2>/dev/null | grep -v "sourceMappingURL" > /dev/null; then
        log_warning "Found 'localhost' references in build files - this may cause issues in production"
    fi
    
    # Get build size
    local build_size=$(du -sh "$BUILD_DIR" | cut -f1)
    log_info "Build size: $build_size"
    
    log_success "Build verification passed"
}

# Deploy to S3 + CloudFront
deploy_to_s3() {
    log_info "Deploying to S3 + CloudFront..."
    
    # Check required variables
    if [ -z "${S3_BUCKET:-}" ]; then
        log_error "S3_BUCKET environment variable is required for S3 deployment"
        exit 1
    fi
    
    # Create backup of current deployment (if exists)
    log_info "Creating backup of current deployment..."
    local backup_prefix="backups/${ENVIRONMENT}/${TIMESTAMP}"
    
    if [ "$DRY_RUN" == "false" ]; then
        aws s3 sync "s3://${S3_BUCKET}/" "s3://${S3_BUCKET}/${backup_prefix}/" \
            --region "$AWS_REGION" \
            --exclude "${backup_prefix}/*" \
            --quiet || log_warning "No existing deployment to backup"
    else
        log_info "[DRY RUN] Would create backup at s3://${S3_BUCKET}/${backup_prefix}/"
    fi
    
    # Sync build to S3
    log_info "Syncing files to S3..."
    
    local sync_cmd="aws s3 sync \"$BUILD_DIR\" \"s3://${S3_BUCKET}/\" \
        --region \"$AWS_REGION\" \
        --delete \
        --cache-control \"public, max-age=31536000, immutable\" \
        --exclude \"index.html\" \
        --exclude \"*.map\""
    
    if [ "$DRY_RUN" == "false" ]; then
        eval "$sync_cmd"
    else
        log_info "[DRY RUN] Would run: $sync_cmd"
    fi
    
    # Upload index.html with no-cache
    log_info "Uploading index.html with no-cache policy..."
    
    local index_cmd="aws s3 cp \"$BUILD_DIR/index.html\" \"s3://${S3_BUCKET}/index.html\" \
        --region \"$AWS_REGION\" \
        --cache-control \"no-cache, no-store, must-revalidate\" \
        --content-type \"text/html\""
    
    if [ "$DRY_RUN" == "false" ]; then
        eval "$index_cmd"
    else
        log_info "[DRY RUN] Would run: $index_cmd"
    fi
    
    # Invalidate CloudFront cache
    if [ -n "${CLOUDFRONT_DISTRIBUTION_ID:-}" ]; then
        log_info "Invalidating CloudFront cache..."
        
        local invalidation_cmd="aws cloudfront create-invalidation \
            --distribution-id \"$CLOUDFRONT_DISTRIBUTION_ID\" \
            --paths \"/*\" \
            --region \"$AWS_REGION\""
        
        if [ "$DRY_RUN" == "false" ]; then
            local invalidation_id=$(eval "$invalidation_cmd" | jq -r '.Invalidation.Id')
            log_info "CloudFront invalidation created: $invalidation_id"
        else
            log_info "[DRY RUN] Would run: $invalidation_cmd"
        fi
    else
        log_warning "CLOUDFRONT_DISTRIBUTION_ID not set - skipping cache invalidation"
    fi
    
    log_success "S3 deployment completed"
}

# Deploy to AWS Amplify
deploy_to_amplify() {
    log_info "Deploying to AWS Amplify..."
    
    # Check required variables
    if [ -z "${AMPLIFY_APP_ID:-}" ]; then
        log_error "AMPLIFY_APP_ID environment variable is required for Amplify deployment"
        exit 1
    fi
    
    # Create deployment package
    log_info "Creating deployment package..."
    local deploy_package="${FRONTEND_DIR}/deploy-${TIMESTAMP}.zip"
    
    if [ "$DRY_RUN" == "false" ]; then
        (cd "$BUILD_DIR" && zip -r "$deploy_package" . -q)
        log_info "Deployment package created: $deploy_package"
    else
        log_info "[DRY RUN] Would create deployment package: $deploy_package"
    fi
    
    # Upload to Amplify
    log_info "Uploading to Amplify..."
    
    if [ "$DRY_RUN" == "false" ]; then
        # Note: This is a placeholder - actual Amplify deployment typically happens via Git push
        # or using the Amplify Console. Manual zip upload is not the standard approach.
        log_warning "Amplify deployment typically happens via Git push"
        log_info "Please push your changes to the connected Git repository"
        log_info "Or use the Amplify Console for manual deployment"
    else
        log_info "[DRY RUN] Would trigger Amplify deployment"
    fi
    
    log_success "Amplify deployment initiated"
}

# Custom deployment (placeholder for other platforms)
deploy_custom() {
    log_info "Running custom deployment..."
    
    # This is a placeholder for custom deployment logic
    # Users can extend this function for their specific needs
    
    log_warning "Custom deployment not implemented"
    log_info "Please implement custom deployment logic in this function"
    
    exit 1
}

# Run smoke tests
run_smoke_tests() {
    log_info "Running smoke tests..."
    
    # Determine deployment URL
    local deployment_url=""
    
    case "$ENVIRONMENT" in
        dev)
            deployment_url="${DEPLOYMENT_URL:-https://dev.travelai.com}"
            ;;
        staging)
            deployment_url="${DEPLOYMENT_URL:-https://staging.travelai.com}"
            ;;
        production)
            deployment_url="${DEPLOYMENT_URL:-https://travelai.com}"
            ;;
    esac
    
    if [ "$DRY_RUN" == "false" ]; then
        # Wait for deployment to propagate
        log_info "Waiting for deployment to propagate (30 seconds)..."
        sleep 30
        
        # Check if site is accessible
        log_info "Checking if site is accessible: $deployment_url"
        
        local http_code=$(curl -s -o /dev/null -w "%{http_code}" "$deployment_url" || echo "000")
        
        if [ "$http_code" == "200" ]; then
            log_success "Site is accessible (HTTP $http_code)"
        else
            log_error "Site returned HTTP $http_code"
            exit 1
        fi
        
        # Check for critical resources
        log_info "Checking for critical resources..."
        
        # This is a basic check - extend as needed
        if curl -s "$deployment_url" | grep -q "<div id=\"root\">"; then
            log_success "Root element found"
        else
            log_warning "Root element not found - site may not load correctly"
        fi
    else
        log_info "[DRY RUN] Would run smoke tests against: $deployment_url"
    fi
    
    log_success "Smoke tests completed"
}

# Generate deployment summary
generate_summary() {
    log_info "Generating deployment summary..."
    
    local summary_file="${FRONTEND_DIR}/deployment-summary-${ENVIRONMENT}-${TIMESTAMP}.txt"
    
    cat > "$summary_file" << EOF
================================================================================
Frontend Deployment Summary
================================================================================

Deployment Details:
  Environment:    $ENVIRONMENT
  Target:         $TARGET
  Timestamp:      $TIMESTAMP
  AWS Region:     $AWS_REGION
  Dry Run:        $DRY_RUN

Build Information:
  Build Directory: $BUILD_DIR
  Build Size:      $(du -sh "$BUILD_DIR" | cut -f1)

Deployment Configuration:
EOF

    if [ "$TARGET" == "s3" ]; then
        cat >> "$summary_file" << EOF
  S3 Bucket:       ${S3_BUCKET:-N/A}
  CloudFront ID:   ${CLOUDFRONT_DISTRIBUTION_ID:-N/A}
EOF
    elif [ "$TARGET" == "amplify" ]; then
        cat >> "$summary_file" << EOF
  Amplify App ID:  ${AMPLIFY_APP_ID:-N/A}
EOF
    fi

    cat >> "$summary_file" << EOF

Deployment Status: SUCCESS

================================================================================
EOF

    log_info "Summary saved to: $summary_file"
    cat "$summary_file"
}

# Rollback function
rollback() {
    log_error "Deployment failed - initiating rollback..."
    
    if [ "$TARGET" == "s3" ] && [ -n "${S3_BUCKET:-}" ]; then
        log_info "Restoring from backup..."
        
        local backup_prefix="backups/${ENVIRONMENT}/${TIMESTAMP}"
        
        if [ "$DRY_RUN" == "false" ]; then
            aws s3 sync "s3://${S3_BUCKET}/${backup_prefix}/" "s3://${S3_BUCKET}/" \
                --region "$AWS_REGION" \
                --delete \
                --quiet || log_error "Rollback failed"
            
            if [ -n "${CLOUDFRONT_DISTRIBUTION_ID:-}" ]; then
                aws cloudfront create-invalidation \
                    --distribution-id "$CLOUDFRONT_DISTRIBUTION_ID" \
                    --paths "/*" \
                    --region "$AWS_REGION" > /dev/null
            fi
            
            log_success "Rollback completed"
        else
            log_info "[DRY RUN] Would restore from backup"
        fi
    else
        log_warning "Rollback not available for this deployment target"
    fi
}

# Main deployment flow
main() {
    log_info "Starting frontend deployment..."
    log_info "Environment: $ENVIRONMENT"
    log_info "Target: $TARGET"
    log_info "Dry Run: $DRY_RUN"
    echo ""
    
    # Set up error handling
    trap rollback ERR
    
    # Run deployment steps
    validate_environment
    check_prerequisites
    verify_build
    
    # Deploy based on target
    case "$TARGET" in
        s3)
            deploy_to_s3
            ;;
        amplify)
            deploy_to_amplify
            ;;
        custom)
            deploy_custom
            ;;
        *)
            log_error "Unknown deployment target: $TARGET"
            exit 1
            ;;
    esac
    
    # Post-deployment steps
    if [ "$DRY_RUN" == "false" ]; then
        run_smoke_tests
    fi
    
    generate_summary
    
    log_success "Frontend deployment completed successfully!"
}

# Run main function
main "$@"
