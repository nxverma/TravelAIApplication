# Cost Optimization Strategies

## Overview

This document provides detailed cost optimization strategies for the Travel AI application. These strategies are organized by AWS service and include specific implementation steps, expected savings, and monitoring approaches.

## Quick Wins (Immediate Impact)

### 1. Enable S3 Lifecycle Policies
**Savings**: 50-70% on S3 storage costs  
**Effort**: Low  
**Implementation Time**: 30 minutes

```typescript
// Already implemented in infrastructure/lib/monitoring-stack.ts
lifecycleRules: [
  {
    id: 'TransitionToIA',
    enabled: true,
    transitions: [
      {
        storageClass: s3.StorageClass.INFREQUENT_ACCESS,
        transitionAfter: cdk.Duration.days(30),
      },
      {
        storageClass: s3.StorageClass.GLACIER,
        transitionAfter: cdk.Duration.days(90),
      },
    ],
  },
]
```

### 2. Optimize CloudWatch Log Retention
**Savings**: 30-50% on CloudWatch Logs costs  
**Effort**: Low  
**Implementation Time**: 15 minutes

Current settings:
- Dev: 7 days
- Staging: 30 days
- Production: 90 days

Review and adjust based on compliance requirements.

### 3. Enable API Gateway Caching
**Savings**: 20-40% on API Gateway and Lambda costs  
**Effort**: Low  
**Implementation Time**: 30 minutes

```typescript
// Already enabled in production
caching: {
  enabled: true,
  ttl: 300,  // 5 minutes
  cacheSize: "1.6"  // 1.6 GB
}
```

### 4. Use Lambda ARM Architecture
**Savings**: 20% on Lambda costs  
**Effort**: Low  
**Implementation Time**: 1 hour

```typescript
// Already configured in production
lambda: {
  architecture: "arm64",
  runtime: "nodejs18.x"
}
```

## Lambda Optimization

### Memory Right-Sizing

**Problem**: Over-provisioned memory increases costs  
**Solution**: Use AWS Lambda Power Tuning

#### Implementation Steps

1. Install Lambda Power Tuning:
```bash
aws cloudformation create-stack \
  --stack-name lambda-power-tuning \
  --template-url https://s3.amazonaws.com/aws-lambda-power-tuning/deploy.yml \
  --capabilities CAPABILITY_IAM
```

2. Run power tuning for each function:
```bash
# Example for auth function
aws stepfunctions start-execution \
  --state-machine-arn arn:aws:states:REGION:ACCOUNT:stateMachine:powerTuningStateMachine \
  --input '{
    "lambdaARN": "arn:aws:lambda:REGION:ACCOUNT:function:travel-ai-auth-login",
    "powerValues": [128, 256, 512, 1024, 1536, 2048],
    "num": 50,
    "payload": {}
  }'
```

3. Review results and update configuration:
```typescript
// Update in infrastructure/config/production.json
"lambda": {
  "defaultMemory": 512,  // Adjust based on tuning results
}
```

**Expected Savings**: 10-30% on Lambda costs

### Reduce Cold Starts

**Problem**: Cold starts increase execution time and costs  
**Solutions**:

1. **Provisioned Concurrency** (for critical functions)
```typescript
// Configure in infrastructure/config/production.json
"lambda": {
  "provisionedConcurrency": 5  // For critical functions only
}
```

2. **Minimize Package Size**
```bash
# Use esbuild for bundling
npm install --save-dev esbuild

# Build script
esbuild lambda/functions/auth/login.js \
  --bundle \
  --minify \
  --platform=node \
  --target=node18 \
  --outfile=dist/login.js
```

3. **Keep Functions Warm** (for low-traffic functions)
```typescript
// Use EventBridge scheduled rule
const warmupRule = new events.Rule(this, 'WarmupRule', {
  schedule: events.Schedule.rate(cdk.Duration.minutes(5)),
});
warmupRule.addTarget(new targets.LambdaFunction(lambdaFunction));
```

**Expected Savings**: 5-15% on Lambda costs

### Connection Pooling

**Problem**: Creating new connections on each invocation is slow and expensive  
**Solution**: Reuse connections across invocations

```javascript
// Bad: Creates new connection each time
exports.handler = async (event) => {
  const client = new DynamoDBClient({});
  // ... use client
};

// Good: Reuses connection
const client = new DynamoDBClient({});

exports.handler = async (event) => {
  // ... use client
};
```

**Expected Savings**: 10-20% on Lambda execution time and costs

## DynamoDB Optimization

### Billing Mode Selection

**Current**: On-Demand (PAY_PER_REQUEST)  
**Alternative**: Provisioned capacity with auto-scaling

#### When to Use On-Demand
- Unpredictable traffic patterns
- New applications
- Traffic with large spikes
- Low to moderate traffic

#### When to Use Provisioned
- Predictable traffic patterns
- Consistent baseline traffic
- High traffic volume
- Cost-sensitive applications

#### Cost Comparison

For 1 million reads and 1 million writes per month:

**On-Demand**:
- Reads: 1M × $0.25/million = $0.25
- Writes: 1M × $1.25/million = $1.25
- **Total**: $1.50/month

**Provisioned** (with 70% utilization):
- 4 RCU × $0.00013/hour × 730 hours = $0.38
- 4 WCU × $0.00065/hour × 730 hours = $1.90
- **Total**: $2.28/month

**Recommendation**: Stay with On-Demand for current traffic levels. Switch to Provisioned when consistent traffic exceeds 10M requests/month.

### Table Design Optimization

**Problem**: Inefficient queries increase costs  
**Solution**: Optimize table design

1. **Use Composite Keys**
```typescript
// Bad: Requires scan
{
  userId: 'user123',
  bookingId: 'booking456',
  status: 'confirmed'
}

// Good: Efficient query
{
  PK: 'USER#user123',
  SK: 'BOOKING#booking456',
  status: 'confirmed'
}
```

2. **Implement Single-Table Design**
```typescript
// Single table for multiple entities
{
  PK: 'USER#user123',
  SK: 'PROFILE',
  // user data
}
{
  PK: 'USER#user123',
  SK: 'BOOKING#booking456',
  // booking data
}
```

3. **Use Sparse Indexes**
```typescript
// Only index items that need it
{
  PK: 'BOOKING#booking456',
  SK: 'METADATA',
  GSI1PK: 'STATUS#pending',  // Only for pending bookings
  GSI1SK: '2024-01-15'
}
```

**Expected Savings**: 20-40% on DynamoDB costs

### Avoid Hot Partitions

**Problem**: Uneven data distribution increases costs  
**Solution**: Distribute data evenly

```typescript
// Bad: All users in one partition
PK: 'USER'
SK: 'user123'

// Good: Distributed across partitions
PK: 'USER#user123'
SK: 'PROFILE'

// Better: Sharded for high-traffic items
PK: `USER#user123#${hash(userId) % 10}`
SK: 'PROFILE'
```

**Expected Savings**: 10-20% on DynamoDB costs

## API Gateway Optimization

### Cache Configuration

**Current**: Enabled in production with 5-minute TTL  
**Optimization**: Tune cache settings per endpoint

```typescript
// High-traffic, rarely-changing endpoints
{
  path: '/destinations',
  cacheTtl: 900,  // 15 minutes
  cacheKeyParameters: ['region', 'category']
}

// User-specific endpoints
{
  path: '/user/profile',
  cacheTtl: 60,  // 1 minute
  cacheKeyParameters: ['userId']
}

// Real-time endpoints
{
  path: '/bookings/status',
  cacheTtl: 0,  // No caching
}
```

**Expected Savings**: 30-50% on API Gateway and Lambda costs

### Request Validation

**Problem**: Invalid requests reach Lambda, incurring costs  
**Solution**: Validate at API Gateway

```typescript
const requestValidator = new apigateway.RequestValidator(this, 'Validator', {
  restApi: api,
  validateRequestBody: true,
  validateRequestParameters: true,
});

const model = api.addModel('BookingModel', {
  contentType: 'application/json',
  schema: {
    type: apigateway.JsonSchemaType.OBJECT,
    required: ['destination', 'startDate', 'travelers'],
    properties: {
      destination: { type: apigateway.JsonSchemaType.STRING },
      startDate: { type: apigateway.JsonSchemaType.STRING },
      travelers: { type: apigateway.JsonSchemaType.INTEGER, minimum: 1 },
    },
  },
});
```

**Expected Savings**: 5-10% on Lambda costs

### Compression

**Problem**: Large payloads increase data transfer costs  
**Solution**: Enable compression

```typescript
// Enable compression in API Gateway
const api = new apigateway.RestApi(this, 'Api', {
  minimumCompressionSize: 1024,  // Compress responses > 1KB
});
```

**Expected Savings**: 10-20% on data transfer costs

## CloudWatch Optimization

### Log Sampling

**Problem**: Excessive logging increases costs  
**Solution**: Implement log sampling

```javascript
// Sample logs in production
const shouldLog = () => {
  if (process.env.STAGE === 'prod') {
    return Math.random() < 0.1;  // Log 10% of requests
  }
  return true;  // Log everything in dev/staging
};

exports.handler = async (event) => {
  if (shouldLog()) {
    console.log('Request:', JSON.stringify(event));
  }
  // ... handler logic
};
```

**Expected Savings**: 50-70% on CloudWatch Logs costs

### Structured Logging

**Problem**: Verbose logs increase costs  
**Solution**: Use structured logging

```javascript
// Bad: Verbose logging
console.log('User user123 created booking booking456 for destination Paris with 2 travelers');

// Good: Structured logging
console.log(JSON.stringify({
  action: 'booking_created',
  userId: 'user123',
  bookingId: 'booking456',
  destination: 'Paris',
  travelers: 2
}));
```

**Expected Savings**: 20-30% on CloudWatch Logs costs

### Metric Filters vs Custom Metrics

**Problem**: Custom metrics are expensive  
**Solution**: Use metric filters

```typescript
// Instead of publishing custom metrics from Lambda
// Use metric filters on logs

const errorMetric = logGroup.addMetricFilter('ErrorMetric', {
  filterPattern: logs.FilterPattern.anyTerm('ERROR', 'Error'),
  metricNamespace: 'TravelAI',
  metricName: 'Errors',
  metricValue: '1',
});
```

**Cost Comparison**:
- Custom Metric: $0.30 per metric per month
- Metric Filter: $0.50 per GB of logs ingested

**Expected Savings**: 40-60% on CloudWatch Metrics costs

### X-Ray Sampling

**Problem**: Tracing all requests is expensive  
**Solution**: Configure sampling rules

```bash
# Create sampling rule
aws xray create-sampling-rule --cli-input-json '{
  "SamplingRule": {
    "RuleName": "travel-ai-production",
    "Priority": 1000,
    "FixedRate": 0.05,
    "ReservoirSize": 1,
    "ServiceName": "travel-ai",
    "ServiceType": "*",
    "Host": "*",
    "HTTPMethod": "*",
    "URLPath": "*",
    "Version": 1
  }
}'
```

**Expected Savings**: 80-90% on X-Ray costs

## Data Transfer Optimization

### CloudFront CDN

**Problem**: Direct S3/API Gateway access increases data transfer costs  
**Solution**: Use CloudFront CDN

```typescript
const distribution = new cloudfront.Distribution(this, 'Distribution', {
  defaultBehavior: {
    origin: new origins.S3Origin(bucket),
    cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
    compress: true,
  },
});
```

**Cost Comparison**:
- S3 to Internet: $0.09/GB
- CloudFront to Internet: $0.085/GB (first 10 TB)
- **Plus**: Reduced origin requests

**Expected Savings**: 20-40% on data transfer costs

### Regional Deployment

**Problem**: Cross-region data transfer is expensive  
**Solution**: Deploy in user's region

```typescript
// Multi-region deployment
const usEastStack = new TravelAIStack(app, 'USEast', {
  env: { region: 'us-east-1' }
});

const euWestStack = new TravelAIStack(app, 'EUWest', {
  env: { region: 'eu-west-1' }
});
```

**Cost Comparison**:
- Same region: $0.01/GB
- Cross-region: $0.02/GB
- Internet: $0.09/GB

**Expected Savings**: 50-80% on data transfer costs

### VPC Endpoints

**Problem**: NAT Gateway data transfer is expensive  
**Solution**: Use VPC endpoints for AWS services

```typescript
// Add VPC endpoints
vpc.addGatewayEndpoint('S3Endpoint', {
  service: ec2.GatewayVpcEndpointAwsService.S3,
});

vpc.addInterfaceEndpoint('DynamoDBEndpoint', {
  service: ec2.InterfaceVpcEndpointAwsService.DYNAMODB,
});
```

**Expected Savings**: 30-50% on NAT Gateway costs

## Bedrock AI Optimization

### Model Selection

**Problem**: Using expensive models for simple tasks  
**Solution**: Choose appropriate model for each use case

| Model | Cost per 1K tokens | Use Case |
|-------|-------------------|----------|
| Claude 3 Haiku | $0.00025 | Simple queries, classification |
| Claude 3 Sonnet | $0.003 | General recommendations |
| Claude 3 Opus | $0.015 | Complex reasoning |

```typescript
// Use cheaper model for simple tasks
const simplePrompt = {
  modelId: 'anthropic.claude-3-haiku-20240307-v1:0',
  // ...
};

// Use expensive model only when needed
const complexPrompt = {
  modelId: 'anthropic.claude-3-opus-20240229-v1:0',
  // ...
};
```

**Expected Savings**: 40-60% on Bedrock costs

### Prompt Optimization

**Problem**: Verbose prompts increase token usage  
**Solution**: Optimize prompt length

```typescript
// Bad: Verbose prompt (200 tokens)
const verbosePrompt = `
I would like you to please analyze the following user preferences
and provide detailed recommendations for travel destinations...
`;

// Good: Concise prompt (50 tokens)
const concisePrompt = `
Analyze preferences and recommend destinations:
Budget: ${budget}
Interests: ${interests}
`;
```

**Expected Savings**: 30-50% on Bedrock costs

### Response Caching

**Problem**: Repeated AI calls for similar queries  
**Solution**: Cache AI responses

```typescript
// Cache AI responses in DynamoDB
const cacheKey = `ai:${hash(prompt)}`;
const cached = await getFromCache(cacheKey);

if (cached) {
  return cached;
}

const response = await bedrock.invoke(prompt);
await saveToCache(cacheKey, response, 3600); // 1 hour TTL
return response;
```

**Expected Savings**: 50-70% on Bedrock costs

## Monitoring and Continuous Optimization

### Weekly Cost Review

1. **Review Cost Explorer**
   - Identify cost trends
   - Spot anomalies
   - Compare to budget

2. **Analyze Top Services**
   - Focus on top 3 cost drivers
   - Identify optimization opportunities
   - Prioritize by ROI

3. **Check Trusted Advisor**
   - Review cost optimization recommendations
   - Implement quick wins
   - Track savings

### Monthly Optimization Sprint

1. **Deep Dive Analysis**
   - Detailed service analysis
   - Resource utilization review
   - Identify waste

2. **Implement Optimizations**
   - Execute top 3 opportunities
   - Measure impact
   - Document results

3. **Update Budgets**
   - Adjust based on trends
   - Account for growth
   - Set new targets

### Quarterly Architecture Review

1. **Service Evaluation**
   - Review service choices
   - Consider alternatives
   - Evaluate new services

2. **Scaling Strategy**
   - Review auto-scaling settings
   - Optimize for growth
   - Plan capacity

3. **Cost Allocation**
   - Review tag strategy
   - Improve cost visibility
   - Refine budgets

## Cost Optimization Checklist

### Immediate Actions (Week 1)
- [ ] Enable S3 lifecycle policies
- [ ] Optimize CloudWatch log retention
- [ ] Enable API Gateway caching
- [ ] Configure X-Ray sampling
- [ ] Implement log sampling

### Short-term Actions (Month 1)
- [ ] Run Lambda Power Tuning
- [ ] Optimize Lambda memory settings
- [ ] Implement connection pooling
- [ ] Add API Gateway request validation
- [ ] Enable compression

### Medium-term Actions (Quarter 1)
- [ ] Review DynamoDB billing mode
- [ ] Optimize table design
- [ ] Implement CloudFront CDN
- [ ] Add VPC endpoints
- [ ] Optimize Bedrock usage

### Long-term Actions (Year 1)
- [ ] Multi-region deployment
- [ ] Reserved capacity planning
- [ ] Savings Plans evaluation
- [ ] Architecture optimization
- [ ] Service consolidation

## Expected Total Savings

By implementing all optimization strategies:

| Category | Current Monthly Cost | Optimized Cost | Savings |
|----------|---------------------|----------------|---------|
| Lambda | $1,000 | $650 | 35% |
| DynamoDB | $1,500 | $1,050 | 30% |
| API Gateway | $500 | $300 | 40% |
| CloudWatch | $300 | $150 | 50% |
| Data Transfer | $400 | $240 | 40% |
| Bedrock | $800 | $400 | 50% |
| **Total** | **$4,500** | **$2,790** | **38%** |

**Annual Savings**: $20,520

## Resources

- [AWS Cost Optimization Best Practices](https://aws.amazon.com/pricing/cost-optimization/)
- [Lambda Power Tuning](https://github.com/alexcasalboni/aws-lambda-power-tuning)
- [DynamoDB Best Practices](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html)
- [CloudWatch Logs Optimization](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatch-Logs-Insights-Query-Syntax.html)
