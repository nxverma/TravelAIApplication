import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { TravelAIStack } from '../lib/travel-ai-stack';

describe('DataStack', () => {
  let app: cdk.App;
  let mainStack: TravelAIStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    mainStack = new TravelAIStack(app, 'TestStack', { stage: 'dev' });
    template = Template.fromStack(mainStack);
  });

  describe('Stack Creation', () => {
    test('creates DataStack as a nested stack', () => {
      // Check that the nested stacks exist (NetworkStack, AuthStack, DataStack, SecretsStack, MonitoringStack, NotificationStack)
      template.resourceCountIs('AWS::CloudFormation::Stack', 6);
    });

    test('DataStack has all tables and buckets', () => {
      expect(mainStack.dataStack).toBeDefined();
      expect(mainStack.dataStack.usersTable).toBeDefined();
      expect(mainStack.dataStack.bookingsTable).toBeDefined();
      expect(mainStack.dataStack.travelDataTable).toBeDefined();
      expect(mainStack.dataStack.notificationPreferencesTable).toBeDefined();
      expect(mainStack.dataStack.staticAssetsBucket).toBeDefined();
      expect(mainStack.dataStack.backupsBucket).toBeDefined();
    });
  });

  describe('Users Table', () => {
    test('creates Users table', () => {
      expect(mainStack.dataStack.usersTable).toBeDefined();
      expect(mainStack.dataStack.usersTable.tableArn).toBeDefined();
      expect(mainStack.dataStack.usersTable.tableStreamArn).toBeDefined();
    });
  });

  describe('Bookings Table', () => {
    test('creates Bookings table', () => {
      expect(mainStack.dataStack.bookingsTable).toBeDefined();
      expect(mainStack.dataStack.bookingsTable.tableArn).toBeDefined();
      expect(mainStack.dataStack.bookingsTable.tableStreamArn).toBeDefined();
    });
  });

  describe('TravelData Table', () => {
    test('creates TravelData table', () => {
      expect(mainStack.dataStack.travelDataTable).toBeDefined();
      expect(mainStack.dataStack.travelDataTable.tableArn).toBeDefined();
    });
  });

  describe('NotificationPreferences Table', () => {
    test('creates NotificationPreferences table', () => {
      expect(mainStack.dataStack.notificationPreferencesTable).toBeDefined();
      expect(mainStack.dataStack.notificationPreferencesTable.tableArn).toBeDefined();
    });

    test('NotificationPreferences table is configured correctly', () => {
      expect(mainStack.dataStack.notificationPreferencesTable).toBeDefined();
      // Verify table exists and has ARN
      const tableArn = mainStack.dataStack.notificationPreferencesTable.tableArn;
      expect(tableArn).toBeDefined();
      expect(typeof tableArn).toBe('string');
    });
  });

  describe('Production Configuration', () => {
    test('creates production stack successfully', () => {
      const prodApp = new cdk.App();
      const prodStack = new TravelAIStack(prodApp, 'ProdStack', { stage: 'prod' });

      expect(prodStack.dataStack).toBeDefined();
      expect(prodStack.dataStack.usersTable).toBeDefined();
      expect(prodStack.dataStack.bookingsTable).toBeDefined();
      expect(prodStack.dataStack.travelDataTable).toBeDefined();
      expect(prodStack.dataStack.notificationPreferencesTable).toBeDefined();
      expect(prodStack.dataStack.staticAssetsBucket).toBeDefined();
      expect(prodStack.dataStack.backupsBucket).toBeDefined();
    });
  });

  describe('S3 Buckets', () => {
    test('creates Static Assets bucket', () => {
      expect(mainStack.dataStack.staticAssetsBucket).toBeDefined();
      expect(mainStack.dataStack.staticAssetsBucket.bucketArn).toBeDefined();
      expect(mainStack.dataStack.staticAssetsBucket.bucketName).toBeDefined();
    });

    test('creates Backups bucket', () => {
      expect(mainStack.dataStack.backupsBucket).toBeDefined();
      expect(mainStack.dataStack.backupsBucket.bucketArn).toBeDefined();
      expect(mainStack.dataStack.backupsBucket.bucketName).toBeDefined();
    });
  });
});
