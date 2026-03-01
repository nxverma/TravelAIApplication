#!/bin/bash

###############################################################################
# Environment Configuration Validation Script
# 
# This script validates environment configurations before deployment to ensure:
# - Required environment variables are set
# - AWS account/region matches expected values
# - Resource naming conventions are followed
# - Configuration files are valid JSON
# - Environment-specific requirements are met
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
INFRA_DIR="$PROJECT_ROOT/infrastructure"
CONFIG_DIR="$INFRA_DIR/config"

# Default values
ENVIRONMENT="${ENVIRONMENT:-dev}"
VERBOSE="${VERBOSE:-false}"

###############################################################################
# Helper Functions
###############################################################################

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

print_header() {
    echo ""
    echo "=========================================="
    echo "$1"
    echo "=========================================="
    echo ""
}

###############################################################################
# Validation Functions
###############################################################################

validate_environment_name() {
    print_header "Validating Environment Name"
    
    local valid_envs=("dev" "staging" "production")
    
    if [[ ! " ${valid_envs[@]} " =~ " ${ENVIRONMENT} " ]]; then
        log_error "Invalid environment: $ENVIRONMENT"
        log_error "Valid environments: ${valid_envs[*]}"
        return 1
    fi
    
    log_success "Environment name is valid: $ENVIRONMENT"
    return 0
}

validate_required_env_vars() {
    print_header "Validating Required Environment Variables"
    
    local required_vars=("AWS_REGION")
    local optional_vars=("AWS_ACCOUNT_ID" "AWS_ACCESS_KEY_ID" "AWS_SECRET_ACCESS_KEY")
    local missing_vars=()
    
    # Check required variables
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var}" ]]; then
            missing_vars+=("$var")
            log_error "Required environment variable not set: $var"
        else
            log_success "✓ $var is set"
        fi
    done
    
    # Check optional variables (just warn)
    for var in "${optional_vars[@]}"; do
        if [[ -z "${!var}" ]]; then
            log_warning "Optional environment variable not set: $var"
        else
            log_success "✓ $var is set"
        fi
    done
    
    if [[ ${#missing_vars[@]} -gt 0 ]]; then
        log_error "Missing required environment variables: ${missing_vars[*]}"
        return 1
    fi
    
    log_success "All required environment variables are set"
    return 0
}

validate_config_file() {
    print_header "Validating Configuration File"
    
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    
    # Check if config file exists
    if [[ ! -f "$config_file" ]]; then
        log_error "Configuration file not found: $config_file"
        return 1
    fi
    
    log_success "Configuration file exists: $config_file"
    
    # Validate JSON syntax
    if ! jq empty "$config_file" 2>/dev/null; then
        log_error "Invalid JSON in configuration file: $config_file"
        return 1
    fi
    
    log_success "Configuration file has valid JSON syntax"
    
    # Validate required fields
    local required_fields=(
        ".environment"
        ".awsRegion"
        ".resourcePrefix"
        ".lambda.defaultMemory"
        ".lambda.defaultTimeout"
        ".dynamodb.billingMode"
        ".monitoring.logRetentionDays"
    )
    
    for field in "${required_fields[@]}"; do
        if ! jq -e "$field" "$config_file" >/dev/null 2>&1; then
            log_error "Missing required field in config: $field"
            return 1
        fi
    done
    
    log_success "All required configuration fields are present"
    
    # Validate environment matches
    local config_env=$(jq -r '.environment' "$config_file")
    if [[ "$config_env" != "$ENVIRONMENT" ]]; then
        log_error "Environment mismatch: config has '$config_env' but expected '$ENVIRONMENT'"
        return 1
    fi
    
    log_success "Environment name matches configuration"
    
    return 0
}

validate_aws_credentials() {
    print_header "Validating AWS Credentials"
    
    # Check if AWS CLI is installed
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed"
        return 1
    fi
    
    log_success "AWS CLI is installed"
    
    # Try to get caller identity
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials are not configured or invalid"
        log_error "Run 'aws configure' or set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY"
        return 1
    fi
    
    local account_id=$(aws sts get-caller-identity --query Account --output text)
    local user_arn=$(aws sts get-caller-identity --query Arn --output text)
    
    log_success "AWS credentials are valid"
    log_info "Account ID: $account_id"
    log_info "User/Role: $user_arn"
    
    # Validate account ID if specified in config
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    local config_account=$(jq -r '.awsAccount' "$config_file")
    
    if [[ "$config_account" != "auto" && "$config_account" != "$account_id" ]]; then
        log_error "AWS account mismatch!"
        log_error "  Expected: $config_account"
        log_error "  Actual: $account_id"
        return 1
    fi
    
    log_success "AWS account ID matches configuration"
    
    return 0
}

validate_aws_region() {
    print_header "Validating AWS Region"
    
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    local config_region=$(jq -r '.awsRegion' "$config_file")
    
    log_info "Expected region from config: $config_region"
    
    # Check if AWS_REGION env var matches
    if [[ -n "$AWS_REGION" && "$AWS_REGION" != "$config_region" ]]; then
        log_warning "AWS_REGION env var ($AWS_REGION) differs from config ($config_region)"
        log_warning "Config value will be used"
    fi
    
    # Validate region format
    if [[ ! "$config_region" =~ ^[a-z]{2}-[a-z]+-[0-9]$ ]]; then
        log_error "Invalid AWS region format: $config_region"
        return 1
    fi
    
    log_success "AWS region is valid: $config_region"
    
    return 0
}

validate_resource_naming() {
    print_header "Validating Resource Naming Conventions"
    
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    local resource_prefix=$(jq -r '.resourcePrefix' "$config_file")
    
    # Validate prefix format (lowercase, alphanumeric, hyphens only)
    if [[ ! "$resource_prefix" =~ ^[a-z0-9-]+$ ]]; then
        log_error "Invalid resource prefix format: $resource_prefix"
        log_error "Must contain only lowercase letters, numbers, and hyphens"
        return 1
    fi
    
    log_success "Resource prefix is valid: $resource_prefix"
    
    # Check prefix length
    if [[ ${#resource_prefix} -gt 30 ]]; then
        log_warning "Resource prefix is quite long (${#resource_prefix} chars): $resource_prefix"
        log_warning "This may cause issues with resource name length limits"
    fi
    
    # Validate prefix includes environment
    if [[ ! "$resource_prefix" =~ $ENVIRONMENT ]]; then
        log_warning "Resource prefix doesn't include environment name"
        log_warning "Consider including environment in prefix for clarity"
    fi
    
    return 0
}

validate_production_requirements() {
    print_header "Validating Production-Specific Requirements"
    
    if [[ "$ENVIRONMENT" != "production" ]]; then
        log_info "Skipping production-specific checks (environment: $ENVIRONMENT)"
        return 0
    fi
    
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    local errors=0
    
    # Check point-in-time recovery
    local pitr=$(jq -r '.dynamodb.pointInTimeRecovery' "$config_file")
    if [[ "$pitr" != "true" ]]; then
        log_error "DynamoDB point-in-time recovery must be enabled for production"
        ((errors++))
    else
        log_success "✓ DynamoDB point-in-time recovery is enabled"
    fi
    
    # Check deletion protection
    local deletion_protection=$(jq -r '.dynamodb.deletionProtection' "$config_file")
    if [[ "$deletion_protection" != "true" ]]; then
        log_error "DynamoDB deletion protection must be enabled for production"
        ((errors++))
    else
        log_success "✓ DynamoDB deletion protection is enabled"
    fi
    
    # Check WAF
    local waf=$(jq -r '.security.enableWAF' "$config_file")
    if [[ "$waf" != "true" ]]; then
        log_error "WAF must be enabled for production"
        ((errors++))
    else
        log_success "✓ WAF is enabled"
    fi
    
    # Check CloudTrail
    local cloudtrail=$(jq -r '.security.enableCloudTrail' "$config_file")
    if [[ "$cloudtrail" != "true" ]]; then
        log_error "CloudTrail must be enabled for production"
        ((errors++))
    else
        log_success "✓ CloudTrail is enabled"
    fi
    
    # Check S3 versioning
    local versioning=$(jq -r '.s3.versioning' "$config_file")
    if [[ "$versioning" != "true" ]]; then
        log_error "S3 versioning must be enabled for production"
        ((errors++))
    else
        log_success "✓ S3 versioning is enabled"
    fi
    
    # Check log retention
    local log_retention=$(jq -r '.monitoring.logRetentionDays' "$config_file")
    if [[ "$log_retention" -lt 30 ]]; then
        log_warning "Log retention is less than 30 days for production: $log_retention"
    else
        log_success "✓ Log retention is adequate: $log_retention days"
    fi
    
    if [[ $errors -gt 0 ]]; then
        log_error "Production validation failed with $errors error(s)"
        return 1
    fi
    
    log_success "All production requirements are met"
    return 0
}

validate_cdk_bootstrap() {
    print_header "Validating CDK Bootstrap"
    
    local config_file="$CONFIG_DIR/${ENVIRONMENT}.json"
    local region=$(jq -r '.awsRegion' "$config_file")
    
    # Check if CDK bootstrap stack exists
    if aws cloudformation describe-stacks \
        --stack-name CDKToolkit \
        --region "$region" &> /dev/null; then
        log_success "CDK bootstrap stack exists in $region"
        
        # Get bootstrap stack version
        local version=$(aws cloudformation describe-stacks \
            --stack-name CDKToolkit \
            --region "$region" \
            --query 'Stacks[0].Outputs[?OutputKey==`BootstrapVersion`].OutputValue' \
            --output text 2>/dev/null || echo "unknown")
        
        log_info "Bootstrap version: $version"
    else
        log_warning "CDK bootstrap stack not found in $region"
        log_warning "Run: cd infrastructure && npm run cdk bootstrap"
    fi
    
    return 0
}

###############################################################################
# Main Execution
###############################################################################

main() {
    print_header "Environment Configuration Validation"
    log_info "Environment: $ENVIRONMENT"
    log_info "Project Root: $PROJECT_ROOT"
    log_info "Config Directory: $CONFIG_DIR"
    echo ""
    
    local validation_errors=0
    
    # Run all validations
    validate_environment_name || ((validation_errors++))
    validate_required_env_vars || ((validation_errors++))
    validate_config_file || ((validation_errors++))
    validate_aws_credentials || ((validation_errors++))
    validate_aws_region || ((validation_errors++))
    validate_resource_naming || ((validation_errors++))
    validate_production_requirements || ((validation_errors++))
    validate_cdk_bootstrap || true  # Don't fail on this
    
    # Summary
    print_header "Validation Summary"
    
    if [[ $validation_errors -eq 0 ]]; then
        log_success "✅ All validations passed!"
        log_success "Environment '$ENVIRONMENT' is ready for deployment"
        return 0
    else
        log_error "❌ Validation failed with $validation_errors error(s)"
        log_error "Please fix the errors above before deploying"
        return 1
    fi
}

# Show usage
usage() {
    cat << EOF
Usage: $0 [OPTIONS]

Validate environment configuration before deployment.

OPTIONS:
    -e, --environment ENV    Environment to validate (dev, staging, production)
    -v, --verbose           Enable verbose output
    -h, --help              Show this help message

ENVIRONMENT VARIABLES:
    ENVIRONMENT             Environment name (default: dev)
    AWS_REGION              AWS region
    AWS_ACCOUNT_ID          AWS account ID (optional)
    VERBOSE                 Enable verbose output (true/false)

EXAMPLES:
    # Validate dev environment
    $0 -e dev

    # Validate production with verbose output
    ENVIRONMENT=production VERBOSE=true $0

    # Validate staging with specific region
    AWS_REGION=us-west-2 $0 -e staging

EOF
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        -v|--verbose)
            VERBOSE=true
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

# Run main function
main
exit $?
