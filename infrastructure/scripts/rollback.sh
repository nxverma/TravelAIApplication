#!/bin/bash

# Infrastructure Rollback Script
# This script handles rollback of failed deployments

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
ROLLBACK_TIMEOUT=${ROLLBACK_TIMEOUT:-1800}  # 30 minutes default

# Function to check environment
check_environment() {
    log_info "Checking environment configuration..."
    
    if [ -z "$ENVIRONMENT" ]; then
        log_error "ENVIRONMENT variable is not set"
        exit 1
    fi
    
    if [ -z "$AWS_REGION" ]; then
        log_error "AWS_REGION variable is not set"
        exit 1
    fi
    
    log_success "Environment: $ENVIRONMENT, Region: $AWS_REGION"
}

# Function to verify AWS credentials
verify_aws_credentials() {
    log_info "Verifying AWS credentials..."
    
    if ! aws sts get-caller-identity &>/dev/null; then
        log_error "AWS credentials are not configured or invalid"
        exit 1
    fi
    
    log_success "AWS credentials verified"
}

# Function to get stack status
get_stack_status() {
    local stack_name=$1
    
    aws cloudformation describe-stacks \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'Stacks[0].StackStatus' \
        --output text 2>/dev/null || echo "STACK_NOT_FOUND"
}

# Function to check if rollback is needed
check_rollback_needed() {
    log_info "Checking if rollback is needed..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local status=$(get_stack_status "$stack_name")
    
    log_info "Current stack status: $status"
    
    case "$status" in
        "CREATE_FAILED"|"ROLLBACK_IN_PROGRESS"|"ROLLBACK_COMPLETE"|"UPDATE_ROLLBACK_IN_PROGRESS"|"UPDATE_ROLLBACK_COMPLETE")
            log_warning "Stack is in a failed or rollback state"
            return 0
            ;;
        "UPDATE_FAILED"|"UPDATE_ROLLBACK_FAILED")
            log_error "Stack update failed"
            return 0
            ;;
        "CREATE_COMPLETE"|"UPDATE_COMPLETE")
            log_info "Stack is in a healthy state"
            return 1
            ;;
        "STACK_NOT_FOUND")
            log_warning "Stack not found"
            return 1
            ;;
        *)
            log_warning "Stack is in state: $status"
            return 1
            ;;
    esac
}

# Function to get previous stack version
get_previous_version() {
    log_info "Looking for previous stable stack version..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    
    # Get stack events to find last successful update
    local last_success=$(aws cloudformation describe-stack-events \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackEvents[?ResourceStatus==`UPDATE_COMPLETE` && ResourceType==`AWS::CloudFormation::Stack`] | [0].Timestamp' \
        --output text 2>/dev/null)
    
    if [ -n "$last_success" ] && [ "$last_success" != "None" ]; then
        log_success "Found previous successful deployment at: $last_success"
        return 0
    else
        log_warning "No previous successful deployment found"
        return 1
    fi
}

# Function to initiate CloudFormation rollback
initiate_cfn_rollback() {
    log_info "Initiating CloudFormation rollback..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local status=$(get_stack_status "$stack_name")
    
    case "$status" in
        "UPDATE_FAILED"|"UPDATE_ROLLBACK_FAILED")
            log_info "Continuing update rollback..."
            
            if aws cloudformation continue-update-rollback \
                --stack-name "$stack_name" \
                --region "$AWS_REGION" 2>/dev/null; then
                
                log_success "Rollback initiated"
                return 0
            else
                log_error "Failed to initiate rollback"
                return 1
            fi
            ;;
        "CREATE_FAILED"|"ROLLBACK_COMPLETE")
            log_warning "Stack is in CREATE_FAILED or ROLLBACK_COMPLETE state"
            log_info "Stack needs to be deleted and recreated"
            return 1
            ;;
        *)
            log_warning "Stack status $status does not require rollback"
            return 1
            ;;
    esac
}

# Function to wait for rollback completion
wait_for_rollback() {
    log_info "Waiting for rollback to complete..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    local max_attempts=$((ROLLBACK_TIMEOUT / 30))
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        local status=$(get_stack_status "$stack_name")
        
        log_info "Current status: $status (attempt $((attempt + 1))/$max_attempts)"
        
        case "$status" in
            "UPDATE_ROLLBACK_COMPLETE")
                log_success "Rollback completed successfully"
                return 0
                ;;
            "UPDATE_ROLLBACK_FAILED")
                log_error "Rollback failed"
                return 1
                ;;
            "UPDATE_ROLLBACK_IN_PROGRESS"|"ROLLBACK_IN_PROGRESS")
                log_info "Rollback in progress..."
                ;;
            *)
                log_warning "Unexpected status during rollback: $status"
                ;;
        esac
        
        sleep 30
        ((attempt++))
    done
    
    log_error "Rollback timed out after ${ROLLBACK_TIMEOUT}s"
    return 1
}

# Function to delete failed stack
delete_failed_stack() {
    log_warning "Attempting to delete failed stack..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    
    read -p "Are you sure you want to delete the stack? This cannot be undone. (yes/no): " -r
    if [[ ! $REPLY =~ ^[Yy]es$ ]]; then
        log_info "Stack deletion cancelled"
        return 1
    fi
    
    log_info "Deleting stack $stack_name..."
    
    if aws cloudformation delete-stack \
        --stack-name "$stack_name" \
        --region "$AWS_REGION"; then
        
        log_info "Waiting for stack deletion..."
        
        if aws cloudformation wait stack-delete-complete \
            --stack-name "$stack_name" \
            --region "$AWS_REGION"; then
            
            log_success "Stack deleted successfully"
            return 0
        else
            log_error "Stack deletion failed or timed out"
            return 1
        fi
    else
        log_error "Failed to initiate stack deletion"
        return 1
    fi
}

# Function to check for stuck resources
check_stuck_resources() {
    log_info "Checking for stuck resources..."
    
    local stack_name="TravelAIStack-$ENVIRONMENT"
    
    local stuck_resources=$(aws cloudformation describe-stack-resources \
        --stack-name "$stack_name" \
        --region "$AWS_REGION" \
        --query 'StackResources[?ResourceStatus==`UPDATE_FAILED` || ResourceStatus==`DELETE_FAILED`].[LogicalResourceId,ResourceStatus,ResourceStatusReason]' \
        --output table 2>/dev/null)
    
    if [ -n "$stuck_resources" ]; then
        log_warning "Found stuck resources:"
        echo "$stuck_resources"
        
        log_info "You may need to manually resolve these resources"
        return 1
    else
        log_success "No stuck resources found"
        return 0
    fi
}

# Function to generate rollback report
generate_rollback_report() {
    log_info "Generating rollback report..."
    
    local report_file="$INFRASTRUCTURE_DIR/rollback-report-$ENVIRONMENT-$(date +%Y%m%d-%H%M%S).txt"
    local stack_name="TravelAIStack-$ENVIRONMENT"
    
    cat > "$report_file" << EOF
===========================================
Infrastructure Rollback Report
===========================================

Environment: $ENVIRONMENT
Region: $AWS_REGION
Timestamp: $(date -u +"%Y-%m-%d %H:%M:%S UTC")
Initiated by: $(aws sts get-caller-identity --query Arn --output text)

Stack Status:
$(aws cloudformation describe-stacks --stack-name "$stack_name" --region "$AWS_REGION" --query 'Stacks[0].{Status:StackStatus,Reason:StackStatusReason}' --output table 2>/dev/null || echo "Stack not found")

Recent Stack Events:
$(aws cloudformation describe-stack-events --stack-name "$stack_name" --region "$AWS_REGION" --max-items 20 --query 'StackEvents[].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' --output table 2>/dev/null || echo "No events available")

===========================================
EOF
    
    log_success "Rollback report saved to $report_file"
    cat "$report_file"
}

# Function to send rollback notification
send_notification() {
    local status=$1
    local message=$2
    
    log_info "Sending rollback notification..."
    
    # Check if SNS topic is configured
    if [ -n "$DEPLOYMENT_NOTIFICATION_TOPIC" ]; then
        aws sns publish \
            --topic-arn "$DEPLOYMENT_NOTIFICATION_TOPIC" \
            --subject "Infrastructure Rollback - $ENVIRONMENT - $status" \
            --message "$message" \
            --region "$AWS_REGION" 2>/dev/null || log_warning "Failed to send SNS notification"
    else
        log_info "No notification topic configured (DEPLOYMENT_NOTIFICATION_TOPIC)"
    fi
}

# Main rollback flow
main() {
    log_info "=== Infrastructure Rollback Script ==="
    log_info "Environment: $ENVIRONMENT"
    log_info "Region: $AWS_REGION"
    echo ""
    
    # Pre-rollback checks
    check_environment
    verify_aws_credentials
    
    # Check if rollback is needed
    if ! check_rollback_needed; then
        log_info "No rollback needed"
        exit 0
    fi
    
    # Get previous version info
    get_previous_version
    
    # Attempt rollback
    if initiate_cfn_rollback; then
        if wait_for_rollback; then
            log_success "=== Rollback completed successfully ==="
            generate_rollback_report
            send_notification "SUCCESS" "Infrastructure rollback completed successfully for $ENVIRONMENT"
            exit 0
        else
            log_error "=== Rollback failed ==="
            check_stuck_resources
            generate_rollback_report
            send_notification "FAILED" "Infrastructure rollback failed for $ENVIRONMENT"
            
            log_warning "Manual intervention may be required"
            log_info "Consider running: delete_failed_stack"
            exit 1
        fi
    else
        log_warning "Automatic rollback not available"
        check_stuck_resources
        generate_rollback_report
        
        log_info "You may need to:"
        log_info "1. Manually fix stuck resources"
        log_info "2. Delete and recreate the stack"
        log_info "3. Contact AWS support"
        
        exit 1
    fi
}

# Run main function
main "$@"
