# Environment Variables Documentation

## Overview

This document provides comprehensive documentation for all environment variables used across the Travel AI Application. The application uses environment variables for configuration across frontend, backend (Lambda functions), infrastructure (CDK), and CI/CD pipelines.

## Table of Contents

1. [Frontend Environment Variables](#frontend-environment-variables)
2. [Backend/Lambda Environment Variables](#backendlambda-environment-variables)
3. [Infrastructure/CDK Environment Variables](#infrastructurecdk-environment-variables)
4. [CI/CD Environment Variables](#cicd-environment-variables)
5. [Local Development Setup](#local-development-setup)
6. [Environment-Specific Configuration](#environment-specific-configuration)
7. [Security Considerations](#security-considerations)

---

## Frontend Environment Variables

Frontend environment variables are prefixed with `VITE_` and are defined in `.env.*` files in the `frontend/` directory.

### Configuration Files

- `.env.development` - Local development
- `.env.staging` - Staging environment
- `.env.production` - Production environment
- `.env.test` - Test environment

### AWS Cognito Configuration

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_AWS_REGION` | Yes | AWS region for Cognito and other services | `us-east-1` |
| `VITE_USER_POOL_ID` | Yes | Cognito User Pool ID | `us-east-1_ABC123DEF` |
| `VITE_USER_POOL_CLIENT_ID` | Yes | Cognito User Pool Client ID | `1a2b3c4d5e6f7g8h9i0j` |
| `VITE_IDENTITY_POOL_ID` | No | Cognito Identity Pool ID (optional) | `us-east-1:12345678-1234-1234-1234-123456789012` |

### API Configuration

| Variable | Required | Description | Default | Example |
|----------|----------|-------------|---------|---------|
| `VITE_API_BASE_URL` | Yes | Base URL for API Gateway | - | `https://api.travelai.com` |
| `VITE_API_TIMEOUT` | No | API request timeout (ms) | `30000` | `30000` |
| `VITE_API_MAX_RETRIES` | No | Maximum retry attempts for failed requests | `3` | `3` |
| `VITE_API_RETRY_DELAY` | No | Delay between retries (ms) | `1000` | `1000` |

### Application Configuration

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_APP_NAME` | Yes | Application display name | `Travel AI` |
| `VITE_APP_VERSION` | Yes | Application version | `1.0.0` |
| `VITE_APP_ENV` | Yes | Environment name | `development`, `staging`, `production`, `test` |

### Feature Flags

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `VITE_FEATURE_AI_CHAT` | No | Enable AI chat feature | `true` |
| `VITE_FEATURE_VOICE_SEARCH` | No | Enable voice search | `false` |
| `VITE_FEATURE_SOCIAL_SHARING` | No | Enable social sharing | `false` |
| `VITE_FEATURE_OFFLINE_MODE` | No | Enable offline mode | `false` |
| `VITE_FEATURE_PUSH_NOTIFICATIONS` | No | Enable push notifications | `false` |

### Analytics & Monitoring

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_GA_MEASUREMENT_ID` | No | Google Analytics measurement ID | `G-XXXXXXXXXX` |
| `VITE_PINPOINT_APP_ID` | No | AWS Pinpoint application ID | `abc123def456` |
| `VITE_SENTRY_DSN` | No | Sentry DSN for error tracking | `https://xxx@sentry.io/123` |
| `VITE_ENABLE_DEBUG_LOGS` | No | Enable debug logging | `false` |

### External Services

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_MAPBOX_API_KEY` | No | Mapbox API key for maps | `pk.eyJ1...` |
| `VITE_STRIPE_PUBLISHABLE_KEY` | No | Stripe publishable key for payments | `pk_test_...` or `pk_live_...` |

### Performance & Optimization

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `VITE_ENABLE_SERVICE_WORKER` | No | Enable service worker for caching | `false` |
| `VITE_CACHE_DURATION` | No | Cache duration in seconds | `300` |
| `VITE_MAX_SEARCH_RESULTS` | No | Maximum search results per page | `20` |

### Security Configuration

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `VITE_CSP_NONCE` | No | Content Security Policy nonce | - |
| `VITE_FORCE_HTTPS` | No | Force HTTPS redirects | `false` |

### Development Tools

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `VITE_ENABLE_REACT_DEVTOOLS` | No | Enable React DevTools | `true` (dev only) |
| `VITE_ENABLE_REDUX_DEVTOOLS` | No | Enable Redux DevTools | `true` (dev only) |
| `VITE_MOCK_API` | No | Use mock API instead of real backend | `false` |

---

## Backend/Lambda Environment Variables

Lambda functions receive environment variables at runtime, configured through CDK infrastructure code.

### Common Lambda Variables

These variables are available to all Lambda functions:

| Variable | Description | Source |
|----------|-------------|--------|
| `AWS_REGION` | AWS region where Lambda is deployed | AWS (automatic) |
| `AWS_LAMBDA_FUNCTION_NAME` | Name of the Lambda function | AWS (automatic) |
| `AWS_LAMBDA_FUNCTION_VERSION` | Version of the Lambda function | AWS (automatic) |
| `AWS_EXECUTION_ENV` | Lambda execution environment | AWS (automatic) |

### Authentication Service Variables

Used by Lambda functions in `lambda/functions/auth/`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `USER_POOL_ID` | Yes | Cognito User Pool ID | `us-east-1_ABC123DEF` |
| `USER_POOL_CLIENT_ID` | Yes | Cognito User Pool Client ID | `1a2b3c4d5e6f7g8h9i0j` |
| `USERS_TABLE` | Yes | DynamoDB table name for user data | `travelai-users-dev` |
| `JWT_SECRET` | Yes | Secret for JWT token signing | Stored in Secrets Manager |
| `TOKEN_EXPIRY` | No | JWT token expiry time | `3600` (1 hour) |

### Search Service Variables

Used by Lambda functions in `lambda/functions/search/`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `TRAVEL_DATA_TABLE` | Yes | DynamoDB table for travel data | `travelai-travel-data-dev` |
| `SEARCH_INDEX_NAME` | Yes | Kendra/Pinecone index name | `travel-search-index-dev` |
| `BEDROCK_MODEL_ID` | Yes | Bedrock model ID for embeddings | `amazon.titan-embed-text-v1` |
| `CACHE_TABLE` | No | DynamoDB table for search cache | `travelai-search-cache-dev` |
| `CACHE_TTL` | No | Cache TTL in seconds | `300` |

### Recommendation Service Variables

Used by Lambda functions in `lambda/functions/recommendations/`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `USERS_TABLE` | Yes | DynamoDB table for user preferences | `travelai-users-dev` |
| `BEDROCK_MODEL_ID` | Yes | Bedrock model ID for recommendations | `anthropic.claude-v2` |
| `RECOMMENDATION_CACHE_TABLE` | No | Cache table for recommendations | `travelai-rec-cache-dev` |
| `MAX_RECOMMENDATIONS` | No | Maximum recommendations to return | `10` |

### Booking Service Variables

Used by Lambda functions in `lambda/functions/booking/`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `BOOKINGS_TABLE` | Yes | DynamoDB table for bookings | `travelai-bookings-dev` |
| `USERS_TABLE` | Yes | DynamoDB table for user data | `travelai-users-dev` |
| `RAIL_API_KEY` | Yes | Rail booking API key | Stored in Secrets Manager |
| `BUS_API_KEY` | Yes | Bus booking API key | Stored in Secrets Manager |
| `HOTEL_API_KEY` | Yes | Hotel booking API key | Stored in Secrets Manager |
| `PAYMENT_PROCESSOR_KEY` | Yes | Payment processor API key | Stored in Secrets Manager |
| `NOTIFICATION_TOPIC_ARN` | Yes | SNS topic for booking notifications | `arn:aws:sns:...` |

### Notification Service Variables

Used by Lambda functions in `lambda/functions/notifications/`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `USERS_TABLE` | Yes | DynamoDB table for user preferences | `travelai-users-dev` |
| `SNS_TOPIC_ARN` | Yes | SNS topic for notifications | `arn:aws:sns:us-east-1:...` |
| `SES_FROM_EMAIL` | Yes | Verified SES email address | `noreply@travelai.com` |
| `PINPOINT_APP_ID` | No | Pinpoint app ID for push notifications | `abc123def456` |
| `SMS_SENDER_ID` | No | SMS sender ID | `TravelAI` |

### Monitoring & Logging Variables

Available to all Lambda functions:

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `LOG_LEVEL` | No | Logging level | `INFO` |
| `ENABLE_XRAY` | No | Enable X-Ray tracing | `true` |
| `POWERTOOLS_SERVICE_NAME` | No | Service name for AWS Lambda Powertools | Function name |

---

## Infrastructure/CDK Environment Variables

CDK uses environment variables and configuration files for deployment.

### CDK Context Variables

Set via command line or `cdk.context.json`:

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `ENVIRONMENT` | Yes | Target environment | `dev`, `staging`, `production` |
| `STAGE` | Yes | Alias for ENVIRONMENT | `dev`, `staging`, `production` |
| `CDK_ENVIRONMENT` | No | Alternative environment variable | `dev` |

### AWS Credentials

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `AWS_ACCESS_KEY_ID` | Yes* | AWS access key ID | `AKIAIOSFODNN7EXAMPLE` |
| `AWS_SECRET_ACCESS_KEY` | Yes* | AWS secret access key | `wJalrXUtnFEMI/K7MDENG/...` |
| `AWS_SESSION_TOKEN` | No | AWS session token (for temporary credentials) | - |
| `AWS_PROFILE` | No | AWS CLI profile name | `default` |
| `AWS_REGION` | No | AWS region for deployment | `us-east-1` |

*Not required if using AWS CLI profiles or IAM roles

### CDK Deployment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `CDK_DEFAULT_ACCOUNT` | No | AWS account ID | Auto-detected |
| `CDK_DEFAULT_REGION` | No | Default AWS region | `us-east-1` |
| `CDK_NEW_BOOTSTRAP` | No | Use new bootstrap stack | `1` |

### Configuration File Variables

Defined in `infrastructure/config/{environment}.json`:

#### Core Configuration

- `environment` - Environment name
- `awsAccount` - AWS account ID or "auto"
- `awsRegion` - AWS region
- `resourcePrefix` - Prefix for resource names
- `resourceSuffix` - Suffix for resource names
- `domainName` - Application domain name
- `apiDomainName` - API domain name

#### Lambda Configuration

- `lambda.defaultMemory` - Default memory allocation (MB)
- `lambda.defaultTimeout` - Default timeout (seconds)
- `lambda.architecture` - CPU architecture (`arm64` or `x86_64`)
- `lambda.runtime` - Node.js runtime version
- `lambda.reservedConcurrency` - Reserved concurrent executions
- `lambda.provisionedConcurrency` - Provisioned concurrent executions

#### DynamoDB Configuration

- `dynamodb.billingMode` - Billing mode (`PAY_PER_REQUEST` or `PROVISIONED`)
- `dynamodb.pointInTimeRecovery` - Enable PITR
- `dynamodb.deletionProtection` - Enable deletion protection
- `dynamodb.streamEnabled` - Enable DynamoDB streams

#### API Gateway Configuration

- `apiGateway.throttling.rateLimit` - Requests per second
- `apiGateway.throttling.burstLimit` - Burst capacity
- `apiGateway.caching.enabled` - Enable caching
- `apiGateway.caching.ttl` - Cache TTL (seconds)
- `apiGateway.logging.level` - Log level

#### Monitoring Configuration

- `monitoring.enableDetailedMetrics` - Enable detailed metrics
- `monitoring.enableXRayTracing` - Enable X-Ray tracing
- `monitoring.logRetentionDays` - CloudWatch log retention
- `monitoring.dashboardEnabled` - Enable CloudWatch dashboard

#### Security Configuration

- `security.enableWAF` - Enable AWS WAF
- `security.enableGuardDuty` - Enable GuardDuty
- `security.enableCloudTrail` - Enable CloudTrail
- `security.corsAllowedOrigins` - CORS allowed origins
- `security.corsAllowedMethods` - CORS allowed methods
- `security.corsAllowedHeaders` - CORS allowed headers

---

## CI/CD Environment Variables

GitHub Actions workflow uses these environment variables and secrets.

### GitHub Secrets (Required)

Configure in GitHub repository settings under **Settings > Secrets and variables > Actions**:

| Secret Name | Required | Description | Example |
|-------------|----------|-------------|---------|
| `AWS_ACCESS_KEY_ID` | Yes | AWS IAM access key for deployment | `AKIAIOSFODNN7EXAMPLE` |
| `AWS_SECRET_ACCESS_KEY` | Yes | AWS IAM secret key for deployment | `wJalrXUtnFEMI/K7MDENG/...` |
| `AWS_REGION` | No | AWS region for deployment | `us-east-1` (default) |

### Optional GitHub Secrets

| Secret Name | Required | Description | Example |
|-------------|----------|-------------|---------|
| `SLACK_WEBHOOK_URL` | No | Slack webhook for deployment notifications | `https://hooks.slack.com/...` |
| `SNS_TOPIC_ARN` | No | SNS topic ARN for notifications | `arn:aws:sns:us-east-1:...` |

### Environment-Specific Secrets

Configure in **Settings > Environments > {environment}**:

#### Dev Environment
- Same AWS credentials as repository secrets (optional override)

#### Staging Environment
- `AWS_ACCESS_KEY_ID` (optional override)
- `AWS_SECRET_ACCESS_KEY` (optional override)

#### Production Environment
- `AWS_ACCESS_KEY_ID` (recommended separate credentials)
- `AWS_SECRET_ACCESS_KEY` (recommended separate credentials)
- `SLACK_WEBHOOK_URL` (for production alerts)
- `SNS_TOPIC_ARN` (for production notifications)

### Workflow Environment Variables

Set in `.github/workflows/ci-cd.yml`:

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_VERSION` | Node.js version for builds | `18` |
| `AWS_REGION` | AWS region from secrets | `us-east-1` |
| `CI` | Continuous integration flag | `true` |
| `NODE_ENV` | Node environment | `production` |

### Build-Time Variables

Injected during frontend build:

| Variable | Description | Source |
|----------|-------------|--------|
| `VITE_APP_VERSION` | Git commit SHA | `${{ github.sha }}` |
| `VITE_APP_ENV` | Target environment | `dev`, `staging`, `production` |

### Deployment Script Variables

Used by deployment scripts in `infrastructure/scripts/`:

| Variable | Description | Example |
|----------|-------------|---------|
| `ENVIRONMENT` | Target environment | `dev`, `staging`, `production` |
| `AWS_REGION` | AWS region | `us-east-1` |
| `DEPLOYMENT_TIMEOUT` | Deployment timeout (seconds) | `1800` |
| `VALIDATION_TIMEOUT` | Validation timeout (seconds) | `300` |
| `ROLLBACK_TIMEOUT` | Rollback timeout (seconds) | `1800` |

### Frontend Deployment Variables

Used by frontend deployment scripts:

| Variable | Description | Example |
|----------|-------------|---------|
| `ENVIRONMENT` | Target environment | `dev`, `staging`, `production` |
| `TARGET` | Deployment target | `s3`, `amplify` |
| `S3_BUCKET` | S3 bucket name | `travel-ai-frontend-dev` |
| `CLOUDFRONT_DISTRIBUTION_ID` | CloudFront distribution ID | `E1234ABCD5678` |
| `CDK_OUTPUTS_FILE` | Path to CDK outputs JSON | `infrastructure/cdk-outputs-dev.json` |
| `DRY_RUN` | Dry run mode | `true`, `false` |

---

## Local Development Setup

### Prerequisites

1. Node.js 18+ installed
2. AWS CLI configured
3. AWS CDK CLI installed (`npm install -g aws-cdk`)

### Step 1: Clone Repository

```bash
git clone https://github.com/your-org/travel-ai-application.git
cd travel-ai-application
```

### Step 2: Install Dependencies

```bash
# Install root dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..

# Install infrastructure dependencies
cd infrastructure && npm install && cd ..

# Install Lambda function dependencies
cd lambda/functions/auth && npm install && cd ../../..
cd lambda/functions/booking && npm install && cd ../../..
cd lambda/functions/search && npm install && cd ../../..
cd lambda/functions/recommendations && npm install && cd ../../..
cd lambda/functions/notifications && npm install && cd ../../..
```

### Step 3: Configure AWS Credentials

Option A: Using AWS CLI profiles
```bash
aws configure --profile travel-ai-dev
# Enter your AWS Access Key ID, Secret Access Key, and region
```

Option B: Using environment variables
```bash
export AWS_ACCESS_KEY_ID=your_access_key
export AWS_SECRET_ACCESS_KEY=your_secret_key
export AWS_REGION=us-east-1
```

### Step 4: Bootstrap CDK (First Time Only)

```bash
cd infrastructure
npm run cdk bootstrap
```

### Step 5: Deploy Infrastructure to Dev

```bash
cd infrastructure
ENVIRONMENT=dev npm run deploy
```

This will output CDK outputs including:
- Cognito User Pool ID
- Cognito Client ID
- API Gateway endpoint
- Other resource identifiers

### Step 6: Configure Frontend Environment

Create `frontend/.env.development.local` (not committed to git):

```bash
cd frontend
cp .env.development .env.development.local
```

Edit `.env.development.local` and update with actual values from CDK outputs:

```env
VITE_AWS_REGION=us-east-1
VITE_USER_POOL_ID=us-east-1_ABC123DEF
VITE_USER_POOL_CLIENT_ID=1a2b3c4d5e6f7g8h9i0j
VITE_IDENTITY_POOL_ID=us-east-1:12345678-1234-1234-1234-123456789012
VITE_API_BASE_URL=https://abc123.execute-api.us-east-1.amazonaws.com/dev
```

### Step 7: Start Frontend Development Server

```bash
cd frontend
npm run dev
```

The application will be available at `http://localhost:5173`

### Step 8: Run Tests

```bash
# Frontend tests
cd frontend && npm test

# Infrastructure tests
cd infrastructure && npm test

# Lambda function tests
cd lambda/functions/auth && npm test
```

---

## Environment-Specific Configuration

### Development Environment

**Purpose**: Local development and testing

**Configuration**:
- Minimal security (no WAF, no GuardDuty)
- Short log retention (7 days)
- No deletion protection
- Debug logging enabled
- Mock API support
- CORS allows localhost

**Frontend**: `.env.development`
**Infrastructure**: `infrastructure/config/dev.json`
**Domain**: `dev.travelai.com` or `localhost:5173`

### Staging Environment

**Purpose**: Pre-production testing and QA

**Configuration**:
- Enhanced security (WAF enabled)
- Medium log retention (30 days)
- Point-in-time recovery enabled
- API caching enabled
- Similar to production configuration
- CORS restricted to staging domain

**Frontend**: `.env.staging`
**Infrastructure**: `infrastructure/config/staging.json`
**Domain**: `staging.travelai.com`

### Production Environment

**Purpose**: Live production application

**Configuration**:
- Maximum security (WAF, GuardDuty, CloudTrail)
- Long log retention (90 days)
- Deletion protection enabled
- Point-in-time recovery enabled
- Provisioned concurrency for Lambda
- API caching enabled
- MFA required
- CORS restricted to production domain only

**Frontend**: `.env.production`
**Infrastructure**: `infrastructure/config/production.json`
**Domain**: `travelai.com`

### Test Environment

**Purpose**: Automated testing (unit, integration, E2E)

**Configuration**:
- Mock AWS services
- Minimal timeouts
- All features enabled
- Debug logging enabled
- No external API calls

**Frontend**: `.env.test`
**Infrastructure**: N/A (uses mocks)

---

## Security Considerations

### Sensitive Variables

The following variables contain sensitive information and must NEVER be committed to version control:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `VITE_STRIPE_PUBLISHABLE_KEY` (production keys)
- `VITE_MAPBOX_API_KEY`
- API keys for external services
- JWT secrets
- Database credentials

### Best Practices

#### 1. Use AWS Secrets Manager

Store sensitive credentials in AWS Secrets Manager:

```typescript
// In CDK code
const apiKey = secretsmanager.Secret.fromSecretNameV2(
  this,
  'RailApiKey',
  'travel-ai/rail-api-key'
);

// Pass to Lambda
lambdaFunction.addEnvironment('RAIL_API_KEY', apiKey.secretValue.toString());
```

#### 2. Use .env.local Files

Create `.env.local` files for local development (gitignored):

```bash
# .gitignore already includes:
.env.local
.env.*.local
```

#### 3. Rotate Credentials Regularly

- Rotate AWS access keys every 90 days
- Rotate API keys according to provider recommendations
- Update GitHub secrets after rotation

#### 4. Use IAM Roles in Production

Instead of long-lived credentials, use:
- IAM roles for Lambda functions (automatic)
- OIDC for GitHub Actions (recommended)
- Instance profiles for EC2 (if applicable)

#### 5. Principle of Least Privilege

Grant only necessary permissions:
- Lambda functions: specific DynamoDB tables, S3 buckets
- GitHub Actions: deployment permissions only
- Frontend: public read-only access to public resources

#### 6. Environment Separation

Use separate AWS accounts for:
- Development
- Staging
- Production

This provides complete isolation and prevents accidental cross-environment access.

#### 7. Audit and Monitoring

- Enable CloudTrail for all environments
- Monitor AWS Secrets Manager access
- Set up alerts for unusual API usage
- Review IAM access regularly

### Variable Validation

The application validates environment variables at startup:

**Frontend**: `frontend/src/config/env.ts`
- Validates required variables
- Checks format (URLs, regions, IDs)
- Throws errors on missing/invalid values

**Infrastructure**: `infrastructure/lib/config.ts`
- Validates configuration files
- Checks environment-specific requirements
- Enforces production security settings

### Emergency Procedures

#### If Credentials Are Compromised

1. **Immediately** rotate the compromised credentials
2. Revoke the old credentials in AWS IAM
3. Update GitHub secrets with new credentials
4. Review CloudTrail logs for unauthorized access
5. Check for any unauthorized resource creation
6. Notify security team

#### If Secrets Are Committed to Git

1. **Immediately** rotate all exposed secrets
2. Use `git filter-branch` or BFG Repo-Cleaner to remove from history
3. Force push to remote (coordinate with team)
4. Revoke old credentials
5. Update all environments with new credentials

---

## Troubleshooting

### Common Issues

#### Frontend: "Missing required environment variable"

**Cause**: Required variable not set in `.env` file

**Solution**:
1. Check `.env.development` has all required variables
2. Create `.env.development.local` with actual values
3. Restart development server

#### Infrastructure: "Configuration validation failed"

**Cause**: Invalid configuration in `config/{environment}.json`

**Solution**:
1. Review error message for specific validation failure
2. Check configuration file syntax
3. Ensure all required fields are present
4. Validate against schema in `lib/config.ts`

#### CI/CD: "Unable to locate credentials"

**Cause**: AWS secrets not configured in GitHub

**Solution**:
1. Go to repository **Settings > Secrets and variables > Actions**
2. Add `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`
3. Ensure secret names match exactly
4. Re-run workflow

#### Lambda: "Environment variable not found"

**Cause**: Variable not passed to Lambda function in CDK

**Solution**:
1. Check Lambda function definition in CDK stack
2. Add missing environment variable
3. Redeploy infrastructure
4. Verify in AWS Console Lambda configuration

---

## Additional Resources

- [Frontend Environment Setup](../frontend/ENVIRONMENT_SETUP.md)
- [Infrastructure Configuration](../infrastructure/config/README.md)
- [GitHub Secrets Documentation](../.github/SECRETS.md)
- [Deployment Guide](../infrastructure/docs/deployment-guide.md)
- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode.html)

---

## Support

For questions or issues with environment configuration:

1. Check this documentation
2. Review relevant README files
3. Check GitHub Actions logs for CI/CD issues
4. Review CloudWatch logs for Lambda issues
5. Contact the DevOps team

---

**Last Updated**: 2024
**Maintained By**: DevOps Team
**Version**: 1.0.0
