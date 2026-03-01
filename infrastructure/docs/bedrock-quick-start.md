# Amazon Bedrock Quick Start

## TL;DR - Enable Bedrock in 5 Minutes

### Step 1: Enable Model Access (AWS Console)

1. Go to: https://console.aws.amazon.com/bedrock/
2. Click "Model access" in left sidebar
3. Click "Manage model access"
4. Check these boxes:
   - ✅ Anthropic → Claude 3 Sonnet
   - ✅ Anthropic → Claude 3 Haiku
   - ✅ Amazon → Titan Embeddings G1 - Text
   - ✅ Amazon → Titan Text G1 - Express
5. Click "Request model access"
6. Wait for "Access granted" status (usually < 5 minutes)

### Step 2: Verify Access

```bash
# Test Bedrock access
aws bedrock list-foundation-models --region us-east-1 | grep -E "(claude-3|titan)"
```

### Step 3: Deploy Infrastructure

```bash
cd infrastructure
npm run build
cdk deploy --context stage=dev
```

### Step 4: Test Integration

```bash
# Get CloudFormation outputs
aws cloudformation describe-stacks \
  --stack-name TravelAIStack-dev \
  --query 'Stacks[0].Outputs[?OutputKey==`BedrockModels`].OutputValue' \
  --output text
```

## Model Selection Guide

| Use Case | Model | Why |
|----------|-------|-----|
| Complex recommendations | Claude 3 Sonnet | Best quality, nuanced responses |
| Quick queries | Claude 3 Haiku | 10x faster, 10x cheaper |
| Search embeddings | Titan Embeddings | Optimized for semantic search |
| Simple text generation | Titan Text Express | Cost-effective backup |

## Environment Variables

Lambda functions automatically get these variables:

```bash
BEDROCK_RECOMMENDATION_MODEL=anthropic.claude-3-sonnet-20240229-v1:0
BEDROCK_FAST_MODEL=anthropic.claude-3-haiku-20240307-v1:0
BEDROCK_EMBEDDING_MODEL=amazon.titan-embed-text-v1
BEDROCK_TEXT_MODEL=amazon.titan-text-express-v1
BEDROCK_REGION=us-east-1
```

## Example Usage

### Claude 3 (Recommendations)

```javascript
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

const client = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION });

async function getRecommendation(userPreferences) {
  const command = new InvokeModelCommand({
    modelId: process.env.BEDROCK_RECOMMENDATION_MODEL,
    body: JSON.stringify({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: `Recommend travel destinations based on: ${JSON.stringify(userPreferences)}`,
        },
      ],
    }),
    contentType: 'application/json',
    accept: 'application/json',
  });

  const response = await client.send(command);
  const result = JSON.parse(new TextDecoder().decode(response.body));
  return result.content[0].text;
}
```

### Titan Embeddings (Search)

```javascript
async function generateEmbedding(text) {
  const command = new InvokeModelCommand({
    modelId: process.env.BEDROCK_EMBEDDING_MODEL,
    body: JSON.stringify({
      inputText: text,
    }),
    contentType: 'application/json',
    accept: 'application/json',
  });

  const response = await client.send(command);
  const result = JSON.parse(new TextDecoder().decode(response.body));
  return result.embedding; // 1,536-dimensional vector
}
```

## Cost Estimates

### Per 1,000 Requests

| Model | Input Tokens | Output Tokens | Cost |
|-------|--------------|---------------|------|
| Claude 3 Sonnet | 500 | 1,000 | ~$0.018 |
| Claude 3 Haiku | 200 | 300 | ~$0.0005 |
| Titan Embeddings | 50 | 0 | ~$0.000005 |

**Tip**: Use Haiku for 95% of queries, Sonnet for complex ones only.

## Troubleshooting

### "Access Denied" Error
→ Enable model access in Bedrock console (Step 1 above)

### "Model Not Found" Error
→ Check model ID spelling, verify region is us-east-1

### "Throttling" Error
→ Implement exponential backoff, request quota increase

### "Timeout" Error
→ Increase Lambda timeout, use streaming responses

## Next Steps

✅ Bedrock configured
➡️ Implement recommendation engine (Task 5.2)
➡️ Create prompt templates (Task 5.3)

## Full Documentation

For detailed setup, monitoring, and troubleshooting:
- [Complete Bedrock Setup Guide](./bedrock-setup.md)
- [AI Stack Documentation](./ai-stack.md)
- [Lambda Roles Documentation](./lambda-roles-stack.md)
