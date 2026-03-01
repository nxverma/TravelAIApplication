# API Gateway Logging and Tracing Guide

## Overview

This guide covers the comprehensive logging and tracing configuration for the Travel AI Application API Gateway. The implementation provides detailed observability for debugging, monitoring, and performance optimization.

## Logging Configuration

### CloudWatch Log Groups

**Log Group**: `/aws/apigateway/travel-ai-{stage}`

**Retention Policies**:
- Development: 7 days
- Staging: 14 days
- Production: 30 days

### Log Types

#### 1. Access Logs

Access logs capture detailed information about every API request and response.

**Format**: JSON with enhanced fields

**Fields Captured**:
```json
{
  "requestId": "unique-request-id",
  "ip": "client-ip-address",
  "caller": "iam-caller-identity",
  "user": "cognito-user-id",
  "requestTime": "09/Jan/2024:12:34:56 +0000",
  "requestTimeEpoch": 1704800096000,
  "httpMethod": "POST",
  "resourcePath": "/auth/login",
  "path": "/dev/auth/login",
  "status": 200,
  "protocol": "HTTP/1.1",
  "responseLength": 1234,
  "responseLatency": 145,
  "integrationLatency": 120,
  "integrationStatus": 200,
  "errorMessage": null,
  "errorMessageString": null,
  "authorizerError": null,
  "userAgent": "Mozilla/5.0..."
}
```

**Key Metrics**:
- **responseLatency**: Total API Gateway processing time (ms)
- **integrationLatency**: Backend Lambda execution time (ms)
- **integrationStatus**: HTTP status from Lambda
- **errorMessage**: Detailed error information

#### 2. Execution Logs

Execution logs provide detailed information about API Gateway's internal processing.

**Log Level**: INFO

**What's Logged**:
- Request/response headers
- Request/response bodies (when dataTraceEnabled is true)
- Integration request/response
- Authorization decisions
- Transformation errors

**Example Log Entry**:
```
[INFO] Method request body before transformations: {"email":"user@example.com","password":"***"}
[INFO] Endpoint request URI: https://lambda.us-east-1.amazonaws.com/2015-03-31/functions/arn:aws:lambda:...
[INFO] Endpoint response headers: {x-amzn-RequestId=abc-123, Content-Type=application/json}
[INFO] Method response body after transformations: {"accessToken":"eyJ...","expiresIn":3600}
```

### Viewing Logs

#### AWS Console

1. Navigate to CloudWatch → Log Groups
2. Select `/aws/apigateway/travel-ai-{stage}`
3. Choose a log stream
4. Use CloudWatch Insights for advanced queries

#### AWS CLI

```bash
# Tail logs in real-time
aws logs tail /aws/apigateway/travel-ai-dev --follow

# Get recent logs
aws logs tail /aws/apigateway/travel-ai-dev --since 1h

# Filter logs by pattern
aws logs filter-log-events \
  --log-group-name /aws/apigateway/travel-ai-dev \
  --filter-pattern "{ $.status = 500 }"
```

#### CloudWatch Insights Queries

**Find slow requests**:
```sql
fields @timestamp, requestId, httpMethod, resourcePath, responseLatency
| filter responseLatency > 1000
| sort responseLatency desc
| limit 20
```

**Error rate by endpoint**:
```sql
fields resourcePath, status
| filter status >= 400
| stats count() by resourcePath, status
| sort count() desc
```

**Average latency by endpoint**:
```sql
fields resourcePath, responseLatency, integrationLatency
| stats avg(responseLatency) as avgTotal, avg(integrationLatency) as avgBackend by resourcePath
| sort avgTotal desc
```

**Authorization failures**:
```sql
fields @timestamp, requestId, authorizerError, ip
| filter authorizerError != ""
| sort @timestamp desc
```

## X-Ray Tracing

### Configuration

**Enabled Environments**:
- Staging: ✅ Enabled
- Production: ✅ Enabled
- Development: ❌ Disabled (cost optimization)

### What X-Ray Tracks

1. **API Gateway**: Request/response timing
2. **Lambda Functions**: Execution duration, cold starts
3. **DynamoDB**: Query/scan operations
4. **External APIs**: HTTP calls to third-party services
5. **Service Dependencies**: Complete request flow

### Trace Structure

```
API Gateway (travel-ai-api-prod)
├── Cognito Authorizer (validation)
├── Lambda: AuthHandler
│   ├── DynamoDB: Users table query
│   └── Cognito: User authentication
└── Response
```

### Viewing Traces

#### AWS Console

1. Navigate to AWS X-Ray → Service Map
2. View visual representation of service dependencies
3. Click on a service to see traces
4. Analyze latency distribution and errors

#### AWS CLI

```bash
# Get service graph
aws xray get-service-graph \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s)

# Get trace summaries
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --filter-expression 'service("travel-ai-api-prod")'

# Get specific trace
aws xray batch-get-traces --trace-ids <trace-id>
```

### Trace Analysis

**Key Metrics**:
- **Duration**: Total request time
- **Segments**: Individual service calls
- **Subsegments**: Operations within a service
- **Annotations**: Custom metadata
- **Metadata**: Additional context

**Common Patterns**:

1. **Cold Start Detection**:
   - Look for initialization segments in Lambda traces
   - Duration > 1 second indicates cold start

2. **Bottleneck Identification**:
   - Compare segment durations
   - Identify slowest service in chain

3. **Error Propagation**:
   - Trace errors through service chain
   - Identify root cause service

### Adding Custom Traces

For Lambda functions, add custom X-Ray segments:

```javascript
const AWSXRay = require('aws-xray-sdk-core');
const AWS = AWSXRay.captureAWS(require('aws-sdk'));

exports.handler = async (event) => {
  // Custom subsegment
  const segment = AWSXRay.getSegment();
  const subsegment = segment.addNewSubsegment('CustomOperation');
  
  try {
    // Your code here
    subsegment.addAnnotation('userId', userId);
    subsegment.addMetadata('requestDetails', details);
    
    subsegment.close();
  } catch (error) {
    subsegment.addError(error);
    subsegment.close();
    throw error;
  }
};
```

## Throttling

### Configuration

**Development/Staging**:
- Burst Limit: 2,000 requests
- Rate Limit: 5,000 requests/second

**Production**:
- Burst Limit: 5,000 requests
- Rate Limit: 10,000 requests/second

### How Throttling Works

1. **Token Bucket Algorithm**: Tokens replenish at rate limit
2. **Burst Handling**: Burst limit allows temporary spikes
3. **429 Response**: Exceeded limits return "Too Many Requests"
4. **Per-Stage**: Throttling applies to entire API stage

### Monitoring Throttling

**CloudWatch Metrics**:
- `Count`: Total requests
- `4XXError`: Client errors (includes 429)
- `Latency`: Request latency

**Query for throttled requests**:
```sql
fields @timestamp, requestId, status, httpMethod, resourcePath
| filter status = 429
| stats count() by bin(5m)
```

### Custom Throttling

Override stage defaults for specific methods:

```typescript
resource.addMethod('POST', integration, {
  throttling: {
    burstLimit: 100,
    rateLimit: 50,
  },
});
```

## Monitoring Best Practices

### 1. Set Up Alarms

Create CloudWatch alarms for:
- Error rate > 5%
- P99 latency > 2 seconds
- Throttled requests > 100/minute
- Integration failures > 10/minute

### 2. Regular Log Analysis

- Review error logs daily
- Analyze slow requests weekly
- Check authorization failures
- Monitor throttling patterns

### 3. X-Ray Analysis

- Review service map weekly
- Identify performance trends
- Analyze error traces
- Optimize slow services

### 4. Cost Optimization

- Adjust log retention based on compliance needs
- Disable X-Ray in development
- Use log sampling for high-volume endpoints
- Archive old logs to S3

## Troubleshooting

### High Latency

1. Check X-Ray traces for bottlenecks
2. Review integrationLatency vs responseLatency
3. Identify slow Lambda functions
4. Check DynamoDB performance
5. Review external API calls

### Authorization Errors

1. Query logs for authorizerError field
2. Verify JWT token format
3. Check token expiration
4. Confirm Cognito User Pool configuration
5. Review authorizer cache settings

### Throttling Issues

1. Check CloudWatch metrics for 429 errors
2. Review request patterns
3. Identify high-volume clients
4. Consider increasing limits
5. Implement client-side retry logic

### Missing Logs

1. Verify CloudWatch role is attached
2. Check log group exists
3. Confirm stage deployment
4. Review IAM permissions
5. Check log retention settings

## Security Considerations

### Log Data Protection

- **PII Redaction**: Avoid logging sensitive data
- **Token Masking**: Mask JWT tokens in logs
- **Encryption**: Logs encrypted at rest
- **Access Control**: Restrict log access via IAM

### Compliance

- **Retention**: Meet regulatory requirements
- **Audit Trail**: Maintain complete request history
- **Data Residency**: Logs stored in same region
- **Access Logging**: Track who accesses logs

## Cost Optimization

### Log Storage Costs

**Pricing** (approximate):
- Storage: $0.03 per GB/month
- Ingestion: $0.50 per GB
- Insights queries: $0.005 per GB scanned

**Optimization Strategies**:
1. Adjust retention periods
2. Use log sampling for high-volume endpoints
3. Archive to S3 for long-term storage
4. Filter unnecessary log fields

### X-Ray Costs

**Pricing** (approximate):
- First 100,000 traces/month: Free
- Additional traces: $5.00 per 1 million traces
- Trace retrieval: $0.50 per 1 million traces

**Optimization Strategies**:
1. Disable in development
2. Use sampling rules
3. Focus on critical endpoints
4. Archive old traces

## Next Steps

1. ✅ Logging and tracing configured
2. Set up CloudWatch alarms (Task 18.3)
3. Create monitoring dashboards (Task 18.1)
4. Configure SNS alerts (Task 18.5)
5. Implement log aggregation (Task 18.4)

## References

- [API Gateway Logging](https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-logging.html)
- [AWS X-Ray Documentation](https://docs.aws.amazon.com/xray/latest/devguide/aws-xray.html)
- [CloudWatch Logs Insights](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html)
- [API Gateway Throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)
