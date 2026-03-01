# CloudWatch Dashboards Usage Guide

## Quick Start

The Travel AI application includes three CloudWatch dashboards for comprehensive monitoring:

1. **Overview Dashboard** - High-level health check
2. **API & Lambda Dashboard** - Detailed API and Lambda metrics
3. **Database Dashboard** - DynamoDB performance metrics

## Dashboard Access

### Via AWS Console

1. Open [AWS CloudWatch Console](https://console.aws.amazon.com/cloudwatch/)
2. Click "Dashboards" in the left navigation
3. Select your dashboard:
   - `TravelAI-Overview-{stage}`
   - `TravelAI-API-Lambda-{stage}`
   - `TravelAI-Database-{stage}`

### Direct Links

Replace `{region}` and `{stage}` with your values:

```
https://console.aws.amazon.com/cloudwatch/home?region={region}#dashboards:name=TravelAI-Overview-{stage}
```

## When to Use Each Dashboard

### Overview Dashboard

**Use this dashboard when:**
- Starting your shift (operations team)
- Responding to an incident
- Checking overall system health
- Presenting metrics to stakeholders

**Key metrics to watch:**
- API Errors (should be < 10/hour)
- Lambda Errors (should be < 10/hour)
- DynamoDB capacity consumption
- Application metrics (registrations, bookings, searches)

### API & Lambda Dashboard

**Use this dashboard when:**
- Investigating slow API responses
- Troubleshooting Lambda function issues
- Analyzing API error patterns
- Optimizing Lambda performance

**Key metrics to watch:**
- API latency p95 and p99 (should be < 2000ms)
- Lambda error rate (should be < 5%)
- Lambda throttles (should be 0)
- 4XX vs 5XX error ratio

### Database Dashboard

**Use this dashboard when:**
- Investigating database performance issues
- Analyzing capacity consumption
- Troubleshooting throttling events
- Planning capacity adjustments

**Key metrics to watch:**
- Throttle events (should be 0)
- Table latency (should be < 50ms)
- Conditional check failures (indicates concurrency issues)
- System errors (should be 0)

## Common Scenarios

### Scenario 1: High API Latency

1. Open **API & Lambda Dashboard**
2. Check "API Latency (Percentiles)" widget
3. If p95/p99 are high, check "API Integration Latency"
4. Check "Lambda Duration (Percentiles)" to identify slow functions
5. Open **Database Dashboard** to check if DynamoDB latency is high

**Action**: If Lambda duration is high, investigate function code. If DynamoDB latency is high, check for throttling.

### Scenario 2: Increased Error Rate

1. Open **Overview Dashboard**
2. Check "API Error Trend" and "Lambda Error Trend"
3. Open **API & Lambda Dashboard**
4. Check "API Error Rate" to see 4XX vs 5XX distribution
5. Check "Application Errors by Source" to identify the source

**Action**: 
- 4XX errors: Check client requests and API validation
- 5XX errors: Check Lambda logs and DynamoDB health

### Scenario 3: DynamoDB Throttling

1. Open **Database Dashboard**
2. Check "DynamoDB Throttle Events" widget
3. Identify which table is being throttled
4. Check corresponding capacity consumption widgets
5. Check "Conditional Check Failures" for concurrency issues

**Action**: 
- If using on-demand mode: Throttling should be rare, investigate burst patterns
- If using provisioned mode: Increase capacity or enable auto-scaling

### Scenario 4: Performance Degradation

1. Open **Overview Dashboard** for overall health
2. Check all error metrics and capacity metrics
3. Open **API & Lambda Dashboard**
4. Compare current latency to baseline (p50, p95, p99)
5. Check "Lambda Concurrent Executions" for scaling issues

**Action**: Identify the bottleneck (API, Lambda, or Database) and drill down into specific metrics.

## Dashboard Customization

### Changing Time Range

1. Click the time range selector in the top right
2. Choose from preset ranges (1h, 3h, 12h, 1d, 3d, 1w)
3. Or select "Custom" for a specific time range

**Tip**: Use 1-hour view for real-time monitoring, 1-day view for trend analysis.

### Auto-Refresh

1. Click the refresh icon in the top right
2. Select auto-refresh interval (10s, 1m, 2m, 5m, 15m)
3. Dashboard will automatically update

**Tip**: Use 1-minute refresh for incident response, 5-minute for normal monitoring.

### Sharing Dashboards

1. Click "Actions" in the top right
2. Select "Share dashboard"
3. Choose sharing options:
   - Share with specific users
   - Make public (not recommended for production)
   - Export as JSON

### Creating Custom Views

You can create custom dashboards based on the existing ones:

1. Open an existing dashboard
2. Click "Actions" → "View/edit source"
3. Copy the JSON
4. Click "Dashboards" → "Create dashboard"
5. Paste and modify the JSON
6. Save with a new name

## Alerting Integration

The dashboards display metrics that are also monitored by CloudWatch Alarms:

- **API Errors**: Alarm triggers at 10 errors in 10 minutes
- **Lambda Errors**: Alarm triggers at 10 errors in 10 minutes
- **DynamoDB Throttles**: Alarm triggers at 5 throttles in 10 minutes

When an alarm triggers:
1. SNS notification is sent to the configured email
2. Check the relevant dashboard to investigate
3. Use the dashboard to identify the root cause
4. Take corrective action

## Best Practices

### Daily Monitoring

1. Start with **Overview Dashboard** each morning
2. Check for any anomalies in error rates or capacity
3. Review application metrics (registrations, bookings, searches)
4. Note any trends or patterns

### Incident Response

1. Open **Overview Dashboard** first for quick assessment
2. Identify the affected component (API, Lambda, or Database)
3. Open the specific dashboard for detailed investigation
4. Use time range selector to focus on the incident window
5. Compare metrics before, during, and after the incident

### Performance Optimization

1. Use **API & Lambda Dashboard** to identify slow endpoints
2. Focus on p95 and p99 latency metrics (not just average)
3. Use **Database Dashboard** to identify capacity bottlenecks
4. Set baseline metrics and track improvements over time

### Capacity Planning

1. Review **Database Dashboard** weekly
2. Track capacity consumption trends
3. Identify peak usage patterns
4. Plan capacity adjustments before hitting limits

### Cost Optimization

1. Monitor custom metrics usage (first 10,000 are free)
2. Review log retention settings
3. Adjust alarm thresholds to reduce false positives
4. Use sampling for high-volume metrics

## Troubleshooting

### Dashboard Not Loading

- Check IAM permissions for CloudWatch access
- Verify the dashboard exists in the correct region
- Check browser console for errors

### Metrics Not Appearing

- Verify the resources are deployed and running
- Check that Lambda functions are emitting logs
- Ensure DynamoDB tables are receiving traffic
- Wait 5-10 minutes for metrics to propagate

### Incorrect Data

- Check the time range and timezone settings
- Verify the environment (dev/staging/prod)
- Ensure you're looking at the correct region
- Check if resources were recently redeployed

## Additional Resources

- [CloudWatch Dashboards Documentation](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Dashboards.html)
- [CloudWatch Metrics Documentation](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/working_with_metrics.html)
- [Monitoring Stack Documentation](./monitoring-stack.md)
- [Logging and Tracing Guide](./logging-and-tracing.md)

## Support

For issues or questions about the dashboards:

1. Check this guide and the monitoring stack documentation
2. Review CloudWatch logs for errors
3. Contact the DevOps team
4. Create a ticket in the support system

## Appendix: Metric Definitions

### API Gateway Metrics

- **Count**: Total number of API requests
- **4XXError**: Client-side errors (bad requests, unauthorized, etc.)
- **5XXError**: Server-side errors (internal errors, timeouts, etc.)
- **Latency**: Time between API Gateway receiving a request and returning a response
- **IntegrationLatency**: Time between API Gateway relaying a request to the backend and receiving a response

### Lambda Metrics

- **Invocations**: Number of times a function is invoked
- **Errors**: Number of invocations that result in a function error
- **Throttles**: Number of invocation attempts that were throttled
- **Duration**: Time a function takes to execute
- **ConcurrentExecutions**: Number of function instances processing events

### DynamoDB Metrics

- **ConsumedReadCapacityUnits**: Read capacity units consumed
- **ConsumedWriteCapacityUnits**: Write capacity units consumed
- **UserErrors**: Requests that result in HTTP 400 errors (throttling)
- **SystemErrors**: Requests that result in HTTP 500 errors
- **SuccessfulRequestLatency**: Time for successful requests
- **ConditionalCheckFailedRequests**: Failed conditional writes

### Custom Application Metrics

- **UserRegistrations**: Number of new user registrations
- **BookingsCreated**: Number of new bookings created
- **SearchQueries**: Number of search queries executed
- **ApiErrors**: Application-level API errors from logs
- **LambdaErrors**: Application-level Lambda errors from logs
