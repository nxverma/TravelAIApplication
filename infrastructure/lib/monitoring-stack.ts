import * as cdk from 'aws-cdk-lib';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import * as actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as chatbot from 'aws-cdk-lib/aws-chatbot';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface MonitoringStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
  usersTable: dynamodb.Table;
  bookingsTable: dynamodb.Table;
  travelDataTable: dynamodb.Table;
  apiGatewayId?: string;
  lambdaFunctionNames?: {
    auth?: string[];
    search?: string[];
    recommendations?: string[];
    booking?: string[];
    notifications?: string[];
  };
  slackWorkspaceId?: string;
  slackChannelId?: string;
  pagerDutyIntegrationUrl?: string;
}

/**
 * Monitoring Stack - CloudWatch Log Groups and Alarms
 * 
 * Creates monitoring infrastructure for the Travel AI application:
 * - Log groups for different services (API, Lambda, Auth)
 * - CloudWatch alarms for critical metrics
 * - SNS topics for alarm notifications with severity-based routing
 * - Dashboards for operational visibility
 * - Slack and PagerDuty integrations for incident management
 */
export class MonitoringStack extends cdk.NestedStack {
  public readonly alarmTopic: sns.Topic; // Legacy - kept for backward compatibility
  public readonly criticalAlertTopic: sns.Topic;
  public readonly warningAlertTopic: sns.Topic;
  public readonly infoAlertTopic: sns.Topic;
  public readonly apiLogGroup: logs.LogGroup;
  public readonly lambdaLogGroup: logs.LogGroup;
  public readonly authLogGroup: logs.LogGroup;
  public readonly applicationLogGroup: logs.LogGroup;
  public readonly overviewDashboard: cloudwatch.Dashboard;
  public readonly apiLambdaDashboard: cloudwatch.Dashboard;
  public readonly databaseDashboard: cloudwatch.Dashboard;
  public readonly logExportBucket: s3.Bucket;
  public readonly slackChatbot?: chatbot.SlackChannelConfiguration;

  constructor(scope: Construct, id: string, props: MonitoringStackProps) {
    super(scope, id, props);

    const { config, usersTable, bookingsTable, travelDataTable } = props;

    // ========== SNS Topics for Alert Routing ==========
    
    // Critical Alerts Topic (PagerDuty + Slack + Email)
    this.criticalAlertTopic = new sns.Topic(this, 'CriticalAlertTopic', {
      topicName: `travel-ai-critical-alerts-${config.stage}`,
      displayName: `Travel AI Critical Alerts - ${config.stage}`,
      fifo: false,
    });

    // Warning Alerts Topic (Slack + Email)
    this.warningAlertTopic = new sns.Topic(this, 'WarningAlertTopic', {
      topicName: `travel-ai-warning-alerts-${config.stage}`,
      displayName: `Travel AI Warning Alerts - ${config.stage}`,
      fifo: false,
    });

    // Info Alerts Topic (Email only)
    this.infoAlertTopic = new sns.Topic(this, 'InfoAlertTopic', {
      topicName: `travel-ai-info-alerts-${config.stage}`,
      displayName: `Travel AI Info Alerts - ${config.stage}`,
      fifo: false,
    });

    // Legacy alarm topic - points to critical for backward compatibility
    this.alarmTopic = this.criticalAlertTopic;

    // ========== Email Subscriptions ==========
    
    if (config.alertEmail) {
      // Critical alerts - email subscription
      this.criticalAlertTopic.addSubscription(
        new subscriptions.EmailSubscription(config.alertEmail, {
          json: false,
        })
      );

      // Warning alerts - email subscription
      this.warningAlertTopic.addSubscription(
        new subscriptions.EmailSubscription(config.alertEmail, {
          json: false,
        })
      );

      // Info alerts - email subscription
      this.infoAlertTopic.addSubscription(
        new subscriptions.EmailSubscription(config.alertEmail, {
          json: false,
        })
      );
    }

    // ========== PagerDuty Integration ==========
    
    if (props.pagerDutyIntegrationUrl) {
      // PagerDuty receives critical alerts only
      this.criticalAlertTopic.addSubscription(
        new subscriptions.UrlSubscription(props.pagerDutyIntegrationUrl, {
          protocol: sns.SubscriptionProtocol.HTTPS,
          rawMessageDelivery: false,
        })
      );
    }

    // ========== Slack Integration via AWS Chatbot ==========
    
    if (props.slackWorkspaceId && props.slackChannelId) {
      // Create IAM role for Chatbot
      const chatbotRole = new iam.Role(this, 'ChatbotRole', {
        assumedBy: new iam.ServicePrincipal('chatbot.amazonaws.com'),
        description: 'Role for AWS Chatbot to send notifications to Slack',
      });

      // Grant read-only CloudWatch permissions
      chatbotRole.addToPolicy(
        new iam.PolicyStatement({
          effect: iam.Effect.ALLOW,
          actions: [
            'cloudwatch:Describe*',
            'cloudwatch:Get*',
            'cloudwatch:List*',
          ],
          resources: ['*'],
        })
      );

      // Create Slack channel configuration for critical and warning alerts
      this.slackChatbot = new chatbot.SlackChannelConfiguration(this, 'SlackChannel', {
        slackChannelConfigurationName: `travel-ai-alerts-${config.stage}`,
        slackWorkspaceId: props.slackWorkspaceId,
        slackChannelId: props.slackChannelId,
        role: chatbotRole,
        notificationTopics: [this.criticalAlertTopic, this.warningAlertTopic],
        loggingLevel: chatbot.LoggingLevel.INFO,
        logRetention: logs.RetentionDays.ONE_WEEK,
      });
    }

    // Create log groups for different services
    this.apiLogGroup = new logs.LogGroup(this, 'ApiLogGroup', {
      logGroupName: `/aws/travel-ai/api/${config.stage}`,
      retention: this.getRetentionDays(config.logRetentionDays),
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
    });

    this.lambdaLogGroup = new logs.LogGroup(this, 'LambdaLogGroup', {
      logGroupName: `/aws/travel-ai/lambda/${config.stage}`,
      retention: this.getRetentionDays(config.logRetentionDays),
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
    });

    this.authLogGroup = new logs.LogGroup(this, 'AuthLogGroup', {
      logGroupName: `/aws/travel-ai/auth/${config.stage}`,
      retention: this.getRetentionDays(config.logRetentionDays),
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
    });

    this.applicationLogGroup = new logs.LogGroup(this, 'ApplicationLogGroup', {
      logGroupName: `/aws/travel-ai/application/${config.stage}`,
      retention: this.getRetentionDays(config.logRetentionDays),
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
    });

    // Create S3 bucket for log export and long-term storage
    this.logExportBucket = new s3.Bucket(this, 'LogExportBucket', {
      bucketName: `travel-ai-logs-${config.stage}-${cdk.Aws.ACCOUNT_ID}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: config.stage === 'prod',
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
        {
          id: 'DeleteOldLogs',
          enabled: true,
          expiration: cdk.Duration.days(config.stage === 'prod' ? 2555 : 365), // 7 years for prod, 1 year for others
        },
      ],
      removalPolicy: config.stage === 'prod' 
        ? cdk.RemovalPolicy.RETAIN 
        : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: config.stage !== 'prod',
    });

    // Grant CloudWatch Logs permission to export to S3
    // GetBucketAcl permission (no conditions)
    this.logExportBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        principals: [new iam.ServicePrincipal('logs.amazonaws.com')],
        actions: ['s3:GetBucketAcl'],
        resources: [this.logExportBucket.bucketArn],
      })
    );

    // PutObject permission (with ACL condition)
    this.logExportBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        principals: [new iam.ServicePrincipal('logs.amazonaws.com')],
        actions: ['s3:PutObject'],
        resources: [`${this.logExportBucket.bucketArn}/*`],
        conditions: {
          StringEquals: {
            's3:x-amz-acl': 'bucket-owner-full-control',
          },
        },
      })
    );

    // Create Lambda function for automated log export
    const logExportFunction = new lambda.Function(this, 'LogExportFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
const { CloudWatchLogsClient, CreateExportTaskCommand } = require('@aws-sdk/client-cloudwatch-logs');

const client = new CloudWatchLogsClient({});

exports.handler = async (event) => {
  const logGroups = [
    '${this.apiLogGroup.logGroupName}',
    '${this.lambdaLogGroup.logGroupName}',
    '${this.authLogGroup.logGroupName}',
    '${this.applicationLogGroup.logGroupName}',
  ];
  
  const now = Date.now();
  const oneDayAgo = now - (24 * 60 * 60 * 1000);
  
  const results = [];
  
  for (const logGroupName of logGroups) {
    try {
      const command = new CreateExportTaskCommand({
        logGroupName,
        from: oneDayAgo,
        to: now,
        destination: '${this.logExportBucket.bucketName}',
        destinationPrefix: logGroupName.replace(/\\//g, '-'),
      });
      
      const response = await client.send(command);
      results.push({ logGroupName, taskId: response.taskId, status: 'success' });
    } catch (error) {
      console.error(\`Failed to export \${logGroupName}:\`, error);
      results.push({ logGroupName, error: error.message, status: 'failed' });
    }
  }
  
  return {
    statusCode: 200,
    body: JSON.stringify({ results }),
  };
};
      `),
      timeout: cdk.Duration.minutes(5),
      environment: {
        LOG_EXPORT_BUCKET: this.logExportBucket.bucketName,
      },
    });

    // Grant permissions to the Lambda function
    this.logExportBucket.grantWrite(logExportFunction);
    logExportFunction.addToRolePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'logs:CreateExportTask',
          'logs:DescribeExportTasks',
          'logs:DescribeLogGroups',
        ],
        resources: ['*'],
      })
    );

    // Schedule daily log export (runs at 2 AM UTC)
    const exportRule = new events.Rule(this, 'DailyLogExportRule', {
      schedule: events.Schedule.cron({
        minute: '0',
        hour: '2',
        day: '*',
        month: '*',
        year: '*',
      }),
      description: 'Daily export of CloudWatch Logs to S3',
    });
    exportRule.addTarget(new targets.LambdaFunction(logExportFunction));

    // Create metric filters for error tracking
    const apiErrorMetric = this.apiLogGroup.addMetricFilter('ApiErrorMetric', {
      filterPattern: logs.FilterPattern.anyTerm('ERROR', 'Error', 'error'),
      metricNamespace: `TravelAI/${config.stage}`,
      metricName: 'ApiErrors',
      metricValue: '1',
      defaultValue: 0,
    });

    const lambdaErrorMetric = this.lambdaLogGroup.addMetricFilter('LambdaErrorMetric', {
      filterPattern: logs.FilterPattern.anyTerm('ERROR', 'Error', 'error'),
      metricNamespace: `TravelAI/${config.stage}`,
      metricName: 'LambdaErrors',
      metricValue: '1',
      defaultValue: 0,
    });

    // Create comprehensive CloudWatch alarms
    this.createAlarms(
      config,
      usersTable,
      bookingsTable,
      travelDataTable,
      apiErrorMetric,
      lambdaErrorMetric,
      this.criticalAlertTopic,
      this.warningAlertTopic,
      this.infoAlertTopic
    );

    // Create CloudWatch Dashboards
    this.overviewDashboard = this.createOverviewDashboard(
      config,
      usersTable,
      bookingsTable,
      travelDataTable,
      apiErrorMetric,
      lambdaErrorMetric
    );

    this.apiLambdaDashboard = this.createApiLambdaDashboard(
      config,
      apiErrorMetric,
      lambdaErrorMetric
    );

    this.databaseDashboard = this.createDatabaseDashboard(
      config,
      usersTable,
      bookingsTable,
      travelDataTable
    );

    // Add tags
    cdk.Tags.of(this).add('Component', 'Monitoring');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Outputs
    new cdk.CfnOutput(this, 'AlarmTopicArn', {
      value: this.alarmTopic.topicArn,
      description: 'SNS Topic ARN for CloudWatch Alarms (Legacy - Critical)',
      exportName: `TravelAI-AlarmTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'CriticalAlertTopicArn', {
      value: this.criticalAlertTopic.topicArn,
      description: 'SNS Topic ARN for Critical Alerts',
      exportName: `TravelAI-CriticalAlertTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'WarningAlertTopicArn', {
      value: this.warningAlertTopic.topicArn,
      description: 'SNS Topic ARN for Warning Alerts',
      exportName: `TravelAI-WarningAlertTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'InfoAlertTopicArn', {
      value: this.infoAlertTopic.topicArn,
      description: 'SNS Topic ARN for Info Alerts',
      exportName: `TravelAI-InfoAlertTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'ApiLogGroupName', {
      value: this.apiLogGroup.logGroupName,
      description: 'API Log Group Name',
      exportName: `TravelAI-ApiLogGroupName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'LambdaLogGroupName', {
      value: this.lambdaLogGroup.logGroupName,
      description: 'Lambda Log Group Name',
      exportName: `TravelAI-LambdaLogGroupName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'AuthLogGroupName', {
      value: this.authLogGroup.logGroupName,
      description: 'Auth Log Group Name',
      exportName: `TravelAI-AuthLogGroupName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'ApplicationLogGroupName', {
      value: this.applicationLogGroup.logGroupName,
      description: 'Application Log Group Name',
      exportName: `TravelAI-ApplicationLogGroupName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'OverviewDashboardName', {
      value: this.overviewDashboard.dashboardName,
      description: 'Overview Dashboard Name',
      exportName: `TravelAI-OverviewDashboardName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'ApiLambdaDashboardName', {
      value: this.apiLambdaDashboard.dashboardName,
      description: 'API & Lambda Dashboard Name',
      exportName: `TravelAI-ApiLambdaDashboardName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'DatabaseDashboardName', {
      value: this.databaseDashboard.dashboardName,
      description: 'Database Dashboard Name',
      exportName: `TravelAI-DatabaseDashboardName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'LogExportBucketName', {
      value: this.logExportBucket.bucketName,
      description: 'S3 Bucket for Log Export',
      exportName: `TravelAI-LogExportBucketName-${config.stage}`,
    });
  }

  /**
   * Create comprehensive CloudWatch alarms for all critical metrics
   * Alarms are routed to appropriate SNS topics based on severity
   */
  private createAlarms(
    config: EnvironmentConfig,
    usersTable: dynamodb.Table,
    bookingsTable: dynamodb.Table,
    travelDataTable: dynamodb.Table,
    apiErrorMetric: logs.MetricFilter,
    lambdaErrorMetric: logs.MetricFilter,
    criticalTopic: sns.Topic,
    warningTopic: sns.Topic,
    infoTopic: sns.Topic
  ): void {
    // Get environment-specific thresholds
    const thresholds = this.getAlarmThresholds(config.stage);

    // ========== API Gateway Alarms ==========

    // API 4XX Error Rate Alarm (WARNING)
    const api4xxAlarm = new cloudwatch.Alarm(this, 'Api4xxErrorAlarm', {
      alarmName: `travel-ai-api-4xx-errors-${config.stage}`,
      alarmDescription: 'Alert when API 4XX error rate exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/ApiGateway',
        metricName: '4XXError',
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.api4xxErrors,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    api4xxAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // API 5XX Error Rate Alarm (CRITICAL)
    const api5xxAlarm = new cloudwatch.Alarm(this, 'Api5xxErrorAlarm', {
      alarmName: `travel-ai-api-5xx-errors-${config.stage}`,
      alarmDescription: 'Alert when API 5XX error rate exceeds threshold (critical)',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/ApiGateway',
        metricName: '5XXError',
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.api5xxErrors,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    api5xxAlarm.addAlarmAction(new actions.SnsAction(criticalTopic));

    // API High Latency Alarm (p95) (WARNING)
    const apiLatencyAlarm = new cloudwatch.Alarm(this, 'ApiHighLatencyAlarm', {
      alarmName: `travel-ai-api-high-latency-${config.stage}`,
      alarmDescription: 'Alert when API p95 latency exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/ApiGateway',
        metricName: 'Latency',
        statistic: 'p95',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.apiLatencyMs,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    apiLatencyAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // ========== Lambda Alarms ==========

    // Lambda Error Rate Alarm (CRITICAL)
    const lambdaErrorAlarm = new cloudwatch.Alarm(this, 'LambdaErrorAlarm', {
      alarmName: `travel-ai-lambda-errors-${config.stage}`,
      alarmDescription: 'Alert when Lambda error count exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Errors',
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.lambdaErrors,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    lambdaErrorAlarm.addAlarmAction(new actions.SnsAction(criticalTopic));

    // Lambda Throttle Alarm (WARNING)
    const lambdaThrottleAlarm = new cloudwatch.Alarm(this, 'LambdaThrottleAlarm', {
      alarmName: `travel-ai-lambda-throttles-${config.stage}`,
      alarmDescription: 'Alert when Lambda functions are being throttled',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Throttles',
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.lambdaThrottles,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    lambdaThrottleAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // Lambda High Duration Alarm (p95) (WARNING)
    const lambdaDurationAlarm = new cloudwatch.Alarm(this, 'LambdaHighDurationAlarm', {
      alarmName: `travel-ai-lambda-high-duration-${config.stage}`,
      alarmDescription: 'Alert when Lambda p95 duration exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Duration',
        statistic: 'p95',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.lambdaDurationMs,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    lambdaDurationAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // Lambda Concurrent Execution Alarm (WARNING)
    const lambdaConcurrentAlarm = new cloudwatch.Alarm(this, 'LambdaConcurrentExecutionAlarm', {
      alarmName: `travel-ai-lambda-concurrent-execution-${config.stage}`,
      alarmDescription: 'Alert when Lambda concurrent executions approach limit',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'ConcurrentExecutions',
        statistic: 'maximum',
        period: cdk.Duration.minutes(1),
      }),
      threshold: thresholds.lambdaConcurrentExecutions,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    lambdaConcurrentAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // ========== DynamoDB Alarms ==========

    // Users Table Throttle Alarm (WARNING)
    const usersTableThrottleAlarm = new cloudwatch.Alarm(this, 'UsersTableThrottleAlarm', {
      alarmName: `travel-ai-users-table-throttle-${config.stage}`,
      alarmDescription: 'Alert when Users table experiences throttling',
      metric: usersTable.metricUserErrors({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.dynamoDbThrottles,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    usersTableThrottleAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // Bookings Table Throttle Alarm (WARNING)
    const bookingsTableThrottleAlarm = new cloudwatch.Alarm(this, 'BookingsTableThrottleAlarm', {
      alarmName: `travel-ai-bookings-table-throttle-${config.stage}`,
      alarmDescription: 'Alert when Bookings table experiences throttling',
      metric: bookingsTable.metricUserErrors({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.dynamoDbThrottles,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    bookingsTableThrottleAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // TravelData Table Throttle Alarm (WARNING)
    const travelDataTableThrottleAlarm = new cloudwatch.Alarm(this, 'TravelDataTableThrottleAlarm', {
      alarmName: `travel-ai-traveldata-table-throttle-${config.stage}`,
      alarmDescription: 'Alert when TravelData table experiences throttling',
      metric: travelDataTable.metricUserErrors({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.dynamoDbThrottles,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    travelDataTableThrottleAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // DynamoDB High Latency Alarm (Users Table) (WARNING)
    const usersTableLatencyAlarm = new cloudwatch.Alarm(this, 'UsersTableHighLatencyAlarm', {
      alarmName: `travel-ai-users-table-high-latency-${config.stage}`,
      alarmDescription: 'Alert when Users table latency exceeds threshold',
      metric: usersTable.metricSuccessfulRequestLatency({
        dimensionsMap: { Operation: 'GetItem' },
        statistic: 'average',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.dynamoDbLatencyMs,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    usersTableLatencyAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // DynamoDB System Errors Alarm (CRITICAL)
    const dynamoDbSystemErrorsAlarm = new cloudwatch.Alarm(this, 'DynamoDbSystemErrorsAlarm', {
      alarmName: `travel-ai-dynamodb-system-errors-${config.stage}`,
      alarmDescription: 'Alert when DynamoDB experiences system errors',
      metric: new cloudwatch.MathExpression({
        expression: 'users + bookings + travelData',
        usingMetrics: {
          users: usersTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: usersTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
          }),
          bookings: bookingsTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: bookingsTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
          }),
          travelData: travelDataTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: travelDataTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
          }),
        },
      }),
      threshold: thresholds.dynamoDbSystemErrors,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    dynamoDbSystemErrorsAlarm.addAlarmAction(new actions.SnsAction(criticalTopic));

    // ========== Application-Specific Alarms ==========

    // Low Booking Rate Alarm (INFO)
    const lowBookingRateAlarm = new cloudwatch.Alarm(this, 'LowBookingRateAlarm', {
      alarmName: `travel-ai-low-booking-rate-${config.stage}`,
      alarmDescription: 'Alert when booking rate drops below expected threshold',
      metric: new cloudwatch.Metric({
        namespace: `TravelAI/${config.stage}`,
        metricName: 'BookingsCreated',
        statistic: 'sum',
        period: cdk.Duration.hours(1),
      }),
      threshold: thresholds.minBookingsPerHour,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    });
    // Only enable for production
    if (config.stage === 'prod') {
      lowBookingRateAlarm.addAlarmAction(new actions.SnsAction(infoTopic));
    }

    // High Search Failure Rate Alarm (WARNING)
    const searchFailureAlarm = new cloudwatch.Alarm(this, 'HighSearchFailureAlarm', {
      alarmName: `travel-ai-high-search-failures-${config.stage}`,
      alarmDescription: 'Alert when search failure rate exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: `TravelAI/${config.stage}`,
        metricName: 'SearchFailures',
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.searchFailures,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    searchFailureAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // ========== X-Ray Alarms ==========

    // X-Ray High Error Rate Alarm (CRITICAL)
    const xrayErrorAlarm = new cloudwatch.Alarm(this, 'XRayHighErrorRateAlarm', {
      alarmName: `travel-ai-xray-high-error-rate-${config.stage}`,
      alarmDescription: 'Alert when X-Ray trace error rate exceeds threshold',
      metric: new cloudwatch.MathExpression({
        expression: '(faultCount / totalCount) * 100',
        usingMetrics: {
          faultCount: new cloudwatch.Metric({
            namespace: 'AWS/XRay',
            metricName: 'FaultCount',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
          }),
          totalCount: new cloudwatch.Metric({
            namespace: 'AWS/XRay',
            metricName: 'TraceCount',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
          }),
        },
      }),
      threshold: thresholds.xrayErrorRatePercent,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    xrayErrorAlarm.addAlarmAction(new actions.SnsAction(criticalTopic));

    // X-Ray High Latency Alarm (WARNING)
    const xrayLatencyAlarm = new cloudwatch.Alarm(this, 'XRayHighLatencyAlarm', {
      alarmName: `travel-ai-xray-high-latency-${config.stage}`,
      alarmDescription: 'Alert when X-Ray trace latency exceeds threshold',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/XRay',
        metricName: 'ResponseTime',
        statistic: 'p95',
        period: cdk.Duration.minutes(5),
      }),
      threshold: thresholds.xrayLatencyMs,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    xrayLatencyAlarm.addAlarmAction(new actions.SnsAction(warningTopic));

    // ========== Composite Alarms ==========

    // Critical System Health Composite Alarm (CRITICAL)
    const criticalSystemHealthAlarm = new cloudwatch.CompositeAlarm(this, 'CriticalSystemHealthAlarm', {
      compositeAlarmName: `travel-ai-critical-system-health-${config.stage}`,
      alarmDescription: 'Composite alarm for critical system health issues',
      alarmRule: cloudwatch.AlarmRule.anyOf(
        cloudwatch.AlarmRule.fromAlarm(api5xxAlarm, cloudwatch.AlarmState.ALARM),
        cloudwatch.AlarmRule.fromAlarm(lambdaErrorAlarm, cloudwatch.AlarmState.ALARM),
        cloudwatch.AlarmRule.fromAlarm(dynamoDbSystemErrorsAlarm, cloudwatch.AlarmState.ALARM)
      ),
    });
    criticalSystemHealthAlarm.addAlarmAction(new actions.SnsAction(criticalTopic));

    // Performance Degradation Composite Alarm (WARNING)
    const performanceDegradationAlarm = new cloudwatch.CompositeAlarm(this, 'PerformanceDegradationAlarm', {
      compositeAlarmName: `travel-ai-performance-degradation-${config.stage}`,
      alarmDescription: 'Composite alarm for performance degradation across services',
      alarmRule: cloudwatch.AlarmRule.allOf(
        cloudwatch.AlarmRule.fromAlarm(apiLatencyAlarm, cloudwatch.AlarmState.ALARM),
        cloudwatch.AlarmRule.fromAlarm(lambdaDurationAlarm, cloudwatch.AlarmState.ALARM)
      ),
    });
    performanceDegradationAlarm.addAlarmAction(new actions.SnsAction(warningTopic));
  }

  /**
   * Get environment-specific alarm thresholds
   */
  private getAlarmThresholds(stage: string): {
    api4xxErrors: number;
    api5xxErrors: number;
    apiLatencyMs: number;
    lambdaErrors: number;
    lambdaThrottles: number;
    lambdaDurationMs: number;
    lambdaConcurrentExecutions: number;
    dynamoDbThrottles: number;
    dynamoDbLatencyMs: number;
    dynamoDbSystemErrors: number;
    minBookingsPerHour: number;
    searchFailures: number;
    xrayErrorRatePercent: number;
    xrayLatencyMs: number;
  } {
    // Environment-specific thresholds based on SLAs and expected traffic
    const thresholds = {
      dev: {
        api4xxErrors: 50,
        api5xxErrors: 10,
        apiLatencyMs: 3000,
        lambdaErrors: 20,
        lambdaThrottles: 10,
        lambdaDurationMs: 25000,
        lambdaConcurrentExecutions: 50,
        dynamoDbThrottles: 10,
        dynamoDbLatencyMs: 100,
        dynamoDbSystemErrors: 5,
        minBookingsPerHour: 1,
        searchFailures: 20,
        xrayErrorRatePercent: 10,
        xrayLatencyMs: 3000,
      },
      staging: {
        api4xxErrors: 100,
        api5xxErrors: 20,
        apiLatencyMs: 2500,
        lambdaErrors: 30,
        lambdaThrottles: 15,
        lambdaDurationMs: 20000,
        lambdaConcurrentExecutions: 100,
        dynamoDbThrottles: 15,
        dynamoDbLatencyMs: 75,
        dynamoDbSystemErrors: 10,
        minBookingsPerHour: 5,
        searchFailures: 30,
        xrayErrorRatePercent: 8,
        xrayLatencyMs: 2500,
      },
      prod: {
        api4xxErrors: 200,
        api5xxErrors: 50,
        apiLatencyMs: 2000,
        lambdaErrors: 50,
        lambdaThrottles: 20,
        lambdaDurationMs: 15000,
        lambdaConcurrentExecutions: 800,
        dynamoDbThrottles: 20,
        dynamoDbLatencyMs: 50,
        dynamoDbSystemErrors: 15,
        minBookingsPerHour: 10,
        searchFailures: 50,
        xrayErrorRatePercent: 5,
        xrayLatencyMs: 2000,
      },
    };

    return thresholds[stage as keyof typeof thresholds] || thresholds.dev;
  }

  /**
   * Create Overview Dashboard
   * High-level metrics across all services
   */
  private createOverviewDashboard(
    config: EnvironmentConfig,
    usersTable: dynamodb.Table,
    bookingsTable: dynamodb.Table,
    travelDataTable: dynamodb.Table,
    apiErrorMetric: logs.MetricFilter,
    lambdaErrorMetric: logs.MetricFilter
  ): cloudwatch.Dashboard {
    const dashboard = new cloudwatch.Dashboard(this, 'OverviewDashboard', {
      dashboardName: `TravelAI-Overview-${config.stage}`,
    });

    // Row 1: Key Performance Indicators
    dashboard.addWidgets(
      new cloudwatch.SingleValueWidget({
        title: 'API Errors (Last Hour)',
        metrics: [apiErrorMetric.metric({
          statistic: 'sum',
          period: cdk.Duration.hours(1),
        })],
        width: 6,
        height: 3,
      }),
      new cloudwatch.SingleValueWidget({
        title: 'Lambda Errors (Last Hour)',
        metrics: [lambdaErrorMetric.metric({
          statistic: 'sum',
          period: cdk.Duration.hours(1),
        })],
        width: 6,
        height: 3,
      }),
      new cloudwatch.SingleValueWidget({
        title: 'Users Table Read Capacity',
        metrics: [usersTable.metricConsumedReadCapacityUnits({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
        })],
        width: 6,
        height: 3,
      }),
      new cloudwatch.SingleValueWidget({
        title: 'Bookings Table Write Capacity',
        metrics: [bookingsTable.metricConsumedWriteCapacityUnits({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
        })],
        width: 6,
        height: 3,
      })
    );

    // Row 2: Error Trends
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Error Trend',
        left: [apiErrorMetric.metric({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
          label: 'API Errors',
          color: cloudwatch.Color.RED,
        })],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Lambda Error Trend',
        left: [lambdaErrorMetric.metric({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
          label: 'Lambda Errors',
          color: cloudwatch.Color.ORANGE,
        })],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 3: DynamoDB Overview
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'DynamoDB Read Capacity',
        left: [
          usersTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Users Table',
            color: cloudwatch.Color.BLUE,
          }),
          bookingsTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Bookings Table',
            color: cloudwatch.Color.GREEN,
          }),
          travelDataTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'TravelData Table',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'DynamoDB Write Capacity',
        left: [
          usersTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Users Table',
            color: cloudwatch.Color.BLUE,
          }),
          bookingsTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Bookings Table',
            color: cloudwatch.Color.GREEN,
          }),
          travelDataTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'TravelData Table',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 4: Application Metrics
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'User Registrations',
        left: [
          new cloudwatch.Metric({
            namespace: `TravelAI/${config.stage}`,
            metricName: 'UserRegistrations',
            statistic: 'sum',
            period: cdk.Duration.hours(1),
            label: 'New Users',
            color: cloudwatch.Color.GREEN,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Bookings Created',
        left: [
          new cloudwatch.Metric({
            namespace: `TravelAI/${config.stage}`,
            metricName: 'BookingsCreated',
            statistic: 'sum',
            period: cdk.Duration.hours(1),
            label: 'New Bookings',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Search Queries',
        left: [
          new cloudwatch.Metric({
            namespace: `TravelAI/${config.stage}`,
            metricName: 'SearchQueries',
            statistic: 'sum',
            period: cdk.Duration.hours(1),
            label: 'Searches',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    return dashboard;
  }

  /**
   * Create API & Lambda Dashboard
   * Detailed API Gateway and Lambda metrics
   */
  private createApiLambdaDashboard(
    config: EnvironmentConfig,
    apiErrorMetric: logs.MetricFilter,
    lambdaErrorMetric: logs.MetricFilter
  ): cloudwatch.Dashboard {
    const dashboard = new cloudwatch.Dashboard(this, 'ApiLambdaDashboard', {
      dashboardName: `TravelAI-API-Lambda-${config.stage}`,
    });

    // API Gateway metrics (using generic metrics since we don't have the API Gateway ID)
    const apiNamespace = 'AWS/ApiGateway';
    
    // Row 1: API Gateway Request Metrics
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Request Count',
        left: [
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: 'Count',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Total Requests',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'API Error Rate',
        left: [
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: '4XXError',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: '4XX Errors',
            color: cloudwatch.Color.ORANGE,
          }),
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: '5XXError',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: '5XX Errors',
            color: cloudwatch.Color.RED,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 2: API Gateway Latency
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Latency (Percentiles)',
        left: [
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: 'Latency',
            statistic: 'p50',
            period: cdk.Duration.minutes(5),
            label: 'p50',
            color: cloudwatch.Color.GREEN,
          }),
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: 'Latency',
            statistic: 'p95',
            period: cdk.Duration.minutes(5),
            label: 'p95',
            color: cloudwatch.Color.ORANGE,
          }),
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: 'Latency',
            statistic: 'p99',
            period: cdk.Duration.minutes(5),
            label: 'p99',
            color: cloudwatch.Color.RED,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'API Integration Latency',
        left: [
          new cloudwatch.Metric({
            namespace: apiNamespace,
            metricName: 'IntegrationLatency',
            statistic: 'average',
            period: cdk.Duration.minutes(5),
            label: 'Avg Integration Latency',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      })
    );

    // Row 3: Lambda Function Metrics
    const lambdaNamespace = 'AWS/Lambda';
    
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Lambda Invocations',
        left: [
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Invocations',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Total Invocations',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Lambda Errors',
        left: [
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Errors',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Errors',
            color: cloudwatch.Color.RED,
          }),
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Throttles',
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Throttles',
            color: cloudwatch.Color.ORANGE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Lambda Concurrent Executions',
        left: [
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'ConcurrentExecutions',
            statistic: 'maximum',
            period: cdk.Duration.minutes(5),
            label: 'Max Concurrent',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 4: Lambda Duration
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Lambda Duration (Percentiles)',
        left: [
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Duration',
            statistic: 'p50',
            period: cdk.Duration.minutes(5),
            label: 'p50',
            color: cloudwatch.Color.GREEN,
          }),
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Duration',
            statistic: 'p95',
            period: cdk.Duration.minutes(5),
            label: 'p95',
            color: cloudwatch.Color.ORANGE,
          }),
          new cloudwatch.Metric({
            namespace: lambdaNamespace,
            metricName: 'Duration',
            statistic: 'p99',
            period: cdk.Duration.minutes(5),
            label: 'p99',
            color: cloudwatch.Color.RED,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Lambda Error Rate %',
        left: [
          new cloudwatch.MathExpression({
            expression: '(errors / invocations) * 100',
            usingMetrics: {
              errors: new cloudwatch.Metric({
                namespace: lambdaNamespace,
                metricName: 'Errors',
                statistic: 'sum',
                period: cdk.Duration.minutes(5),
              }),
              invocations: new cloudwatch.Metric({
                namespace: lambdaNamespace,
                metricName: 'Invocations',
                statistic: 'sum',
                period: cdk.Duration.minutes(5),
              }),
            },
            label: 'Error Rate %',
            color: cloudwatch.Color.RED,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          label: 'Percentage',
          min: 0,
          max: 100,
        },
      })
    );

    // Row 5: Custom Application Errors
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Application Errors by Source',
        left: [
          apiErrorMetric.metric({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'API Errors',
            color: cloudwatch.Color.RED,
          }),
          lambdaErrorMetric.metric({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Lambda Errors',
            color: cloudwatch.Color.ORANGE,
          }),
        ],
        width: 24,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    return dashboard;
  }

  /**
   * Create Database Dashboard
   * DynamoDB performance metrics
   */
  private createDatabaseDashboard(
    config: EnvironmentConfig,
    usersTable: dynamodb.Table,
    bookingsTable: dynamodb.Table,
    travelDataTable: dynamodb.Table
  ): cloudwatch.Dashboard {
    const dashboard = new cloudwatch.Dashboard(this, 'DatabaseDashboard', {
      dashboardName: `TravelAI-Database-${config.stage}`,
    });

    // Row 1: Read Capacity Units
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Users Table - Read Capacity',
        left: [
          usersTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed RCU',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Bookings Table - Read Capacity',
        left: [
          bookingsTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed RCU',
            color: cloudwatch.Color.GREEN,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'TravelData Table - Read Capacity',
        left: [
          travelDataTable.metricConsumedReadCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed RCU',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 2: Write Capacity Units
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Users Table - Write Capacity',
        left: [
          usersTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed WCU',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Bookings Table - Write Capacity',
        left: [
          bookingsTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed WCU',
            color: cloudwatch.Color.GREEN,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'TravelData Table - Write Capacity',
        left: [
          travelDataTable.metricConsumedWriteCapacityUnits({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Consumed WCU',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 3: Latency Metrics
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Users Table - Latency',
        left: [
          usersTable.metricSuccessfulRequestLatency({
            dimensionsMap: { Operation: 'GetItem' },
            statistic: 'average',
            period: cdk.Duration.minutes(5),
            label: 'Avg Latency',
            color: cloudwatch.Color.BLUE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'Bookings Table - Latency',
        left: [
          bookingsTable.metricSuccessfulRequestLatency({
            dimensionsMap: { Operation: 'GetItem' },
            statistic: 'average',
            period: cdk.Duration.minutes(5),
            label: 'Avg Latency',
            color: cloudwatch.Color.GREEN,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'TravelData Table - Latency',
        left: [
          travelDataTable.metricSuccessfulRequestLatency({
            dimensionsMap: { Operation: 'GetItem' },
            statistic: 'average',
            period: cdk.Duration.minutes(5),
            label: 'Avg Latency',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 8,
        height: 6,
        leftYAxis: {
          label: 'Milliseconds',
          min: 0,
        },
      })
    );

    // Row 4: Throttle Events
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'DynamoDB Throttle Events',
        left: [
          usersTable.metricUserErrors({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Users Table',
            color: cloudwatch.Color.BLUE,
          }),
          bookingsTable.metricUserErrors({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Bookings Table',
            color: cloudwatch.Color.GREEN,
          }),
          travelDataTable.metricUserErrors({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'TravelData Table',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      }),
      new cloudwatch.GraphWidget({
        title: 'DynamoDB System Errors',
        left: [
          usersTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: usersTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Users Table',
            color: cloudwatch.Color.BLUE,
          }),
          bookingsTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: bookingsTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Bookings Table',
            color: cloudwatch.Color.GREEN,
          }),
          travelDataTable.metricSystemErrors({
            dimensionsMap: { Operation: 'GetItem', TableName: travelDataTable.tableName },
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'TravelData Table',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 12,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    // Row 5: Conditional Check Failures
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Conditional Check Failures',
        left: [
          usersTable.metricConditionalCheckFailedRequests({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Users Table',
            color: cloudwatch.Color.BLUE,
          }),
          bookingsTable.metricConditionalCheckFailedRequests({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'Bookings Table',
            color: cloudwatch.Color.GREEN,
          }),
          travelDataTable.metricConditionalCheckFailedRequests({
            statistic: 'sum',
            period: cdk.Duration.minutes(5),
            label: 'TravelData Table',
            color: cloudwatch.Color.PURPLE,
          }),
        ],
        width: 24,
        height: 6,
        leftYAxis: {
          min: 0,
        },
      })
    );

    return dashboard;
  }

  /**
   * Convert retention days to CloudWatch retention enum
   */
  private getRetentionDays(days: number): logs.RetentionDays {
    const retentionMap: Record<number, logs.RetentionDays> = {
      1: logs.RetentionDays.ONE_DAY,
      3: logs.RetentionDays.THREE_DAYS,
      5: logs.RetentionDays.FIVE_DAYS,
      7: logs.RetentionDays.ONE_WEEK,
      14: logs.RetentionDays.TWO_WEEKS,
      30: logs.RetentionDays.ONE_MONTH,
      60: logs.RetentionDays.TWO_MONTHS,
      90: logs.RetentionDays.THREE_MONTHS,
      120: logs.RetentionDays.FOUR_MONTHS,
      150: logs.RetentionDays.FIVE_MONTHS,
      180: logs.RetentionDays.SIX_MONTHS,
      365: logs.RetentionDays.ONE_YEAR,
      400: logs.RetentionDays.THIRTEEN_MONTHS,
      545: logs.RetentionDays.EIGHTEEN_MONTHS,
      731: logs.RetentionDays.TWO_YEARS,
      1827: logs.RetentionDays.FIVE_YEARS,
      3653: logs.RetentionDays.TEN_YEARS,
    };

    return retentionMap[days] || logs.RetentionDays.ONE_MONTH;
  }
}
