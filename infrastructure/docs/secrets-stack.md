# Secrets Stack Documentation

## Overview

The Secrets Stack manages AWS Secrets Manager secrets for storing sensitive API credentials and configuration data used by the Travel AI application. This stack creates secrets for external service integrations and provides secure access policies for Lambda functions.

## Architecture

### Components

1. **API Secrets**
   - Rail Booking API credentials (Trainline, Amtrak)
   - Bus Booking API credentials (Greyhound, FlixBus)
   - Hotel Booking API credentials (Booking.com, Expedia)
   - Payment processing credentials (Stripe, PayPal)

2. **Configuration Secrets**
   - Amazon Bedrock model configuration
   - Email service credentials

3. **Access Control**
   - IAM Managed Policy for Lambda function access
   - KMS encryption for secret values

## Secrets

### Rail API Secret

**Name:** `travel-ai/rail-api/{stage}`

**Purpose:** Stores API credentials for rail booking services

**Structure:**
```json
{
  "provider": "trainline",
  "environment": "dev|staging|prod",
  "apiKey": "<generated-key>"
}
```

### Bus API Secret

**Name:** `travel-ai/bus-api/{stage}`

**Purpose:** Stores API credentials for bus booking services

**Structure:**
```json
{
  "provider": "flixbus",
  "environment": "dev|staging|prod",
  "apiKey": "<generated-key>"
}
```

### Hotel API Secret

**Name:** `travel-ai/hotel-api/{stage}`

**Purpose:** Stores API credentials for hotel booking services

**Structure:**
```json
{
  "provider": "booking.com",
  "environment": "dev|staging|prod",
  "apiKey": "<generated-key>"
}
```

### Stripe API Secret

**Name:** `travel-ai/stripe-api/{stage}`

**Purpose:** Stores Stripe payment processing credentials

**Structure:**
```json
{
  "provider": "stripe",
  "environment": "dev|staging|prod",
  "apiKey": "<generated-key>",
  "webhookSigningSecret": "<webhook-secret>"
}
```

### PayPal API Secret

**Name:** `travel-ai/paypal-api/{stage}`

**Purpose:** Stores PayPal payment processing credentials

**Structure:**
```json
{
  "provider": "paypal",
  "environment": "dev|staging|prod",
  "clientId": "<client-id>",
  "clientSecret": "<generated-secret>"
}
```

### Bedrock Config Secret

**Name:** `travel-ai/bedrock-config/{stage}`

**Purpose:** Stores Amazon Bedrock model configuration

**Structure:**
```json
{
  "modelId": "anthropic.claude-v2",
  "maxTokens": "2048",
  "temperature": "0.7",
  "topP": "0.9"
}
```

### Email Service Secret

**Name:** `travel-ai/email-service/{stage}`

**Purpose:** Stores email service credentials

**Structure:**
```json
{
  "provider": "ses",
  "environment": "dev|staging|prod",
  "fromEmail": "noreply@travelai.com",
  "apiKey": "<generated-key>"
}
```

## IAM Policy

### Secrets Access Policy

**Name:** `travel-ai-secrets-access-{stage}`

**Permissions:**
- `secretsmanager:GetSecretValue` - Read secret values
- `secretsmanager:DescribeSecret` - Get secret metadata
- `kms:Decrypt` - Decrypt secret values
- `kms:DescribeKey` - Get KMS key information

**Resources:** All secrets created by this stack

## Usage

### Accessing Secrets in Lambda Functions

1. **Attach the policy to Lambda execution role:**

```typescript
import { SecretsStack } from './secrets-stack';

// In your Lambda stack
lambdaFunction.role?.addManagedPolicy(
  iam.ManagedPolicy.fromManagedPolicyArn(
    this,
    'SecretsPolicy',
    secretsStack.secretsAccessPolicy.managedPolicyArn
  )
);
```

2. **Read secrets in Lambda code:**

```typescript
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });

async function getSecret(secretName: string) {
  const command = new GetSecretValueCommand({ SecretId: secretName });
  const response = await client.send(command);
  return JSON.parse(response.SecretString || '{}');
}

// Usage
const railApiCreds = await getSecret('travel-ai/rail-api/dev');
console.log(railApiCreds.apiKey);
```

3. **Environment variables:**

```typescript
const lambdaFunction = new lambda.Function(this, 'MyFunction', {
  // ... other props
  environment: {
    RAIL_API_SECRET_NAME: secretsStack.railApiSecret.secretName,
    STRIPE_API_SECRET_NAME: secretsStack.stripeApiSecret.secretName,
  },
});
```

## Security Best Practices

### 1. Secret Rotation

Secrets should be rotated regularly. To enable automatic rotation:

```typescript
railApiSecret.addRotationSchedule('RotationSchedule', {
  automaticallyAfter: cdk.Duration.days(30),
  rotationLambda: rotationFunction,
});
```

### 2. Least Privilege Access

Only grant access to secrets that a Lambda function actually needs:

```typescript
// Instead of using the managed policy for all secrets
railApiSecret.grantRead(lambdaFunction);
```

### 3. Audit Access

Enable CloudTrail logging for Secrets Manager API calls:

```typescript
new cloudtrail.Trail(this, 'SecretsAuditTrail', {
  includeGlobalServiceEvents: true,
  managementEvents: cloudtrail.ReadWriteType.ALL,
});
```

### 4. Encryption

All secrets are encrypted at rest using AWS managed KMS keys. For additional security, use customer-managed KMS keys:

```typescript
const kmsKey = new kms.Key(this, 'SecretsKey', {
  enableKeyRotation: true,
});

const secret = new secretsmanager.Secret(this, 'MySecret', {
  encryptionKey: kmsKey,
});
```

## Updating Secrets

### Manual Update via AWS Console

1. Navigate to AWS Secrets Manager
2. Select the secret to update
3. Click "Retrieve secret value"
4. Click "Edit"
5. Update the JSON structure
6. Click "Save"

### Update via AWS CLI

```bash
aws secretsmanager update-secret \
  --secret-id travel-ai/rail-api/dev \
  --secret-string '{"provider":"trainline","environment":"dev","apiKey":"new-key-value"}'
```

### Update via CDK (for configuration secrets)

```typescript
const bedrockConfigSecret = new secretsmanager.Secret(this, 'BedrockConfigSecret', {
  secretObjectValue: {
    modelId: cdk.SecretValue.unsafePlainText('anthropic.claude-v3'),
    maxTokens: cdk.SecretValue.unsafePlainText('4096'),
  },
});
```

## Monitoring

### CloudWatch Metrics

Monitor secret access patterns:
- `GetSecretValue` API calls
- Failed authentication attempts
- Secret rotation status

### CloudWatch Alarms

Create alarms for suspicious activity:

```typescript
new cloudwatch.Alarm(this, 'SecretAccessAlarm', {
  metric: new cloudwatch.Metric({
    namespace: 'AWS/SecretsManager',
    metricName: 'GetSecretValue',
    statistic: 'Sum',
  }),
  threshold: 1000,
  evaluationPeriods: 1,
  alarmDescription: 'Alert on high secret access rate',
});
```

## Cost Optimization

### Pricing

- **Secret storage:** $0.40 per secret per month
- **API calls:** $0.05 per 10,000 API calls

### Optimization Tips

1. **Cache secrets in Lambda:** Reduce API calls by caching secrets
2. **Combine related secrets:** Store multiple keys in one secret
3. **Delete unused secrets:** Remove secrets from old environments

### Example: Caching Secrets

```typescript
let cachedSecret: any = null;
let cacheExpiry: number = 0;

async function getCachedSecret(secretName: string) {
  const now = Date.now();
  
  if (cachedSecret && now < cacheExpiry) {
    return cachedSecret;
  }
  
  cachedSecret = await getSecret(secretName);
  cacheExpiry = now + (5 * 60 * 1000); // Cache for 5 minutes
  
  return cachedSecret;
}
```

## Troubleshooting

### Common Issues

1. **Access Denied Error**
   - Verify Lambda execution role has the secrets access policy attached
   - Check KMS key permissions
   - Ensure secret name is correct

2. **Secret Not Found**
   - Verify the secret exists in the correct region
   - Check the secret name format: `travel-ai/{service}/{stage}`
   - Ensure the stack has been deployed

3. **Decryption Failed**
   - Verify KMS key permissions
   - Check if the secret is encrypted with a customer-managed key
   - Ensure the Lambda function has `kms:Decrypt` permission

### Debug Commands

```bash
# List all secrets
aws secretsmanager list-secrets

# Get secret value
aws secretsmanager get-secret-value --secret-id travel-ai/rail-api/dev

# Describe secret
aws secretsmanager describe-secret --secret-id travel-ai/rail-api/dev

# Check IAM policy
aws iam get-policy-version \
  --policy-arn arn:aws:iam::ACCOUNT_ID:policy/travel-ai-secrets-access-dev \
  --version-id v1
```

## Outputs

The stack exports the following CloudFormation outputs:

- `RailApiSecretArn` - ARN of the rail API secret
- `BusApiSecretArn` - ARN of the bus API secret
- `HotelApiSecretArn` - ARN of the hotel API secret
- `StripeApiSecretArn` - ARN of the Stripe API secret
- `PayPalApiSecretArn` - ARN of the PayPal API secret
- `BedrockConfigSecretArn` - ARN of the Bedrock config secret
- `EmailServiceSecretArn` - ARN of the email service secret
- `SecretsAccessPolicyArn` - ARN of the IAM managed policy

## References

- [AWS Secrets Manager Documentation](https://docs.aws.amazon.com/secretsmanager/)
- [AWS CDK Secrets Manager Module](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_secretsmanager-readme.html)
- [Best Practices for Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/best-practices.html)
