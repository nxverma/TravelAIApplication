import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface DataStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
}

/**
 * Data Stack - DynamoDB Tables and S3 Buckets
 * 
 * Creates the data storage infrastructure for the Travel AI application:
 * - Users table for user profiles and preferences
 * - Bookings table for travel bookings and reservations
 * - TravelData table for destinations, activities, and travel content
 * - Static assets bucket for images, documents, and media files
 * - Backups bucket for DynamoDB exports and application backups
 */
export class DataStack extends cdk.NestedStack {
  public readonly usersTable: dynamodb.Table;
  public readonly bookingsTable: dynamodb.Table;
  public readonly travelDataTable: dynamodb.Table;
  public readonly notificationPreferencesTable: dynamodb.Table;
  public readonly staticAssetsBucket: s3.Bucket;
  public readonly backupsBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: DataStackProps) {
    super(scope, id, props);

    const { config } = props;

    // Users Table
    this.usersTable = new dynamodb.Table(this, 'UsersTable', {
      tableName: `travel-ai-users-${config.stage}`,
      partitionKey: {
        name: 'userId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: config.dynamoDbBillingMode === 'PAY_PER_REQUEST'
        ? dynamodb.BillingMode.PAY_PER_REQUEST
        : dynamodb.BillingMode.PROVISIONED,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: config.enableBackup,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
    });

    // Add GSI for email lookup
    this.usersTable.addGlobalSecondaryIndex({
      indexName: 'EmailIndex',
      partitionKey: {
        name: 'email',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Bookings Table
    this.bookingsTable = new dynamodb.Table(this, 'BookingsTable', {
      tableName: `travel-ai-bookings-${config.stage}`,
      partitionKey: {
        name: 'bookingId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'userId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: config.dynamoDbBillingMode === 'PAY_PER_REQUEST'
        ? dynamodb.BillingMode.PAY_PER_REQUEST
        : dynamodb.BillingMode.PROVISIONED,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: config.enableBackup,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
    });

    // Add GSI for querying bookings by userId
    this.bookingsTable.addGlobalSecondaryIndex({
      indexName: 'UserIdIndex',
      partitionKey: {
        name: 'userId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'createdAt',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Add GSI for querying bookings by status
    this.bookingsTable.addGlobalSecondaryIndex({
      indexName: 'StatusIndex',
      partitionKey: {
        name: 'status',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'createdAt',
        type: dynamodb.AttributeType.STRING,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // TravelData Table
    this.travelDataTable = new dynamodb.Table(this, 'TravelDataTable', {
      tableName: `travel-ai-travel-data-${config.stage}`,
      partitionKey: {
        name: 'locationId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'category',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: config.dynamoDbBillingMode === 'PAY_PER_REQUEST'
        ? dynamodb.BillingMode.PAY_PER_REQUEST
        : dynamodb.BillingMode.PROVISIONED,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: config.enableBackup,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Add GSI for querying by category
    this.travelDataTable.addGlobalSecondaryIndex({
      indexName: 'CategoryIndex',
      partitionKey: {
        name: 'category',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'ratings',
        type: dynamodb.AttributeType.NUMBER,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Notification Preferences Table
    this.notificationPreferencesTable = new dynamodb.Table(this, 'NotificationPreferencesTable', {
      tableName: `travel-ai-notification-preferences-${config.stage}`,
      partitionKey: {
        name: 'userId',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: config.dynamoDbBillingMode === 'PAY_PER_REQUEST'
        ? dynamodb.BillingMode.PAY_PER_REQUEST
        : dynamodb.BillingMode.PROVISIONED,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: config.enableBackup,
      },
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Static Assets Bucket
    this.staticAssetsBucket = new s3.Bucket(this, 'StaticAssetsBucket', {
      bucketName: `travel-ai-static-assets-${config.stage}-${cdk.Aws.ACCOUNT_ID}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: false,
      lifecycleRules: [
        {
          id: 'DeleteOldVersions',
          enabled: true,
          noncurrentVersionExpiration: cdk.Duration.days(30),
        },
      ],
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.PUT,
            s3.HttpMethods.POST,
          ],
          allowedOrigins: ['*'], // Should be restricted to frontend domain in production
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: config.stage !== 'prod',
    });

    // Backups Bucket
    const backupsBucketProps: s3.BucketProps = {
      bucketName: `travel-ai-backups-${config.stage}-${cdk.Aws.ACCOUNT_ID}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: config.stage === 'prod',
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: config.stage !== 'prod',
      // Add lifecycle rules only for production
      ...(config.stage === 'prod' && {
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
            id: 'DeleteOldBackups',
            enabled: true,
            expiration: cdk.Duration.days(365),
          },
        ],
      }),
    };

    this.backupsBucket = new s3.Bucket(this, 'BackupsBucket', backupsBucketProps);

    // Add tags
    cdk.Tags.of(this).add('Component', 'Data');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Outputs
    new cdk.CfnOutput(this, 'UsersTableName', {
      value: this.usersTable.tableName,
      description: 'Users DynamoDB Table Name',
      exportName: `TravelAI-UsersTableName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'UsersTableArn', {
      value: this.usersTable.tableArn,
      description: 'Users DynamoDB Table ARN',
      exportName: `TravelAI-UsersTableArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BookingsTableName', {
      value: this.bookingsTable.tableName,
      description: 'Bookings DynamoDB Table Name',
      exportName: `TravelAI-BookingsTableName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BookingsTableArn', {
      value: this.bookingsTable.tableArn,
      description: 'Bookings DynamoDB Table ARN',
      exportName: `TravelAI-BookingsTableArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'TravelDataTableName', {
      value: this.travelDataTable.tableName,
      description: 'TravelData DynamoDB Table Name',
      exportName: `TravelAI-TravelDataTableName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'TravelDataTableArn', {
      value: this.travelDataTable.tableArn,
      description: 'TravelData DynamoDB Table ARN',
      exportName: `TravelAI-TravelDataTableArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'NotificationPreferencesTableName', {
      value: this.notificationPreferencesTable.tableName,
      description: 'Notification Preferences DynamoDB Table Name',
      exportName: `TravelAI-NotificationPreferencesTableName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'NotificationPreferencesTableArn', {
      value: this.notificationPreferencesTable.tableArn,
      description: 'Notification Preferences DynamoDB Table ARN',
      exportName: `TravelAI-NotificationPreferencesTableArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'StaticAssetsBucketName', {
      value: this.staticAssetsBucket.bucketName,
      description: 'Static Assets S3 Bucket Name',
      exportName: `TravelAI-StaticAssetsBucketName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'StaticAssetsBucketArn', {
      value: this.staticAssetsBucket.bucketArn,
      description: 'Static Assets S3 Bucket ARN',
      exportName: `TravelAI-StaticAssetsBucketArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BackupsBucketName', {
      value: this.backupsBucket.bucketName,
      description: 'Backups S3 Bucket Name',
      exportName: `TravelAI-BackupsBucketName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BackupsBucketArn', {
      value: this.backupsBucket.bucketArn,
      description: 'Backups S3 Bucket ARN',
      exportName: `TravelAI-BackupsBucketArn-${config.stage}`,
    });
  }
}
