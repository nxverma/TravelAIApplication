#!/bin/bash

# AWS Amplify Custom Domain Configuration Script
# This script helps configure custom domains for AWS Amplify apps

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${BLUE}ℹ ${1}${NC}"
}

print_success() {
    echo -e "${GREEN}✓ ${1}${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ ${1}${NC}"
}

print_error() {
    echo -e "${RED}✗ ${1}${NC}"
}

# Function to print section headers
print_header() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  ${1}${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
    echo ""
}

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    print_error "AWS CLI is not installed. Please install it first."
    exit 1
fi

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    print_warning "jq is not installed. Some features may not work properly."
    print_info "Install jq: brew install jq (macOS) or apt-get install jq (Linux)"
fi

# Parse command line arguments
ENVIRONMENT=${1:-dev}
ACTION=${2:-info}

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|production)$ ]]; then
    print_error "Invalid environment: $ENVIRONMENT"
    echo "Usage: $0 <environment> [action]"
    echo "  environment: dev, staging, or production"
    echo "  action: info, verify, or help"
    exit 1
fi

# Load configuration
CONFIG_FILE="../config/${ENVIRONMENT}.json"
if [ ! -f "$CONFIG_FILE" ]; then
    print_error "Configuration file not found: $CONFIG_FILE"
    exit 1
fi

# Extract configuration values
DOMAIN_NAME=$(jq -r '.domainName' "$CONFIG_FILE")
RESOURCE_PREFIX=$(jq -r '.resourcePrefix' "$CONFIG_FILE")
AWS_REGION=$(jq -r '.awsRegion' "$CONFIG_FILE")

print_header "AWS Amplify Domain Configuration - ${ENVIRONMENT^^}"

print_info "Domain: $DOMAIN_NAME"
print_info "Resource Prefix: $RESOURCE_PREFIX"
print_info "AWS Region: $AWS_REGION"

# Get Amplify App ID
print_info "Looking up Amplify app..."
APP_NAME="${RESOURCE_PREFIX}-frontend-${ENVIRONMENT}"
APP_ID=$(aws amplify list-apps --region "$AWS_REGION" --query "apps[?name=='$APP_NAME'].appId" --output text 2>/dev/null || echo "")

if [ -z "$APP_ID" ]; then
    print_error "Amplify app not found: $APP_NAME"
    print_info "Please deploy the stack first: npm run deploy -- --context environment=$ENVIRONMENT"
    exit 1
fi

print_success "Found Amplify app: $APP_ID"

# Get app details
APP_DEFAULT_DOMAIN=$(aws amplify get-app --app-id "$APP_ID" --region "$AWS_REGION" --query 'app.defaultDomain' --output text)
print_info "Default domain: $APP_DEFAULT_DOMAIN"

# Get branch name
case $ENVIRONMENT in
    production)
        BRANCH_NAME="main"
        ;;
    staging)
        BRANCH_NAME="staging"
        ;;
    dev)
        BRANCH_NAME="develop"
        ;;
esac

print_info "Branch: $BRANCH_NAME"

# Extract root domain and subdomain prefix
IFS='.' read -ra DOMAIN_PARTS <<< "$DOMAIN_NAME"
if [ ${#DOMAIN_PARTS[@]} -eq 2 ]; then
    ROOT_DOMAIN="$DOMAIN_NAME"
    SUBDOMAIN_PREFIX=""
else
    ROOT_DOMAIN="${DOMAIN_PARTS[-2]}.${DOMAIN_PARTS[-1]}"
    SUBDOMAIN_PREFIX="${DOMAIN_PARTS[0]}"
fi

print_info "Root domain: $ROOT_DOMAIN"
if [ -n "$SUBDOMAIN_PREFIX" ]; then
    print_info "Subdomain prefix: $SUBDOMAIN_PREFIX"
else
    print_info "Subdomain prefix: (root domain)"
fi

# Action: info
if [ "$ACTION" == "info" ]; then
    print_header "Domain Configuration Information"
    
    # Check if domain is configured
    DOMAIN_STATUS=$(aws amplify get-domain-association \
        --app-id "$APP_ID" \
        --domain-name "$ROOT_DOMAIN" \
        --region "$AWS_REGION" \
        --query 'domainAssociation.domainStatus' \
        --output text 2>/dev/null || echo "NOT_CONFIGURED")
    
    if [ "$DOMAIN_STATUS" == "NOT_CONFIGURED" ]; then
        print_warning "Custom domain is not configured yet"
        print_info "Deploy the stack to configure the domain:"
        echo "  cd infrastructure"
        echo "  npm run deploy -- --context environment=$ENVIRONMENT"
    else
        print_success "Domain status: $DOMAIN_STATUS"
        
        # Get certificate verification record
        CERT_RECORD=$(aws amplify get-domain-association \
            --app-id "$APP_ID" \
            --domain-name "$ROOT_DOMAIN" \
            --region "$AWS_REGION" \
            --query 'domainAssociation.certificateVerificationDNSRecord' \
            --output text 2>/dev/null || echo "")
        
        if [ -n "$CERT_RECORD" ] && [ "$CERT_RECORD" != "None" ]; then
            print_header "DNS Configuration Required"
            
            echo "Add the following DNS records to your domain provider:"
            echo ""
            
            # Certificate verification CNAME
            print_info "1. Certificate Verification (CNAME):"
            echo "   $CERT_RECORD"
            echo ""
            
            # Subdomain CNAME
            if [ -n "$SUBDOMAIN_PREFIX" ]; then
                print_info "2. Subdomain CNAME:"
                echo "   Type: CNAME"
                echo "   Name: $SUBDOMAIN_PREFIX"
                echo "   Value: ${BRANCH_NAME}.${APP_ID}.amplifyapp.com"
                echo "   TTL: 300"
            else
                print_info "2. Root Domain (A/ALIAS record):"
                echo "   Type: A (ALIAS for Route 53)"
                echo "   Name: @ or blank"
                echo "   Value: ${BRANCH_NAME}.${APP_ID}.amplifyapp.com"
                echo "   TTL: 300"
            fi
            echo ""
            
            print_header "Verification Commands"
            echo "Check DNS propagation:"
            echo "  dig $DOMAIN_NAME CNAME"
            echo ""
            echo "Test HTTPS access:"
            echo "  curl -I https://$DOMAIN_NAME"
            echo ""
            echo "Check certificate verification:"
            CERT_NAME=$(echo "$CERT_RECORD" | awk '{print $1}')
            if [ -n "$CERT_NAME" ]; then
                echo "  dig $CERT_NAME CNAME"
            fi
        fi
    fi

# Action: verify
elif [ "$ACTION" == "verify" ]; then
    print_header "Domain Verification"
    
    # Check domain status
    print_info "Checking domain status..."
    DOMAIN_STATUS=$(aws amplify get-domain-association \
        --app-id "$APP_ID" \
        --domain-name "$ROOT_DOMAIN" \
        --region "$AWS_REGION" \
        --query 'domainAssociation.domainStatus' \
        --output text 2>/dev/null || echo "NOT_CONFIGURED")
    
    if [ "$DOMAIN_STATUS" == "NOT_CONFIGURED" ]; then
        print_error "Domain is not configured"
        exit 1
    fi
    
    echo "Domain status: $DOMAIN_STATUS"
    
    # Check DNS resolution
    print_info "Checking DNS resolution..."
    if command -v dig &> /dev/null; then
        DNS_RESULT=$(dig +short "$DOMAIN_NAME" 2>/dev/null || echo "")
        if [ -n "$DNS_RESULT" ]; then
            print_success "DNS resolves to: $DNS_RESULT"
        else
            print_warning "DNS does not resolve yet (may still be propagating)"
        fi
    else
        print_warning "dig command not found, skipping DNS check"
    fi
    
    # Check HTTPS access
    print_info "Checking HTTPS access..."
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "https://$DOMAIN_NAME" 2>/dev/null || echo "000")
    if [ "$HTTP_STATUS" == "200" ] || [ "$HTTP_STATUS" == "301" ] || [ "$HTTP_STATUS" == "302" ]; then
        print_success "HTTPS access successful (HTTP $HTTP_STATUS)"
    else
        print_warning "HTTPS access failed (HTTP $HTTP_STATUS)"
    fi
    
    # Check certificate
    print_info "Checking SSL certificate..."
    if command -v openssl &> /dev/null; then
        CERT_SUBJECT=$(echo | openssl s_client -connect "$DOMAIN_NAME:443" -servername "$DOMAIN_NAME" 2>/dev/null | openssl x509 -noout -subject 2>/dev/null || echo "")
        if [ -n "$CERT_SUBJECT" ]; then
            print_success "SSL certificate found"
            echo "  $CERT_SUBJECT"
        else
            print_warning "Could not retrieve SSL certificate"
        fi
    else
        print_warning "openssl command not found, skipping certificate check"
    fi
    
    # Summary
    print_header "Verification Summary"
    if [ "$DOMAIN_STATUS" == "AVAILABLE" ] && [ "$HTTP_STATUS" == "200" ]; then
        print_success "Domain is fully configured and accessible!"
    elif [ "$DOMAIN_STATUS" == "PENDING_VERIFICATION" ]; then
        print_warning "Domain is pending verification. Please add DNS records."
    elif [ "$DOMAIN_STATUS" == "PENDING_DEPLOYMENT" ]; then
        print_warning "Domain is pending deployment. This may take a few minutes."
    else
        print_warning "Domain configuration is incomplete. Status: $DOMAIN_STATUS"
    fi

# Action: help
elif [ "$ACTION" == "help" ]; then
    print_header "Help"
    echo "Usage: $0 <environment> [action]"
    echo ""
    echo "Environments:"
    echo "  dev         - Development environment (dev.travelai.com)"
    echo "  staging     - Staging environment (staging.travelai.com)"
    echo "  production  - Production environment (travelai.com)"
    echo ""
    echo "Actions:"
    echo "  info        - Show domain configuration information (default)"
    echo "  verify      - Verify domain configuration and DNS"
    echo "  help        - Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 dev info          # Show dev domain info"
    echo "  $0 staging verify    # Verify staging domain"
    echo "  $0 production        # Show production domain info (default action)"
    echo ""
    echo "Documentation:"
    echo "  See infrastructure/docs/TASK-19.4-CUSTOM-DOMAIN.md for detailed setup instructions"
    echo "  See infrastructure/docs/amplify-domain-quick-reference.md for quick reference"
    echo "  See infrastructure/docs/amplify-domain-troubleshooting.md for troubleshooting"

else
    print_error "Invalid action: $ACTION"
    echo "Valid actions: info, verify, help"
    exit 1
fi

echo ""
