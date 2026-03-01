import * as cdk from 'aws-cdk-lib';
import * as budgets from 'aws-cdk-lib/aws-budgets';
import * as sns from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface BudgetStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
  criticalAlertTopic: sns.Topic;
  warningAlertTopic: sns.Topic;
  infoAlertTopic: sns.Topic;
}

/**
 * Budget configuration interface
 */
interface BudgetConfig {
  name: string;
  amount: number;
  unit: string;
  timeUnit: string;
  costFilters?: Record<string, string[]>;
  thresholds: Array<{
    percentage: number;
    notificationType: 'ACTUAL' | 'FORECASTED';
    topic: sns.Topic;
  }>;
}

/**
 * Budget Stack - AWS Budgets for Cost Control
 * 
 * Creates comprehensive cost monitoring and budget alerts:
 * - Monthly total cost budget
 * - Service-specific budgets (Lambda, DynamoDB, API Gateway, CloudWatch)
 * - Environment-specific budgets
 * - Multi-threshold alerts (50%, 80%, 100%, 120%)
 * - Cost allocation tags for tracking
 */
export class BudgetStack extends cdk.NestedStack {
  public readonly monthlyBudget: budgets.CfnBudget;
  public readonly lambdaBudget: budgets.CfnBudget;
  public readonly dynamoDbBudget: budgets.CfnBudget;
  public readonly apiGatewayBudget: budgets.CfnBudget;
  public readonly cloudWatchBudget: budgets.CfnBudget;

  constructor(scope: Construct, id: string, props: BudgetStackProps) {
    super(scope, id, props);

    const { config, criticalAlertTopic, warningAlertTopic, infoAlertTopic } = props;

    // Get budget amounts based on environment
    const budgetAmounts = this.getBudgetAmounts(config.stage);

    // ========== Monthly Total Budget ==========
    
    const monthlyBudgetConfig: BudgetConfig = {
      name: `travel-ai-monthly-total-${config.stage}`,
      amount: budgetAmounts.monthly,
      unit: 'USD',
      timeUnit: 'MONTHLY',
      thresholds: [
        { percentage: 50, notificationType: 'ACTUAL', topic: infoAlertTopic },
        { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
        { percentage: 90, notificationType: 'FORECASTED', topic: warningAlertTopic },
        { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
        { percentage: 120, notificationType: 'ACTUAL', topic: criticalAlertTopic },
      ],
    };

    this.monthlyBudget = this.createBudget(
      'MonthlyTotalBudget',
      monthlyBudgetConfig,
      config
    );

    // ========== Lambda Service Budget ==========
    
    const lambdaBudgetConfig: BudgetConfig = {
      name: `travel-ai-lambda-${config.stage}`,
      amount: budgetAmounts.lambda,
      unit: 'USD',
      timeUnit: 'MONTHLY',
      costFilters: {
        Service: ['AWS Lambda'],
      },
      thresholds: [
        { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
        { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
      ],
    };

    this.lambdaBudget = this.createBudget(
      'LambdaServiceBudget',
      lambdaBudgetConfig,
      config
    );

    // ========== DynamoDB Service Budget ==========
    
    const dynamoDbBudgetConfig: BudgetConfig = {
      name: `travel-ai-dynamodb-${config.stage}`,
      amount: budgetAmounts.dynamodb,
      unit: 'USD',
      timeUnit: 'MONTHLY',
      costFilters: {
        Service: ['Amazon DynamoDB'],
      },
      thresholds: [
        { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
        { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
      ],
    };

    this.dynamoDbBudget = this.createBudget(
      'DynamoDbServiceBudget',
      dynamoDbBudgetConfig,
      config
    );

    // ========== API Gateway Service Budget ==========
    
    const apiGatewayBudgetConfig: BudgetConfig = {
      name: `travel-ai-apigateway-${config.stage}`,
      amount: budgetAmounts.apiGateway,
      unit: 'USD',
      timeUnit: 'MONTHLY',
      costFilters: {
        Service: ['Amazon API Gateway'],
      },
      thresholds: [
        { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
        { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
      ],
    };

    this.apiGatewayBudget = this.createBudget(
      'ApiGatewayServiceBudget',
      apiGatewayBudgetConfig,
      config
    );

    // ========== CloudWatch Service Budget ==========
    
    const cloudWatchBudgetConfig: BudgetConfig = {
      name: `travel-ai-cloudwatch-${config.stage}`,
      amount: budgetAmounts.cloudwatch,
      unit: 'USD',
      timeUnit: 'MONTHLY',
      costFilters: {
        Service: ['Amazon CloudWatch', 'AWS X-Ray'],
      },
      thresholds: [
        { percentage: 80, notificationType: 'ACTUAL', topic: warningAlertTopic },
        { percentage: 100, notificationType: 'ACTUAL', topic: criticalAlertTopic },
      ],
    };

    this.cloudWatchBudget = this.createBudget(
      'CloudWatchServiceBudget',
      cloudWatchBudgetConfig,
      config
    );

    // Add tags for cost allocation
    cdk.Tags.of(this).add('Component', 'Budget');
    cdk.Tags.of(this).add('Stage', config.stage);
    cdk.Tags.of(this).add('CostCenter', config.tags.CostCenter || config.stage);
    cdk.Tags.of(this).add('Project', config.tags.Project || 'TravelAI');

    // Outputs
    new cdk.CfnOutput(this, 'MonthlyBudgetName', {
      value: monthlyBudgetConfig.name,
      description: 'Monthly Total Budget Name',
      exportName: `TravelAI-MonthlyBudgetName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'MonthlyBudgetAmount', {
      value: budgetAmounts.monthly.toString(),
      description: 'Monthly Total Budget Amount (USD)',
      exportName: `TravelAI-MonthlyBudgetAmount-${config.stage}`,
    });
  }

  /**
   * Create a budget with notifications
   */
  private createBudget(
    id: string,
    budgetConfig: BudgetConfig,
    config: EnvironmentConfig
  ): budgets.CfnBudget {
    // Build notifications array
    const notifications: budgets.CfnBudget.NotificationWithSubscribersProperty[] = 
      budgetConfig.thresholds.map((threshold, index) => {
        const subscribers: budgets.CfnBudget.SubscriberProperty[] = [
          {
            subscriptionType: 'SNS',
            address: threshold.topic.topicArn,
          },
        ];

        // Add email subscriber if configured
        if (config.alertEmail) {
          subscribers.push({
            subscriptionType: 'EMAIL',
            address: config.alertEmail,
          });
        }

        return {
          notification: {
            notificationType: threshold.notificationType,
            comparisonOperator: 'GREATER_THAN',
            threshold: threshold.percentage,
            thresholdType: 'PERCENTAGE',
          },
          subscribers,
        };
      });

    // Create budget
    const budget = new budgets.CfnBudget(this, id, {
      budget: {
        budgetName: budgetConfig.name,
        budgetType: 'COST',
        timeUnit: budgetConfig.timeUnit,
        budgetLimit: {
          amount: budgetConfig.amount,
          unit: budgetConfig.unit,
        },
        costFilters: budgetConfig.costFilters,
        costTypes: {
          includeCredit: false,
          includeDiscount: true,
          includeOtherSubscription: true,
          includeRecurring: true,
          includeRefund: false,
          includeSubscription: true,
          includeSupport: false,
          includeTax: false,
          includeUpfront: true,
          useBlended: false,
        },
      },
      notificationsWithSubscribers: notifications,
    });

    return budget;
  }

  /**
   * Get budget amounts based on environment
   */
  private getBudgetAmounts(stage: string): {
    monthly: number;
    lambda: number;
    dynamodb: number;
    apiGateway: number;
    cloudwatch: number;
  } {
    // Budget amounts in USD per month
    const budgets = {
      dev: {
        monthly: 500,
        lambda: 100,
        dynamodb: 150,
        apiGateway: 50,
        cloudwatch: 50,
      },
      staging: {
        monthly: 1000,
        lambda: 200,
        dynamodb: 300,
        apiGateway: 100,
        cloudwatch: 100,
      },
      prod: {
        monthly: 5000,
        lambda: 1000,
        dynamodb: 1500,
        apiGateway: 500,
        cloudwatch: 300,
      },
      production: {
        monthly: 5000,
        lambda: 1000,
        dynamodb: 1500,
        apiGateway: 500,
        cloudwatch: 300,
      },
    };

    return budgets[stage as keyof typeof budgets] || budgets.dev;
  }
}
