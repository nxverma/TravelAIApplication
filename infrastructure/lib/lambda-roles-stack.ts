import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface LambdaRolesStackProps {
  config: EnvironmentConfig;
  usersTable: dynamodb.Table;
  bookingsTable: dynamodb.Table;
  travelDataTable: dynamodb.Table;
  staticAssetsBucket: s3.Bucket;
  railApiSecret: secretsmanager.Secret;
  busApiSecret: secretsmanager.Secret;
  hotelApiSecret: secretsmanager.Secret;
  stripeApiSecret: secretsmanager.Secret;
  paypalApiSecret: secretsmanager.Secret;
  kendraIndexArn?: string;
  bedrockModelArns?: string[];
}

/**
 * Lambda Roles Stack - IAM roles and policies for Lambda functions
 * 
 * Creates execution roles for different Lambda function types:
 * - Auth Handler: User authentication and token management
 * - Search Orchestrator: Travel search and discovery
 * - Recommendation Engine: AI-powered recommendations
 * - Booking Processor: External API integration for bookings
 * - Notification Manager: Multi-channel notifications
 */
export class LambdaRolesStack extends Construct {
  public readonly authHandlerRole: iam.Role;
  public readonly searchOrchestratorRole: iam.Role;
  public readonly recommendationEngineRole: iam.Role;
  public readonly bookingProcessorRole: iam.Role;
  public readonly notificationManagerRole: iam.Role;

  constructor(scope: Construct, id: string, props: LambdaRolesStackProps) {
    super(scope, id);

    const { 
      config, 
      usersTable, 
      bookingsTable, 
      travelDataTable, 
      staticAssetsBucket, 
      railApiSecret,
      busApiSecret,
      hotelApiSecret,
      stripeApiSecret,
      paypalApiSecret,
      kendraIndexArn,
      bedrockModelArns,
    } = props;

    // Auth Handler Role
    this.authHandlerRole = new iam.Role(this, 'AuthHandlerRole', {
      roleName: `travel-ai-auth-handler-${config.stage}`,
      description: 'Execution role for Auth Handler Lambda function',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant Auth Handler access to Users table
    usersTable.grantReadWriteData(this.authHandlerRole);

    // Grant Auth Handler access to Cognito
    this.authHandlerRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'cognito-idp:AdminInitiateAuth',
          'cognito-idp:AdminCreateUser',
          'cognito-idp:AdminSetUserPassword',
          'cognito-idp:AdminGetUser',
          'cognito-idp:AdminUpdateUserAttributes',
          'cognito-idp:AdminDeleteUser',
        ],
        resources: ['*'], // Will be restricted to specific User Pool in implementation
      })
    );

    // Search Orchestrator Role
    this.searchOrchestratorRole = new iam.Role(this, 'SearchOrchestratorRole', {
      roleName: `travel-ai-search-orchestrator-${config.stage}`,
      description: 'Execution role for Search Orchestrator Lambda function',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant Search Orchestrator read access to TravelData table
    travelDataTable.grantReadData(this.searchOrchestratorRole);

    // Grant Search Orchestrator read access to Users table for preferences
    usersTable.grantReadData(this.searchOrchestratorRole);

    // Grant Search Orchestrator access to Kendra (for vector search)
    this.searchOrchestratorRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'kendra:Query',
          'kendra:DescribeIndex',
          'kendra:GetQuerySuggestions',
        ],
        resources: kendraIndexArn ? [kendraIndexArn] : ['*'],
      })
    );

    // Grant Search Orchestrator access to Bedrock for embeddings
    this.searchOrchestratorRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'bedrock:InvokeModel',
        ],
        resources: [
          // Allow access to all Bedrock models and inference profiles
          `arn:aws:bedrock:*:${cdk.Stack.of(this).account}:inference-profile/*`,
          `arn:aws:bedrock:*::foundation-model/*`,
        ],
      })
    );

    // Grant Search Orchestrator access to AWS Marketplace for Bedrock model subscriptions
    this.searchOrchestratorRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'aws-marketplace:ViewSubscriptions',
          'aws-marketplace:Subscribe',
        ],
        resources: ['*'],
      })
    );

    // Recommendation Engine Role
    this.recommendationEngineRole = new iam.Role(this, 'RecommendationEngineRole', {
      roleName: `travel-ai-recommendation-engine-${config.stage}`,
      description: 'Execution role for Recommendation Engine Lambda function',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant Recommendation Engine read access to Users table
    usersTable.grantReadData(this.recommendationEngineRole);

    // Grant Recommendation Engine read access to Bookings table for travel history
    bookingsTable.grantReadData(this.recommendationEngineRole);

    // Grant Recommendation Engine read access to TravelData table
    travelDataTable.grantReadData(this.recommendationEngineRole);

    // Grant Recommendation Engine access to Bedrock
    this.recommendationEngineRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'bedrock:InvokeModel',
          'bedrock:InvokeModelWithResponseStream',
        ],
        resources: [
          // Allow access to all Bedrock models and inference profiles
          `arn:aws:bedrock:*:${cdk.Stack.of(this).account}:inference-profile/*`,
          `arn:aws:bedrock:*::foundation-model/*`,
        ],
      })
    );

    // Grant Recommendation Engine access to AWS Marketplace for Bedrock model subscriptions
    this.recommendationEngineRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'aws-marketplace:ViewSubscriptions',
          'aws-marketplace:Subscribe',
        ],
        resources: ['*'],
      })
    );

    // Booking Processor Role
    this.bookingProcessorRole = new iam.Role(this, 'BookingProcessorRole', {
      roleName: `travel-ai-booking-processor-${config.stage}`,
      description: 'Execution role for Booking Processor Lambda function',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant Booking Processor read/write access to Bookings table
    bookingsTable.grantReadWriteData(this.bookingProcessorRole);

    // Grant Booking Processor read access to Users table
    usersTable.grantReadData(this.bookingProcessorRole);

    // Grant Booking Processor access to Secrets Manager for API keys
    railApiSecret.grantRead(this.bookingProcessorRole);
    busApiSecret.grantRead(this.bookingProcessorRole);
    hotelApiSecret.grantRead(this.bookingProcessorRole);
    stripeApiSecret.grantRead(this.bookingProcessorRole);
    paypalApiSecret.grantRead(this.bookingProcessorRole);

    // Grant Booking Processor access to SNS for notifications
    this.bookingProcessorRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'sns:Publish',
        ],
        resources: ['*'], // Will be restricted to specific SNS topics in implementation
      })
    );

    // Notification Manager Role
    this.notificationManagerRole = new iam.Role(this, 'NotificationManagerRole', {
      roleName: `travel-ai-notification-manager-${config.stage}`,
      description: 'Execution role for Notification Manager Lambda function',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaVPCAccessExecutionRole'),
      ],
    });

    // Grant Notification Manager read access to Users table for preferences
    usersTable.grantReadData(this.notificationManagerRole);

    // Grant Notification Manager access to SNS
    this.notificationManagerRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'sns:Publish',
          'sns:Subscribe',
          'sns:Unsubscribe',
        ],
        resources: ['*'], // Will be restricted to specific SNS topics in implementation
      })
    );

    // Grant Notification Manager access to SES
    this.notificationManagerRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'ses:SendEmail',
          'ses:SendRawEmail',
          'ses:SendTemplatedEmail',
        ],
        resources: ['*'], // Will be restricted to specific SES identities in implementation
      })
    );

    // Grant Notification Manager access to Pinpoint
    this.notificationManagerRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'mobiletargeting:SendMessages',
          'mobiletargeting:SendUsersMessages',
        ],
        resources: ['*'], // Will be restricted to specific Pinpoint apps in implementation
      })
    );

    // Add X-Ray permissions if enabled
    if (config.enableXRay) {
      const xrayPolicy = new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'xray:PutTraceSegments',
          'xray:PutTelemetryRecords',
        ],
        resources: ['*'],
      });

      this.authHandlerRole.addToPolicy(xrayPolicy);
      this.searchOrchestratorRole.addToPolicy(xrayPolicy);
      this.recommendationEngineRole.addToPolicy(xrayPolicy);
      this.bookingProcessorRole.addToPolicy(xrayPolicy);
      this.notificationManagerRole.addToPolicy(xrayPolicy);
    }

    // Add tags
    cdk.Tags.of(this).add('Component', 'LambdaRoles');
    cdk.Tags.of(this).add('Stage', config.stage);
  }
}
