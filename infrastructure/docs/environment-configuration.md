# Environment Configuration Guide

This guide explains how to configure and manage environment-specific settings for the Travel AI Application infrastructure.

## Table of Contents

1. [Overview](#overview)
2. [Configuration Files](#configuration-files)
3. [Environment Setup](#environment-setup)
4. [Configuration Reference](#configuration-reference)
5. [Validation](#validation)
6. [Deployment](#deployment)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

## Overview

The Travel AI Application uses environment-specific configuration files to manage settings across dev, staging, and production environments. This approach provides:

- **Consistency**: Standardized configuration format across environments
- **Validation**: Automatic validation of configuration values
- **Isolation**: Clear separation between environment settings
- **Flexibility**: Easy to add new environments or modify settings
- **Safety**: Production-specific validation rules

## Configuration Files

### File Structure

```
infrastructure/
├── config/
│   ├── dev.json           # Development environment
│   ├── staging.json       # Staging environment
│   ├── production.json    # Production environment
│   └── README.md          # Configuration documentation
├── lib/
│   └── config.ts          # Configuration loader and validator
└── scripts/
    └── validate-environment.sh  # Validation script
```

### Configuration Loader

The `lib/config.ts` module provides:

- `loadEnvironmentConfig(environment)`: Load configuration from JSON file
- `validateConfig(config)`: Validate configuration values
- `getEnvironment(app)`: Get environment from CDK context or env vars
- `resolveAwsAccount(config)`: Resolve AWS account ID
- `getResourceName(config, name)`: Generate resource names with prefix
- `getTags(config, additionalTags)`: Get combined tags

## Environment Setup

### 1. Prerequisites

Install required tools:

```bash
# Node.js and npm
node --version  # Should be 18+

# AWS CLI
aws --version

# jq (for validation script)
brew install jq  # macOS
sudo apt-get install jq  # Linux
```

### 2. AWS Credentials

Configure AWS credentials for each environment:

```bash
# Option 1: AWS CLI configuration
aws configure --profile travelai-dev
aws configure --profile travelai-staging
aws configure --profile travelai-prod

# Option 2: Environment variables
export AWS_ACCESS_KEY_ID=your-access-key
export AWS_SECRET_ACCESS_KEY=your-secret-key
export AWS_REGION=us-east-1
```

### 3. Environment Variables

Set environment variables before deployment:

```bash
# Required
export ENVIRONMENT=dev  # or staging, production
export AWS_REGION=us-east-1

# Optional
export AWS_ACCOUNT_ID=123456789012
export VERBOSE=true
```

### 4. CDK Bootstrap

Bootstrap CDK in each environment:

```bash
# Dev environment
AWS_PROFILE=travelai-dev cdk bootstrap aws://123456789012/us-east-1

# Staging environment
AWS_PROFILE=travelai-staging cdk bootstrap aws://234567890123/us-east-1

# Production environment
AWS_PROFILE=travelai-prod cdk bootstrap aws://345678901234/us-east-1
```

## Configuration Reference

### Core Settings

#### environment
- **Type**: string
- **Values**: "dev", "staging", "production"
- **Description**: Environment name, must match filename

#### awsAccount
- **Type**: string
- **Values**: AWS account ID or "auto"
- **Description**: AWS account for deployment
- **Example**: "123456789012" or "auto"

#### awsRegion
- **Type**: string
- **Values**: Valid AWS region
- **Description**: AWS region for deployment
- **Example**: "us-east-1"

#### resourcePrefix
- **Type**: string
- **Pattern**: `^[a-z0-9-]+$`
- **Description**: Prefix for all resource names
- **Example**: "travelai-dev"

#### resourceSuffix
- **Type**: string
- **Description**: Optional suffix for resource names
- **Example**: "" or "-v2"

### Lambda Configuration

#### lambda.defaultMemory
- **Type**: number
- **Range**: 128-10240 MB
- **Description**: Default memory allocation for Lambda functions
- **Recommendations**:
  - Dev: 512 MB
  - Staging: 1024 MB
  - Production: 1024 MB

#### lambda.defaultTimeout
- **Type**: number
- **Range**: 1-900 seconds
- **Description**: Default timeout for Lambda functions
- **Recommendations**:
  - Dev: 30 seconds
  - Staging: 60 seconds
  - Production: 60 seconds

#### lambda.architecture
- **Type**: string
- **Values**: "arm64", "x86_64"
- **Description**: Lambda architecture
- **Recommendation**: "arm64" (better price/performance)

#### lambda.reservedConcurrency
- **Type**: number | null
- **Description**: Reserved concurrent executions
- **Recommendations**:
  - Dev: null
  - Staging: null
  - Production: 100

#### lambda.provisionedConcurrency
- **Type**: number
- **Description**: Provisioned concurrent executions
- **Recommendations**:
  - Dev: 0
  - Staging: 0
  - Production: 5

### DynamoDB Configuration

#### dynamodb.billingMode
- **Type**: string
- **Values**: "PAY_PER_REQUEST", "PROVISIONED"
- **Description**: DynamoDB billing mode
- **Recommendation**: "PAY_PER_REQUEST" for all environments

#### dynamodb.pointInTimeRecovery
- **Type**: boolean
- **Description**: Enable point-in-time recovery
- **Requirements**:
  - Dev: false
  - Staging: true
  - Production: true (required)

#### dynamodb.deletionProtection
- **Type**: boolean
- **Description**: Prevent accidental table deletion
- **Requirements**:
  - Dev: false
  - Staging: false
  - Production: true (required)

#### dynamodb.streamEnabled
- **Type**: boolean
- **Description**: Enable DynamoDB streams
- **Recommendation**: true (for event-driven architecture)

### API Gateway Configuration

#### apiGateway.throttling.rateLimit
- **Type**: number
- **Description**: Requests per second per API key
- **Recommendations**:
  - Dev: 100
  - Staging: 500
  - Production: 1000

#### apiGateway.throttling.burstLimit
- **Type**: number
- **Description**: Burst capacity
- **Requirement**: Must be >= rateLimit
- **Recommendations**:
  - Dev: 200
  - Staging: 1000
  - Production: 2000

#### apiGateway.caching.enabled
- **Type**: boolean
- **Description**: Enable API response caching
- **Recommendations**:
  - Dev: false
  - Staging: true
  - Production: true

#### apiGateway.caching.ttl
- **Type**: number
- **Description**: Cache TTL in seconds
- **Recommendation**: 300 (5 minutes)

#### apiGateway.caching.cacheSize
- **Type**: string
- **Values**: "0.5", "1.6", "6.1", "13.5", "28.4", "58.2", "118", "237"
- **Description**: Cache size in GB
- **Recommendations**:
  - Staging: "0.5"
  - Production: "1.6"

### Monitoring Configuration

#### monitoring.enableDetailedMetrics
- **Type**: boolean
- **Description**: Enable detailed CloudWatch metrics
- **Recommendations**:
  - Dev: false
  - Staging: true
  - Production: true

#### monitoring.enableXRayTracing
- **Type**: boolean
- **Description**: Enable AWS X-Ray tracing
- **Recommendation**: true (all environments)

#### monitoring.logRetentionDays
- **Type**: number
- **Values**: 1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1827, 3653
- **Description**: CloudWatch log retention period
- **Recommendations**:
  - Dev: 7 days
  - Staging: 14 days
  - Production: 30 days

#### monitoring.alarmActions
- **Type**: string[]
- **Description**: SNS topic ARNs for alarm notifications
- **Example**: ["arn:aws:sns:us-east-1:123456789012:production-alerts"]

### Security Configuration

#### security.enableWAF
- **Type**: boolean
- **Description**: Enable AWS WAF
- **Requirements**:
  - Dev: false
  - Staging: true
  - Production: true (required)

#### security.enableGuardDuty
- **Type**: boolean
- **Description**: Enable AWS GuardDuty
- **Recommendations**:
  - Dev: false
  - Staging: false
  - Production: true

#### security.enableCloudTrail
- **Type**: boolean
- **Description**: Enable AWS CloudTrail
- **Requirements**:
  - Dev: false
  - Staging: true
  - Production: true (required)

#### security.corsAllowedOrigins
- **Type**: string[]
- **Description**: Allowed CORS origins
- **Examples**:
  - Dev: ["http://localhost:5173", "https://dev.travelai.com"]
  - Staging: ["https://staging.travelai.com"]
  - Production: ["https://travelai.com", "https://www.travelai.com"]

### Cognito Configuration

#### cognito.passwordPolicy.minLength
- **Type**: number
- **Range**: 6-99
- **Recommendations**:
  - Dev: 8
  - Staging: 10
  - Production: 12

#### cognito.mfaConfiguration
- **Type**: string
- **Values**: "OFF", "OPTIONAL", "REQUIRED"
- **Recommendations**:
  - Dev: "OPTIONAL"
  - Staging: "OPTIONAL"
  - Production: "REQUIRED"

### S3 Configuration

#### s3.versioning
- **Type**: boolean
- **Description**: Enable S3 versioning
- **Requirements**:
  - Dev: false
  - Staging: true
  - Production: true (required)

#### s3.lifecycleRules
- **Type**: array
- **Description**: S3 lifecycle rules for cost optimization
- **Example**:
```json
{
  "id": "DeleteOldLogs",
  "prefix": "logs/",
  "expirationDays": 30
}
```

### Tags

#### tags
- **Type**: object
- **Description**: Resource tags for organization and cost tracking
- **Required Tags**:
  - Environment
  - Project
  - ManagedBy
  - CostCenter
- **Optional Tags**:
  - Owner
  - Compliance
  - DataClassification

## Validation

### Automatic Validation

Configuration is automatically validated when loaded:

```typescript
import { loadEnvironmentConfig } from './lib/config';

try {
  const config = loadEnvironmentConfig('production');
  // Configuration is valid
} catch (error) {
  // Configuration validation failed
  console.error(error.message);
}
```

### Manual Validation

Run the validation script before deployment:

```bash
# Validate dev environment
ENVIRONMENT=dev ./infrastructure/scripts/validate-environment.sh

# Validate with verbose output
ENVIRONMENT=staging VERBOSE=true ./infrastructure/scripts/validate-environment.sh

# Validate production
ENVIRONMENT=production AWS_REGION=us-east-1 ./infrastructure/scripts/validate-environment.sh
```

### Validation Checks

The validation script checks:

1. ✅ Environment name is valid
2. ✅ Required environment variables are set
3. ✅ Configuration file exists and has valid JSON
4. ✅ All required fields are present
5. ✅ AWS credentials are valid
6. ✅ AWS account matches configuration
7. ✅ AWS region is valid
8. ✅ Resource naming conventions are followed
9. ✅ Production-specific requirements are met
10. ✅ CDK bootstrap stack exists

## Deployment

### Using Configuration in CDK

```typescript
import * as cdk from 'aws-cdk-lib';
import { loadEnvironmentConfig, getEnvironment, resolveAwsAccount } from './lib/config';

const app = new cdk.App();

// Get environment from context or env var
const environment = getEnvironment(app);

// Load configuration
const config = loadEnvironmentConfig(environment);

// Create stack with configuration
const stack = new MyStack(app, `TravelAI-${config.environment}`, {
  env: {
    account: resolveAwsAccount(config),
    region: config.awsRegion,
  },
  stackName: `${config.resourcePrefix}-main`,
  tags: config.tags,
});

// Use configuration in resources
new lambda.Function(stack, 'MyFunction', {
  memorySize: config.lambda.defaultMemory,
  timeout: cdk.Duration.seconds(config.lambda.defaultTimeout),
  architecture: config.lambda.architecture === 'arm64' 
    ? lambda.Architecture.ARM_64 
    : lambda.Architecture.X86_64,
});
```

### Deployment Commands

```bash
# Deploy to dev
ENVIRONMENT=dev npm run deploy --workspace=infrastructure

# Deploy to staging with specific profile
AWS_PROFILE=travelai-staging ENVIRONMENT=staging npm run deploy --workspace=infrastructure

# Deploy to production
AWS_PROFILE=travelai-prod ENVIRONMENT=production npm run deploy --workspace=infrastructure

# Deploy with CDK context
npm run deploy --workspace=infrastructure -- --context environment=production
```

### CI/CD Integration

The GitHub Actions workflow automatically uses environment configurations:

```yaml
- name: Deploy infrastructure to ${{ matrix.environment }}
  run: |
    ENVIRONMENT=${{ matrix.environment }} \
    AWS_REGION=${{ env.AWS_REGION }} \
    ./infrastructure/scripts/deploy.sh
```

## Best Practices

### 1. Configuration Management

- ✅ Keep configurations in version control
- ✅ Review configuration changes in pull requests
- ✅ Validate configurations before deployment
- ✅ Document configuration changes
- ❌ Never commit AWS credentials

### 2. Environment Isolation

- ✅ Use separate AWS accounts for production
- ✅ Use different resource prefixes per environment
- ✅ Implement strict access controls
- ✅ Enable CloudTrail for audit logging

### 3. Security

- ✅ Enable all security features in production
- ✅ Use strong password policies
- ✅ Require MFA for production
- ✅ Enable deletion protection
- ✅ Rotate credentials regularly

### 4. Cost Optimization

- ✅ Use on-demand billing for dev/staging
- ✅ Set appropriate log retention periods
- ✅ Implement S3 lifecycle rules
- ✅ Use ARM64 architecture for Lambda
- ✅ Monitor and optimize resource usage

### 5. Monitoring

- ✅ Enable detailed metrics in production
- ✅ Configure alarm actions
- ✅ Use X-Ray tracing
- ✅ Set up dashboards
- ✅ Review logs regularly

## Troubleshooting

### Configuration Not Loading

**Problem**: Configuration file not found

**Solution**:
```bash
# Check file exists
ls -la infrastructure/config/

# Verify environment variable
echo $ENVIRONMENT

# Use absolute path
ENVIRONMENT=dev node -e "console.log(require('./infrastructure/config/dev.json'))"
```

### Validation Failures

**Problem**: Configuration validation fails

**Solution**:
```bash
# Run validation script with verbose output
ENVIRONMENT=production VERBOSE=true ./infrastructure/scripts/validate-environment.sh

# Check specific field
jq '.dynamodb.pointInTimeRecovery' infrastructure/config/production.json

# Validate JSON syntax
jq empty infrastructure/config/production.json
```

### AWS Account Mismatch

**Problem**: AWS account doesn't match configuration

**Solution**:
```bash
# Check current AWS account
aws sts get-caller-identity

# Use correct profile
export AWS_PROFILE=travelai-prod

# Or set to "auto" in config
jq '.awsAccount = "auto"' infrastructure/config/production.json > tmp.json
mv tmp.json infrastructure/config/production.json
```

### Deployment Failures

**Problem**: Deployment fails with configuration error

**Solution**:
1. Run validation script
2. Check CDK synthesis output
3. Review CloudFormation events
4. Check IAM permissions
5. Verify resource limits

## Additional Resources

- [Configuration Files README](../config/README.md)
- [Deployment Guide](./deployment-guide.md)
- [GitHub Environment Protection](.github/ENVIRONMENT-PROTECTION.md)
- [AWS CDK Best Practices](https://docs.aws.amazon.com/cdk/v2/guide/best-practices.html)

---

**Last Updated**: 2024
**Maintained By**: Platform Team
