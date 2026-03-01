# CloudWatch Logs Insights Query Reference

## Quick Reference Guide

This document provides a quick reference for all saved CloudWatch Logs Insights queries in the Travel AI application.

## Query Categories

- [Error Analysis](#error-analysis)
- [Performance Analysis](#performance-analysis)
- [User Activity](#user-activity)
- [API Monitoring](#api-monitoring)
- [Business Metrics](#business-metrics)
- [Infrastructure Monitoring](#infrastructure-monitoring)
- [Cost Optimization](#cost-optimization)
- [Security](#security)
- [Debugging](#debugging)

---

## Error Analysis

### 1. Error Analysis - All Lambda Functions
**Purpose**: Find all errors across Lambda functions with context

**When to Use**: 
- When investigating production errors
- During incident response
- For daily error review

**Query**:
```
fields @timestamp, @message, @logStream
| filter @message like /ERROR|Error|error/
| sort @timestamp desc
| limit 100
```

**Log Groups**: Lambda, API, Application

**Expected Results**: List of error messages with timestamps and source

---

### 2. Top Error Messages
**Purpose**: Identify most common error messages for prioritization

**When to Use**:
- Weekly error review
- Prioritizing bug fixes
- Identifying systemic issues

**Query**:
```
fields @timestamp, @message
| filter @message like /ERROR|Error|error/
| parse @message /(?<errorType>\w+Error|\w+Exception):\s*(?<errorMsg>.*)/
| stats count() as occurrences by errorType, errorMsg
| sort occurrences desc
| limit 20
```

**Log Groups**: Lambda, API, Application

**Expected Results**: Ranked list of error types and messages

---

## Performance Analysis

### 3. Performance Analysis - Slow Requests
**Purpose**: Identify slow API requests (>2 seconds)

**When to Use**:
- When latency alarms trigger
- Performance optimization
- Capacity planning

**Query**:
```
fields @timestamp, @message, @requestId, @duration
| filter @type = "REPORT"
| filter @duration > 2000
| sort @duration desc
| limit 50
```

**Log Groups**: Lambda

**Expected Results**: List of slow Lambda executions

**Action Items**:
- Increase Lambda memory
- Optimize code
- Add caching
- Check external API calls

---

### 4. Lambda Cold Starts
**Purpose**: Track cold start frequency and impact

**When to Use**:
- Performance optimization
- Provisioned concurrency planning
- Cost optimization

**Query**:
```
fields @timestamp, @requestId, @initDuration, @duration, @logStream
| filter @type = "REPORT"
| filter ispresent(@initDuration)
| stats count() as coldStarts, avg(@initDuration) as avgInitDuration, avg(@duration) as avgDuration by @logStream
| sort coldStarts desc
```

**Log Groups**: Lambda

**Expected Results**: Cold start statistics by function

**Thresholds**:
- Good: <5% cold starts
- Warning: 5-10% cold starts
- Critical: >10% cold starts

---

### 5. Memory Usage Analysis
**Purpose**: Analyze Lambda memory usage patterns

**When to Use**:
- Right-sizing Lambda functions
- Cost optimization
- Performance tuning

**Query**:
```
fields @timestamp, @requestId, @memorySize, @maxMemoryUsed, @logStream
| filter @type = "REPORT"
| stats avg(@maxMemoryUsed) as avgMemoryUsed, max(@maxMemoryUsed) as maxMemoryUsed, avg(@memorySize) as allocatedMemory by @logStream
| sort avgMemoryUsed desc
```

**Log Groups**: Lambda

**Expected Results**: Memory usage statistics by function

**Optimization**:
- If avgMemoryUsed < 50% of allocated: Reduce memory
- If avgMemoryUsed > 80% of allocated: Increase memory

---

## User Activity

### 6. User Activity Tracking
**Purpose**: Track user authentication and activity patterns

**When to Use**:
- User behavior analysis
- Security monitoring
- Feature usage tracking

**Query**:
```
fields @timestamp, userId, action, @message
| filter action in ["login", "register", "logout", "password_reset"]
| stats count() by action, bin(5m)
| sort @timestamp desc
```

**Log Groups**: Auth, Application

**Expected Results**: Time series of user actions

---

### 7. User Journey - Booking Funnel
**Purpose**: Track users through booking flow

**When to Use**:
- Conversion optimization
- User experience analysis
- Debugging booking issues

**Query**:
```
fields @timestamp, userId, step, @message
| filter @message like /search|trip-details|booking|payment|confirmation/
| sort @timestamp asc
| limit 1000
```

**Log Groups**: Application

**Expected Results**: Sequential user actions through funnel

**Funnel Steps**:
1. Search
2. Trip Details View
3. Booking Initiation
4. Payment
5. Confirmation

---

## API Monitoring

### 8. API Endpoint Usage Patterns
**Purpose**: Analyze API endpoint usage and response times

**When to Use**:
- Capacity planning
- Performance optimization
- API design decisions

**Query**:
```
fields @timestamp, method, path, statusCode, duration
| filter ispresent(path)
| stats count() as requestCount, avg(duration) as avgDuration, max(duration) as maxDuration by path, method
| sort requestCount desc
```

**Log Groups**: API

**Expected Results**: Endpoint statistics sorted by usage

---

### 9. Authentication Failures
**Purpose**: Track failed authentication attempts for security monitoring

**When to Use**:
- Security incident response
- Brute force detection
- Account security

**Query**:
```
fields @timestamp, userId, email, ipAddress, @message
| filter @message like /authentication failed|invalid credentials|unauthorized/
| stats count() as failureCount by email, ipAddress
| sort failureCount desc
| limit 100
```

**Log Groups**: Auth

**Expected Results**: Failed login attempts by user and IP

**Alert Thresholds**:
- 5+ failures from same IP: Potential brute force
- 10+ failures for same user: Account compromise attempt

---

## Business Metrics

### 10. Booking Flow Analysis
**Purpose**: Analyze booking creation, success, and failure rates

**When to Use**:
- Business metrics reporting
- Conversion tracking
- Issue identification

**Query**:
```
fields @timestamp, bookingId, userId, status, @message
| filter @message like /booking/
| stats count() as total, 
        sum(status = "confirmed") as confirmed,
        sum(status = "failed") as failed,
        sum(status = "pending") as pending
        by bin(1h)
| sort @timestamp desc
```

**Log Groups**: Application, Lambda

**Expected Results**: Hourly booking statistics

**KPIs**:
- Conversion rate: confirmed / total
- Failure rate: failed / total
- Pending rate: pending / total

---

### 11. Search Query Analysis
**Purpose**: Analyze search queries and performance

**When to Use**:
- Search optimization
- Content strategy
- User intent analysis

**Query**:
```
fields @timestamp, query, resultCount, duration, userId
| filter @message like /search/
| stats count() as searchCount, avg(duration) as avgDuration, avg(resultCount) as avgResults by query
| sort searchCount desc
| limit 50
```

**Log Groups**: Application

**Expected Results**: Popular search queries with performance metrics

---

### 12. Notification Delivery Status
**Purpose**: Track notification delivery success and failures

**When to Use**:
- Notification system monitoring
- Delivery rate optimization
- User communication audit

**Query**:
```
fields @timestamp, notificationType, userId, status, channel, @message
| filter @message like /notification|email|sms/
| stats count() as total,
        sum(status = "delivered") as delivered,
        sum(status = "failed") as failed
        by notificationType, channel, bin(1h)
| sort @timestamp desc
```

**Log Groups**: Lambda, Application

**Expected Results**: Notification delivery statistics

**Target Metrics**:
- Email delivery rate: >95%
- SMS delivery rate: >98%

---

## Infrastructure Monitoring

### 13. DynamoDB Throttling Events
**Purpose**: Identify DynamoDB throttling in application logs

**When to Use**:
- Database performance issues
- Capacity planning
- Error investigation

**Query**:
```
fields @timestamp, tableName, operation, @message
| filter @message like /ProvisionedThroughputExceededException|throttl/
| stats count() as throttleCount by tableName, operation
| sort throttleCount desc
```

**Log Groups**: Lambda, Application

**Expected Results**: Throttling events by table and operation

**Action Items**:
- Enable auto-scaling
- Increase provisioned capacity
- Optimize queries
- Implement caching

---

### 14. External API Failures
**Purpose**: Track failures when calling external APIs

**When to Use**:
- Third-party integration monitoring
- Booking failure investigation
- SLA tracking

**Query**:
```
fields @timestamp, apiName, endpoint, statusCode, errorMessage
| filter @message like /external api|third-party|booking api|payment api/
| filter statusCode >= 400 or ispresent(errorMessage)
| stats count() as failureCount by apiName, statusCode
| sort failureCount desc
```

**Log Groups**: Lambda, Application

**Expected Results**: External API failure statistics

---

### 15. Error Rate by Service
**Purpose**: Calculate error rates across different services

**When to Use**:
- Service health monitoring
- SLA tracking
- Incident detection

**Query**:
```
fields @timestamp, @logStream, @message
| stats count() as total, 
        sum(@message like /ERROR|Error|error/) as errors
        by @logStream
| fields @logStream, total, errors, (errors / total * 100) as errorRate
| sort errorRate desc
```

**Log Groups**: Lambda, API, Application

**Expected Results**: Error rate percentage by service

**SLA Targets**:
- Critical services: <0.1% error rate
- Standard services: <1% error rate

---

## Cost Optimization

### 16. Cost Analysis - Bedrock Usage
**Purpose**: Track Bedrock API usage for cost monitoring

**When to Use**:
- Monthly cost review
- Budget planning
- Usage optimization

**Query**:
```
fields @timestamp, modelId, inputTokens, outputTokens, @message
| filter @message like /bedrock/
| stats sum(inputTokens) as totalInputTokens, sum(outputTokens) as totalOutputTokens, count() as apiCalls by modelId, bin(1h)
| sort @timestamp desc
```

**Log Groups**: Lambda, Application

**Expected Results**: Bedrock usage statistics by model

**Cost Calculation**:
- Claude 3 Sonnet: $0.003/1K input tokens, $0.015/1K output tokens
- Claude 3 Haiku: $0.00025/1K input tokens, $0.00125/1K output tokens

---

### 17. Cache Hit Rate Analysis
**Purpose**: Analyze cache performance for search and recommendations

**When to Use**:
- Cache optimization
- Performance tuning
- Cost reduction

**Query**:
```
fields @timestamp, cacheKey, cacheHit, @message
| filter @message like /cache/
| stats count() as total,
        sum(cacheHit = true) as hits,
        sum(cacheHit = false) as misses
        by bin(5m)
| fields @timestamp, total, hits, misses, (hits / total * 100) as hitRate
| sort @timestamp desc
```

**Log Groups**: Lambda, Application

**Expected Results**: Cache hit rate over time

**Target Metrics**:
- Search cache: >70% hit rate
- Recommendation cache: >60% hit rate

---

### 18. Recommendation Engine Performance
**Purpose**: Analyze AI recommendation generation performance

**When to Use**:
- Performance optimization
- Cost analysis
- User experience improvement

**Query**:
```
fields @timestamp, userId, duration, modelUsed, tokenCount, @message
| filter @message like /recommendation|bedrock/
| stats count() as requestCount, avg(duration) as avgDuration, avg(tokenCount) as avgTokens by modelUsed
| sort requestCount desc
```

**Log Groups**: Lambda, Application

**Expected Results**: Recommendation generation statistics

---

## Security

### 19. Security Events
**Purpose**: Monitor security-related events and potential threats

**When to Use**:
- Security incident response
- Threat detection
- Compliance auditing

**Query**:
```
fields @timestamp, eventType, userId, ipAddress, userAgent, @message
| filter @message like /unauthorized|forbidden|suspicious|rate limit|blocked/
| stats count() as eventCount by eventType, ipAddress
| sort eventCount desc
| limit 100
```

**Log Groups**: Auth, API, Application

**Expected Results**: Security events by type and source

**Alert Thresholds**:
- 10+ unauthorized attempts: Investigate
- 50+ rate limit hits: Potential attack
- 100+ blocked requests: Active attack

---

## Debugging

### 20. Request Correlation Tracking
**Purpose**: Track requests across services using correlation ID

**When to Use**:
- Debugging specific user issues
- Tracing request flow
- Performance investigation

**Query**:
```
fields @timestamp, @message, correlationId, service, @logStream
| filter correlationId = "<REPLACE_WITH_CORRELATION_ID>"
| sort @timestamp asc
```

**Log Groups**: Lambda, API, Auth, Application

**Expected Results**: Complete request trace across all services

**Usage**:
1. Get correlation ID from error message or user report
2. Replace placeholder in query
3. Run query to see full request flow
4. Identify where request failed or slowed down

---

## Query Best Practices

### 1. Time Range Selection
- **Recent issues**: Last 1 hour
- **Daily review**: Last 24 hours
- **Weekly review**: Last 7 days
- **Monthly analysis**: Last 30 days

### 2. Performance Optimization
- Always filter by log group
- Use specific time ranges
- Apply filters before aggregations
- Limit result sets appropriately

### 3. Cost Management
- Avoid scanning large time ranges unnecessarily
- Use metric filters for repeated queries
- Cache query results when possible
- Schedule automated queries during off-peak hours

### 4. Query Modification
- Start with saved query
- Modify filters for specific investigation
- Save custom queries for reuse
- Document query purpose

## Common Query Patterns

### Filter by User
```
| filter userId = "user-123"
```

### Filter by Time Range
```
| filter @timestamp >= "2024-01-15T10:00:00" and @timestamp <= "2024-01-15T11:00:00"
```

### Filter by Status Code
```
| filter statusCode >= 400
```

### Calculate Percentage
```
| fields total, success, (success / total * 100) as successRate
```

### Group by Time Bucket
```
| stats count() by bin(5m)
```

### Multiple Aggregations
```
| stats count() as total, avg(duration) as avgDuration, max(duration) as maxDuration by endpoint
```

## Exporting Results

### CSV Export
1. Run query
2. Click "Export results"
3. Select "CSV"
4. Download file

### JSON Export
1. Run query
2. Click "Export results"
3. Select "JSON"
4. Download file

### Programmatic Access
```bash
aws logs start-query \
  --log-group-name "/aws/travel-ai/lambda/prod" \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, @message | filter @message like /ERROR/'
```

## Creating Alerts from Queries

1. Run query in Logs Insights
2. Click "Create alarm"
3. Configure:
   - Metric name
   - Threshold value
   - Evaluation periods
   - SNS topic
4. Create alarm

## Support

For query assistance:
- Check this reference guide
- Review `log-analysis-procedures.md`
- Contact DevOps team
- AWS Logs Insights documentation

## Updates

This reference is updated when:
- New queries are added
- Query patterns change
- Best practices evolve
- User feedback received

Last Updated: 2024-01-15
