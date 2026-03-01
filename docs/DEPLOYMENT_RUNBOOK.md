# Travel AI Application - Deployment Runbook

## Table of Contents

1. [Overview](#overview)
2. [Pre-Deployment Checklist](#pre-deployment-checklist)
3. [Infrastructure Deployment](#infrastructure-deployment)
4. [Frontend Deployment](#frontend-deployment)
5. [Environment-Specific Procedures](#environment-specific-procedures)
6. [Post-Deployment Verification](#post-deployment-verification)
7. [Rollback Procedures](#rollback-procedures)
8. [Troubleshooting](#troubleshooting)
9. [Emergency Procedures](#emergency-procedures)
10. [Deployment Schedule](#deployment-schedule)
11. [Contact Information](#contact-information)

## Overview

### Purpose

This runbook provides step-by-step procedures for deploying the Travel AI application across all environments (dev, staging, production). It covers infrastructure deployment using AWS CDK, frontend deployment using AWS Amplify, and all necessary validation and rollback procedures.

### Architecture Summary

- **Frontend**: React SPA hosted on AWS Amplify with CloudFront CDN
- **Backend**: AWS Lambda functions behind API Gateway
- **Data Layer**: DynamoDB, Amazon Bedrock, AWS Kendra
- **Infrastructure**: AWS CDK (TypeScript)
- **CI/CD**: GitHub Actions

### Deployment Types

1. **Automated Deployment**: Triggered by Git push (CI/CD pipeline)
2. **Manual Deployment**: Executed via deployment scripts
3. **Emergency Deployment**: Hotfix deployment with expedited approval
4. **Rollback Deployment**: Reverting to previous stable version

### Key Principles

- **Safety First**: Always deploy to dev → staging → production
- **Validation**: Verify each deployment before proceeding
- **Rollback Ready**: Have rollback plan before deploying
- **Communication**: Notify stakeholders of all production deployments
- **Monitoring**: Watch metrics during and after deployment


## Pre-Deployment Checklist

### General Checklist

Complete this checklist before ANY deployment:

- [ ] **Code Review**: All changes reviewed and approved
- [ ] **Tests Passing**: All unit, integration, and E2E tests pass
- [ ] **Security Scan**: No critical or high-severity vulnerabilities
- [ ] **Documentation**: CHANGELOG and relevant docs updated
- [ ] **Backup**: Recent backup verified and restorable
- [ ] **Team Availability**: On-call engineer and team available
- [ ] **Rollback Plan**: Rollback procedure documented and ready

### Development Environment Checklist

- [ ] Local tests passing
- [ ] CDK synth successful
- [ ] No TypeScript compilation errors
- [ ] ESLint checks passed

### Staging Environment Checklist

- [ ] Dev deployment successful and stable
- [ ] Breaking changes identified and documented
- [ ] Database migrations tested
- [ ] API changes backward compatible
- [ ] Performance tests passed (if applicable)

### Production Environment Checklist

**CRITICAL**: Complete the full [Production Deployment Checklist](.github/PRODUCTION-DEPLOYMENT-CHECKLIST.md) before proceeding.

Key items:
- [ ] Staging deployment successful and stable for 24+ hours
- [ ] No errors in staging CloudWatch logs
- [ ] Production deployment approval obtained (2 approvers required)
- [ ] Deployment window scheduled (low-traffic period)
- [ ] Stakeholders notified
- [ ] Customer support team briefed
- [ ] Monitoring dashboards ready
- [ ] Rollback procedure tested
- [ ] Emergency contacts confirmed


## Infrastructure Deployment

### Prerequisites

#### Required Software

```bash
# Verify installations
node --version          # Should be 18.x or higher
aws --version           # Should be 2.x
cdk --version           # AWS CDK CLI
git --version
```

#### AWS Credentials

```bash
# Configure AWS credentials
aws configure

# Verify credentials
aws sts get-caller-identity

# Expected output:
# {
#   "UserId": "...",
#   "Account": "123456789012",
#   "Arn": "arn:aws:iam::123456789012:user/..."
# }
```

#### Environment Variables

```bash
# Set required environment variables
export ENVIRONMENT=dev              # dev, staging, or production
export AWS_REGION=us-east-1         # Your AWS region
export DEPLOYMENT_TIMEOUT=1800      # Optional: deployment timeout in seconds
```

### Deployment Procedure

#### Step 1: Prepare Repository

```bash
# 1. Clone or update repository
git clone <repository-url>
cd travel-ai-application

# Or update existing repository
git fetch origin
git checkout main
git pull origin main

# 2. Install dependencies
npm install
cd infrastructure
npm install
cd ..

# 3. Build infrastructure
cd infrastructure
npm run build
```

#### Step 2: Review Changes

```bash
# 1. Synthesize CloudFormation templates
cd infrastructure
npm run synth

# 2. Review CDK diff
npm run diff

# 3. Check for breaking changes
# Look for messages like:
#   - "will be destroyed"
#   - "will be replaced"
#   - "requires replacement"
```

**Breaking Change Decision Matrix:**

| Change Type | Action Required |
|-------------|----------------|
| Resource replacement | Review impact, plan data migration |
| Resource deletion | Backup data, confirm intentional |
| Security group changes | Verify connectivity won't break |
| Database schema changes | Test migration in staging first |
| API changes | Ensure backward compatibility |

#### Step 3: Deploy Infrastructure

**Option A: Using Deployment Script (Recommended)**

```bash
cd infrastructure

# Deploy to dev
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/deploy.sh

# Deploy to staging
ENVIRONMENT=staging AWS_REGION=us-east-1 ./scripts/deploy.sh

# Deploy to production
ENVIRONMENT=production AWS_REGION=us-east-1 ./scripts/deploy.sh
```

The script will:
1. ✓ Verify AWS credentials
2. ✓ Check CDK bootstrap status
3. ✓ Validate CloudFormation templates
4. ✓ Run CDK diff and check for breaking changes
5. ✓ Deploy infrastructure
6. ✓ Capture deployment outputs
7. ✓ Check for stack drift
8. ✓ Generate deployment summary

**Option B: Using CDK Directly**

```bash
cd infrastructure

# Deploy all stacks
npm run deploy -- --context environment=dev --context region=us-east-1

# Deploy specific stack
cdk deploy TravelAIStack-dev --context environment=dev
```

#### Step 4: Validate Deployment

```bash
# Run validation script
cd infrastructure
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/validate-deployment.sh
```

Validation checks:
- ✓ CloudFormation stack status (CREATE_COMPLETE or UPDATE_COMPLETE)
- ✓ Nested stacks health
- ✓ API Gateway endpoints responding
- ✓ Lambda functions in Active state
- ✓ DynamoDB tables in Active state
- ✓ Cognito User Pool configured

#### Step 5: Review Outputs

```bash
# View deployment outputs
cat infrastructure/cdk-outputs-dev.json

# Key outputs to note:
# - ApiUrl: API Gateway endpoint URL
# - UserPoolId: Cognito User Pool ID
# - UserPoolClientId: Cognito User Pool Client ID
# - TableNames: DynamoDB table names
# - LambdaFunctionArns: Lambda function ARNs
```

### Deployment Artifacts

After deployment, the following artifacts are generated:

```
infrastructure/
├── cdk-outputs-{environment}.json           # Stack outputs
├── deployment-summary-{environment}-{timestamp}.txt
└── validation-report-{environment}-{timestamp}.txt
```

**Retention**: Keep deployment artifacts for 30-90 days.


## Frontend Deployment

### Prerequisites

#### Environment Configuration

Ensure environment-specific configuration files exist:

```bash
frontend/
├── .env.development
├── .env.staging
└── .env.production
```

#### Build Requirements

```bash
# Install frontend dependencies
cd frontend
npm install

# Verify build works locally
npm run build
```

### Deployment Procedure

#### Step 1: Build Frontend

```bash
cd frontend

# Build for specific environment
npm run build

# Verify build artifacts
ls -la dist/

# Check build size
du -sh dist/
# Should be < 10MB
```

#### Step 2: Inject Environment Variables

```bash
# Inject runtime environment variables from CDK outputs
chmod +x scripts/inject-env.sh

ENVIRONMENT=dev \
CDK_OUTPUTS_FILE=../infrastructure/cdk-outputs-dev.json \
./scripts/inject-env.sh
```

This script:
- Reads CDK outputs (API URL, Cognito IDs, etc.)
- Injects values into frontend build
- Creates runtime configuration file

#### Step 3: Deploy to AWS Amplify

**Automatic Deployment (Recommended)**

AWS Amplify automatically deploys when code is pushed to connected branches:

```bash
# Push to trigger deployment
git push origin develop    # Deploys to dev
git push origin main       # Deploys to staging and production
```

**Manual Deployment**

```bash
cd frontend
chmod +x scripts/deploy.sh

# Deploy to dev
ENVIRONMENT=dev \
TARGET=amplify \
AWS_REGION=us-east-1 \
./scripts/deploy.sh

# Deploy to staging
ENVIRONMENT=staging \
TARGET=amplify \
AWS_REGION=us-east-1 \
./scripts/deploy.sh

# Deploy to production
ENVIRONMENT=production \
TARGET=amplify \
AWS_REGION=us-east-1 \
./scripts/deploy.sh
```

#### Step 4: Invalidate CloudFront Cache

After deployment, invalidate CloudFront cache to serve new content:

```bash
cd infrastructure

# Invalidate all files
./scripts/invalidate-cloudfront-cache.sh dev

# Invalidate specific paths
./scripts/invalidate-cloudfront-cache.sh production /index.html
./scripts/invalidate-cloudfront-cache.sh production '/assets/*'
```

**Cache Invalidation Notes:**
- First 1,000 paths per month: FREE
- Additional paths: $0.005 per path
- Wildcard paths (/*) count as 1 path
- Completion time: 5-15 minutes

#### Step 5: Verify Frontend Deployment

```bash
# Check HTTPS access
curl -I https://dev.travelai.com

# Verify SSL certificate
./infrastructure/scripts/check-ssl-certificate.sh dev.travelai.com

# Comprehensive verification
./infrastructure/scripts/verify-ssl-configuration.sh dev.travelai.com dev

# Verify CloudFront CDN
./infrastructure/scripts/verify-cloudfront-cdn.sh dev.travelai.com dev
```

### AWS Amplify Console

Monitor deployment in AWS Amplify Console:

1. Navigate to: https://console.aws.amazon.com/amplify/
2. Select your app
3. View deployment status
4. Check build logs
5. Verify domain configuration

### Frontend Deployment Checklist

- [ ] Build completed successfully
- [ ] Build size within limits (< 10MB)
- [ ] Environment variables injected correctly
- [ ] Amplify deployment successful
- [ ] CloudFront cache invalidated
- [ ] HTTPS accessible
- [ ] SSL certificate valid
- [ ] No console errors in browser
- [ ] API connectivity working
- [ ] Authentication flow working


## Environment-Specific Procedures

### Development Environment (dev)

**Purpose**: Rapid iteration and testing

**Deployment Frequency**: Multiple times per day

**Approval Required**: No

**Procedure**:

```bash
# 1. Deploy infrastructure
cd infrastructure
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/deploy.sh

# 2. Validate deployment
ENVIRONMENT=dev AWS_REGION=us-east-1 ./scripts/validate-deployment.sh

# 3. Deploy frontend (automatic via Amplify)
git push origin develop

# 4. Verify deployment
curl https://dev.travelai.com/health
```

**Configuration**:
- Domain: `dev.travelai.com`
- API: `api-dev.travelai.com`
- Lambda Memory: 512 MB
- DynamoDB: On-demand, no PITR
- Monitoring: Basic (7-day log retention)
- Cost Optimization: Enabled

**Rollback**: Automatic on failure, no approval needed

---

### Staging Environment (staging)

**Purpose**: Pre-production validation and testing

**Deployment Frequency**: Daily or as needed

**Approval Required**: Optional (recommended for major changes)

**Procedure**:

```bash
# 1. Verify dev deployment is stable
# Check CloudWatch logs for errors
# Review metrics in dashboard

# 2. Deploy infrastructure
cd infrastructure
ENVIRONMENT=staging AWS_REGION=us-east-1 ./scripts/deploy.sh

# 3. Validate deployment
ENVIRONMENT=staging AWS_REGION=us-east-1 ./scripts/validate-deployment.sh

# 4. Deploy frontend (automatic via Amplify)
git push origin main

# 5. Run smoke tests
# Test critical user flows
# Verify API endpoints
# Check authentication

# 6. Monitor for 2-4 hours
# Watch error rates
# Check latency metrics
# Review logs
```

**Configuration**:
- Domain: `staging.travelai.com`
- API: `api-staging.travelai.com`
- Lambda Memory: 1024 MB
- DynamoDB: On-demand, PITR enabled
- Monitoring: Enhanced (30-day log retention)
- Cost Optimization: Enabled

**Validation Period**: Minimum 2 hours stable before production deployment

**Rollback**: Automatic on failure, manual approval for rollback

---

### Production Environment (production)

**Purpose**: Live customer-facing application

**Deployment Frequency**: Weekly or as needed (scheduled maintenance windows)

**Approval Required**: **YES** - 2 approvers required

**Procedure**:

#### Phase 1: Pre-Deployment (T-24 hours)

```bash
# 1. Complete Production Deployment Checklist
# See: .github/PRODUCTION-DEPLOYMENT-CHECKLIST.md

# 2. Verify staging is stable for 24+ hours
# Check CloudWatch logs
# Review error rates
# Verify no incidents

# 3. Notify stakeholders
# Send deployment notification email
# Update status page
# Brief customer support team

# 4. Schedule deployment window
# Recommended: Tuesday-Thursday, 10 AM - 2 PM
# Avoid: Mondays, Fridays, weekends, holidays
# Avoid: Peak hours (6 PM - 10 PM)

# 5. Prepare rollback plan
# Document rollback steps
# Identify previous stable version
# Test rollback in staging
```

#### Phase 2: Deployment (T-0)

```bash
# 1. Final verification
aws sts get-caller-identity
aws cloudformation describe-stacks --stack-name TravelAIStack-production

# 2. Create backup
# DynamoDB tables are backed up automatically
# Verify point-in-time recovery is enabled
aws dynamodb describe-continuous-backups --table-name TravelAI-production-Users

# 3. Deploy infrastructure
cd infrastructure
ENVIRONMENT=production AWS_REGION=us-east-1 ./scripts/deploy.sh

# Monitor deployment progress in CloudFormation console
# Watch for any errors or warnings

# 4. Validate deployment
ENVIRONMENT=production AWS_REGION=us-east-1 ./scripts/validate-deployment.sh

# 5. Deploy frontend (automatic via Amplify)
# Amplify deploys automatically on push to main
# Monitor in Amplify console

# 6. Invalidate CloudFront cache
./scripts/invalidate-cloudfront-cache.sh production
```

#### Phase 3: Post-Deployment Verification (T+15 min)

```bash
# 1. Health checks
curl https://travelai.com/health
curl https://api.travelai.com/health

# 2. Verify SSL/TLS
./infrastructure/scripts/verify-ssl-configuration.sh travelai.com production

# 3. Verify CloudFront CDN
./infrastructure/scripts/verify-cloudfront-cdn.sh travelai.com production

# 4. Test critical flows
# - User registration
# - User login
# - Search functionality
# - Booking flow
# - Payment processing

# 5. Check CloudWatch metrics
# - API Gateway request count
# - Lambda invocations
# - Error rates
# - Latency (p50, p95, p99)

# 6. Review CloudWatch logs
# Look for errors or warnings
# Check for any anomalies
```

#### Phase 4: Monitoring (T+2 hours)

```bash
# Monitor the following metrics:

# Error Rate
# Target: < 1%
# Alert threshold: > 5%

# API Latency
# Target: < 1 second (p95)
# Alert threshold: > 2 seconds

# Lambda Duration
# Target: < 5 seconds
# Alert threshold: > 10 seconds

# DynamoDB Throttling
# Target: 0 throttled requests
# Alert threshold: > 10 throttled requests

# User-Reported Issues
# Monitor support channels
# Check social media
# Review feedback forms
```

#### Phase 5: Extended Monitoring (T+24 hours)

- [ ] System stable for 24 hours
- [ ] No error rate spikes
- [ ] No performance degradation
- [ ] No user complaints
- [ ] Metrics within expected range
- [ ] No cost anomalies

**Configuration**:
- Domain: `travelai.com`
- API: `api.travelai.com`
- Lambda Memory: 1024 MB
- Lambda Reserved Concurrency: 100
- Lambda Provisioned Concurrency: 5
- DynamoDB: On-demand, PITR enabled, deletion protection
- Monitoring: Full (90-day log retention)
- Security: WAF enabled, GuardDuty enabled
- Cost Optimization: Enabled with auto-scaling

**Rollback Criteria**:
- Error rate > 5%
- API latency > 5 seconds
- Critical functionality broken
- Data integrity issues
- Security vulnerability discovered
- Multiple user complaints


## Post-Deployment Verification

### Immediate Verification (0-15 minutes)

#### 1. Infrastructure Health Checks

```bash
# Check CloudFormation stack status
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --region ${AWS_REGION} \
  --query 'Stacks[0].StackStatus'

# Expected: CREATE_COMPLETE or UPDATE_COMPLETE

# Check nested stacks
aws cloudformation list-stacks \
  --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
  --query 'StackSummaries[?contains(StackName, `TravelAI`)].StackName'
```

#### 2. API Gateway Verification

```bash
# Get API URL from outputs
API_URL=$(cat infrastructure/cdk-outputs-${ENVIRONMENT}.json | jq -r '.[] | .ApiUrl')

# Test health endpoint
curl -i ${API_URL}/health

# Expected: HTTP 200 OK
# Response: {"status":"healthy","timestamp":"..."}

# Test authenticated endpoint (requires token)
curl -H "Authorization: Bearer ${TOKEN}" ${API_URL}/v1/user/profile
```

#### 3. Lambda Function Verification

```bash
# List Lambda functions
aws lambda list-functions \
  --region ${AWS_REGION} \
  --query 'Functions[?contains(FunctionName, `TravelAI-${ENVIRONMENT}`)].FunctionName'

# Check function state
aws lambda get-function \
  --function-name TravelAI-${ENVIRONMENT}-AuthHandler \
  --query 'Configuration.State'

# Expected: Active

# View recent invocations
aws logs tail /aws/lambda/TravelAI-${ENVIRONMENT}-AuthHandler --since 5m
```

#### 4. DynamoDB Verification

```bash
# List tables
aws dynamodb list-tables \
  --region ${AWS_REGION} \
  --query 'TableNames[?contains(@, `TravelAI-${ENVIRONMENT}`)]'

# Check table status
aws dynamodb describe-table \
  --table-name TravelAI-${ENVIRONMENT}-Users \
  --query 'Table.TableStatus'

# Expected: ACTIVE

# Verify point-in-time recovery (production only)
aws dynamodb describe-continuous-backups \
  --table-name TravelAI-${ENVIRONMENT}-Users \
  --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription.PointInTimeRecoveryStatus'

# Expected: ENABLED (for production)
```

#### 5. Frontend Verification

```bash
# Check HTTPS access
curl -I https://${DOMAIN}

# Expected: HTTP 200 OK or 301/302 redirect

# Verify SSL certificate
openssl s_client -connect ${DOMAIN}:443 -servername ${DOMAIN} < /dev/null 2>/dev/null | \
  openssl x509 -noout -dates

# Check CloudFront headers
curl -I https://${DOMAIN} | grep -i "x-cache\|x-amz-cf"

# Expected headers:
# x-cache: Hit from cloudfront (or Miss from cloudfront)
# x-amz-cf-pop: IAD89-C1
# x-amz-cf-id: ...
```

#### 6. Authentication Verification

```bash
# Get Cognito User Pool ID
USER_POOL_ID=$(cat infrastructure/cdk-outputs-${ENVIRONMENT}.json | jq -r '.[] | .UserPoolId')

# Check User Pool status
aws cognito-idp describe-user-pool \
  --user-pool-id ${USER_POOL_ID} \
  --query 'UserPool.Status'

# Expected: Enabled

# Test user registration (use test account)
curl -X POST ${API_URL}/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "name": "Test User"
  }'
```

### Short-Term Monitoring (15 minutes - 2 hours)

#### 1. CloudWatch Metrics

Monitor these metrics in CloudWatch dashboard:

**API Gateway Metrics:**
- Count: Total requests
- 4XXError: Client errors
- 5XXError: Server errors
- Latency: Response time (p50, p95, p99)
- IntegrationLatency: Backend response time

**Lambda Metrics:**
- Invocations: Function invocations
- Errors: Function errors
- Duration: Execution time
- Throttles: Throttled invocations
- ConcurrentExecutions: Concurrent executions

**DynamoDB Metrics:**
- ConsumedReadCapacityUnits
- ConsumedWriteCapacityUnits
- UserErrors: Client-side errors
- SystemErrors: Server-side errors
- ThrottledRequests: Throttled requests

#### 2. CloudWatch Logs

```bash
# Check for errors in Lambda logs
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-${ENVIRONMENT}-AuthHandler \
  --start-time $(date -u -d '15 minutes ago' +%s)000 \
  --filter-pattern "ERROR"

# Check API Gateway logs
aws logs filter-log-events \
  --log-group-name /aws/apigateway/TravelAI-${ENVIRONMENT} \
  --start-time $(date -u -d '15 minutes ago' +%s)000 \
  --filter-pattern "5XX"

# Check for specific error patterns
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-${ENVIRONMENT}-BookingHandler \
  --start-time $(date -u -d '15 minutes ago' +%s)000 \
  --filter-pattern "\"timeout\"|\"out of memory\""
```

#### 3. X-Ray Traces

```bash
# View recent traces
aws xray get-trace-summaries \
  --start-time $(date -u -d '15 minutes ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'service("TravelAI-${ENVIRONMENT}")'

# Check for errors
aws xray get-trace-summaries \
  --start-time $(date -u -d '15 minutes ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'error = true'
```

#### 4. Smoke Tests

Run critical user flows:

```bash
# 1. User Registration
# - Navigate to registration page
# - Fill in user details
# - Submit form
# - Verify email sent
# - Confirm email

# 2. User Login
# - Navigate to login page
# - Enter credentials
# - Submit form
# - Verify redirect to dashboard

# 3. Search
# - Enter search query
# - Submit search
# - Verify results displayed
# - Apply filters
# - Verify filtered results

# 4. Booking
# - Select a trip
# - View trip details
# - Initiate booking
# - Fill in traveler details
# - Enter payment information
# - Complete booking
# - Verify confirmation email

# 5. Dashboard
# - View upcoming trips
# - View travel statistics
# - View recommendations
# - Update profile
```

### Extended Monitoring (2-24 hours)

#### 1. Performance Metrics

Track these metrics over 24 hours:

| Metric | Target | Alert Threshold |
|--------|--------|----------------|
| API Error Rate | < 1% | > 5% |
| API Latency (p95) | < 1s | > 2s |
| Lambda Errors | < 10/hour | > 50/hour |
| Lambda Duration (p95) | < 5s | > 10s |
| DynamoDB Throttling | 0 | > 10/hour |
| Frontend Load Time | < 3s | > 5s |
| Cache Hit Rate | > 80% | < 50% |

#### 2. Business Metrics

Monitor business KPIs:

- User registrations
- Successful logins
- Search queries
- Booking conversions
- Payment success rate
- Email delivery rate
- SMS delivery rate

#### 3. Cost Monitoring

```bash
# Check AWS Cost Explorer
# Monitor for cost anomalies
# Compare with previous day/week

# Key services to monitor:
# - Lambda invocations
# - DynamoDB read/write units
# - API Gateway requests
# - CloudFront data transfer
# - Bedrock API calls
# - S3 storage and requests
```

#### 4. User Feedback

Monitor user feedback channels:

- Customer support tickets
- Social media mentions
- In-app feedback
- Error reports
- Performance complaints

### Verification Checklist

- [ ] CloudFormation stacks in healthy state
- [ ] API Gateway responding correctly
- [ ] Lambda functions active and executing
- [ ] DynamoDB tables active and accessible
- [ ] Frontend loading without errors
- [ ] SSL/TLS certificate valid
- [ ] CloudFront CDN working
- [ ] Authentication flow working
- [ ] No error rate spikes
- [ ] Latency within acceptable range
- [ ] No CloudWatch alarms triggered
- [ ] Smoke tests passed
- [ ] No user-reported issues
- [ ] Costs within expected range


## Rollback Procedures

### When to Rollback

Initiate rollback immediately if:

- ❌ **Error rate > 5%**: Significant increase in API errors
- ❌ **API latency > 5 seconds**: Severe performance degradation
- ❌ **Critical functionality broken**: Core features not working
- ❌ **Data integrity issues**: Data corruption or loss detected
- ❌ **Security vulnerability**: Security breach or vulnerability discovered
- ❌ **Multiple user complaints**: Widespread user-reported issues
- ❌ **Third-party integration failures**: External APIs not responding
- ❌ **Database connection issues**: Cannot connect to DynamoDB

### Rollback Decision Matrix

| Severity | Error Rate | Latency | Action | Approval Required |
|----------|-----------|---------|--------|-------------------|
| Low | < 2% | < 2s | Monitor | No |
| Medium | 2-5% | 2-5s | Investigate | Team Lead |
| High | 5-10% | 5-10s | Rollback | On-Call Engineer |
| Critical | > 10% | > 10s | Immediate Rollback | Any Engineer |

### Automatic Rollback

CloudFormation automatically rolls back on deployment failure:

```bash
# Check if automatic rollback occurred
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --query 'Stacks[0].StackStatus'

# Possible rollback statuses:
# - UPDATE_ROLLBACK_IN_PROGRESS
# - UPDATE_ROLLBACK_COMPLETE
# - UPDATE_ROLLBACK_FAILED
```

### Manual Rollback Procedure

#### Step 1: Assess Situation

```bash
# 1. Check current stack status
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-${ENVIRONMENT}

# 2. Review recent CloudWatch logs
aws logs tail /aws/lambda/TravelAI-${ENVIRONMENT}-* --since 30m

# 3. Check error rates
# View CloudWatch dashboard
# Review metrics for anomalies

# 4. Identify root cause
# Review deployment changes
# Check for breaking changes
# Analyze error patterns
```

#### Step 2: Notify Team

```bash
# Send notification to team
# - Slack: #deployments channel
# - Email: ops-team@example.com
# - Status page: Update with incident

# Include:
# - Environment affected
# - Issue description
# - Impact assessment
# - Rollback decision
```

#### Step 3: Execute Rollback

**Option A: Using Rollback Script (Recommended)**

```bash
cd infrastructure

# Execute rollback
ENVIRONMENT=${ENVIRONMENT} \
AWS_REGION=${AWS_REGION} \
ROLLBACK_TIMEOUT=1800 \
./scripts/rollback.sh
```

The script will:
1. Analyze stack status
2. Initiate rollback if needed
3. Monitor rollback progress
4. Handle stuck resources
5. Generate rollback report

**Option B: Manual CloudFormation Rollback**

```bash
# Continue update rollback (if stack is in UPDATE_ROLLBACK_FAILED state)
aws cloudformation continue-update-rollback \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --region ${AWS_REGION}

# Monitor rollback progress
aws cloudformation describe-stack-events \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --max-items 20
```

**Option C: Rollback to Previous Version**

```bash
# 1. Identify previous stable version
git log --oneline -10

# 2. Checkout previous version
git checkout <previous-commit-hash>

# 3. Redeploy
cd infrastructure
ENVIRONMENT=${ENVIRONMENT} AWS_REGION=${AWS_REGION} ./scripts/deploy.sh

# 4. Validate
ENVIRONMENT=${ENVIRONMENT} AWS_REGION=${AWS_REGION} ./scripts/validate-deployment.sh
```

#### Step 4: Rollback Frontend

```bash
# Option A: Revert Git commit and redeploy
git revert <commit-hash>
git push origin main

# Option B: Rollback in Amplify Console
# 1. Go to AWS Amplify Console
# 2. Select your app
# 3. Go to "Deployments" tab
# 4. Find previous successful deployment
# 5. Click "Redeploy this version"

# Option C: Invalidate CloudFront cache to previous version
cd infrastructure
./scripts/invalidate-cloudfront-cache.sh ${ENVIRONMENT}
```

#### Step 5: Verify Rollback

```bash
# 1. Check stack status
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --query 'Stacks[0].StackStatus'

# Expected: UPDATE_ROLLBACK_COMPLETE or ROLLBACK_COMPLETE

# 2. Run validation
cd infrastructure
ENVIRONMENT=${ENVIRONMENT} AWS_REGION=${AWS_REGION} ./scripts/validate-deployment.sh

# 3. Test critical flows
# - User authentication
# - Search functionality
# - Booking flow

# 4. Check metrics
# - Error rate should decrease
# - Latency should normalize
# - No new errors in logs
```

#### Step 6: Post-Rollback Actions

```bash
# 1. Update status page
# - Mark incident as resolved
# - Provide summary of issue and resolution

# 2. Notify stakeholders
# - Send all-clear notification
# - Provide incident summary
# - Schedule post-mortem

# 3. Document incident
# - Create incident report
# - Document root cause
# - Document rollback steps taken
# - Identify preventive measures

# 4. Schedule post-mortem
# - Review what went wrong
# - Identify improvements
# - Update runbook if needed
```

### Rollback Troubleshooting

#### Issue: Stack in UPDATE_ROLLBACK_FAILED State

```bash
# Solution 1: Continue rollback
aws cloudformation continue-update-rollback \
  --stack-name TravelAIStack-${ENVIRONMENT}

# Solution 2: Skip stuck resources
aws cloudformation continue-update-rollback \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --resources-to-skip <ResourceLogicalId>

# Solution 3: Delete and recreate (LAST RESORT)
# ⚠️ WARNING: This will delete all resources
# Backup data first!
aws cloudformation delete-stack \
  --stack-name TravelAIStack-${ENVIRONMENT}
```

#### Issue: Resource Stuck in DELETE_IN_PROGRESS

```bash
# 1. Identify stuck resource
aws cloudformation describe-stack-resources \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --query 'StackResources[?ResourceStatus==`DELETE_IN_PROGRESS`]'

# 2. Check resource dependencies
# Some resources may have dependencies that prevent deletion

# 3. Manually delete resource (if safe)
# Example: Delete Lambda function
aws lambda delete-function --function-name <FunctionName>

# 4. Continue rollback
aws cloudformation continue-update-rollback \
  --stack-name TravelAIStack-${ENVIRONMENT}
```

#### Issue: Database Data Loss Risk

```bash
# If rollback involves database changes:

# 1. DO NOT proceed with automatic rollback
# 2. Create manual backup first
aws dynamodb create-backup \
  --table-name TravelAI-${ENVIRONMENT}-Users \
  --backup-name emergency-backup-$(date +%Y%m%d-%H%M%S)

# 3. Export data to S3 (if needed)
aws dynamodb export-table-to-point-in-time \
  --table-arn <TableArn> \
  --s3-bucket <BackupBucket> \
  --export-time $(date -u +%s)

# 4. Proceed with rollback after backup confirmed
```

### Rollback Checklist

- [ ] Issue severity assessed
- [ ] Rollback decision made and approved
- [ ] Team notified
- [ ] Rollback script executed or manual rollback initiated
- [ ] Rollback progress monitored
- [ ] Stuck resources handled
- [ ] Frontend rolled back (if needed)
- [ ] Rollback verified
- [ ] Error rates normalized
- [ ] Latency normalized
- [ ] Critical flows tested
- [ ] Status page updated
- [ ] Stakeholders notified
- [ ] Incident documented
- [ ] Post-mortem scheduled

### Rollback Time Estimates

| Environment | Estimated Time | Notes |
|-------------|---------------|-------|
| Dev | 5-10 minutes | Fast rollback, minimal validation |
| Staging | 10-20 minutes | Moderate rollback, standard validation |
| Production | 20-30 minutes | Careful rollback, full validation |

**Note**: Times may vary based on:
- Complexity of changes
- Number of resources affected
- Stuck resources requiring manual intervention
- Database migration rollback requirements


## Troubleshooting

### Common Deployment Issues

#### Issue 1: CDK Bootstrap Not Found

**Error**: `CDKToolkit stack not found`

**Cause**: CDK not bootstrapped in AWS account/region

**Solution**:
```bash
cd infrastructure
cdk bootstrap aws://$(aws sts get-caller-identity --query Account --output text)/${AWS_REGION}
```

**Prevention**: Check bootstrap status before deployment

---

#### Issue 2: Insufficient IAM Permissions

**Error**: `User is not authorized to perform: cloudformation:CreateStack`

**Cause**: IAM user/role lacks required permissions

**Solution**:
```bash
# Verify current permissions
aws sts get-caller-identity

# Required permissions:
# - CloudFormation (full access)
# - Lambda (full access)
# - API Gateway (full access)
# - DynamoDB (full access)
# - Cognito (full access)
# - IAM (role creation)
# - S3 (CDK assets)
# - CloudWatch (logs and metrics)
```

**Prevention**: Use deployment role with pre-configured permissions

---

#### Issue 3: Resource Already Exists

**Error**: `Resource already exists: TravelAI-dev-UserPool`

**Cause**: Resource from previous deployment not cleaned up

**Solution**:
```bash
# Option 1: Delete existing resource
aws cognito-idp delete-user-pool --user-pool-id <UserPoolId>

# Option 2: Import existing resource into stack
cdk import TravelAIStack-dev

# Option 3: Use unique resource names
# Update CDK code to include timestamp or random suffix
```

**Prevention**: Clean up resources after failed deployments

---

#### Issue 4: Deployment Timeout

**Error**: `Deployment timed out after 1800 seconds`

**Cause**: Large stack or slow resource creation

**Solution**:
```bash
# Increase timeout
DEPLOYMENT_TIMEOUT=3600 ./scripts/deploy.sh

# Or deploy stacks individually
cdk deploy NetworkStack-dev
cdk deploy AuthStack-dev
cdk deploy DataStack-dev
```

**Prevention**: Break large stacks into smaller nested stacks

---

#### Issue 5: Breaking Changes Detected

**Warning**: `Resources will be destroyed or replaced`

**Cause**: CDK changes require resource replacement

**Solution**:
```bash
# 1. Review diff output
npm run diff

# 2. Identify resources being replaced
# Look for "will be destroyed" or "requires replacement"

# 3. Backup data if needed
# For DynamoDB tables:
aws dynamodb create-backup --table-name <TableName> --backup-name pre-deployment-backup

# 4. Proceed with deployment
SKIP_BREAKING_CHANGE_CHECK=true ./scripts/deploy.sh

# 5. Migrate data if needed
# Restore from backup or migrate to new resource
```

**Prevention**: Use CDK escape hatches to prevent replacement

---

#### Issue 6: Lambda Function Timeout

**Error**: `Task timed out after 30.00 seconds`

**Cause**: Lambda function execution exceeds timeout

**Solution**:
```bash
# Increase Lambda timeout in CDK code
# infrastructure/lib/lambda-stack.ts
timeout: Duration.seconds(60)

# Or increase memory (more memory = more CPU)
memorySize: 1024

# Redeploy
npm run deploy
```

**Prevention**: Optimize Lambda code, use async operations

---

#### Issue 7: DynamoDB Throttling

**Error**: `ProvisionedThroughputExceededException`

**Cause**: Read/write capacity exceeded

**Solution**:
```bash
# Switch to on-demand billing mode
aws dynamodb update-table \
  --table-name TravelAI-${ENVIRONMENT}-Users \
  --billing-mode PAY_PER_REQUEST

# Or increase provisioned capacity
aws dynamodb update-table \
  --table-name TravelAI-${ENVIRONMENT}-Users \
  --provisioned-throughput ReadCapacityUnits=100,WriteCapacityUnits=100
```

**Prevention**: Use on-demand billing or enable auto-scaling

---

#### Issue 8: API Gateway 502 Bad Gateway

**Error**: `502 Bad Gateway`

**Cause**: Lambda function error or timeout

**Solution**:
```bash
# 1. Check Lambda logs
aws logs tail /aws/lambda/TravelAI-${ENVIRONMENT}-<FunctionName> --since 10m

# 2. Check for errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/TravelAI-${ENVIRONMENT}-<FunctionName> \
  --filter-pattern "ERROR"

# 3. Test Lambda function directly
aws lambda invoke \
  --function-name TravelAI-${ENVIRONMENT}-<FunctionName> \
  --payload '{"test": true}' \
  response.json

# 4. Fix Lambda code and redeploy
```

**Prevention**: Add proper error handling in Lambda functions

---

#### Issue 9: Cognito User Pool Deletion Protection

**Error**: `Cannot delete user pool with deletion protection enabled`

**Cause**: Deletion protection enabled on User Pool

**Solution**:
```bash
# Disable deletion protection
aws cognito-idp update-user-pool \
  --user-pool-id <UserPoolId> \
  --deletion-protection INACTIVE

# Then delete
aws cognito-idp delete-user-pool --user-pool-id <UserPoolId>
```

**Prevention**: Only enable deletion protection in production

---

#### Issue 10: CloudFront Cache Not Updating

**Error**: Old content still served after deployment

**Cause**: CloudFront cache not invalidated

**Solution**:
```bash
# Invalidate CloudFront cache
cd infrastructure
./scripts/invalidate-cloudfront-cache.sh ${ENVIRONMENT}

# Or invalidate specific paths
aws cloudfront create-invalidation \
  --distribution-id <DistributionId> \
  --paths "/*"

# Wait for invalidation to complete (5-15 minutes)
aws cloudfront get-invalidation \
  --distribution-id <DistributionId> \
  --id <InvalidationId>
```

**Prevention**: Automate cache invalidation in deployment pipeline

---

### Debugging Tools

#### CloudWatch Logs Insights

```sql
-- Find errors in last hour
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 100

-- Find slow requests
fields @timestamp, @duration
| filter @duration > 1000
| sort @duration desc
| limit 50

-- Find specific user requests
fields @timestamp, @message
| filter userId = "user123"
| sort @timestamp desc
```

#### X-Ray Trace Analysis

```bash
# Get trace summaries
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'error = true'

# Get specific trace
aws xray batch-get-traces --trace-ids <TraceId>
```

#### CloudFormation Stack Events

```bash
# View recent stack events
aws cloudformation describe-stack-events \
  --stack-name TravelAIStack-${ENVIRONMENT} \
  --max-items 50 \
  --query 'StackEvents[*].[Timestamp,ResourceStatus,ResourceType,LogicalResourceId,ResourceStatusReason]' \
  --output table
```

### Getting Help

#### Internal Resources

1. **Documentation**:
   - Deployment Guide: `infrastructure/docs/deployment-guide.md`
   - API Documentation: `docs/API_DOCUMENTATION.md`
   - Architecture Diagrams: `docs/architecture/`

2. **Team Contacts**:
   - Platform Team: #platform-team (Slack)
   - DevOps Team: #devops (Slack)
   - On-Call Engineer: See [Contact Information](#contact-information)

3. **Runbooks**:
   - Alarm Runbook: `infrastructure/docs/alarm-runbook.md`
   - Monitoring Guide: `infrastructure/docs/cost-monitoring-guide.md`

#### External Resources

1. **AWS Documentation**:
   - [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
   - [CloudFormation Documentation](https://docs.aws.amazon.com/cloudformation/)
   - [Lambda Documentation](https://docs.aws.amazon.com/lambda/)

2. **AWS Support**:
   - [AWS Support Center](https://console.aws.amazon.com/support/)
   - AWS Support Cases (for production issues)

3. **Community**:
   - AWS CDK GitHub Issues
   - Stack Overflow (tag: aws-cdk)


## Emergency Procedures

### Emergency Deployment (Hotfix)

**When to Use**: Critical production issues requiring immediate fix

**Approval**: CTO or Platform Team Lead

**Procedure**:

#### Step 1: Assess Emergency (5 minutes)

```bash
# Determine severity
# - P0: Complete outage, data loss, security breach
# - P1: Major functionality broken, significant user impact
# - P2: Minor functionality broken, limited user impact

# P0/P1 = Emergency deployment
# P2 = Standard deployment process
```

#### Step 2: Create Hotfix Branch (5 minutes)

```bash
# Create hotfix branch from production
git checkout main
git pull origin main
git checkout -b hotfix/critical-issue-description

# Make minimal changes to fix issue
# DO NOT include unrelated changes

# Commit changes
git add .
git commit -m "hotfix: Fix critical issue - description"
git push origin hotfix/critical-issue-description
```

#### Step 3: Fast-Track Testing (15 minutes)

```bash
# Run critical tests only
npm run test -- --testPathPattern="critical"

# Deploy to dev for quick validation
ENVIRONMENT=dev ./infrastructure/scripts/deploy.sh

# Test the specific fix
# Verify issue is resolved
# Ensure no new issues introduced
```

#### Step 4: Emergency Deployment (30 minutes)

```bash
# Notify team
# Send emergency deployment notification

# Deploy directly to production (skip staging)
# ⚠️ Only for P0 emergencies
ENVIRONMENT=production \
SKIP_BREAKING_CHANGE_CHECK=true \
./infrastructure/scripts/deploy.sh

# For P1 emergencies, deploy to staging first
ENVIRONMENT=staging ./infrastructure/scripts/deploy.sh
# Validate for 15 minutes
ENVIRONMENT=production ./infrastructure/scripts/deploy.sh
```

#### Step 5: Immediate Verification (15 minutes)

```bash
# Verify fix is deployed
curl https://travelai.com/health

# Test specific issue
# Confirm issue is resolved

# Monitor metrics
# Watch for any new errors
# Check error rates
# Verify latency normal
```

#### Step 6: Post-Emergency Actions (24 hours)

```bash
# 1. Merge hotfix to main
git checkout main
git merge hotfix/critical-issue-description
git push origin main

# 2. Create incident report
# Document issue, impact, resolution

# 3. Schedule post-mortem
# Review what happened
# Identify preventive measures

# 4. Update monitoring
# Add alerts to prevent recurrence
```

### Emergency Rollback

**When to Use**: Deployment causing critical issues

**Procedure**:

```bash
# 1. Immediate rollback (no approval needed for P0)
cd infrastructure
ENVIRONMENT=production ./scripts/rollback.sh

# 2. Notify team
# Send emergency rollback notification

# 3. Verify rollback
ENVIRONMENT=production ./scripts/validate-deployment.sh

# 4. Monitor metrics
# Ensure issue is resolved
```

### Service Outage Response

#### Complete Outage (P0)

**Symptoms**: Application completely unavailable

**Response**:

```bash
# 1. Declare incident (0-5 minutes)
# - Update status page: "Major Outage"
# - Notify on-call team
# - Notify stakeholders

# 2. Assess impact (5-10 minutes)
# Check all services:
aws cloudformation describe-stacks --stack-name TravelAIStack-production
aws lambda list-functions --query 'Functions[?contains(FunctionName, `TravelAI-production`)]'
aws dynamodb list-tables --query 'TableNames[?contains(@, `TravelAI-production`)]'

# 3. Identify root cause (10-20 minutes)
# Check CloudWatch logs
# Review recent deployments
# Check AWS Health Dashboard
# Check third-party service status

# 4. Implement fix (20-40 minutes)
# Option A: Rollback recent deployment
ENVIRONMENT=production ./infrastructure/scripts/rollback.sh

# Option B: Deploy hotfix
# Follow emergency deployment procedure

# Option C: Manual intervention
# Fix specific resource causing issue

# 5. Verify resolution (5-10 minutes)
# Test critical flows
# Monitor metrics
# Confirm services restored

# 6. Update status page
# Mark incident as resolved
# Provide summary
```

#### Partial Outage (P1)

**Symptoms**: Some functionality unavailable

**Response**:

```bash
# 1. Declare incident (0-5 minutes)
# - Update status page: "Partial Outage"
# - Notify on-call team

# 2. Identify affected services (5-10 minutes)
# Check which services are down
# Assess user impact

# 3. Implement workaround if possible (10-20 minutes)
# Disable affected feature
# Route traffic to backup
# Enable maintenance mode

# 4. Fix issue (20-60 minutes)
# Follow emergency deployment or rollback procedure

# 5. Verify resolution
# Test affected functionality
# Monitor metrics
```

### Data Loss or Corruption

**Response**:

```bash
# 1. STOP all writes immediately
# Disable write operations to prevent further corruption

# 2. Assess extent of data loss
# Identify affected records
# Determine time range

# 3. Restore from backup
# For DynamoDB:
aws dynamodb restore-table-from-backup \
  --target-table-name TravelAI-production-Users-Restored \
  --backup-arn <BackupArn>

# Or use point-in-time recovery:
aws dynamodb restore-table-to-point-in-time \
  --source-table-name TravelAI-production-Users \
  --target-table-name TravelAI-production-Users-Restored \
  --restore-date-time $(date -u -d '1 hour ago' +%s)

# 4. Verify restored data
# Check data integrity
# Validate records

# 5. Switch to restored table
# Update application configuration
# Redeploy if needed

# 6. Investigate root cause
# Identify what caused data loss
# Implement preventive measures
```

### Security Incident

**Response**:

```bash
# 1. Contain the threat (IMMEDIATE)
# - Disable compromised accounts
# - Revoke API keys
# - Block suspicious IP addresses
# - Enable WAF rules

# 2. Assess impact (0-30 minutes)
# - Check CloudTrail logs
# - Review access logs
# - Identify compromised data
# - Determine scope of breach

# 3. Notify security team (IMMEDIATE)
# - Contact security officer
# - Follow incident response plan
# - Notify legal team if needed

# 4. Implement fixes (30-120 minutes)
# - Patch vulnerability
# - Rotate credentials
# - Update security groups
# - Deploy security updates

# 5. Monitor for further activity
# - Enable GuardDuty
# - Review logs continuously
# - Watch for suspicious activity

# 6. Post-incident actions
# - Conduct security audit
# - Update security policies
# - Notify affected users (if required)
# - File incident report
```

### Third-Party Service Outage

**Response**:

```bash
# 1. Identify affected service
# - Booking API (Rail, Bus, Hotel)
# - Payment processor (Stripe)
# - Email service (SES)
# - AI service (Bedrock)

# 2. Check service status
# Visit third-party status pages
# Check for known incidents

# 3. Implement fallback (if available)
# - Use backup provider
# - Enable cached responses
# - Show maintenance message

# 4. Notify users
# - Update status page
# - Show in-app message
# - Send email notification (if needed)

# 5. Monitor for service restoration
# - Check service status regularly
# - Test connectivity
# - Resume normal operations when restored

# 6. Review SLA and compensation
# - Document outage duration
# - File support ticket with provider
# - Request SLA credits if applicable
```

### Emergency Contacts

**Immediate Response Team**:
- On-Call Engineer: [See Contact Information](#contact-information)
- Platform Team Lead: [See Contact Information](#contact-information)
- CTO: [See Contact Information](#contact-information)

**Escalation Path**:
1. On-Call Engineer (0-15 minutes)
2. Platform Team Lead (15-30 minutes)
3. CTO (30+ minutes or P0 incident)

**External Contacts**:
- AWS Support: 1-800-xxx-xxxx (Premium Support)
- Third-Party Providers: [See vendor contact list]

### Emergency Communication Templates

#### Incident Notification

```
Subject: [P0/P1] Production Incident - [Brief Description]

Status: INVESTIGATING / IDENTIFIED / MONITORING / RESOLVED
Severity: P0 / P1 / P2
Started: [Timestamp]
Impact: [Description of user impact]

Current Status:
[What we know so far]

Actions Taken:
[What we've done]

Next Steps:
[What we're doing next]

ETA for Resolution: [Estimate or "Unknown"]

Updates will be provided every 30 minutes.
```

#### Resolution Notification

```
Subject: [RESOLVED] Production Incident - [Brief Description]

The incident has been resolved.

Incident Summary:
- Started: [Timestamp]
- Resolved: [Timestamp]
- Duration: [Duration]
- Impact: [Description]

Root Cause:
[Brief explanation]

Resolution:
[What was done to fix it]

Preventive Measures:
[What we're doing to prevent recurrence]

Post-Mortem:
Scheduled for [Date/Time]
```


## Deployment Schedule

### Recommended Deployment Windows

#### Development Environment

**Frequency**: Multiple times per day

**Windows**: Anytime during business hours

**Best Times**:
- 9 AM - 5 PM (local time)
- Avoid: After hours (limited support available)

**Approval**: None required

---

#### Staging Environment

**Frequency**: Daily or as needed

**Windows**: Business hours, low-traffic periods

**Best Times**:
- Tuesday - Thursday: 10 AM - 4 PM
- Avoid: Mondays (start of week), Fridays (end of week)

**Approval**: Team Lead (recommended for major changes)

---

#### Production Environment

**Frequency**: Weekly or bi-weekly (scheduled)

**Windows**: Low-traffic periods only

**Best Times**:
- **Preferred**: Tuesday - Thursday, 10 AM - 2 PM (EST)
- **Acceptable**: Tuesday - Thursday, 2 PM - 4 PM (EST)
- **Emergency Only**: Outside these windows

**Avoid**:
- ❌ Mondays (highest traffic, start of week)
- ❌ Fridays (limited support availability)
- ❌ Weekends (limited support availability)
- ❌ Holidays and holiday eves
- ❌ Peak hours: 6 PM - 10 PM (EST)
- ❌ During major events or promotions
- ❌ End of month (high booking activity)

**Approval**: 2 approvers required (see Production Deployment Checklist)

**Notice Period**: 24-48 hours advance notice

---

### Deployment Calendar

#### Weekly Schedule (Typical)

| Day | Dev | Staging | Production | Notes |
|-----|-----|---------|------------|-------|
| Monday | ✅ Anytime | ✅ 10 AM - 4 PM | ❌ Avoid | High traffic day |
| Tuesday | ✅ Anytime | ✅ 10 AM - 4 PM | ✅ 10 AM - 2 PM | **Preferred** |
| Wednesday | ✅ Anytime | ✅ 10 AM - 4 PM | ✅ 10 AM - 2 PM | **Preferred** |
| Thursday | ✅ Anytime | ✅ 10 AM - 4 PM | ✅ 10 AM - 2 PM | **Preferred** |
| Friday | ✅ Anytime | ⚠️ Morning only | ❌ Avoid | Limited support |
| Saturday | ⚠️ Emergency | ❌ Avoid | ❌ Emergency only | Weekend |
| Sunday | ⚠️ Emergency | ❌ Avoid | ❌ Emergency only | Weekend |

#### Monthly Schedule

**Week 1**: Regular deployments
**Week 2**: Regular deployments
**Week 3**: Regular deployments
**Week 4**: Code freeze (end of month - high traffic)

**Exception**: Emergency hotfixes can be deployed anytime

---

### Maintenance Windows

#### Scheduled Maintenance

**Frequency**: Quarterly

**Duration**: 2-4 hours

**Window**: Sunday 2 AM - 6 AM (EST)

**Activities**:
- Major infrastructure upgrades
- Database maintenance
- Security patches
- Performance optimization

**Notice**: 2 weeks advance notice to users

**Procedure**:
```bash
# 1. Notify users (2 weeks before)
# - Email notification
# - In-app banner
# - Status page announcement

# 2. Prepare maintenance (1 week before)
# - Test changes in staging
# - Prepare rollback plan
# - Schedule team availability

# 3. Execute maintenance (maintenance window)
# - Enable maintenance mode
# - Perform upgrades
# - Run validation tests
# - Disable maintenance mode

# 4. Post-maintenance (after completion)
# - Verify all services
# - Monitor for issues
# - Send completion notification
```

#### Emergency Maintenance

**When**: Critical security patches or urgent fixes

**Notice**: As soon as possible (may be immediate)

**Procedure**: Follow [Emergency Procedures](#emergency-procedures)

---

### Deployment Freeze Periods

**No deployments allowed during**:

1. **Holiday Periods**:
   - December 20 - January 5 (Winter holidays)
   - Week of Thanksgiving
   - Major holidays (Memorial Day, July 4th, Labor Day)

2. **High-Traffic Events**:
   - Black Friday / Cyber Monday
   - Summer travel season peaks
   - Major promotional campaigns

3. **End of Month**:
   - Last 3 days of each month (high booking activity)

4. **Audit Periods**:
   - During compliance audits
   - During security assessments

**Exception**: P0 emergency hotfixes can be deployed during freeze periods with CTO approval

---

### Deployment Coordination

#### Pre-Deployment Communication

**24-48 hours before**:
```
To: ops-team@example.com, platform-team@example.com
Subject: Scheduled Production Deployment - [Date] [Time]

Deployment Details:
- Environment: Production
- Date: [Date]
- Time: [Time] - [Time] (EST)
- Duration: ~30 minutes
- Changes: [Brief description]

Impact:
- Expected downtime: None (zero-downtime deployment)
- Affected services: [List if any]

Team Availability:
- On-Call Engineer: [Name]
- Platform Team Lead: [Name]
- Deployment Engineer: [Name]

Rollback Plan:
- Rollback time: ~15 minutes
- Rollback trigger: [Criteria]

Please confirm availability and approval.
```

**1 hour before**:
```
Reminder: Production deployment starting in 1 hour.

All team members please be available for monitoring.
```

**During deployment**:
```
Deployment Status Updates (every 15 minutes):
- [Time]: Deployment started
- [Time]: Infrastructure deployment in progress
- [Time]: Infrastructure deployment complete
- [Time]: Frontend deployment in progress
- [Time]: Frontend deployment complete
- [Time]: Validation in progress
- [Time]: Deployment complete - monitoring
```

**After deployment**:
```
Deployment Complete:
- Status: Success / Failed
- Duration: [Duration]
- Issues: None / [List issues]
- Rollback: Not needed / Executed

Monitoring will continue for the next 2 hours.
```

#### Deployment Notification Channels

1. **Slack**:
   - #deployments (all deployments)
   - #production-alerts (production only)
   - #platform-team (team notifications)

2. **Email**:
   - ops-team@example.com
   - platform-team@example.com
   - stakeholders@example.com (production only)

3. **Status Page**:
   - https://status.travelai.com
   - Update for production deployments
   - Update for any expected impact

4. **PagerDuty**:
   - On-call engineer notification
   - Escalation if issues occur

---

### Deployment Metrics

Track these metrics for each deployment:

| Metric | Target | Notes |
|--------|--------|-------|
| Deployment Frequency | 2-3 per week (prod) | Excluding hotfixes |
| Deployment Duration | < 30 minutes | Infrastructure + Frontend |
| Deployment Success Rate | > 95% | Successful without rollback |
| Rollback Frequency | < 5% | Percentage of deployments |
| Mean Time to Deploy | < 45 minutes | From start to verification |
| Mean Time to Rollback | < 15 minutes | If needed |
| Change Failure Rate | < 10% | Changes causing incidents |
| Lead Time for Changes | < 1 day | From commit to production |

**Review**: Monthly review of deployment metrics in team retrospective


## Contact Information

### On-Call Rotation

#### Current On-Call Engineer

**Primary**: [Name]
- Phone: [Phone Number]
- Email: [Email]
- Slack: @[username]
- Availability: 24/7

**Backup**: [Name]
- Phone: [Phone Number]
- Email: [Email]
- Slack: @[username]
- Availability: 24/7

**On-Call Schedule**: https://[pagerduty-or-opsgenie-url]

---

### Team Contacts

#### Platform Team

**Team Lead**: [Name]
- Email: platform-lead@example.com
- Slack: @platform-lead
- Phone: [Phone Number]
- Availability: Mon-Fri 9 AM - 6 PM EST

**Senior Engineers**:
- [Name 1]: @engineer1 | engineer1@example.com
- [Name 2]: @engineer2 | engineer2@example.com
- [Name 3]: @engineer3 | engineer3@example.com

**Team Channel**: #platform-team (Slack)

---

#### DevOps Team

**Team Lead**: [Name]
- Email: devops-lead@example.com
- Slack: @devops-lead
- Phone: [Phone Number]
- Availability: Mon-Fri 9 AM - 6 PM EST

**Team Channel**: #devops (Slack)

---

#### Security Team

**Security Officer**: [Name]
- Email: security@example.com
- Slack: @security-officer
- Phone: [Phone Number] (Emergency only)
- Availability: Mon-Fri 9 AM - 6 PM EST

**Security Incidents**: security-incidents@example.com

**Team Channel**: #security (Slack)

---

#### Executive Team

**CTO**: [Name]
- Email: cto@example.com
- Slack: @cto
- Phone: [Phone Number] (P0 incidents only)

**VP Engineering**: [Name]
- Email: vp-eng@example.com
- Slack: @vp-eng
- Phone: [Phone Number] (P0 incidents only)

---

### External Contacts

#### AWS Support

**Support Level**: Premium Support

**Phone**: 1-800-xxx-xxxx

**Support Cases**: https://console.aws.amazon.com/support/

**TAM (Technical Account Manager)**: [Name]
- Email: [Email]
- Phone: [Phone Number]

---

#### Third-Party Service Providers

**Stripe (Payment Processing)**:
- Support: https://support.stripe.com
- Phone: 1-888-xxx-xxxx
- Status: https://status.stripe.com

**Booking APIs**:
- Rail API Support: [Contact]
- Bus API Support: [Contact]
- Hotel API Support: [Contact]

**Monitoring Services**:
- DataDog: support@datadoghq.com
- PagerDuty: support@pagerduty.com

---

### Escalation Path

#### Standard Escalation (Business Hours)

**Level 1** (0-15 minutes):
- On-Call Engineer
- Platform Team members

**Level 2** (15-30 minutes):
- Platform Team Lead
- DevOps Team Lead

**Level 3** (30-60 minutes):
- VP Engineering
- CTO (for P0/P1 incidents)

#### After-Hours Escalation

**Level 1** (0-15 minutes):
- On-Call Engineer (via PagerDuty)

**Level 2** (15-30 minutes):
- Backup On-Call Engineer
- Platform Team Lead (phone)

**Level 3** (30+ minutes):
- CTO (phone) - P0 incidents only

---

### Communication Channels

#### Internal Communication

**Slack Channels**:
- #deployments - All deployment notifications
- #production-alerts - Production incidents and alerts
- #platform-team - Platform team discussions
- #devops - DevOps team discussions
- #incidents - Active incident coordination

**Email Lists**:
- ops-team@example.com - Operations team
- platform-team@example.com - Platform team
- all-engineering@example.com - All engineers
- stakeholders@example.com - Business stakeholders

**Video Conferencing**:
- Zoom: https://zoom.us/j/[meeting-id]
- Google Meet: https://meet.google.com/[meeting-code]

---

#### External Communication

**Status Page**: https://status.travelai.com
- Update for all production incidents
- Update for scheduled maintenance

**Customer Support**:
- Email: support@travelai.com
- Phone: 1-800-xxx-xxxx
- Chat: Available in app

**Social Media**:
- Twitter: @TravelAI
- Facebook: /TravelAI
- LinkedIn: /company/travelai

---

### Incident Response Contacts

#### P0 - Critical Incident

**Immediate Notification**:
- On-Call Engineer (PagerDuty)
- Platform Team Lead (phone)
- CTO (phone)

**Within 15 minutes**:
- VP Engineering
- Customer Support Lead
- Communications Team

**Within 30 minutes**:
- All stakeholders
- Update status page

---

#### P1 - Major Incident

**Immediate Notification**:
- On-Call Engineer (PagerDuty)
- Platform Team Lead (Slack)

**Within 30 minutes**:
- VP Engineering
- Customer Support Lead

**Within 1 hour**:
- Update status page
- Notify stakeholders

---

#### P2 - Minor Incident

**Immediate Notification**:
- On-Call Engineer (PagerDuty)
- Platform Team (Slack)

**Within 2 hours**:
- Platform Team Lead
- Document in incident log

---

### Emergency Contact Card

**Print and keep accessible**:

```
═══════════════════════════════════════════════════
        TRAVEL AI - EMERGENCY CONTACTS
═══════════════════════════════════════════════════

ON-CALL ENGINEER (24/7)
  Primary: [Name] - [Phone]
  Backup: [Name] - [Phone]
  PagerDuty: [URL]

PLATFORM TEAM LEAD
  [Name] - [Phone]
  Email: platform-lead@example.com

CTO (P0 ONLY)
  [Name] - [Phone]
  Email: cto@example.com

AWS SUPPORT (PREMIUM)
  Phone: 1-800-xxx-xxxx
  TAM: [Name] - [Phone]

INCIDENT CHANNELS
  Slack: #production-alerts
  Email: ops-team@example.com
  Status: status.travelai.com

ESCALATION PATH
  1. On-Call Engineer (0-15 min)
  2. Platform Team Lead (15-30 min)
  3. CTO (30+ min, P0 only)

═══════════════════════════════════════════════════
```

---

### Contact Information Updates

**Responsibility**: Platform Team Lead

**Update Frequency**: Monthly or when changes occur

**Update Procedure**:
1. Update this runbook
2. Update PagerDuty schedules
3. Update Slack channel descriptions
4. Notify all team members
5. Print new emergency contact cards

**Last Updated**: [Date]

**Next Review**: [Date]

---

## Appendix

### Quick Reference Commands

```bash
# Deployment
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh
ENVIRONMENT=staging AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh
ENVIRONMENT=production AWS_REGION=us-east-1 ./infrastructure/scripts/deploy.sh

# Validation
ENVIRONMENT=dev AWS_REGION=us-east-1 ./infrastructure/scripts/validate-deployment.sh

# Rollback
ENVIRONMENT=production AWS_REGION=us-east-1 ./infrastructure/scripts/rollback.sh

# CloudFront Cache Invalidation
./infrastructure/scripts/invalidate-cloudfront-cache.sh production

# SSL Verification
./infrastructure/scripts/verify-ssl-configuration.sh travelai.com production

# CDN Verification
./infrastructure/scripts/verify-cloudfront-cdn.sh travelai.com production

# Check Stack Status
aws cloudformation describe-stacks --stack-name TravelAIStack-production

# View Logs
aws logs tail /aws/lambda/TravelAI-production-AuthHandler --since 30m

# Check Metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Errors \
  --dimensions Name=FunctionName,Value=TravelAI-production-AuthHandler \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Sum
```

### Related Documentation

- **Deployment Guide**: `infrastructure/docs/deployment-guide.md`
- **Production Checklist**: `.github/PRODUCTION-DEPLOYMENT-CHECKLIST.md`
- **API Documentation**: `docs/API_DOCUMENTATION.md`
- **Alarm Runbook**: `infrastructure/docs/alarm-runbook.md`
- **Monitoring Guide**: `infrastructure/docs/cost-monitoring-guide.md`
- **Scripts README**: `infrastructure/scripts/README.md`

### Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | [Date] | Platform Team | Initial version |

---

**Document Owner**: Platform Team Lead

**Review Frequency**: Quarterly or after major changes

**Last Reviewed**: [Date]

**Next Review**: [Date]

---

*This runbook is a living document. Please submit updates via pull request or contact the Platform Team.*

