# Cost Monitoring and Budget Management Guide

## Overview

This guide covers the cost monitoring and budget management infrastructure for the Travel AI application. The system provides comprehensive cost tracking, budget alerts, and cost optimization strategies.

## Table of Contents

1. [Budget Configuration](#budget-configuration)
2. [Budget Alerts](#budget-alerts)
3. [Cost Allocation Tags](#cost-allocation-tags)
4. [Cost Monitoring Dashboard](#cost-monitoring-dashboard)
5. [Cost Optimization Strategies](#cost-optimization-strategies)
6. [Budget Management Procedures](#budget-management-procedures)

## Budget Configuration

### Environment-Specific Budgets

The application uses different budget amounts based on the environment:

#### Development Environment
- **Monthly Total**: $500
- **Lambda**: $100
- **DynamoDB**: $150
- **API Gateway**: $50
- **CloudWatch**: $50

#### Staging Environment
- **Monthly Total**: $1,000
- **Lambda**: $200
- **DynamoDB**: $300
- **API Gateway**: $100
- **CloudWatch**: $100

#### Production Environment
- **Monthly Total**: $5,000
- **Lambda**: $1,000
- **DynamoDB**: $1,500
- **API Gateway**: $500
- **CloudWatch**: $300

### Budget Types

1. **Monthly Total Budget**: Tracks overall AWS spending across all services
2. **Service-Specific Budgets**: Individual budgets for key services
   - AWS Lambda
   - Amazon DynamoDB
   - Amazon API Gateway
   - Amazon CloudWatch & AWS X-Ray

### Modifying Budget Amounts

To adjust budget amounts, edit the `getBudgetAmounts()` method in `infrastructure/lib/budget-stack.ts`:

```typescript
private getBudgetAmounts(stage: string): {
  monthly: number;
  lambda: number;
  dynamodb: number;
  apiGateway: number;
  cloudwatch: number;
} {
  const budgets = {
    prod: {
      monthly: 5000,  // Adjust this value
      lambda: 1000,   // Adjust this value
      // ... other services
    },
  };
  return budgets[stage] || budgets.dev;
}
```

After modifying, redeploy the stack:

```bash
cd infrastructure
npm run deploy -- --context stage=prod
```

## Budget Alerts

### Alert Thresholds

The system sends alerts at multiple thresholds to provide early warning:

#### Monthly Total Budget Alerts
- **50% (Info)**: Early warning notification
- **80% (Warning)**: Approaching budget limit
- **90% (Warning - Forecasted)**: Projected to exceed budget
- **100% (Critical)**: Budget limit reached
- **120% (Critical)**: Significant overspend

#### Service-Specific Budget Alerts
- **80% (Warning)**: Service approaching budget limit
- **100% (Critical)**: Service budget limit reached

### Alert Routing

Alerts are routed to different SNS topics based on severity:

1. **Info Alerts** (`infoAlertTopic`)
   - Email notifications only
   - 50% budget threshold

2. **Warning Alerts** (`warningAlertTopic`)
   - Email + Slack notifications
   - 80% and 90% thresholds

3. **Critical Alerts** (`criticalAlertTopic`)
   - Email + Slack + PagerDuty notifications
   - 100% and 120% thresholds

### Configuring Alert Recipients

#### Email Notifications

Set the `alertEmail` in your environment configuration file:

```json
{
  "alertEmail": "ops-team@example.com"
}
```

#### Slack Notifications

Configure Slack integration in the MonitoringStack:

```typescript
new TravelAIStack(app, 'Stack', {
  slackWorkspaceId: 'T1234567890',
  slackChannelId: 'C1234567890',
});
```

#### PagerDuty Integration

Configure PagerDuty integration URL:

```typescript
new TravelAIStack(app, 'Stack', {
  pagerDutyIntegrationUrl: 'https://events.pagerduty.com/integration/...',
});
```

## Cost Allocation Tags

### Standard Tags

All resources are tagged with the following cost allocation tags:

- **Environment**: `dev`, `staging`, `production`
- **Project**: `TravelAI`
- **Component**: Resource type (e.g., `Lambda`, `Database`, `API`)
- **CostCenter**: Cost center identifier
- **ManagedBy**: `CDK`
- **Owner**: Team or individual responsible

### Enabling Cost Allocation Tags in AWS

1. Navigate to **AWS Billing Console** → **Cost Allocation Tags**
2. Activate the following tags:
   - `Environment`
   - `Project`
   - `Component`
   - `CostCenter`
   - `Owner`
3. Wait 24 hours for tags to appear in Cost Explorer

### Viewing Costs by Tag

1. Open **AWS Cost Explorer**
2. Select **Group by** → **Tag**
3. Choose the tag to analyze (e.g., `Component`, `Environment`)
4. View cost breakdown by tag value

## Cost Monitoring Dashboard

### AWS Cost Explorer

Use Cost Explorer to analyze spending patterns:

1. **Monthly Cost Trends**
   - Navigate to Cost Explorer
   - Select "Monthly" view
   - Group by Service or Tag

2. **Service-Level Analysis**
   - Group by Service
   - Filter by Environment tag
   - Identify top cost drivers

3. **Forecasting**
   - Enable "Show forecasted costs"
   - Review projected monthly spend
   - Compare against budgets

### CloudWatch Cost Metrics

Custom CloudWatch metrics track application-specific costs:

```typescript
// Example: Track Lambda invocation costs
const lambdaCostMetric = new cloudwatch.Metric({
  namespace: 'AWS/Lambda',
  metricName: 'EstimatedCharges',
  statistic: 'Maximum',
  period: cdk.Duration.hours(6),
});
```

### Cost Anomaly Detection

AWS Cost Anomaly Detection automatically identifies unusual spending:

1. Navigate to **AWS Cost Management** → **Cost Anomaly Detection**
2. Create a monitor for the Travel AI application
3. Set alert threshold (e.g., $50 or 10% increase)
4. Configure SNS topic for notifications

## Cost Optimization Strategies

### Lambda Optimization

1. **Right-Size Memory**
   - Use AWS Lambda Power Tuning tool
   - Monitor memory utilization in CloudWatch
   - Adjust memory settings in `config.ts`

2. **Reduce Cold Starts**
   - Use provisioned concurrency for critical functions
   - Implement Lambda SnapStart (Java only)
   - Minimize deployment package size

3. **Optimize Execution Time**
   - Profile function performance
   - Reduce external API calls
   - Use connection pooling
   - Implement caching

4. **Use ARM Architecture**
   - Configure `architecture: "arm64"` in Lambda settings
   - 20% cost savings vs x86_64
   - Already configured in production

### DynamoDB Optimization

1. **Choose Correct Billing Mode**
   - **On-Demand**: Unpredictable traffic, low volume
   - **Provisioned**: Predictable traffic, high volume
   - Current: On-Demand (PAY_PER_REQUEST)

2. **Optimize Table Design**
   - Use composite keys to reduce queries
   - Implement single-table design
   - Avoid hot partitions

3. **Enable Auto Scaling** (Provisioned mode)
   - Set target utilization to 70%
   - Configure min/max capacity
   - Monitor throttling metrics

4. **Use DynamoDB Streams Efficiently**
   - Process records in batches
   - Filter events at the source
   - Disable streams if not needed

### API Gateway Optimization

1. **Enable Caching**
   - Cache GET requests
   - Set appropriate TTL (5-15 minutes)
   - Invalidate cache on updates
   - Already enabled in production

2. **Implement Throttling**
   - Protect backend from overload
   - Set per-client rate limits
   - Use API keys for tracking

3. **Optimize Payload Size**
   - Use compression
   - Implement pagination
   - Return only required fields

### CloudWatch Optimization

1. **Optimize Log Retention**
   - Dev: 7 days
   - Staging: 30 days
   - Production: 90 days
   - Export old logs to S3

2. **Reduce Log Volume**
   - Log only errors in production
   - Use structured logging
   - Implement log sampling

3. **Optimize Metrics**
   - Use metric filters instead of custom metrics
   - Aggregate metrics before publishing
   - Reduce metric resolution

4. **X-Ray Sampling**
   - Use sampling rules
   - Sample 5% of requests in production
   - Sample 100% of errors

### S3 Optimization

1. **Lifecycle Policies**
   - Transition to Infrequent Access after 30 days
   - Move to Glacier after 90 days
   - Delete old logs after retention period

2. **Intelligent Tiering**
   - Enable for unpredictable access patterns
   - Automatic cost optimization
   - No retrieval fees

### Data Transfer Optimization

1. **Use CloudFront CDN**
   - Cache static assets
   - Reduce origin requests
   - Lower data transfer costs

2. **Optimize API Responses**
   - Compress responses (gzip)
   - Implement pagination
   - Use GraphQL for flexible queries

3. **Regional Considerations**
   - Deploy in same region as users
   - Minimize cross-region transfers
   - Use VPC endpoints for AWS services

## Budget Management Procedures

### Monthly Budget Review

Perform monthly budget reviews:

1. **Review Actual vs Budget**
   - Compare actual spend to budget
   - Identify variances
   - Analyze trends

2. **Analyze Cost Drivers**
   - Identify top services by cost
   - Review unusual spikes
   - Investigate anomalies

3. **Forecast Next Month**
   - Project costs based on trends
   - Account for planned changes
   - Adjust budgets if needed

4. **Document Findings**
   - Record cost optimization actions
   - Track savings achieved
   - Share with stakeholders

### Responding to Budget Alerts

#### 50% Alert (Info)
- **Action**: Monitor trends
- **Timeline**: Review within 1 week
- **Response**: No immediate action required

#### 80% Alert (Warning)
- **Action**: Investigate cost drivers
- **Timeline**: Review within 24 hours
- **Response**: 
  - Identify top cost services
  - Review recent changes
  - Implement quick wins

#### 100% Alert (Critical)
- **Action**: Immediate investigation
- **Timeline**: Review within 1 hour
- **Response**:
  - Identify root cause
  - Implement cost controls
  - Consider temporary limits
  - Escalate to management

#### 120% Alert (Critical Overspend)
- **Action**: Emergency response
- **Timeline**: Immediate
- **Response**:
  - Stop non-essential services
  - Implement spending limits
  - Emergency team meeting
  - Executive notification

### Budget Adjustment Process

To adjust budgets:

1. **Analyze Requirements**
   - Review historical spending
   - Project future needs
   - Justify increase/decrease

2. **Update Configuration**
   - Modify `budget-stack.ts`
   - Update documentation
   - Create change request

3. **Get Approval**
   - Finance team approval
   - Management sign-off
   - Document decision

4. **Deploy Changes**
   - Test in dev environment
   - Deploy to staging
   - Deploy to production

5. **Monitor Impact**
   - Track new budget performance
   - Adjust alerts if needed
   - Document lessons learned

### Cost Optimization Workflow

1. **Identify Opportunity**
   - Review Cost Explorer
   - Analyze CloudWatch metrics
   - Check AWS Trusted Advisor

2. **Estimate Savings**
   - Calculate potential savings
   - Assess implementation effort
   - Prioritize by ROI

3. **Implement Changes**
   - Test in dev environment
   - Validate functionality
   - Deploy to production

4. **Measure Results**
   - Compare before/after costs
   - Validate savings achieved
   - Document for future reference

## Additional Resources

### AWS Cost Management Tools

- **AWS Cost Explorer**: Visualize and analyze costs
- **AWS Budgets**: Set custom budgets and alerts
- **AWS Cost Anomaly Detection**: Detect unusual spending
- **AWS Trusted Advisor**: Cost optimization recommendations
- **AWS Compute Optimizer**: Right-sizing recommendations

### Documentation Links

- [AWS Budgets Documentation](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)
- [AWS Cost Explorer](https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html)
- [Cost Allocation Tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html)
- [Lambda Cost Optimization](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [DynamoDB Cost Optimization](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/CostOptimization.html)

### Internal Documentation

- [Monitoring Stack Documentation](./monitoring-stack.md)
- [SNS Alert Configuration](./sns-alert-configuration.md)
- [CloudWatch Dashboards Guide](./dashboard-usage-guide.md)
- [Log Analysis Procedures](./log-analysis-procedures.md)

## Support

For questions or issues related to cost monitoring:

- **Slack**: #travel-ai-ops
- **Email**: ops-team@example.com
- **On-Call**: PagerDuty escalation policy
