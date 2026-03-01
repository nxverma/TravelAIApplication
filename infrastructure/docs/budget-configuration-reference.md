# Budget Configuration Reference

## Quick Reference

### Current Budget Allocations

| Environment | Monthly Total | Lambda | DynamoDB | API Gateway | CloudWatch |
|-------------|---------------|--------|----------|-------------|------------|
| **Dev** | $500 | $100 | $150 | $50 | $50 |
| **Staging** | $1,000 | $200 | $300 | $100 | $100 |
| **Production** | $5,000 | $1,000 | $1,500 | $500 | $300 |

### Alert Thresholds

#### Monthly Total Budget
- **50%** → Info Alert (Email)
- **80%** → Warning Alert (Email + Slack)
- **90%** → Warning Alert - Forecasted (Email + Slack)
- **100%** → Critical Alert (Email + Slack + PagerDuty)
- **120%** → Critical Overspend Alert (Email + Slack + PagerDuty)

#### Service Budgets
- **80%** → Warning Alert (Email + Slack)
- **100%** → Critical Alert (Email + Slack + PagerDuty)

## Budget Modification Guide

### Step 1: Edit Budget Amounts

Edit `infrastructure/lib/budget-stack.ts`:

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
      monthly: 5000,    // ← Change this
      lambda: 1000,     // ← Change this
      dynamodb: 1500,   // ← Change this
      apiGateway: 500,  // ← Change this
      cloudwatch: 300,  // ← Change this
    },
    // ... other environments
  };
  return budgets[stage] || budgets.dev;
}
```

### Step 2: Deploy Changes

```bash
cd infrastructure
npm run deploy -- --context stage=prod
```

### Step 3: Verify Changes

```bash
aws budgets describe-budget \
  --account-id YOUR_ACCOUNT_ID \
  --budget-name travel-ai-monthly-total-prod
```

## Adding New Service Budgets

### Example: Adding S3 Budget

1. **Add to BudgetStack constructor**:

```typescript
// In infrastructure/lib/budget-stack.ts

// Add public property
public readonly s3Budget: budgets.CfnBudget;

// In constructor, after cloudWatchBudget
const s3BudgetConfig: BudgetConfig = {
  name: `travel-ai-s3-${config.stage}`,
  amount: budgetAmounts.s3,
  unit: 'USD',
  timeUnit: 'MONTHLY',
  costFilters: {
    Service: ['Amazon Simple Storage Service'],
  },
  thresholds: [
    { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
    { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
  ],
};

this.s3Budget = this.createBudget(
  'S3ServiceBudget',
  s3BudgetConfig,
  config
);
```

2. **Add to getBudgetAmounts method**:

```typescript
private getBudgetAmounts(stage: string): {
  monthly: number;
  lambda: number;
  dynamodb: number;
  apiGateway: number;
  cloudwatch: number;
  s3: number;  // ← Add this
} {
  const budgets = {
    prod: {
      monthly: 5000,
      lambda: 1000,
      dynamodb: 1500,
      apiGateway: 500,
      cloudwatch: 300,
      s3: 200,  // ← Add this
    },
    // ... other environments
  };
  return budgets[stage] || budgets.dev;
}
```

3. **Deploy**:

```bash
cd infrastructure
npm run deploy -- --context stage=prod
```

## Modifying Alert Thresholds

### Example: Change Monthly Budget Thresholds

Edit `infrastructure/lib/budget-stack.ts`:

```typescript
const monthlyBudgetConfig: BudgetConfig = {
  name: `travel-ai-monthly-total-${config.stage}`,
  amount: budgetAmounts.monthly,
  unit: 'USD',
  timeUnit: 'MONTHLY',
  thresholds: [
    { percentage: 60, notificationType: 'ACTUAL', topic: infoAlertTopic },     // Changed from 50
    { percentage: 85, notificationType: 'ACTUAL', topic: warningAlertTopic },  // Changed from 80
    { percentage: 95, notificationType: 'FORECASTED', topic: warningAlertTopic }, // Changed from 90
    { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
    { percentage: 110, notificationType: 'ACTUAL', topic: criticalAlertTopic }, // Changed from 120
  ],
};
```

## Environment-Specific Budgets

### Adding Environment-Specific Logic

```typescript
private getBudgetAmounts(stage: string): {
  monthly: number;
  lambda: number;
  dynamodb: number;
  apiGateway: number;
  cloudwatch: number;
} {
  // Base budgets
  const budgets = {
    dev: { monthly: 500, lambda: 100, dynamodb: 150, apiGateway: 50, cloudwatch: 50 },
    staging: { monthly: 1000, lambda: 200, dynamodb: 300, apiGateway: 100, cloudwatch: 100 },
    prod: { monthly: 5000, lambda: 1000, dynamodb: 1500, apiGateway: 500, cloudwatch: 300 },
    production: { monthly: 5000, lambda: 1000, dynamodb: 1500, apiGateway: 500, cloudwatch: 300 },
  };

  // Get base budget
  const baseBudget = budgets[stage as keyof typeof budgets] || budgets.dev;

  // Apply environment-specific multipliers
  if (stage === 'prod-eu') {
    return {
      monthly: baseBudget.monthly * 1.2,  // 20% higher for EU region
      lambda: baseBudget.lambda * 1.2,
      dynamodb: baseBudget.dynamodb * 1.2,
      apiGateway: baseBudget.apiGateway * 1.2,
      cloudwatch: baseBudget.cloudwatch * 1.2,
    };
  }

  return baseBudget;
}
```

## Cost Filters

### Available AWS Service Names

Common service names for cost filters:

```typescript
costFilters: {
  Service: [
    'AWS Lambda',
    'Amazon DynamoDB',
    'Amazon API Gateway',
    'Amazon CloudWatch',
    'AWS X-Ray',
    'Amazon Simple Storage Service',  // S3
    'Amazon Cognito',
    'Amazon Simple Notification Service',  // SNS
    'Amazon Simple Email Service',  // SES
    'AWS Secrets Manager',
    'Amazon Elastic Compute Cloud',  // EC2
    'Amazon Virtual Private Cloud',  // VPC
    'AWS Key Management Service',  // KMS
    'Amazon CloudFront',
    'Amazon Route 53',
  ],
}
```

### Multiple Filters

```typescript
costFilters: {
  Service: ['AWS Lambda', 'Amazon API Gateway'],
  TagKeyValue: ['Environment$production'],
}
```

## Notification Configuration

### Email Notifications

Configure in environment config:

```json
{
  "alertEmail": "ops-team@example.com"
}
```

### Slack Notifications

Configure in main stack:

```typescript
new TravelAIStack(app, 'Stack', {
  stage: 'prod',
  slackWorkspaceId: 'T1234567890',
  slackChannelId: 'C1234567890',
});
```

### PagerDuty Integration

Configure in main stack:

```typescript
new TravelAIStack(app, 'Stack', {
  stage: 'prod',
  pagerDutyIntegrationUrl: 'https://events.pagerduty.com/integration/...',
});
```

## Budget Types

### Cost Budget (Current)

Tracks actual AWS spending:

```typescript
budgetType: 'COST',
budgetLimit: {
  amount: 5000,
  unit: 'USD',
}
```

### Usage Budget

Tracks service usage (e.g., Lambda invocations):

```typescript
budgetType: 'USAGE',
budgetLimit: {
  amount: 1000000,  // 1 million invocations
  unit: 'UNITS',
},
costFilters: {
  Service: ['AWS Lambda'],
  UsageType: ['Lambda-GB-Second'],
}
```

### RI Utilization Budget

Tracks Reserved Instance utilization:

```typescript
budgetType: 'RI_UTILIZATION',
budgetLimit: {
  amount: 80,  // 80% utilization target
  unit: 'PERCENTAGE',
}
```

### Savings Plans Utilization Budget

Tracks Savings Plans utilization:

```typescript
budgetType: 'SAVINGS_PLANS_UTILIZATION',
budgetLimit: {
  amount: 90,  // 90% utilization target
  unit: 'PERCENTAGE',
}
```

## Time Periods

### Monthly Budget (Current)

```typescript
timeUnit: 'MONTHLY',
```

### Quarterly Budget

```typescript
timeUnit: 'QUARTERLY',
timePeriod: {
  start: '2024-01-01',
  end: '2024-03-31',
}
```

### Annual Budget

```typescript
timeUnit: 'ANNUALLY',
timePeriod: {
  start: '2024-01-01',
  end: '2024-12-31',
}
```

## Cost Types Configuration

### Current Configuration

```typescript
costTypes: {
  includeCredit: false,        // Exclude credits
  includeDiscount: true,       // Include discounts
  includeOtherSubscription: true,
  includeRecurring: true,
  includeRefund: false,        // Exclude refunds
  includeSubscription: true,
  includeSupport: false,       // Exclude support costs
  includeTax: false,           // Exclude taxes
  includeUpfront: true,
  useBlended: false,           // Use unblended costs
}
```

### Alternative: Include All Costs

```typescript
costTypes: {
  includeCredit: true,
  includeDiscount: true,
  includeOtherSubscription: true,
  includeRecurring: true,
  includeRefund: true,
  includeSubscription: true,
  includeSupport: true,
  includeTax: true,
  includeUpfront: true,
  useBlended: false,
}
```

## Troubleshooting

### Budget Not Updating

**Issue**: Budget changes not reflected in AWS Console

**Solution**:
1. Check CloudFormation stack status
2. Verify deployment completed successfully
3. Wait 5-10 minutes for AWS to propagate changes
4. Check CloudFormation events for errors

### Alerts Not Triggering

**Issue**: Budget threshold reached but no alert received

**Solution**:
1. Verify SNS topic subscriptions are confirmed
2. Check SNS topic permissions
3. Verify budget notification configuration
4. Check AWS Budgets console for alert history

### Incorrect Cost Tracking

**Issue**: Budget shows unexpected costs

**Solution**:
1. Review cost filters
2. Check cost types configuration
3. Verify service names in filters
4. Use AWS Cost Explorer to analyze costs

## Best Practices

1. **Start Conservative**: Begin with lower budgets and adjust based on actual usage
2. **Monitor Trends**: Review budget performance monthly
3. **Use Forecasting**: Enable forecasted alerts to get early warnings
4. **Tag Resources**: Ensure all resources are properly tagged for accurate tracking
5. **Document Changes**: Keep a changelog of budget modifications
6. **Test Alerts**: Periodically test alert notifications
7. **Review Regularly**: Conduct quarterly budget reviews
8. **Optimize Continuously**: Implement cost optimization strategies

## Resources

- [AWS Budgets Documentation](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)
- [Cost Monitoring Guide](./cost-monitoring-guide.md)
- [Cost Optimization Strategies](./cost-optimization-strategies.md)
- [AWS Service Names for Budgets](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/billing-what-is.html)
