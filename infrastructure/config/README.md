# Environment Configuration Files

This directory contains environment-specific configuration files for the Travel AI Application infrastructure.

## Overview

Each environment (dev, staging, production) has its own JSON configuration file that defines:
- AWS account and region settings
- Resource naming conventions
- Lambda function configurations
- DynamoDB settings
- API Gateway throttling and caching
- Monitoring and logging settings
- Security configurations
- Cost optimization settings

## Configuration Files

- **dev.json**: Development environment configuration
- **staging.json**: Staging environment configuration
- **production.json**: Production environment configuration

## Configuration Structure

```json
{
  "environment": "string",           // Environment name
  "awsAccount": "string",            // AWS account ID or "auto"
  "awsRegion": "string",             // AWS region
  "resourcePrefix": "string",        // Prefix for resource names
  "resourceSuffix": "string",        // Suffix for resource names
  "domainName": "string",            // Frontend domain
  "apiDomainName": "string",         // API domain
  
  "lambda": {
    "defaultMemory": number,         // Memory in MB (128-10240)
    "defaultTimeout": number,        // Timeout in seconds (1-900)
    "architecture": "string",        // "arm64" or "x86_64"
    "runtime": "string",             // Node.js runtime version
    "reservedConcurrency": number,   // Reserved concurrent executions
    "provisionedConcurrency": number // Provisioned concurrent executions
  },
  
  "dynamodb": {
    "billingMode": "string",         // "PAY_PER_REQUEST" or "PROVISIONED"
    "pointInTimeRecovery": boolean,  // Enable PITR
    "deletionProtection": boolean,   // Prevent accidental deletion
    "streamEnabled": boolean         // Enable DynamoDB streams
  },
  
  "apiGateway": {
    "throttling": {
      "rateLimit": number,           // Requests per second
      "burstLimit": number           // Burst capacity
    },
    "caching": {
      "enabled": boolean,            // Enable API caching
      "ttl": number,                 // Cache TTL in seconds
      "cacheSize": "string"          // Cache size (e.g., "0.5", "1.6")
    },
    "logging": {
      "level": "string",             // "INFO", "ERROR", "OFF"
      "dataTrace": boolean,          // Log request/response data
      "metricsEnabled": boolean      // Enable CloudWatch metrics
    }
  },
  
  "monitoring": {
    "enableDetailedMetrics": boolean,
    "enableXRayTracing": boolean,
    "logRetentionDays": number,      // CloudWatch log retention
    "alarmActions": ["string"],      // SNS topic ARNs for alarms
    "dashboardEnabled": boolean
  },
  
  "security": {
    "enableWAF": boolean,
    "enableGuardDuty": boolean,
    "enableCloudTrail": boolean,
    "corsAllowedOrigins": ["string"],
    "corsAllowedMethods": ["string"],
    "corsAllowedHeaders": ["string"]
  },
  
  "cognito": {
    "passwordPolicy": {
      "minLength": number,
      "requireLowercase": boolean,
      "requireUppercase": boolean,
      "requireNumbers": boolean,
      "requireSymbols": boolean
    },
    "mfaConfiguration": "string",    // "OFF", "OPTIONAL", "REQUIRED"
    "emailVerificationRequired": boolean,
    "selfSignUpEnabled": boolean
  },
  
  "s3": {
    "versioning": boolean,
    "lifecycleRules": [
      {
        "id": "string",
        "prefix": "string",
        "expirationDays": number,
        "transitionDays": number,
        "transitionStorageClass": "string"
      }
    ]
  },
  
  "costOptimization": {
    "enableAutoScaling": boolean,
    "enableScheduledScaling": boolean,
    "enableSpotInstances": boolean
  },
  
  "tags": {
    "key": "value"
  }
}
```

## Usage

### Loading Configuration in CDK

```typescript
import { loadEnvironmentConfig, getEnvironment } from '../lib/config';

// In your CDK app
const app = new cdk.App();
const environment = getEnvironment(app);
const config = loadEnvironmentConfig(environment);

// Use configuration
const stack = new MyStack(app, 'MyStack', {
  env: {
    account: config.awsAccount === 'auto' ? undefined : config.awsAccount,
    region: config.awsRegion,
  },
  config: config,
});
```

### Validating Configuration

Before deployment, validate the configuration:

```bash
# Validate dev environment
ENVIRONMENT=dev ./infrastructure/scripts/validate-environment.sh

# Validate staging environment
ENVIRONMENT=staging AWS_REGION=us-east-1 ./infrastructure/scripts/validate-environment.sh

# Validate production environment
ENVIRONMENT=production ./infrastructure/scripts/validate-environment.sh
```

### Deploying with Configuration

```bash
# Deploy to dev
ENVIRONMENT=dev npm run deploy --workspace=infrastructure

# Deploy to staging
ENVIRONMENT=staging npm run deploy --workspace=infrastructure

# Deploy to production
ENVIRONMENT=production npm run deploy --workspace=infrastructure
```

## Environment-Specific Settings

### Development (dev.json)

**Purpose**: Rapid development and testing

**Key Settings**:
- Lower Lambda memory (512 MB)
- Shorter log retention (7 days)
- No API caching
- Minimal security features
- PAY_PER_REQUEST billing
- No deletion protection

**Cost**: ~$50-100/month

### Staging (staging.json)

**Purpose**: Pre-production validation

**Key Settings**:
- Higher Lambda memory (1024 MB)
- Medium log retention (14 days)
- API caching enabled
- WAF enabled
- Point-in-time recovery enabled
- CloudTrail enabled

**Cost**: ~$200-300/month

### Production (production.json)

**Purpose**: Live production workload

**Key Settings**:
- Higher Lambda memory (1024 MB)
- Long log retention (30 days)
- API caching enabled
- All security features enabled
- Deletion protection enabled
- Reserved/provisioned concurrency
- MFA required

**Cost**: ~$500-1000/month (varies with usage)

## Configuration Best Practices

### 1. Resource Naming

- Use consistent prefixes: `{project}-{environment}`
- Example: `travelai-dev`, `travelai-staging`, `travelai-prod`
- Keep names under 30 characters
- Use lowercase and hyphens only

### 2. AWS Account Strategy

**Option A: Separate Accounts (Recommended)**
```json
{
  "dev": { "awsAccount": "123456789012" },
  "staging": { "awsAccount": "234567890123" },
  "production": { "awsAccount": "345678901234" }
}
```

**Option B: Single Account**
```json
{
  "dev": { "awsAccount": "auto" },
  "staging": { "awsAccount": "auto" },
  "production": { "awsAccount": "auto" }
}
```

### 3. Security Settings

**Development**:
- Minimal security for ease of testing
- CORS allows localhost
- Optional MFA

**Staging**:
- Production-like security
- WAF enabled
- CloudTrail enabled
- Optional MFA

**Production**:
- Maximum security
- All security features enabled
- Required MFA
- Deletion protection

### 4. Cost Optimization

**Development**:
- On-demand billing
- No reserved capacity
- Short log retention
- No caching

**Staging**:
- On-demand billing
- Minimal reserved capacity
- Medium log retention
- Caching enabled

**Production**:
- Reserved/provisioned capacity for critical functions
- Auto-scaling enabled
- Long log retention
- Caching enabled

### 5. Monitoring

**Development**:
- Basic metrics
- X-Ray tracing
- No alarms

**Staging**:
- Detailed metrics
- X-Ray tracing
- Basic alarms

**Production**:
- Detailed metrics
- X-Ray tracing
- Comprehensive alarms
- SNS notifications

## Validation Rules

The configuration loader validates:

1. **Environment name**: Must be dev, staging, or production
2. **AWS region**: Must be valid AWS region format
3. **Lambda memory**: 128-10240 MB
4. **Lambda timeout**: 1-900 seconds
5. **DynamoDB billing**: PAY_PER_REQUEST or PROVISIONED
6. **API throttling**: Burst >= rate limit
7. **Log retention**: Valid CloudWatch retention period
8. **Password policy**: Min length 6-99 characters
9. **MFA config**: OFF, OPTIONAL, or REQUIRED
10. **Resource prefix**: Lowercase, alphanumeric, hyphens only

### Production-Specific Validations

For production environment, the following are **required**:
- Point-in-time recovery enabled
- Deletion protection enabled
- WAF enabled
- CloudTrail enabled
- S3 versioning enabled

## Modifying Configuration

### Adding New Settings

1. Update the JSON files with new settings
2. Update the `EnvironmentConfig` interface in `lib/config.ts`
3. Add validation rules in `validateConfig()` function
4. Update this README with documentation
5. Test with validation script

### Changing Existing Settings

1. Update the JSON file for the environment
2. Run validation script to verify changes
3. Test deployment in dev environment first
4. Document changes in deployment notes
5. Deploy to staging, then production

## Troubleshooting

### Configuration File Not Found

```
Error: Configuration file not found: infrastructure/config/dev.json
```

**Solution**: Ensure you're running from the project root and the config file exists.

### Invalid JSON Syntax

```
Error: Invalid JSON in configuration file
```

**Solution**: Validate JSON syntax using `jq` or a JSON validator:
```bash
jq empty infrastructure/config/dev.json
```

### Validation Errors

```
Error: Configuration validation failed for production:
  - Point-in-time recovery must be enabled for production
```

**Solution**: Fix the configuration based on validation error messages.

### Environment Mismatch

```
Error: Environment mismatch: config has 'staging' but expected 'production'
```

**Solution**: Ensure the `environment` field in the JSON matches the filename.

## Security Considerations

1. **Never commit AWS credentials** to configuration files
2. **Use AWS Secrets Manager** for sensitive values
3. **Rotate credentials** regularly
4. **Limit access** to production configuration
5. **Audit changes** to configuration files
6. **Use separate AWS accounts** for isolation
7. **Enable CloudTrail** for audit logging

## Additional Resources

- [AWS CDK Environment Configuration](https://docs.aws.amazon.com/cdk/v2/guide/environments.html)
- [AWS Lambda Configuration](https://docs.aws.amazon.com/lambda/latest/dg/configuration-function-common.html)
- [DynamoDB Billing Modes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadWriteCapacityMode.html)
- [API Gateway Throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)

## Support

For questions or issues:
1. Check validation script output
2. Review this documentation
3. Check CDK synthesis output
4. Contact platform team

---

**Last Updated**: 2024
**Maintained By**: Platform Team
