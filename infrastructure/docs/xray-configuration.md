# AWS X-Ray Configuration for Travel AI Application

## Overview

AWS X-Ray provides distributed tracing for the Travel AI application, enabling end-to-end request tracking, performance analysis, and troubleshooting across all Lambda functions, API Gateway, DynamoDB, and external service calls.

## Configuration Status

### Enabled Components

✅ **Lambda Functions**: All Lambda functions have X-Ray tracing enabled
✅ **API Gateway**: Active tracing enabled for all stages
✅ **IAM Permissions**: X-Ray write permissions added to all Lambda execution roles
✅ **X-Ray SDK**: Included in common-utils Lambda layer
✅ **Sampling Rules**: Cost-optimized sampling rules configured

### Environment Configuration

| Environment | X-Ray Enabled | Sampling Rate | Cost Optimization |
|-------------|---------------|---------------|-------------------|
| Development | ✅ Yes | 20% default | High sampling for critical endpoints |
| Staging | ✅ Yes | 50% default | Balanced sampling |
| Production | ✅ Yes | 20% default | Cost-optimized with 100% for critical paths |

## Architecture

### Trace Flow

```
User Request
    ↓
API Gateway (traced)
    ↓
Lambda Authorizer (traced)
    ↓
Lambda Function (traced)
    ├── DynamoDB Query (traced)
    ├── Bedrock API Call (traced)
    ├── External API Call (traced)
    └── SNS Publish (traced)
    ↓
Response
```

### Service Map

X-Ray automatically generates a service map showing:
- **Nodes**: Services (API Gateway, Lambda, DynamoDB, etc.)
- **Edges**: Request flow between services
- **Metrics**: Latency, error rate, throughput
- **Health**: Color-coded status (green/yellow/red)

## Sampling Rules

Sampling rules control which requests are traced to optimize costs while maintaining visibility.

### Rule Priority

Lower priority numbers are evaluated first. Rules are defined in `infrastructure/config/xray-sampling-rules.json`.

### Current Rules

1. **Priority 100**: Authentication endpoints - 100% sampling
   - Critical for security monitoring
   - Always trace login, registration, password reset

2. **Priority 200**: Booking endpoints - 100% sampling
   - Critical business transactions
   - Always trace booking creation, updates, cancellations

3. **Priority 300**: Payment endpoints - 100% sampling
   - Critical financial transactions
   - Always trace payment processing

4. **Priority 500**: Search endpoints - 50% sampling
   - High volume, medium priority
   - Sample half of search requests

5. **Priority 600**: Recommendations endpoints - 50% sampling
   - AI-powered features
   - Sample half of recommendation requests

6. **Priority 800**: Health check endpoints - 10% sampling
   - High volume, low priority
   - Minimal sampling for monitoring

7. **Priority 900**: Static content - 5% sampling
   - Very high volume, low priority
   - Minimal sampling

8. **Priority 10000**: Default rule - 20% sampling
   - Catch-all for other endpoints
   - Balanced sampling

### Reservoir Size

Each rule has a reservoir that guarantees a minimum number of traces per second:
- **Critical endpoints**: 10 traces/second minimum
- **Medium priority**: 5 traces/second minimum
- **Low priority**: 1 trace/second minimum

### Applying Sampling Rules

```bash
# Create sampling rules
aws xray create-sampling-rule \
  --cli-input-json file://infrastructure/config/xray-sampling-rules.json

# Update existing rules
aws xray update-sampling-rule \
  --cli-input-json file://infrastructure/config/xray-sampling-rules.json

# List current rules
aws xray get-sampling-rules

# Get sampling statistics
aws xray get-sampling-statistic-summaries
```

## Lambda Function Configuration

### Enabling X-Ray Tracing

X-Ray tracing is enabled at the Lambda function level in CDK:

```typescript
import * as lambda from 'aws-cdk-lib/aws-lambda';

const myFunction = new lambda.Function(this, 'MyFunction', {
  // ... other configuration
  tracing: lambda.Tracing.ACTIVE, // Enable X-Ray tracing
  layers: [commonUtilsLayer], // Include X-Ray SDK
});
```

### Using X-Ray in Lambda Code

#### Basic Usage

```javascript
const { withEnhancedXRay } = require('/opt/nodejs/index');

exports.handler = withEnhancedXRay(async (event, context, { tracer, logger }) => {
  // Your handler code here
  logger.info('Processing request');
  
  // Tracer is automatically configured
  tracer.addAnnotation('customKey', 'customValue');
  
  return {
    statusCode: 200,
    body: JSON.stringify({ message: 'Success' })
  };
});
```

#### Advanced Usage with Custom Subsegments

```javascript
const { XRayTracer, Logger } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  const logger = new Logger(context);
  
  // Add user context
  const userId = event.requestContext?.authorizer?.claims?.sub;
  if (userId) {
    tracer.addUserContext(userId);
  }
  
  // Capture database operation
  const user = await tracer.captureDatabaseOperation(
    'Users',
    'query',
    async () => {
      return await dynamodb.query({
        TableName: 'Users',
        KeyConditionExpression: 'userId = :userId',
        ExpressionAttributeValues: { ':userId': userId }
      }).promise();
    }
  );
  
  // Capture external API call
  const recommendations = await tracer.captureHTTPCall(
    'https://api.example.com/recommendations',
    async () => {
      return await axios.get('https://api.example.com/recommendations');
    }
  );
  
  // Capture AI model invocation
  const response = await tracer.captureAIInvocation(
    'anthropic.claude-v2',
    async () => {
      return await bedrock.invokeModel({
        modelId: 'anthropic.claude-v2',
        body: JSON.stringify({ prompt: 'Generate recommendations' })
      }).promise();
    }
  );
  
  return {
    statusCode: 200,
    body: JSON.stringify({ recommendations })
  };
};
```

#### Custom Annotations and Metadata

```javascript
const { XRayTracer } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  
  // Annotations (indexed, searchable in X-Ray console)
  tracer.addAnnotation('userId', userId);
  tracer.addAnnotation('bookingType', 'hotel');
  tracer.addAnnotation('region', 'us-east-1');
  
  // Metadata (not indexed, for additional context)
  tracer.addMetadata('booking', 'details', {
    destination: 'Paris',
    checkIn: '2024-06-01',
    checkOut: '2024-06-07',
    guests: 2
  });
  
  tracer.addMetadata('request', 'headers', event.headers);
  
  // ... rest of handler
};
```

#### Error Handling

```javascript
const { XRayTracer } = require('/opt/nodejs/index');

exports.handler = async (event, context) => {
  const tracer = new XRayTracer();
  
  try {
    // Your code here
    const result = await processBooking(event);
    return { statusCode: 200, body: JSON.stringify(result) };
  } catch (error) {
    // Add error to trace
    tracer.addError(error);
    
    // Mark as fault (5xx) or error (4xx)
    if (error.statusCode >= 500) {
      tracer.markFault();
    } else {
      tracer.markError();
    }
    
    throw error;
  }
};
```

## X-Ray SDK in Lambda Layers

### Common Utils Layer

The X-Ray SDK is included in the `common-utils` Lambda layer:

**Location**: `lambda/layers/common-utils/nodejs/`

**Dependencies**:
```json
{
  "dependencies": {
    "aws-xray-sdk-core": "^3.5.3",
    "uuid": "^9.0.1"
  }
}
```

### Available Utilities

| Utility | Description |
|---------|-------------|
| `withXRay(handler)` | Basic X-Ray wrapper |
| `withEnhancedXRay(handler, options)` | Enhanced wrapper with error handling |
| `XRayTracer` | Class for custom tracing |
| `AWSXRay` | Direct access to X-Ray SDK |

### Updating the Layer

```bash
cd lambda/layers/common-utils/nodejs
npm install
cd ../../../..

# Redeploy infrastructure
cd infrastructure
npm run deploy
```

## Viewing Traces

### AWS Console

1. Navigate to **AWS X-Ray** → **Service Map**
2. View the visual representation of your application
3. Click on any service to see:
   - Average latency
   - Request count
   - Error rate
   - Traces

4. Navigate to **Traces** to see individual requests
5. Filter traces by:
   - Annotations (e.g., `userId = "123"`)
   - Response time
   - Error status
   - Time range

### AWS CLI

```bash
# Get service graph
aws xray get-service-graph \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s)

# Get trace summaries
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'annotation.userId = "123"'

# Get specific trace
aws xray batch-get-traces --trace-ids <trace-id>

# Get sampling statistics
aws xray get-sampling-statistic-summaries
```

### CloudWatch Insights Integration

X-Ray trace IDs are automatically included in CloudWatch Logs:

```sql
fields @timestamp, @message, @xrayTraceId
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

## Analyzing Traces

### Key Metrics

1. **Duration**: Total request time
2. **Response Time**: Time to first byte
3. **Segments**: Individual service calls
4. **Subsegments**: Operations within a service
5. **Annotations**: Custom indexed metadata
6. **Metadata**: Additional context

### Common Analysis Patterns

#### 1. Identify Slow Requests

Filter traces by duration > 2 seconds:
```
duration > 2
```

#### 2. Find Errors by User

Filter by user annotation:
```
annotation.userId = "user-123" AND error = true
```

#### 3. Analyze Cold Starts

Look for initialization segments in Lambda traces:
```
annotation.functionName = "AuthHandler" AND duration > 1000
```

#### 4. Track Specific Booking

Filter by booking ID:
```
annotation.bookingId = "booking-456"
```

#### 5. Monitor External API Performance

Filter by subsegment name:
```
subsegment.name = "HTTP https://api.example.com"
```

## Service Map Analysis

### Understanding the Service Map

**Nodes**:
- **Circle**: AWS service (Lambda, DynamoDB, etc.)
- **Size**: Proportional to request volume
- **Color**: Health status
  - Green: Healthy (< 5% errors)
  - Yellow: Warning (5-20% errors)
  - Red: Critical (> 20% errors)

**Edges**:
- **Thickness**: Request volume
- **Color**: Health status
- **Label**: Average latency

### Key Insights

1. **Bottlenecks**: Identify services with high latency
2. **Error Sources**: Find services with high error rates
3. **Dependencies**: Understand service relationships
4. **Traffic Patterns**: Analyze request flow

## Cost Optimization

### X-Ray Pricing

- **First 100,000 traces/month**: Free
- **Additional traces**: $5.00 per 1 million traces
- **Trace retrieval**: $0.50 per 1 million traces retrieved
- **Trace storage**: First 30 days free, then $1.00 per million traces per month

### Cost Optimization Strategies

1. **Sampling Rules**: Use priority-based sampling
   - 100% for critical endpoints (auth, booking, payment)
   - 50% for medium priority (search, recommendations)
   - 10-20% for low priority (health checks, static content)

2. **Reservoir Size**: Guarantee minimum traces without over-sampling
   - Critical: 10 traces/second
   - Medium: 5 traces/second
   - Low: 1 trace/second

3. **Trace Retention**: Archive old traces
   - Keep recent traces (30 days) in X-Ray
   - Export older traces to S3 for long-term storage

4. **Environment-Specific Sampling**:
   - Development: Higher sampling for debugging
   - Staging: Balanced sampling
   - Production: Cost-optimized sampling

### Estimated Monthly Costs

| Environment | Requests/Month | Traces/Month | Estimated Cost |
|-------------|----------------|--------------|----------------|
| Development | 1M | 200K | Free |
| Staging | 5M | 1M | Free |
| Production | 50M | 10M | $45 |

## Troubleshooting

### Traces Not Appearing

**Possible Causes**:
1. X-Ray tracing not enabled on Lambda function
2. IAM permissions missing
3. X-Ray SDK not included in Lambda layer
4. Sampling rules filtering out traces

**Solutions**:
```bash
# Check Lambda configuration
aws lambda get-function-configuration \
  --function-name MyFunction \
  --query 'TracingConfig'

# Verify IAM permissions
aws iam get-role-policy \
  --role-name MyLambdaRole \
  --policy-name XRayPolicy

# Check sampling rules
aws xray get-sampling-rules
```

### Missing Subsegments

**Possible Causes**:
1. Subsegment not properly closed
2. Error in subsegment code
3. Timeout before subsegment completion

**Solutions**:
- Always close subsegments in try/finally blocks
- Use `captureAsync` helper for automatic closure
- Increase Lambda timeout if needed

### High Costs

**Solutions**:
1. Review sampling rules
2. Reduce sampling rate for high-volume endpoints
3. Increase priority for critical endpoints only
4. Archive old traces to S3

## Best Practices

### 1. Use Annotations Wisely

**Do**:
- Add searchable values (userId, bookingId, region)
- Keep annotation values simple (strings, numbers, booleans)
- Use consistent naming conventions

**Don't**:
- Add high-cardinality values (timestamps, UUIDs)
- Store large objects as annotations
- Use annotations for non-searchable data

### 2. Leverage Metadata

**Do**:
- Store detailed context (request/response bodies)
- Add debugging information
- Include configuration details

**Don't**:
- Store sensitive data (passwords, tokens)
- Add PII without proper controls
- Store extremely large objects (> 1MB)

### 3. Organize Subsegments

**Do**:
- Create subsegments for distinct operations
- Use descriptive names
- Close subsegments properly

**Don't**:
- Create too many subsegments (> 20 per trace)
- Nest subsegments too deeply (> 5 levels)
- Leave subsegments open

### 4. Error Handling

**Do**:
- Always add errors to traces
- Mark faults vs errors appropriately
- Include error context in metadata

**Don't**:
- Swallow errors without tracing
- Mark all errors as faults
- Expose sensitive error details

### 5. Performance

**Do**:
- Use async operations
- Batch subsegment creation
- Minimize overhead

**Don't**:
- Create subsegments for trivial operations
- Add excessive annotations/metadata
- Block on X-Ray operations

## Integration with Other Services

### CloudWatch Logs

X-Ray trace IDs are automatically added to CloudWatch Logs:
- Correlate logs with traces
- Jump from logs to traces
- Analyze errors in context

### CloudWatch Alarms

Create alarms based on X-Ray metrics:
```typescript
new cloudwatch.Alarm(this, 'HighLatencyAlarm', {
  metric: new cloudwatch.Metric({
    namespace: 'AWS/Lambda',
    metricName: 'Duration',
    statistic: 'p99',
  }),
  threshold: 2000,
  evaluationPeriods: 2,
});
```

### CloudWatch Dashboards

Add X-Ray widgets to dashboards:
- Service map widget
- Trace analytics widget
- Latency distribution

## Next Steps

1. ✅ X-Ray tracing configured for Lambda functions
2. ✅ X-Ray SDK added to Lambda layers
3. ✅ Sampling rules configured
4. ✅ Helper utilities created
5. ⏭️ Create CloudWatch alarms (Task 18.3)
6. ⏭️ Set up log aggregation (Task 18.4)
7. ⏭️ Configure SNS alerts (Task 18.5)

## References

- [AWS X-Ray Developer Guide](https://docs.aws.amazon.com/xray/latest/devguide/)
- [X-Ray SDK for Node.js](https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-nodejs.html)
- [X-Ray Sampling Rules](https://docs.aws.amazon.com/xray/latest/devguide/xray-console-sampling.html)
- [X-Ray Pricing](https://aws.amazon.com/xray/pricing/)
- [X-Ray Best Practices](https://docs.aws.amazon.com/xray/latest/devguide/xray-best-practices.html)
