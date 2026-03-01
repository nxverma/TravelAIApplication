# Monitoring Stack Documentation

## Overview

The Monitoring Stack provides comprehensive observability for the Travel AI application through CloudWatch log groups, alarms, and SNS notifications.

## Components

### Log Groups

The stack creates four dedicated log groups for different application components:

1. **API Log Group** (`/aws/travel-ai/api/{stage}`)
   - Captures API Gateway logs
   - Tracks request/response data
   - Records API errors and latency

2. **Lambda Log Group** (`/aws/travel-ai/lambda/{stage}`)
   - Captures Lambda function execution logs
   - Tracks function errors and timeouts
   - Records performance metrics

3. **Auth Log Group** (`/aws/travel-ai/auth/{stage}`)
   - Captures authentication-related logs
   - Tracks login attempts and failures
   - Records token validation events

4. **Application Log Group** (`/aws/travel-ai/application/{stage}`)
   - Captures general application logs
   - Tracks business logic events
   - Records custom application metrics

### Log Retention

Log retention is configured based on the environment:
- **Development**: 7 days
- **Staging**: 14 days
- **Production**: 30 days

### CloudWatch Alarms

The stack creates comprehensive alarms to monitor critical metrics across all services. Alarms are environment-specific with different thresholds for dev, staging, and production.

#### API Gateway Alarms

1. **API 4XX Error Rate Alarm** (`travel-ai-api-4xx-errors-{stage}`)
   - **Metric**: Client error count (400-499 status codes)
   - **Thresholds**: Dev: 50, Staging: 100, Prod: 200 errors in 5 minutes
   - **Evaluation**: 2 out of 2 periods
   - **Purpose**: Detect client-side issues, authentication failures, or invalid requests

2. **API 5XX Error Rate Alarm** (`travel-ai-api-5xx-errors-{stage}`) - **CRITICAL**
   - **Metric**: Server error count (500-599 status codes)
   - **Thresholds**: Dev: 10, Staging: 20, Prod: 50 errors in 5 minutes
   - **Evaluation**: 2 out of 2 periods
   - **Purpose**: Detect backend failures requiring immediate attention

3. **API High Latency Alarm** (`travel-ai-api-high-latency-{stage}`)
   - **Metric**: API Gateway p95 latency
   - **Thresholds**: Dev: 3000ms, Staging: 2500ms, Prod: 2000ms
   - **Evaluation**: 2 out of 3 periods
   - **Purpose**: Detect performance degradation affecting user experience

#### Lambda Function Alarms

4. **Lambda Error Rate Alarm** (`travel-ai-lambda-errors-{stage}`)
   - **Metric**: Lambda function errors
   - **Thresholds**: Dev: 20, Staging: 30, Prod: 50 errors in 5 minutes
   - **Evaluation**: 2 out of 2 periods
   - **Purpose**: Detect code errors, timeouts, or external service failures

5. **Lambda Throttle Alarm** (`travel-ai-lambda-throttles-{stage}`)
   - **Metric**: Lambda throttle events
   - **Thresholds**: Dev: 10, Staging: 15, Prod: 20 throttles in 5 minutes
   - **Evaluation**: 2 out of 2 periods
   - **Purpose**: Detect concurrency limit issues

6. **Lambda High Duration Alarm** (`travel-ai-lambda-high-duration-{stage}`)
   - **Metric**: Lambda p95 execution duration
   - **Thresholds**: Dev: 25000ms, Staging: 20000ms, Prod: 15000ms
   - **Evaluation**: 2 out of 3 periods
   - **Purpose**: Detect performance issues in function execution

7. **Lambda Concurrent Execution Alarm** (`travel-ai-lambda-concurrent-execution-{stage}`)
   - **Metric**: Maximum concurrent executions
   - **Thresholds**: Dev: 50, Staging: 100, Prod: 800
   - **Evaluation**: 2 out of 2 periods (1 minute each)
   - **Purpose**: Detect when approaching concurrency limits

#### DynamoDB Alarms

8. **DynamoDB Throttle Alarms** (per table)
   - `travel-ai-users-table-throttle-{stage}`
   - `travel-ai-bookings-table-throttle-{stage}`
   - `travel-ai-traveldata-table-throttle-{stage}`
   - **Metric**: User errors (throttling events)
   - **Thresholds**: Dev: 10, Staging: 15, Prod: 20 throttles in 5 minutes
   - **Evaluation**: 2 out of 2 periods
   - **Purpose**: Detect capacity issues or hot partition keys

9. **DynamoDB High Latency Alarm** (`travel-ai-users-table-high-latency-{stage}`)
   - **Metric**: Average request latency for Users table
   - **Thresholds**: Dev: 100ms, Staging: 75ms, Prod: 50ms
   - **Evaluation**: 2 out of 3 periods
   - **Purpose**: Detect database performance degradation

10. **DynamoDB System Errors Alarm** (`travel-ai-dynamodb-system-errors-{stage}`)
    - **Metric**: Combined system errors across all tables
    - **Thresholds**: Dev: 5, Staging: 10, Prod: 15 errors in 5 minutes
    - **Evaluation**: 2 out of 2 periods
    - **Purpose**: Detect AWS-side DynamoDB issues

#### Application-Specific Alarms

11. **Low Booking Rate Alarm** (`travel-ai-low-booking-rate-{stage}`)
    - **Metric**: Bookings created per hour
    - **Thresholds**: Dev: < 1, Staging: < 5, Prod: < 10 bookings per hour
    - **Evaluation**: 2 out of 2 periods
    - **Purpose**: Detect issues with booking flow or payment processing
    - **Note**: Only active in production environment

12. **High Search Failure Rate Alarm** (`travel-ai-high-search-failures-{stage}`)
    - **Metric**: Search query failures
    - **Thresholds**: Dev: 20, Staging: 30, Prod: 50 failures in 5 minutes
    - **Evaluation**: 2 out of 2 periods
    - **Purpose**: Detect issues with search service or AI recommendations

#### X-Ray Tracing Alarms

13. **X-Ray High Error Rate Alarm** (`travel-ai-xray-high-error-rate-{stage}`)
    - **Metric**: Percentage of traces with errors (FaultCount / TraceCount * 100)
    - **Thresholds**: Dev: 10%, Staging: 8%, Prod: 5%
    - **Evaluation**: 2 out of 2 periods
    - **Purpose**: Detect elevated error rates across distributed traces

14. **X-Ray High Latency Alarm** (`travel-ai-xray-high-latency-{stage}`)
    - **Metric**: X-Ray trace p95 response time
    - **Thresholds**: Dev: 3000ms, Staging: 2500ms, Prod: 2000ms
    - **Evaluation**: 2 out of 3 periods
    - **Purpose**: Detect end-to-end latency issues

#### Composite Alarms

15. **Critical System Health Alarm** (`travel-ai-critical-system-health-{stage}`)
    - **Rule**: Triggers when ANY of the following alarms are in ALARM state:
      - API 5XX Error Rate Alarm
      - Lambda Error Rate Alarm
      - DynamoDB System Errors Alarm
    - **Purpose**: Single alarm for critical system failures requiring immediate attention

16. **Performance Degradation Alarm** (`travel-ai-performance-degradation-{stage}`)
    - **Rule**: Triggers when ALL of the following alarms are in ALARM state:
      - API High Latency Alarm
      - Lambda High Duration Alarm
    - **Purpose**: Detect widespread performance issues across the stack

### SNS Topic

The alarm topic (`travel-ai-alarms-{stage}`) receives all alarm notifications and can be configured with email subscriptions for each environment:
- **Development**: dev-alerts@travelai.com
- **Staging**: staging-alerts@travelai.com
- **Production**: alerts@travelai.com

## CloudWatch Dashboards

The stack creates three comprehensive dashboards for monitoring the Travel AI application:

### 1. Overview Dashboard

**Dashboard Name**: `TravelAI-Overview-{stage}`

The Overview Dashboard provides high-level visibility into the health and performance of the entire application. It includes:

#### Key Performance Indicators (Row 1)
- **API Errors (Last Hour)**: Total API errors in the last hour
- **Lambda Errors (Last Hour)**: Total Lambda errors in the last hour
- **Users Table Read Capacity**: Current read capacity consumption
- **Bookings Table Write Capacity**: Current write capacity consumption

#### Error Trends (Row 2)
- **API Error Trend**: 5-minute rolling window of API errors
- **Lambda Error Trend**: 5-minute rolling window of Lambda errors

#### DynamoDB Overview (Row 3)
- **DynamoDB Read Capacity**: Read capacity consumption across all tables
- **DynamoDB Write Capacity**: Write capacity consumption across all tables

#### Application Metrics (Row 4)
- **User Registrations**: Hourly user registration count
- **Bookings Created**: Hourly booking creation count
- **Search Queries**: Hourly search query count

**Use Case**: Quick health check of the entire system, ideal for operations teams and on-call engineers.

### 2. API & Lambda Dashboard

**Dashboard Name**: `TravelAI-API-Lambda-{stage}`

The API & Lambda Dashboard provides detailed metrics for API Gateway and Lambda functions:

#### API Gateway Request Metrics (Row 1)
- **API Request Count**: Total API requests over time
- **API Error Rate**: 4XX and 5XX errors over time

#### API Gateway Latency (Row 2)
- **API Latency (Percentiles)**: p50, p95, and p99 latency metrics
- **API Integration Latency**: Average backend integration latency

#### Lambda Function Metrics (Row 3)
- **Lambda Invocations**: Total Lambda function invocations
- **Lambda Errors**: Errors and throttles
- **Lambda Concurrent Executions**: Maximum concurrent executions

#### Lambda Duration (Row 4)
- **Lambda Duration (Percentiles)**: p50, p95, and p99 duration metrics
- **Lambda Error Rate %**: Calculated error rate percentage

#### Application Errors (Row 5)
- **Application Errors by Source**: Combined view of API and Lambda errors

**Use Case**: Troubleshooting API performance issues, identifying slow endpoints, and monitoring Lambda function health.

### 3. Database Dashboard

**Dashboard Name**: `TravelAI-Database-{stage}`

The Database Dashboard focuses on DynamoDB performance and health:

#### Read Capacity Units (Row 1)
- **Users Table - Read Capacity**: RCU consumption for Users table
- **Bookings Table - Read Capacity**: RCU consumption for Bookings table
- **TravelData Table - Read Capacity**: RCU consumption for TravelData table

#### Write Capacity Units (Row 2)
- **Users Table - Write Capacity**: WCU consumption for Users table
- **Bookings Table - Write Capacity**: WCU consumption for Bookings table
- **TravelData Table - Write Capacity**: WCU consumption for TravelData table

#### Latency Metrics (Row 3)
- **Users Table - Latency**: Average request latency
- **Bookings Table - Latency**: Average request latency
- **TravelData Table - Latency**: Average request latency

#### Throttle Events (Row 4)
- **DynamoDB Throttle Events**: User errors (throttles) across all tables
- **DynamoDB System Errors**: System errors across all tables

#### Conditional Check Failures (Row 5)
- **Conditional Check Failures**: Failed conditional writes across all tables

**Use Case**: Monitoring database performance, identifying capacity issues, and troubleshooting throttling events.

## Accessing Dashboards

### AWS Console

1. Navigate to CloudWatch in the AWS Console
2. Select "Dashboards" from the left menu
3. Choose the dashboard you want to view:
   - `TravelAI-Overview-{stage}`
   - `TravelAI-API-Lambda-{stage}`
   - `TravelAI-Database-{stage}`

### AWS CLI

```bash
# List all dashboards
aws cloudwatch list-dashboards

# Get dashboard details
aws cloudwatch get-dashboard \
  --dashboard-name TravelAI-Overview-dev

# Get dashboard URL
echo "https://console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards:name=TravelAI-Overview-dev"
```

### Dashboard URLs by Environment

- **Development**: 
  - Overview: `https://console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards:name=TravelAI-Overview-dev`
  - API & Lambda: `https://console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards:name=TravelAI-API-Lambda-dev`
  - Database: `https://console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards:name=TravelAI-Database-dev`

- **Staging**: Replace `dev` with `staging` in the URLs above
- **Production**: Replace `dev` with `prod` in the URLs above

## Dashboard Customization

### Adding Custom Metrics

To add custom application metrics to the dashboards:

1. **Emit Custom Metrics** in your Lambda functions:
   ```typescript
   import { CloudWatch } from 'aws-sdk';
   
   const cloudwatch = new CloudWatch();
   
   await cloudwatch.putMetricData({
     Namespace: `TravelAI/${process.env.STAGE}`,
     MetricData: [{
       MetricName: 'BookingsCreated',
       Value: 1,
       Unit: 'Count',
       Timestamp: new Date(),
     }],
   }).promise();
   ```

2. **Add Widget to Dashboard** in the MonitoringStack:
   ```typescript
   new cloudwatch.GraphWidget({
     title: 'Custom Metric',
     left: [
       new cloudwatch.Metric({
         namespace: `TravelAI/${config.stage}`,
         metricName: 'CustomMetric',
         statistic: 'sum',
         period: cdk.Duration.minutes(5),
       }),
     ],
   })
   ```

### Modifying Time Ranges

Dashboards use default time ranges, but you can customize them:

- In the AWS Console: Use the time range selector in the top right
- In CDK: Modify the `period` parameter in metric definitions

### Adding Alarms to Dashboards

You can add alarm status widgets to dashboards:

```typescript
new cloudwatch.AlarmStatusWidget({
  title: 'Alarm Status',
  alarms: [apiErrorAlarm, lambdaErrorAlarm],
  width: 24,
  height: 3,
})
```

## Metric Filters

The stack creates metric filters to extract custom metrics from logs:

1. **API Error Metric**
   - Filters logs for ERROR keywords
   - Namespace: `TravelAI/{stage}`
   - Metric: `ApiErrors`

2. **Lambda Error Metric**
   - Filters logs for ERROR keywords
   - Namespace: `TravelAI/{stage}`
   - Metric: `LambdaErrors`

## Usage

### Accessing Logs

```bash
# View API logs
aws logs tail /aws/travel-ai/api/dev --follow

# View Lambda logs
aws logs tail /aws/travel-ai/lambda/dev --follow

# View Auth logs
aws logs tail /aws/travel-ai/auth/dev --follow

# View Application logs
aws logs tail /aws/travel-ai/application/dev --follow
```

### Querying Logs

```bash
# Search for errors in API logs
aws logs filter-log-events \
  --log-group-name /aws/travel-ai/api/dev \
  --filter-pattern "ERROR"

# Search for specific user activity
aws logs filter-log-events \
  --log-group-name /aws/travel-ai/auth/dev \
  --filter-pattern "userId=12345"
```

### Managing Alarms

```bash
# List all alarms
aws cloudwatch describe-alarms \
  --alarm-name-prefix travel-ai

# Get alarm history
aws cloudwatch describe-alarm-history \
  --alarm-name travel-ai-api-errors-dev

# Disable an alarm
aws cloudwatch disable-alarm-actions \
  --alarm-names travel-ai-api-errors-dev

# Enable an alarm
aws cloudwatch enable-alarm-actions \
  --alarm-names travel-ai-api-errors-dev

# Get current alarm state
aws cloudwatch describe-alarms \
  --alarm-names travel-ai-api-5xx-errors-prod \
  --query 'MetricAlarms[0].StateValue'

# Set alarm state (for testing)
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-errors-dev \
  --state-value ALARM \
  --state-reason "Testing alarm notification"
```

### Alarm Response Procedures

When an alarm triggers, follow these steps:

1. **Acknowledge**: Confirm you've received the alarm notification
2. **Assess**: Check the alarm description and current metrics
3. **Investigate**: Review logs, traces, and dashboards
4. **Respond**: Follow the alarm-specific runbook procedures
5. **Resolve**: Implement fix and verify alarm clears
6. **Document**: Record incident details and resolution

**Detailed response procedures are available in the [Alarm Runbook](./alarm-runbook.md).**

### Alarm Threshold Tuning

Alarm thresholds are environment-specific and should be reviewed regularly:

- **Development**: Relaxed thresholds for testing and development
- **Staging**: Moderate thresholds matching expected staging traffic
- **Production**: Strict thresholds based on SLAs and user impact

To adjust thresholds:
1. Edit the `getAlarmThresholds()` method in `monitoring-stack.ts`
2. Update thresholds based on historical data and SLA requirements
3. Deploy the updated stack
4. Monitor for false positives/negatives
5. Document threshold changes

**Best Practices**:
- Review thresholds quarterly
- Adjust based on actual traffic patterns
- Consider seasonal variations
- Balance between false positives and missed incidents
- Document rationale for threshold values

### Alarm Testing

Test alarms regularly to ensure they work correctly:

```bash
# Test API error alarm by setting state
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value ALARM \
  --state-reason "Testing alarm notification flow"

# Verify SNS notification was received
# Check email or Slack channel

# Reset alarm state
aws cloudwatch set-alarm-state \
  --alarm-name travel-ai-api-5xx-errors-dev \
  --state-value OK \
  --state-reason "Test complete"
```

### Composite Alarms

Composite alarms combine multiple alarms using logical operators:

**Critical System Health Alarm**:
- Triggers when ANY critical component fails
- Use for immediate escalation
- Reduces alarm fatigue by grouping related issues

**Performance Degradation Alarm**:
- Triggers when ALL performance metrics exceed thresholds
- Indicates widespread performance issues
- Helps distinguish between isolated and systemic problems

### Alarm Actions

All alarms send notifications to the SNS topic (`travel-ai-alarms-{stage}`). You can configure additional actions:

**Email Notifications**:
```typescript
alarmTopic.addSubscription(
  new subscriptions.EmailSubscription('alerts@travelai.com')
);
```

**Slack Notifications**:
```typescript
alarmTopic.addSubscription(
  new subscriptions.LambdaSubscription(slackNotificationFunction)
);
```

**PagerDuty Integration**:
```typescript
alarmTopic.addSubscription(
  new subscriptions.UrlSubscription('https://events.pagerduty.com/...')
);
```

**Auto-Remediation**:
```typescript
alarm.addAlarmAction(
  new actions.LambdaAction(remediationFunction)
);
```

## Best Practices

### Logging

1. **Structured Logging**: Use JSON format for all logs
   ```typescript
   console.log(JSON.stringify({
     timestamp: new Date().toISOString(),
     level: 'INFO',
     message: 'User logged in',
     userId: '12345',
     correlationId: 'abc-123'
   }));
   ```

2. **Correlation IDs**: Include correlation IDs in all logs for request tracing

3. **Log Levels**: Use appropriate log levels (DEBUG, INFO, WARN, ERROR)

4. **Sensitive Data**: Never log sensitive information (passwords, tokens, PII)

### Alarms

1. **Threshold Tuning**: Adjust alarm thresholds based on actual traffic patterns

2. **Alarm Actions**: Configure appropriate actions (SNS, Auto Scaling, Lambda)

3. **Alarm Testing**: Test alarms by triggering them manually

4. **Documentation**: Document what each alarm monitors and how to respond

### Monitoring

1. **Regular Review**: Review logs and metrics regularly

2. **Dashboard Creation**: Create CloudWatch dashboards for key metrics

3. **Cost Optimization**: Monitor CloudWatch costs and adjust retention as needed

4. **Alerting Strategy**: Define clear escalation paths for different alarm types

## Integration with Other Stacks

The Monitoring Stack integrates with:

- **Data Stack**: Monitors DynamoDB table metrics
- **API Stack** (future): Will monitor API Gateway and Lambda metrics
- **Auth Stack**: Monitors authentication events

## Outputs

The stack exports the following values:

- `TravelAI-AlarmTopicArn-{stage}`: SNS topic ARN for alarms
- `TravelAI-ApiLogGroupName-{stage}`: API log group name
- `TravelAI-LambdaLogGroupName-{stage}`: Lambda log group name
- `TravelAI-AuthLogGroupName-{stage}`: Auth log group name
- `TravelAI-ApplicationLogGroupName-{stage}`: Application log group name
- `TravelAI-OverviewDashboardName-{stage}`: Overview dashboard name
- `TravelAI-ApiLambdaDashboardName-{stage}`: API & Lambda dashboard name
- `TravelAI-DatabaseDashboardName-{stage}`: Database dashboard name

## Cost Considerations

- Log ingestion: $0.50 per GB
- Log storage: $0.03 per GB per month
- CloudWatch alarms: $0.10 per alarm per month
- CloudWatch dashboards: First 3 dashboards free, then $3 per dashboard per month
- SNS notifications: $0.50 per million requests
- Custom metrics: $0.30 per metric per month (first 10,000 metrics)

Estimated monthly cost for development environment: $5-10
Estimated monthly cost for production environment: $50-100 (depending on traffic)

**Note**: The first 3 CloudWatch dashboards are free, so the 3 dashboards created by this stack incur no additional cost.

## Troubleshooting

### Logs Not Appearing

1. Check IAM permissions for log group access
2. Verify log group names match configuration
3. Check Lambda execution role has CloudWatch Logs permissions

### Alarms Not Triggering

1. Verify alarm configuration and thresholds
2. Check metric filter patterns
3. Ensure SNS topic has valid subscriptions
4. Confirm email subscriptions are confirmed

### High CloudWatch Costs

1. Review log retention settings
2. Reduce log verbosity in application code
3. Use sampling for high-volume logs
4. Archive old logs to S3
