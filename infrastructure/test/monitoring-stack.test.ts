import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { TravelAIStack } from '../lib/travel-ai-stack';

describe('MonitoringStack', () => {
  let app: cdk.App;
  let mainStack: TravelAIStack;
  let template: Template;

  beforeEach(() => {
    app = new cdk.App();
    mainStack = new TravelAIStack(app, 'TestStack', { stage: 'dev' });
    template = Template.fromStack(mainStack);
  });

  describe('Stack Creation', () => {
    test('creates MonitoringStack as a nested stack', () => {
      // Check that the nested stacks exist (NetworkStack, AuthStack, DataStack, SecretsStack, MonitoringStack, NotificationStack)
      template.resourceCountIs('AWS::CloudFormation::Stack', 6);
    });

    test('MonitoringStack has all required resources', () => {
      expect(mainStack.monitoringStack).toBeDefined();
      expect(mainStack.monitoringStack.alarmTopic).toBeDefined();
      expect(mainStack.monitoringStack.apiLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.lambdaLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.authLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.applicationLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.overviewDashboard).toBeDefined();
      expect(mainStack.monitoringStack.apiLambdaDashboard).toBeDefined();
      expect(mainStack.monitoringStack.databaseDashboard).toBeDefined();
    });
  });

  describe('SNS Topic', () => {
    test('creates alarm SNS topic', () => {
      expect(mainStack.monitoringStack.alarmTopic).toBeDefined();
      expect(mainStack.monitoringStack.alarmTopic.topicArn).toBeDefined();
    });
  });

  describe('Log Groups', () => {
    test('creates API log group', () => {
      expect(mainStack.monitoringStack.apiLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.apiLogGroup.logGroupArn).toBeDefined();
    });

    test('creates Lambda log group', () => {
      expect(mainStack.monitoringStack.lambdaLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.lambdaLogGroup.logGroupArn).toBeDefined();
    });

    test('creates Auth log group', () => {
      expect(mainStack.monitoringStack.authLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.authLogGroup.logGroupArn).toBeDefined();
    });

    test('creates Application log group', () => {
      expect(mainStack.monitoringStack.applicationLogGroup).toBeDefined();
      expect(mainStack.monitoringStack.applicationLogGroup.logGroupArn).toBeDefined();
    });
  });

  describe('CloudWatch Dashboards', () => {
    test('creates Overview dashboard', () => {
      expect(mainStack.monitoringStack.overviewDashboard).toBeDefined();
      expect(mainStack.monitoringStack.overviewDashboard.dashboardName).toContain('TravelAI-Overview');
    });

    test('creates API & Lambda dashboard', () => {
      expect(mainStack.monitoringStack.apiLambdaDashboard).toBeDefined();
      expect(mainStack.monitoringStack.apiLambdaDashboard.dashboardName).toContain('TravelAI-API-Lambda');
    });

    test('creates Database dashboard', () => {
      expect(mainStack.monitoringStack.databaseDashboard).toBeDefined();
      expect(mainStack.monitoringStack.databaseDashboard.dashboardName).toContain('TravelAI-Database');
    });

    test('dashboards are environment-specific', () => {
      expect(mainStack.monitoringStack.overviewDashboard.dashboardName).toContain('dev');
      expect(mainStack.monitoringStack.apiLambdaDashboard.dashboardName).toContain('dev');
      expect(mainStack.monitoringStack.databaseDashboard.dashboardName).toContain('dev');
    });
  });

  describe('Production Configuration', () => {
    test('creates production stack successfully', () => {
      const prodApp = new cdk.App();
      const prodStack = new TravelAIStack(prodApp, 'ProdStack', { stage: 'prod' });

      expect(prodStack.monitoringStack).toBeDefined();
      expect(prodStack.monitoringStack.alarmTopic).toBeDefined();
      expect(prodStack.monitoringStack.apiLogGroup).toBeDefined();
      expect(prodStack.monitoringStack.lambdaLogGroup).toBeDefined();
      expect(prodStack.monitoringStack.authLogGroup).toBeDefined();
      expect(prodStack.monitoringStack.applicationLogGroup).toBeDefined();
      expect(prodStack.monitoringStack.overviewDashboard).toBeDefined();
      expect(prodStack.monitoringStack.apiLambdaDashboard).toBeDefined();
      expect(prodStack.monitoringStack.databaseDashboard).toBeDefined();
    });
  });
});
