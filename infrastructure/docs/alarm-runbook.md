# CloudWatch Alarms Runbook

## Overview

This runbook provides response procedures for CloudWatch alarms in the Travel AI application. Each alarm is designed to detect specific issues before they impact users.

## Alarm Categories

### 1. API Gateway Alarms
### 2. Lambda Function Alarms
### 3. DynamoDB Alarms
### 4. Application-Specific Alarms
### 5. X-Ray Tracing Alarms
### 6. Composite Alarms

---

## API Gateway Alarms

### API 4XX Error Rate Alarm

**Alarm Name**: `travel-ai-api-4xx-errors-{stage}`

**What it monitors**: High rate of client errors (400-499 status codes)

**Thresholds**:
- Dev: 50 errors in 5 minutes
- Staging: 100 errors in 5 minutes
- Production: 200 errors in 5 minutes

**Possible Causes**:
- Invalid request payloads from clients
- Authentication/authorization failures
- Missing required parameters
- Rate limiting triggered

**Response Steps**:
1. Check CloudWatch Logs Insights for error patterns:
   ```
   fields @timestamp, @message, statusCode, path
   | filter statusCode >= 400 and statusCode < 500
   | stats count() by statusCode, path
   | sort count desc
   ```

2. Identify the most common error codes and endpoints
3. Review recent deployments or configuration changes
4. Check if a specific client or user is causing the errors
5. If authentication errors, verify Cognito configuration
6. If rate limiting, consider adjusting throttling settings

**Escalation**: If errors persist for > 30 minutes, escalate to backend team

---

### API 5XX Error Rate Alarm

**Alarm Name**: `travel-ai-api-5xx-errors-{stage}`

**What it monitors**: High rate of server errors (500-599 status codes) - **CRITICAL**

**Thresholds**:
- Dev: 10 errors in 5 minutes
- Staging: 20 errors in 5 minutes
- Production: 50 errors in 5 minutes

**Possible Causes**:
- Lambda function errors or timeouts
- DynamoDB throttling or unavailability
- External API failures (booking providers)
- Configuration errors

**Response Steps**:
1. **IMMEDIATE**: Check system health dashboard
2. Query CloudWatch Logs for 5XX errors:
   ```
   fields @timestamp, @message, statusCode, path, integrationLatency
   | filter statusCode >= 500
   | sort @timestamp desc
   | limit 50
   ```

3. Check Lambda error metrics and logs
4. Verify DynamoDB table status and throttling metrics
5. Check X-Ray traces for failed requests
6. Review recent deployments - consider rollback if recent change
7. Check external API status (booking providers)

**Escalation**: **IMMEDIATE** escalation to on-call engineer for production

---

### API High Latency Alarm

**Alarm Name**: `travel-ai-api-high-latency-{stage}`

**What it monitors**: API p95 latency exceeding SLA thresholds

**Thresholds**:
- Dev: 3000ms
- Staging: 2500ms
- Production: 2000ms

**Possible Causes**:
- Slow Lambda function execution
- DynamoDB query performance issues
- External API slowness
- Cold start issues
- Network latency

**Response Steps**:
1. Check API & Lambda dashboard for latency breakdown
2. Query slow requests:
   ```
   fields @timestamp, path, latency, integrationLatency
   | filter latency > 2000
   | sort latency desc
   | limit 20
   ```

3. Identify slow endpoints
4. Check X-Ray traces for bottlenecks
5. Review Lambda duration metrics
6. Check DynamoDB latency metrics
7. Consider enabling provisioned concurrency for critical functions
8. Review and optimize slow queries

**Escalation**: If latency > 5 seconds for > 15 minutes, escalate to backend team

---

## Lambda Function Alarms

### Lambda Error Rate Alarm

**Alarm Name**: `travel-ai-lambda-errors-{stage}`

**What it monitors**: High rate of Lambda function errors

**Thresholds**:
- Dev: 20 errors in 5 minutes
- Staging: 30 errors in 5 minutes
- Production: 50 errors in 5 minutes

**Possible Causes**:
- Code bugs or exceptions
- Invalid input data
- External service failures
- Timeout issues
- Memory exhaustion

**Response Steps**:
1. Identify which Lambda functions are failing:
   ```bash
   aws cloudwatch get-metric-statistics \
     --namespace AWS/Lambda \
     --metric-name Errors \
     --dimensions Name=FunctionName,Value=* \
     --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
     --period 300 \
     --statistics Sum
   ```

2. Check Lambda function logs for error messages
3. Review X-Ray traces for failed invocations
4. Check for recent code deployments
5. Verify environment variables and configuration
6. Check external service dependencies
7. Review error patterns - if systematic, consider hotfix

**Escalation**: If error rate > 100/minute in production, escalate immediately

---

### Lambda Throttle Alarm

**Alarm Name**: `travel-ai-lambda-throttles-{stage}`

**What it monitors**: Lambda functions being throttled due to concurrency limits

**Thresholds**:
- Dev: 10 throttles in 5 minutes
- Staging: 15 throttles in 5 minutes
- Production: 20 throttles in 5 minutes

**Possible Causes**:
- Concurrent execution limit reached
- Reserved concurrency too low
- Traffic spike
- Recursive invocations

**Response Steps**:
1. Check concurrent execution metrics
2. Identify which functions are throttled
3. Review current concurrency limits:
   ```bash
   aws lambda get-function-concurrency --function-name <function-name>
   ```

4. Check for traffic spikes or unusual patterns
5. Consider increasing reserved concurrency
6. Review function timeout settings
7. Check for recursive invocation patterns

**Immediate Actions**:
- Request concurrency limit increase from AWS Support
- Enable provisioned concurrency for critical functions
- Implement request queuing with SQS

**Escalation**: If throttling impacts user experience, escalate to platform team

---

### Lambda High Duration Alarm

**Alarm Name**: `travel-ai-lambda-high-duration-{stage}`

**What it monitors**: Lambda p95 execution duration exceeding thresholds

**Thresholds**:
- Dev: 25000ms
- Staging: 20000ms
- Production: 15000ms

**Possible Causes**:
- Inefficient code
- Large data processing
- Slow external API calls
- Cold starts
- Memory constraints

**Response Steps**:
1. Identify slow functions using CloudWatch metrics
2. Review X-Ray traces for performance bottlenecks
3. Check function memory allocation
4. Review code for optimization opportunities:
   - Database query optimization
   - Caching opportunities
   - Parallel processing
   - Connection pooling

5. Consider increasing memory allocation
6. Enable provisioned concurrency to reduce cold starts
7. Implement timeout handling

**Escalation**: If duration approaches timeout limit, escalate to development team

---

### Lambda Concurrent Execution Alarm

**Alarm Name**: `travel-ai-lambda-concurrent-execution-{stage}`

**What it monitors**: Concurrent executions approaching account or function limits

**Thresholds**:
- Dev: 50 concurrent executions
- Staging: 100 concurrent executions
- Production: 800 concurrent executions

**Possible Causes**:
- Traffic spike
- Long-running functions
- Insufficient concurrency limits
- DDoS attack

**Response Steps**:
1. Check current concurrent execution count
2. Review traffic patterns for anomalies
3. Check function duration - long durations increase concurrency
4. Verify reserved concurrency settings
5. Check for potential DDoS or abuse
6. Review API Gateway throttling settings

**Immediate Actions**:
- Enable API Gateway throttling if not already active
- Request concurrency limit increase
- Implement request queuing

**Escalation**: If approaching account limit (1000), escalate immediately to platform team

---

## DynamoDB Alarms

### DynamoDB Throttle Alarms

**Alarm Names**: 
- `travel-ai-users-table-throttle-{stage}`
- `travel-ai-bookings-table-throttle-{stage}`
- `travel-ai-traveldata-table-throttle-{stage}`

**What it monitors**: DynamoDB read/write throttling events

**Thresholds**:
- Dev: 10 throttles in 5 minutes
- Staging: 15 throttles in 5 minutes
- Production: 20 throttles in 5 minutes

**Possible Causes**:
- Hot partition keys
- Traffic spike exceeding on-demand capacity
- Inefficient query patterns
- Missing indexes

**Response Steps**:
1. Check which table is throttled
2. Review consumed capacity metrics
3. Identify hot partition keys:
   ```
   fields @timestamp, @message
   | filter @message like /ProvisionedThroughputExceededException/
   | stats count() by tableName
   ```

4. Review access patterns and query efficiency
5. Check for missing GSI/LSI indexes
6. Verify on-demand capacity mode is enabled
7. Consider implementing caching (DAX)

**Immediate Actions**:
- Enable DynamoDB auto-scaling (if using provisioned mode)
- Implement exponential backoff in application code
- Add caching layer

**Escalation**: If throttling persists > 15 minutes, escalate to database team

---

### DynamoDB High Latency Alarm

**Alarm Name**: `travel-ai-users-table-high-latency-{stage}`

**What it monitors**: DynamoDB request latency exceeding thresholds

**Thresholds**:
- Dev: 100ms
- Staging: 75ms
- Production: 50ms

**Possible Causes**:
- Large item sizes
- Inefficient queries (scans instead of queries)
- Missing indexes
- Hot partitions
- Network issues

**Response Steps**:
1. Check DynamoDB dashboard for latency patterns
2. Review query patterns:
   ```
   fields @timestamp, operation, tableName, latency
   | filter latency > 50
   | sort latency desc
   ```

3. Identify slow operations (Scan, Query, GetItem)
4. Review table design and access patterns
5. Check for missing indexes
6. Consider implementing DAX for read-heavy workloads
7. Review item sizes - consider splitting large items

**Escalation**: If latency > 200ms consistently, escalate to database team

---

### DynamoDB System Errors Alarm

**Alarm Name**: `travel-ai-dynamodb-system-errors-{stage}`

**What it monitors**: DynamoDB system errors (AWS-side issues)

**Thresholds**:
- Dev: 5 errors in 5 minutes
- Staging: 10 errors in 5 minutes
- Production: 15 errors in 5 minutes

**Possible Causes**:
- AWS service issues
- Table maintenance
- Regional outages
- Configuration errors

**Response Steps**:
1. **IMMEDIATE**: Check AWS Service Health Dashboard
2. Verify table status in DynamoDB console
3. Check CloudWatch Logs for error details
4. Review recent table configuration changes
5. Check AWS Personal Health Dashboard
6. Implement retry logic with exponential backoff

**Immediate Actions**:
- If AWS service issue, monitor AWS status page
- Consider failing over to backup region (if configured)
- Notify users of potential service degradation

**Escalation**: **IMMEDIATE** escalation to platform team and AWS Support

---

## Application-Specific Alarms

### Low Booking Rate Alarm

**Alarm Name**: `travel-ai-low-booking-rate-{stage}`

**What it monitors**: Booking creation rate dropping below expected levels

**Thresholds**:
- Dev: < 1 booking per hour
- Staging: < 5 bookings per hour
- Production: < 10 bookings per hour

**Possible Causes**:
- Payment gateway issues
- External booking API failures
- User experience issues
- Marketing campaign ended
- Seasonal variation

**Response Steps**:
1. Check booking service logs for errors
2. Verify payment gateway status
3. Check external booking API health
4. Review recent UI/UX changes
5. Check search and recommendation services
6. Review user feedback and support tickets
7. Verify email confirmation delivery

**Note**: This alarm is only active in production and may have false positives during off-peak hours

**Escalation**: If booking rate is zero for > 2 hours during peak times, escalate to product team

---

### High Search Failure Rate Alarm

**Alarm Name**: `travel-ai-high-search-failures-{stage}`

**What it monitors**: Search query failures exceeding threshold

**Thresholds**:
- Dev: 20 failures in 5 minutes
- Staging: 30 failures in 5 minutes
- Production: 50 failures in 5 minutes

**Possible Causes**:
- Kendra/Pinecone service issues
- Bedrock API failures
- Invalid search queries
- Embedding generation failures
- Network connectivity issues

**Response Steps**:
1. Check search service logs
2. Verify Kendra/Pinecone service status
3. Check Bedrock API availability
4. Review failed search queries for patterns
5. Check embedding generation Lambda
6. Verify search index health
7. Review recent search algorithm changes

**Immediate Actions**:
- Implement fallback search mechanism
- Return cached popular results
- Display user-friendly error message

**Escalation**: If search is completely unavailable, escalate immediately to backend team

---

## X-Ray Tracing Alarms

### X-Ray High Error Rate Alarm

**Alarm Name**: `travel-ai-xray-high-error-rate-{stage}`

**What it monitors**: Percentage of traces with errors/faults

**Thresholds**:
- Dev: > 10% error rate
- Staging: > 8% error rate
- Production: > 5% error rate

**Possible Causes**:
- Application errors
- Service integration failures
- Timeout issues
- External service failures

**Response Steps**:
1. Open X-Ray console and review service map
2. Identify services with high error rates
3. Review trace details for failed requests
4. Check for common error patterns
5. Review recent deployments
6. Check external service dependencies

**Escalation**: If error rate > 20%, escalate to development team

---

### X-Ray High Latency Alarm

**Alarm Name**: `travel-ai-xray-high-latency-{stage}`

**What it monitors**: X-Ray trace p95 latency exceeding thresholds

**Thresholds**:
- Dev: 3000ms
- Staging: 2500ms
- Production: 2000ms

**Possible Causes**:
- Slow service calls
- Database query performance
- External API latency
- Cold starts

**Response Steps**:
1. Review X-Ray service map for slow segments
2. Identify bottleneck services
3. Check subsegment durations
4. Review database query performance
5. Check external API response times
6. Optimize slow code paths

**Escalation**: If latency impacts SLA, escalate to performance team

---

## Composite Alarms

### Critical System Health Alarm

**Alarm Name**: `travel-ai-critical-system-health-{stage}`

**What it monitors**: Composite alarm triggered when any critical system component fails

**Triggers when**:
- API 5XX errors exceed threshold, OR
- Lambda errors exceed threshold, OR
- DynamoDB system errors exceed threshold

**Response Steps**:
1. **IMMEDIATE**: Check which underlying alarm triggered
2. Follow the specific runbook for that alarm
3. Check system health dashboard
4. Review recent deployments - consider rollback
5. Notify stakeholders of potential service impact

**Escalation**: **IMMEDIATE** escalation to on-call engineer

---

### Performance Degradation Alarm

**Alarm Name**: `travel-ai-performance-degradation-{stage}`

**What it monitors**: Composite alarm for widespread performance issues

**Triggers when**:
- API latency exceeds threshold, AND
- Lambda duration exceeds threshold

**Response Steps**:
1. Check performance dashboard
2. Review X-Ray traces for bottlenecks
3. Check for traffic spikes
4. Review recent code changes
5. Check external service performance
6. Consider scaling up resources

**Escalation**: If performance degradation persists > 30 minutes, escalate to platform team

---

## General Response Procedures

### Initial Assessment (First 5 minutes)
1. Acknowledge the alarm
2. Check the alarm description and threshold
3. Review the relevant dashboard
4. Determine severity and user impact
5. Notify team if critical

### Investigation (5-15 minutes)
1. Follow alarm-specific runbook steps
2. Check CloudWatch Logs and X-Ray traces
3. Review recent changes (deployments, config)
4. Identify root cause
5. Document findings

### Resolution (15+ minutes)
1. Implement fix or mitigation
2. Monitor metrics for improvement
3. Verify alarm clears
4. Document resolution
5. Schedule post-mortem if needed

### Post-Incident
1. Write incident report
2. Update runbook if needed
3. Implement preventive measures
4. Review alarm thresholds
5. Share learnings with team

---

## Useful Commands

### CloudWatch Logs Insights Queries

**Find API errors by endpoint**:
```
fields @timestamp, @message, statusCode, path
| filter statusCode >= 400
| stats count() by statusCode, path
| sort count desc
```

**Find slow Lambda invocations**:
```
fields @timestamp, @duration, @requestId
| filter @duration > 5000
| sort @duration desc
| limit 20
```

**Find DynamoDB throttling events**:
```
fields @timestamp, @message
| filter @message like /ProvisionedThroughputExceededException/
| stats count() by bin(5m)
```

### AWS CLI Commands

**Get alarm state**:
```bash
aws cloudwatch describe-alarms \
  --alarm-names travel-ai-api-5xx-errors-prod \
  --query 'MetricAlarms[0].StateValue'
```

**Get alarm history**:
```bash
aws cloudwatch describe-alarm-history \
  --alarm-name travel-ai-api-5xx-errors-prod \
  --max-records 10
```

**Disable alarm temporarily**:
```bash
aws cloudwatch disable-alarm-actions \
  --alarm-names travel-ai-api-5xx-errors-prod
```

**Enable alarm**:
```bash
aws cloudwatch enable-alarm-actions \
  --alarm-names travel-ai-api-5xx-errors-prod
```

---

## Escalation Contacts

### Development Team
- **Slack**: #travel-ai-dev
- **Email**: dev-team@travelai.com
- **On-Call**: PagerDuty rotation

### Platform Team
- **Slack**: #travel-ai-platform
- **Email**: platform-team@travelai.com
- **On-Call**: PagerDuty rotation

### Database Team
- **Slack**: #travel-ai-database
- **Email**: database-team@travelai.com

### Product Team
- **Slack**: #travel-ai-product
- **Email**: product-team@travelai.com

---

## Alarm Threshold Tuning

Alarm thresholds should be reviewed quarterly and adjusted based on:
- Actual traffic patterns
- SLA requirements
- False positive rate
- User impact

To update thresholds, modify the `getAlarmThresholds()` method in `infrastructure/lib/monitoring-stack.ts` and redeploy.

---

## Related Documentation

- [Monitoring Stack Documentation](./monitoring-stack.md)
- [CloudWatch Dashboards Guide](./dashboard-usage-guide.md)
- [X-Ray Configuration](./xray-configuration.md)
- [Deployment Guide](./deployment-guide.md)
