# Amazon Bedrock Setup Guide

## Overview

This guide explains how to configure Amazon Bedrock access for the Travel AI Application. Bedrock provides foundation models for AI-powered travel recommendations and conversational features.

## Prerequisites

- AWS Account with appropriate permissions
- AWS CLI configured
- CDK infrastructure deployed (AI Stack)
- Access to AWS Console

## Bedrock Models Used

The Travel AI Application uses the following Bedrock models:

### 1. Claude 3 Sonnet (Primary Recommendation Model)
- **Model ID**: `anthropic.claude-3-sonnet-20240229-v1:0`
- **Provider**: Anthropic
- **Use Case**: Primary model for travel recommendations and conversational AI
- **Features**: 
  - High-quality, nuanced responses
  - Good balance of speed and intelligence
  - Excellent for complex travel planning queries
- **Cost**: ~$3 per 1M input tokens, ~$15 per 1M output tokens

### 2. Claude 3 Haiku (Fast Response Model)
- **Model ID**: `anthropic.claude-3-haiku-20240307-v1:0`
- **Provider**: Anthropic
- **Use Case**: Fast responses for search suggestions and quick queries
- **Features**:
  - Fastest Claude model
  - Cost-effective for high-volume requests
  - Good for simple queries and suggestions
- **Cost**: ~$0.25 per 1M input tokens, ~$1.25 per 1M output tokens

### 3. Titan Embeddings G1 - Text (Embedding Model)
- **Model ID**: `amazon.titan-embed-text-v1`
- **Provider**: Amazon
- **Use Case**: Generate vector embeddings for semantic search
- **Features**:
  - 1,536-dimensional embeddings
  - Optimized for English text
  - Fast and cost-effective
- **Cost**: ~$0.10 per 1M tokens

### 4. Titan Text G1 - Express (Backup Text Model)
- **Model ID**: `amazon.titan-text-express-v1`
- **Provider**: Amazon
- **Use Case**: Backup model for text generation tasks
- **Features**:
  - Fast text generation
  - Good for simple content generation
  - Cost-effective alternative
- **Cost**: ~$0.20 per 1M input tokens, ~$0.60 per 1M output tokens

## Step 1: Enable Bedrock Model Access

Model access must be enabled manually in the AWS Bedrock console before the models can be used.

### Using AWS Console

1. **Navigate to Amazon Bedrock Console**
   - Go to: https://console.aws.amazon.com/bedrock/
   - Select your deployment region (e.g., us-east-1)

2. **Access Model Access Page**
   - In the left sidebar, click "Model access"
   - Click "Manage model access" button

3. **Enable Required Models**
   
   Enable the following models by checking their boxes:
   
   - ✅ **Anthropic**
     - Claude 3 Sonnet
     - Claude 3 Haiku
   
   - ✅ **Amazon**
     - Titan Embeddings G1 - Text
     - Titan Text G1 - Express

4. **Submit Access Request**
   - Click "Request model access" button
   - For Amazon models: Access is granted immediately
   - For Anthropic models: Access is typically granted within minutes

5. **Verify Access**
   - Wait for status to change from "In progress" to "Access granted"
   - All four models should show "Access granted" status

### Using AWS CLI

```bash
# Check current model access
aws bedrock list-foundation-models --region us-east-1

# Note: Model access must be requested through the console
# The CLI can only list available models, not request access
```

## Step 2: Verify IAM Permissions

The CDK stack automatically creates IAM roles with Bedrock permissions. Verify the permissions are correctly configured:

### Search Orchestrator Role Permissions

```json
{
  "Effect": "Allow",
  "Action": [
    "bedrock:InvokeModel"
  ],
  "Resource": [
    "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-embed-text-v1"
  ]
}
```

### Recommendation Engine Role Permissions

```json
{
  "Effect": "Allow",
  "Action": [
    "bedrock:InvokeModel",
    "bedrock:InvokeModelWithResponseStream"
  ],
  "Resource": [
    "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-sonnet-20240229-v1:0",
    "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0",
    "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-embed-text-v1",
    "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-text-express-v1"
  ]
}
```

### Verify Permissions via CLI

```bash
# Get the role ARN from CloudFormation outputs
ROLE_ARN=$(aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`RecommendationEngineRoleArn`].OutputValue' \
  --output text)

# Get the role policies
aws iam list-attached-role-policies --role-name travel-ai-recommendation-engine-dev
aws iam list-role-policies --role-name travel-ai-recommendation-engine-dev
```

## Step 3: Test Bedrock Access

Test that your Lambda functions can access Bedrock models:

### Test Script

Create a test file `test-bedrock-access.js`:

```javascript
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

const client = new BedrockRuntimeClient({ region: 'us-east-1' });

async function testBedrockAccess() {
  const models = [
    'anthropic.claude-3-sonnet-20240229-v1:0',
    'anthropic.claude-3-haiku-20240307-v1:0',
    'amazon.titan-embed-text-v1',
    'amazon.titan-text-express-v1',
  ];

  for (const modelId of models) {
    try {
      console.log(`Testing ${modelId}...`);
      
      let body;
      if (modelId.startsWith('anthropic')) {
        body = JSON.stringify({
          anthropic_version: 'bedrock-2023-05-31',
          max_tokens: 100,
          messages: [
            {
              role: 'user',
              content: 'Say "Hello, World!" in one sentence.',
            },
          ],
        });
      } else if (modelId.includes('embed')) {
        body = JSON.stringify({
          inputText: 'Test embedding',
        });
      } else {
        body = JSON.stringify({
          inputText: 'Say "Hello, World!" in one sentence.',
          textGenerationConfig: {
            maxTokenCount: 100,
            temperature: 0.7,
          },
        });
      }

      const command = new InvokeModelCommand({
        modelId,
        body,
        contentType: 'application/json',
        accept: 'application/json',
      });

      const response = await client.send(command);
      console.log(`✅ ${modelId} - Access granted and working`);
    } catch (error) {
      console.error(`❌ ${modelId} - Error: ${error.message}`);
    }
  }
}

testBedrockAccess();
```

### Run Test

```bash
# Install dependencies
npm install @aws-sdk/client-bedrock-runtime

# Run test
node test-bedrock-access.js
```

Expected output:
```
Testing anthropic.claude-3-sonnet-20240229-v1:0...
✅ anthropic.claude-3-sonnet-20240229-v1:0 - Access granted and working
Testing anthropic.claude-3-haiku-20240307-v1:0...
✅ anthropic.claude-3-haiku-20240307-v1:0 - Access granted and working
Testing amazon.titan-embed-text-v1...
✅ amazon.titan-embed-text-v1 - Access granted and working
Testing amazon.titan-text-express-v1...
✅ amazon.titan-text-express-v1 - Access granted and working
```

## Step 4: Configure Environment Variables

The Lambda functions need environment variables to know which models to use:

### Environment Variables

These are automatically set by the CDK stack:

```bash
BEDROCK_RECOMMENDATION_MODEL=anthropic.claude-3-sonnet-20240229-v1:0
BEDROCK_FAST_MODEL=anthropic.claude-3-haiku-20240307-v1:0
BEDROCK_EMBEDDING_MODEL=amazon.titan-embed-text-v1
BEDROCK_TEXT_MODEL=amazon.titan-text-express-v1
BEDROCK_REGION=us-east-1
```

### Verify Environment Variables

```bash
# Get Lambda function name
FUNCTION_NAME="travel-ai-recommendation-engine-dev"

# Get environment variables
aws lambda get-function-configuration \
  --function-name $FUNCTION_NAME \
  --query 'Environment.Variables' \
  --output json
```

## Step 5: Monitor Bedrock Usage

### CloudWatch Metrics

Bedrock automatically publishes metrics to CloudWatch:

- `Invocations`: Number of model invocations
- `ModelInvocationLatency`: Time to process requests
- `ModelInvocationClientErrors`: Client errors (4xx)
- `ModelInvocationServerErrors`: Server errors (5xx)

### View Metrics

```bash
# Get invocation count for the last hour
aws cloudwatch get-metric-statistics \
  --namespace AWS/Bedrock \
  --metric-name Invocations \
  --dimensions Name=ModelId,Value=anthropic.claude-3-sonnet-20240229-v1:0 \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region us-east-1
```

### CloudWatch Logs

Bedrock API calls are logged in CloudWatch Logs:

```bash
# View recent Bedrock invocations
aws logs tail /aws/lambda/travel-ai-recommendation-engine-dev \
  --follow \
  --filter-pattern "bedrock"
```

## Troubleshooting

### Common Issues

#### Issue 1: Access Denied Error

**Error Message**:
```
AccessDeniedException: User is not authorized to perform: bedrock:InvokeModel
```

**Solution**:
1. Verify model access is enabled in Bedrock console
2. Check IAM role has correct permissions
3. Verify model ID is correct
4. Ensure you're using the correct AWS region

#### Issue 2: Model Not Found

**Error Message**:
```
ResourceNotFoundException: Could not resolve the foundation model
```

**Solution**:
1. Verify model ID is correct (check for typos)
2. Ensure model is available in your region
3. Check model access status in Bedrock console

#### Issue 3: Throttling Errors

**Error Message**:
```
ThrottlingException: Rate exceeded
```

**Solution**:
1. Implement exponential backoff in Lambda code
2. Request quota increase in Service Quotas console
3. Use caching to reduce API calls
4. Consider using faster/cheaper models for high-volume requests

#### Issue 4: Timeout Errors

**Error Message**:
```
TimeoutError: Request timed out
```

**Solution**:
1. Increase Lambda timeout (current: 30 seconds)
2. Use streaming responses for long-running requests
3. Implement request timeout handling
4. Consider using faster models (Haiku instead of Sonnet)

### Debug Commands

```bash
# Check Bedrock service availability
aws bedrock list-foundation-models --region us-east-1

# Test model invocation with AWS CLI
aws bedrock-runtime invoke-model \
  --model-id anthropic.claude-3-haiku-20240307-v1:0 \
  --body '{"anthropic_version":"bedrock-2023-05-31","max_tokens":100,"messages":[{"role":"user","content":"Hello"}]}' \
  --cli-binary-format raw-in-base64-out \
  output.json

# Check CloudWatch Logs for errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/travel-ai-recommendation-engine-dev \
  --filter-pattern "ERROR" \
  --start-time $(date -u -d '1 hour ago' +%s)000
```

## Cost Optimization

### Best Practices

1. **Use Appropriate Models**
   - Use Haiku for simple queries (10x cheaper than Sonnet)
   - Use Sonnet only for complex recommendations
   - Use Titan for embeddings (cheapest option)

2. **Implement Caching**
   - Cache common recommendations
   - Cache embeddings for frequently searched terms
   - Use API Gateway caching (5-minute TTL)

3. **Optimize Prompts**
   - Keep prompts concise
   - Limit max_tokens to necessary amount
   - Use system prompts to reduce repetition

4. **Monitor Usage**
   - Set up CloudWatch alarms for high usage
   - Track cost per request
   - Identify and optimize expensive queries

### Cost Estimation

Example monthly costs for 100,000 requests:

| Model | Use Case | Requests | Input Tokens | Output Tokens | Cost |
|-------|----------|----------|--------------|---------------|------|
| Claude 3 Sonnet | Recommendations | 20,000 | 500 | 1,000 | ~$360 |
| Claude 3 Haiku | Quick queries | 50,000 | 200 | 300 | ~$25 |
| Titan Embeddings | Search | 100,000 | 50 | 0 | ~$0.50 |
| Titan Text | Backup | 5,000 | 300 | 500 | ~$1.80 |
| **Total** | | | | | **~$387** |

## Security Best Practices

1. **Least Privilege Access**
   - Grant access only to required models
   - Use specific model ARNs in IAM policies
   - Avoid wildcard permissions

2. **Input Validation**
   - Validate and sanitize user inputs
   - Implement rate limiting
   - Set maximum token limits

3. **Data Privacy**
   - Don't send PII to Bedrock unless necessary
   - Use data filtering for sensitive information
   - Review Bedrock data retention policies

4. **Audit Logging**
   - Enable CloudTrail for Bedrock API calls
   - Monitor for unusual access patterns
   - Set up alerts for unauthorized access attempts

## Next Steps

After completing Bedrock setup:

1. ✅ Verify all models are accessible
2. ✅ Test IAM permissions
3. ✅ Configure environment variables
4. ✅ Set up monitoring and alerts
5. ➡️ Proceed to Task 5.2: Implement recommendation engine Lambda function

## References

- [Amazon Bedrock Documentation](https://docs.aws.amazon.com/bedrock/)
- [Bedrock Runtime API Reference](https://docs.aws.amazon.com/bedrock/latest/APIReference/)
- [Claude 3 Model Documentation](https://docs.anthropic.com/claude/docs)
- [Titan Models Documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-models.html)
- [Bedrock Pricing](https://aws.amazon.com/bedrock/pricing/)
- [Bedrock Best Practices](https://docs.aws.amazon.com/bedrock/latest/userguide/best-practices.html)
