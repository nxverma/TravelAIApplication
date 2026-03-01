# Infrastructure Deployment Scripts

This directory contains scripts for deploying, validating, and rolling back the Travel AI infrastructure.

## Scripts Overview

### 1. deploy.sh
Main deployment script that handles the complete deployment workflow.

**Features:**
- Environment validation
- AWS credentials verification
- CDK bootstrap checking
- CloudFormation template validation
- CDK diff analysis for breaking changes
- Automated deployment with timeout handling
- Deployment output capture
- Stack drift detection
- Deployment summary generation

**Usage:**
```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh
```

**Environment Variables:**
- `ENVIRONMENT` (required): Target environment (dev, staging, production)
- `AWS_REGION` (required): AWS region for deployment
- `DEPLOYMENT_TIMEOUT` (optional): Deployment timeout in seconds (default: 1800)
- `SKIP_BREAKING_CHANGE_CHECK` (optional): Skip breaking change confirmation (default: false)

**Exit Codes:**
- `0`: Deployment successful
- `1`: Deployment failed

### 2. validate-deployment.sh
Post-deployment validation script that verifies infrastructure health.

**Features:**
- CloudFormation stack status verification
- Nested stack health checks
- API Gateway endpoint validation
- Lambda function state verification
- DynamoDB table status checks
- Cognito User Pool validation
- Smoke tests
- Validation report generation

**Usage:**
```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/validate-deployment.sh
```

**Environment Variables:**
- `ENVIRONMENT` (required): Target environment
- `AWS_REGION` (required): AWS region
- `VALIDATION_TIMEOUT` (optional): Validation timeout in seconds (default: 300)

**Exit Codes:**
- `0`: All validations passed
- `1`: One or more validations failed

### 3. rollback.sh
Rollback script for handling failed deployments.

**Features:**
- Stack status analysis
- Automatic rollback initiation
- Rollback progress monitoring
- Stuck resource detection
- Failed stack deletion (with confirmation)
- Rollback report generation
- SNS notifications (if configured)

**Usage:**
```bash
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/rollback.sh
```

**Environment Variables:**
- `ENVIRONMENT` (required): Target environment
- `AWS_REGION` (required): AWS region
- `ROLLBACK_TIMEOUT` (optional): Rollback timeout in seconds (default: 1800)
- `DEPLOYMENT_NOTIFICATION_TOPIC` (optional): SNS topic ARN for notifications

**Exit Codes:**
- `0`: Rollback successful or not needed
- `1`: Rollback failed or manual intervention required

### 4. configure-xray-sampling.sh
X-Ray sampling rules configuration script.

**Features:**
- JSON validation of sampling rules
- Create or update X-Ray sampling rules
- Cost-optimized sampling configuration
- Display current sampling rules
- Sampling statistics

**Usage:**
```bash
AWS_REGION=us-east-1 ./infrastructure/scripts/configure-xray-sampling.sh
```

**Environment Variables:**
- `AWS_REGION` (optional): AWS region (default: us-east-1)

**Sampling Rules:**
- Priority 100: Authentication endpoints (100% sampling)
- Priority 200: Booking endpoints (100% sampling)
- Priority 300: Payment endpoints (100% sampling)
- Priority 500: Search endpoints (50% sampling)
- Priority 600: Recommendations endpoints (50% sampling)
- Priority 800: Health check endpoints (10% sampling)
- Priority 900: Static content (5% sampling)
- Priority 10000: Default rule (20% sampling)

**Exit Codes:**
- `0`: Configuration successful
- `1`: Configuration failed

### 5. deploy-log-queries.sh
CloudWatch Logs Insights saved queries deployment script.

**Features:**
- JSON validation of query definitions
- Create or update saved queries
- Environment-specific log group name substitution
- Query deployment verification
- Batch query deployment

**Usage:**
```bash
./infrastructure/scripts/deploy-log-queries.sh [environment]

# Examples:
./infrastructure/scripts/deploy-log-queries.sh dev
./infrastructure/scripts/deploy-log-queries.sh staging
./infrastructure/scripts/deploy-log-queries.sh production
```

**Arguments:**
- `environment` (optional): Target environment (default: dev)

**Environment Variables:**
- `AWS_REGION` (optional): AWS region (default: us-east-1)

**Query Categories:**
- Error Analysis: Find and analyze errors across services
- Performance Analysis: Identify slow requests and bottlenecks
- User Activity: Track authentication and user actions
- API Monitoring: Analyze endpoint usage and response times
- Business Metrics: Track bookings, searches, and conversions
- Infrastructure: Monitor DynamoDB, Lambda, and external APIs
- Cost Optimization: Analyze Bedrock usage and cache performance
- Security: Monitor security events and authentication failures
- Debugging: Trace requests across services

**Exit Codes:**
- `0`: All queries deployed successfully
- `1`: Deployment failed

### 6. configure-domain.sh
AWS Amplify custom domain configuration and verification script.

**Features:**
- Amplify app lookup and validation
- Domain configuration information display
- DNS record requirements generation
- Domain status verification
- DNS propagation checking
- SSL certificate validation
- HTTPS access testing

**Usage:**
```bash
./infrastructure/scripts/configure-domain.sh <environment> [action]

# Examples:
./infrastructure/scripts/configure-domain.sh dev info          # Show domain info
./infrastructure/scripts/configure-domain.sh staging verify    # Verify domain setup
./infrastructure/scripts/configure-domain.sh production help   # Show help
```

**Arguments:**
- `environment` (required): Target environment (dev, staging, production)
- `action` (optional): Action to perform (info, verify, help) (default: info)

**Actions:**
- `info`: Display domain configuration information and required DNS records
- `verify`: Verify domain configuration, DNS resolution, and HTTPS access
- `help`: Show detailed help and usage examples

**Environment Variables:**
- `AWS_REGION` (optional): AWS region (default: from config file)

**What it checks:**
- Amplify app existence and status
- Domain association status
- Certificate verification status
- DNS record configuration
- DNS propagation status
- HTTPS accessibility
- SSL certificate validity

**Exit Codes:**
- `0`: Operation successful
- `1`: Operation failed or domain not configured

**Related Documentation:**
- `infrastructure/docs/TASK-19.4-CUSTOM-DOMAIN.md`: Detailed setup guide
- `infrastructure/docs/amplify-domain-quick-reference.md`: Quick reference
- `infrastructure/docs/amplify-domain-troubleshooting.md`: Troubleshooting guide

### 7. check-ssl-certificate.sh
SSL certificate health check script for monitoring certificate status and expiration.

**Features:**
- Certificate accessibility verification
- Certificate issuer validation
- Expiration date checking
- Days until expiration calculation
- TLS version verification
- Cipher suite information
- Expiration warnings

**Usage:**
```bash
./infrastructure/scripts/check-ssl-certificate.sh <domain>

# Examples:
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com
./infrastructure/scripts/check-ssl-certificate.sh staging.travelai.com
./infrastructure/scripts/check-ssl-certificate.sh travelai.com
```

**Arguments:**
- `domain` (required): Domain name to check

**What it checks:**
- HTTPS accessibility
- Certificate issuer (Amazon Trust Services)
- Certificate subject
- Certificate expiration date
- Days until expiration
- TLS protocol version
- Cipher suite

**Exit Codes:**
- `0`: Certificate is valid and healthy
- `1`: Certificate check failed or certificate expired

**Related Documentation:**
- `infrastructure/docs/TASK-19.5-SSL-CERTIFICATE.md`: Comprehensive SSL guide
- `infrastructure/docs/ssl-certificate-quick-reference.md`: Quick reference

### 8. verify-ssl-configuration.sh
Comprehensive SSL configuration verification script for complete security validation.

**Features:**
- DNS resolution verification
- HTTPS accessibility testing
- HTTP to HTTPS redirect validation
- Certificate validity checking
- TLS version verification
- Security headers validation
- Certificate expiration monitoring
- Comprehensive test report

**Usage:**
```bash
./infrastructure/scripts/verify-ssl-configuration.sh <domain> [environment]

# Examples:
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev
./infrastructure/scripts/verify-ssl-configuration.sh staging.travelai.com staging
./infrastructure/scripts/verify-ssl-configuration.sh travelai.com production
```

**Arguments:**
- `domain` (required): Domain name to verify
- `environment` (optional): Environment name (default: dev)

**Verification Tests:**
1. DNS resolution
2. HTTPS access (HTTP 200/301/302)
3. HTTP to HTTPS redirect
4. Certificate validity (Amazon Trust Services)
5. TLS version support (TLS 1.2+)
6. Security headers (HSTS, X-Frame-Options, X-Content-Type-Options)
7. Certificate expiration (days remaining)

**Exit Codes:**
- `0`: All SSL configuration checks passed
- `1`: One or more checks failed

**Related Documentation:**
- `infrastructure/docs/TASK-19.5-SSL-CERTIFICATE.md`: Comprehensive SSL guide
- `infrastructure/docs/ssl-certificate-quick-reference.md`: Quick reference

### 9. verify-cloudfront-cdn.sh
Comprehensive CloudFront CDN verification script for testing CDN functionality and performance.

**Features:**
- DNS resolution verification
- HTTPS accessibility testing
- CloudFront header validation
- Content compression verification
- Cache behavior testing
- HTTP to HTTPS redirect validation
- Response time measurement
- SSL/TLS configuration checking
- Security headers validation
- Cache hit rate analysis
- Comprehensive test report

**Usage:**
```bash
./infrastructure/scripts/verify-cloudfront-cdn.sh <domain> [environment]

# Examples:
./infrastructure/scripts/verify-cloudfront-cdn.sh dev.travelai.com dev
./infrastructure/scripts/verify-cloudfront-cdn.sh staging.travelai.com staging
./infrastructure/scripts/verify-cloudfront-cdn.sh travelai.com production
```

**Arguments:**
- `domain` (required): Domain name to verify
- `environment` (optional): Environment name (default: dev)

**Verification Tests:**
1. DNS resolution
2. HTTPS access
3. CloudFront headers (X-Cache, X-Amz-Cf-Pop, X-Amz-Cf-Id)
4. Content compression (Gzip, Brotli)
5. Cache behavior for static assets
6. HTTP to HTTPS redirect
7. Response time measurement
8. SSL/TLS configuration
9. Security headers presence
10. Cache hit rate analysis (5 requests)

**Performance Targets:**
- Cache hit rate: > 80%
- Response time: < 500ms
- Error rate: < 5%
- Compression: Enabled

**Exit Codes:**
- `0`: All CloudFront CDN checks passed or passed with warnings
- `1`: One or more critical checks failed

**Related Documentation:**
- `infrastructure/docs/TASK-19.6-CLOUDFRONT-CDN.md`: Comprehensive CloudFront guide
- `infrastructure/docs/cloudfront-cdn-quick-reference.md`: Quick reference

### 10. invalidate-cloudfront-cache.sh
CloudFront cache invalidation script for forcing cache refresh after deployments.

**Features:**
- Automatic CloudFront distribution discovery
- Support for wildcard and specific path invalidations
- Real-time invalidation status monitoring
- Progress tracking with polling
- Cost information display
- Verification instructions
- Error handling and validation

**Usage:**
```bash
./infrastructure/scripts/invalidate-cloudfront-cache.sh <environment> [paths]

# Examples:
./infrastructure/scripts/invalidate-cloudfront-cache.sh dev                    # Invalidate all files
./infrastructure/scripts/invalidate-cloudfront-cache.sh production             # Invalidate all files
./infrastructure/scripts/invalidate-cloudfront-cache.sh dev /index.html        # Invalidate specific file
./infrastructure/scripts/invalidate-cloudfront-cache.sh staging '/assets/*'    # Invalidate assets directory
```

**Arguments:**
- `environment` (required): Target environment (dev, staging, production)
- `paths` (optional): Specific paths to invalidate (default: /*)

**What it does:**
1. Gets Amplify App ID from CloudFormation outputs
2. Finds CloudFront distribution ID
3. Creates cache invalidation request
4. Monitors invalidation progress
5. Displays completion status

**Invalidation Limits:**
- First 1,000 paths per month: FREE
- Additional paths: $0.005 per path
- Wildcard paths (/*) count as 1 path
- Completion time: 5-15 minutes

**Exit Codes:**
- `0`: Invalidation created successfully
- `1`: Invalidation failed

**Related Documentation:**
- `infrastructure/docs/TASK-19.6-CLOUDFRONT-CDN.md`: Comprehensive CloudFront guide
- `infrastructure/docs/cloudfront-cdn-quick-reference.md`: Quick reference

## Deployment Workflow

### Standard Deployment
```bash
# 1. Deploy infrastructure
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh

# 2. Validate deployment
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/validate-deployment.sh
```

### Deployment with Rollback on Failure
```bash
# Deploy with automatic rollback on failure
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh || \
  ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/rollback.sh
```

### Manual Rollback
```bash
# Rollback a failed deployment
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/rollback.sh
```

## CI/CD Integration

These scripts are integrated into the GitHub Actions workflow (`.github/workflows/ci-cd.yml`):

1. **Pre-deployment checks:**
   - AWS credentials verification
   - CDK bootstrap status
   - CloudFormation template validation
   - CDK diff for breaking changes

2. **Deployment:**
   - Execute deploy.sh with environment-specific configuration
   - Capture deployment outputs

3. **Post-deployment:**
   - Run validate-deployment.sh
   - Upload deployment artifacts
   - Generate deployment summary

4. **Failure handling:**
   - Automatic rollback on deployment failure
   - Notification of deployment status

## Environment-Specific Configuration

Configuration is managed through `infrastructure/cdk.context.json`:

```json
{
  "environments": {
    "dev": {
      "region": "us-east-1",
      "tags": { "Environment": "dev" },
      "config": { "enableDetailedMonitoring": false }
    },
    "staging": {
      "region": "us-east-1",
      "tags": { "Environment": "staging" },
      "config": { "enableDetailedMonitoring": true }
    },
    "production": {
      "region": "us-east-1",
      "tags": { "Environment": "production" },
      "config": { "enableDetailedMonitoring": true }
    }
  }
}
```

## Deployment Artifacts

Scripts generate the following artifacts:

### Deployment Outputs
- `cdk-outputs-{environment}.json`: CDK stack outputs (API URLs, resource ARNs)

### Reports
- `deployment-summary-{environment}-{timestamp}.txt`: Deployment summary
- `validation-report-{environment}-{timestamp}.txt`: Validation results
- `rollback-report-{environment}-{timestamp}.txt`: Rollback details

### Logs
All scripts output colored logs:
- 🔵 INFO: Informational messages
- 🟢 SUCCESS: Successful operations
- 🟡 WARNING: Warnings that don't stop execution
- 🔴 ERROR: Errors that cause failure

## Prerequisites

### Required Tools
- AWS CLI v2
- Node.js 18+
- npm
- jq (optional, for JSON parsing)

### AWS Permissions
The deployment user/role needs permissions for:
- CloudFormation (full access)
- Lambda (full access)
- API Gateway (full access)
- DynamoDB (full access)
- Cognito (full access)
- IAM (role creation and management)
- S3 (CDK asset bucket access)
- CloudWatch (logs and metrics)
- SNS (for notifications)
- SES (for email notifications)

### Environment Setup
```bash
# Configure AWS credentials
aws configure

# Or use environment variables
export AWS_ACCESS_KEY_ID=your-access-key
export AWS_SECRET_ACCESS_KEY=your-secret-key
export AWS_REGION=us-east-1

# Set deployment environment
export ENVIRONMENT=dev
```

## Troubleshooting

### Deployment Timeout
If deployment times out, increase the timeout:
```bash
DEPLOYMENT_TIMEOUT=3600 ./infrastructure/scripts/deploy.sh
```

### Breaking Changes
If breaking changes are detected, review the diff output and confirm:
```bash
# Skip confirmation prompt (use with caution)
SKIP_BREAKING_CHANGE_CHECK=true ./infrastructure/scripts/deploy.sh
```

### Stuck Resources
If resources are stuck during rollback:
1. Check the rollback report for stuck resources
2. Manually resolve stuck resources in AWS Console
3. Re-run the rollback script

### Stack Deletion
If rollback fails and stack needs deletion:
```bash
# The rollback script will prompt for confirmation
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/rollback.sh
# Follow prompts to delete the stack
```

## Best Practices

1. **Always validate before deploying to production:**
   ```bash
   # Deploy to staging first
   ENVIRONMENT=staging ./infrastructure/scripts/deploy.sh
   
   # Validate staging
   ENVIRONMENT=staging ./infrastructure/scripts/validate-deployment.sh
   
   # Then deploy to production
   ENVIRONMENT=production ./infrastructure/scripts/deploy.sh
   ```

2. **Review breaking changes:**
   - Always review CDK diff output
   - Understand which resources will be replaced
   - Plan for data migration if needed

3. **Monitor deployments:**
   - Watch CloudFormation events in AWS Console
   - Check CloudWatch logs for errors
   - Review deployment summaries

4. **Keep artifacts:**
   - Deployment artifacts are retained for 30-90 days
   - Download important outputs before they expire
   - Store production deployment records

5. **Test rollback procedures:**
   - Regularly test rollback in dev/staging
   - Ensure rollback scripts work as expected
   - Document any manual steps required

## Security Considerations

1. **Credentials:**
   - Never commit AWS credentials to version control
   - Use IAM roles in CI/CD pipelines
   - Rotate credentials regularly

2. **Permissions:**
   - Follow principle of least privilege
   - Use separate AWS accounts for environments
   - Enable CloudTrail for audit logging

3. **Secrets:**
   - Store secrets in AWS Secrets Manager
   - Never log sensitive information
   - Use encryption at rest and in transit

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review CloudFormation events in AWS Console
3. Check CloudWatch logs for detailed error messages
4. Consult AWS CDK documentation
5. Contact the infrastructure team
