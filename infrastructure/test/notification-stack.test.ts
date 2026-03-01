import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import * as sns from 'aws-cdk-lib/aws-sns';
import { NotificationStack } from '../lib/notification-stack';
import { getConfig } from '../lib/config';

describe('NotificationStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let alarmTopic: sns.Topic;
  let notificationStack: NotificationStack;
  let template: Template;
  const testEmailIdentity = 'noreply@travelai.com';

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    
    // Create a mock alarm topic
    alarmTopic = new sns.Topic(stack, 'MockAlarmTopic', {
      topicName: 'mock-alarm-topic',
    });
  });

  describe('Development Environment', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        sesEmailIdentity: testEmailIdentity,
      });
      // Get template from the nested stack, not the parent
      template = Template.fromStack(notificationStack);
    });

    test('creates KMS encryption key with key rotation enabled', () => {
      template.hasResourceProperties('AWS::KMS::Key', {
        Description: 'Encryption key for Travel AI notifications - dev',
        EnableKeyRotation: true,
      });
    });

    test('creates KMS key alias', () => {
      template.hasResourceProperties('AWS::KMS::Alias', {
        AliasName: 'alias/travel-ai-notifications-dev',
      });
    });

    test('creates three SNS topics with encryption', () => {
      template.resourceCountIs('AWS::SNS::Topic', 6); // 3 notification topics + 3 SES event topics
      
      // Booking confirmation topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-booking-confirmation-dev',
        DisplayName: 'Travel AI Booking Confirmations - dev',
        KmsMasterKeyId: Match.anyValue(),
      });

      // Travel updates topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-travel-updates-dev',
        DisplayName: 'Travel AI Travel Updates - dev',
        KmsMasterKeyId: Match.anyValue(),
      });

      // General notifications topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-general-notifications-dev',
        DisplayName: 'Travel AI General Notifications - dev',
        KmsMasterKeyId: Match.anyValue(),
      });
    });

    test('creates three DLQ queues with encryption', () => {
      template.resourceCountIs('AWS::SQS::Queue', 3);

      // Booking confirmation DLQ
      template.hasResourceProperties('AWS::SQS::Queue', {
        QueueName: 'travel-ai-booking-confirmation-dlq-dev',
        KmsMasterKeyId: Match.anyValue(),
        MessageRetentionPeriod: 1209600, // 14 days in seconds
      });

      // Travel updates DLQ
      template.hasResourceProperties('AWS::SQS::Queue', {
        QueueName: 'travel-ai-travel-updates-dlq-dev',
        KmsMasterKeyId: Match.anyValue(),
        MessageRetentionPeriod: 1209600,
      });

      // General notifications DLQ
      template.hasResourceProperties('AWS::SQS::Queue', {
        QueueName: 'travel-ai-general-notifications-dlq-dev',
        KmsMasterKeyId: Match.anyValue(),
        MessageRetentionPeriod: 1209600,
      });
    });

    test('creates CloudWatch alarms for DLQ monitoring', () => {
      // Should have 8 alarms: 3 for DLQs + 1 for overall notification failures + 2 for SES (bounce + complaint) + 2 for Pinpoint
      template.resourceCountIs('AWS::CloudWatch::Alarm', 8);

      // Booking confirmation DLQ alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-booking-confirmation-dlq-dev',
        AlarmDescription: 'Alert when booking confirmation notifications fail and land in DLQ',
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      });

      // Travel updates DLQ alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-travel-updates-dlq-dev',
        AlarmDescription: 'Alert when travel update notifications fail and land in DLQ',
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      });

      // General notifications DLQ alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-general-notifications-dlq-dev',
        AlarmDescription: 'Alert when general notifications fail and land in DLQ',
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      });

      // Overall notification failure alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-notification-failures-dev',
        AlarmDescription: 'Alert when notification failure rate is high',
        Threshold: 10,
        ComparisonOperator: 'GreaterThanThreshold',
      });
    });

    test('configures SNS topic policies for Lambda access', () => {
      template.hasResourceProperties('AWS::SNS::TopicPolicy', {
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Sid: 'AllowLambdaPublish',
              Effect: 'Allow',
              Principal: {
                Service: 'lambda.amazonaws.com',
              },
              Action: 'sns:Publish',
            }),
          ]),
        },
      });
    });

    test('configures SNS topic policies for SES access', () => {
      template.hasResourceProperties('AWS::SNS::TopicPolicy', {
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Sid: 'AllowSESPublish',
              Effect: 'Allow',
              Principal: {
                Service: 'ses.amazonaws.com',
              },
              Action: 'sns:Publish',
            }),
          ]),
        },
      });
    });

    test('configures KMS key policy for SNS service', () => {
      template.hasResourceProperties('AWS::KMS::Key', {
        KeyPolicy: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Sid: 'Allow SNS to use the key',
              Effect: 'Allow',
              Principal: {
                Service: 'sns.amazonaws.com',
              },
              Action: ['kms:Decrypt', 'kms:GenerateDataKey'],
            }),
          ]),
        },
      });
    });

    test('creates CloudFormation outputs for topic ARNs', () => {
      const outputs = template.findOutputs('*');
      
      expect(outputs).toHaveProperty('BookingConfirmationTopicArn');
      expect(outputs).toHaveProperty('TravelUpdatesTopicArn');
      expect(outputs).toHaveProperty('GeneralNotificationsTopicArn');
      expect(outputs).toHaveProperty('NotificationEncryptionKeyArn');
      expect(outputs).toHaveProperty('NotificationEncryptionKeyId');
    });

    test('creates CloudFormation outputs for DLQ URLs', () => {
      const outputs = template.findOutputs('*');
      
      expect(outputs).toHaveProperty('BookingConfirmationDLQUrl');
      expect(outputs).toHaveProperty('TravelUpdatesDLQUrl');
      expect(outputs).toHaveProperty('GeneralNotificationsDLQUrl');
    });
  });

  describe('Production Environment', () => {
    beforeEach(() => {
      const config = getConfig('prod');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
      });
      template = Template.fromStack(notificationStack);
    });

    test('creates resources with production naming', () => {
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-booking-confirmation-prod',
      });

      template.hasResourceProperties('AWS::SQS::Queue', {
        QueueName: 'travel-ai-booking-confirmation-dlq-prod',
      });
    });

    test('creates KMS key alias for production', () => {
      template.hasResourceProperties('AWS::KMS::Alias', {
        AliasName: 'alias/travel-ai-notifications-prod',
      });
    });

    test('configures alarms with production naming', () => {
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-booking-confirmation-dlq-prod',
      });
    });
  });

  describe('Security Configuration', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
      });
      template = Template.fromStack(notificationStack);
    });

    test('enforces encryption at rest for all SNS topics', () => {
      const topics = template.findResources('AWS::SNS::Topic', {
        Properties: {
          KmsMasterKeyId: Match.anyValue(),
        },
      });

      // Should have 3 notification topics (excluding mock alarm topic)
      expect(Object.keys(topics).length).toBeGreaterThanOrEqual(3);
    });

    test('enforces encryption at rest for all SQS queues', () => {
      const queues = template.findResources('AWS::SQS::Queue', {
        Properties: {
          KmsMasterKeyId: Match.anyValue(),
        },
      });

      expect(Object.keys(queues).length).toBe(3);
    });

    test('restricts SNS access to same AWS account', () => {
      template.hasResourceProperties('AWS::SNS::TopicPolicy', {
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Condition: {
                StringEquals: {
                  'aws:SourceAccount': Match.anyValue(),
                },
              },
            }),
          ]),
        },
      });
    });
  });

  describe('Monitoring and Alarms', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
      });
      template = Template.fromStack(notificationStack);
    });

    test('configures alarms to trigger on first DLQ message', () => {
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        Threshold: 1,
        EvaluationPeriods: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      });
    });

    test('configures alarm actions to notify alarm topic', () => {
      const alarms = template.findResources('AWS::CloudWatch::Alarm');
      
      // Filter alarms that should have alarm actions (DLQ alarms and notification failure alarm)
      const alarmsWithActions = Object.entries(alarms).filter(([key, alarm]: [string, any]) => {
        const alarmName = alarm.Properties?.AlarmName;
        return alarmName && (
          alarmName.includes('dlq') || 
          alarmName.includes('notification-failures')
        );
      });
      
      alarmsWithActions.forEach(([key, alarm]: [string, any]) => {
        expect(alarm.Properties.AlarmActions).toBeDefined();
        expect(alarm.Properties.AlarmActions.length).toBeGreaterThan(0);
      });
    });

    test('treats missing data as not breaching', () => {
      const alarms = template.findResources('AWS::CloudWatch::Alarm');
      
      Object.values(alarms).forEach((alarm: any) => {
        expect(alarm.Properties.TreatMissingData).toBe('notBreaching');
      });
    });

    test('creates composite alarm for overall notification failures', () => {
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-notification-failures-dev',
        Threshold: 10,
        EvaluationPeriods: 2,
        DatapointsToAlarm: 2,
      });
    });
  });

  describe('Resource Lifecycle', () => {
    test('retains resources in production', () => {
      const config = getConfig('prod');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
      });
      template = Template.fromStack(notificationStack);

      // KMS keys should have RETAIN policy in production
      template.hasResource('AWS::KMS::Key', {
        DeletionPolicy: 'Retain',
        UpdateReplacePolicy: 'Retain',
      });

      // DLQ queues should have RETAIN policy in production
      template.hasResource('AWS::SQS::Queue', {
        DeletionPolicy: 'Retain',
        UpdateReplacePolicy: 'Retain',
      });
    });

    test('destroys resources in development', () => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
      });
      template = Template.fromStack(notificationStack);

      // KMS keys should have DELETE policy in dev
      template.hasResource('AWS::KMS::Key', {
        DeletionPolicy: 'Delete',
        UpdateReplacePolicy: 'Delete',
      });

      // DLQ queues should have DELETE policy in dev
      template.hasResource('AWS::SQS::Queue', {
        DeletionPolicy: 'Delete',
        UpdateReplacePolicy: 'Delete',
      });
    });
  });

  describe('SES Configuration', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        sesEmailIdentity: testEmailIdentity,
      });
      template = Template.fromStack(notificationStack);
    });

    test('creates SES configuration set', () => {
      template.hasResourceProperties('AWS::SES::ConfigurationSet', {
        Name: 'travel-ai-emails-dev',
      });
    });

    test('creates SES email identity', () => {
      template.hasResourceProperties('AWS::SES::EmailIdentity', {
        EmailIdentity: testEmailIdentity,
      });
    });

    test('creates SES event destinations for bounces, complaints, and deliveries', () => {
      // Should have 3 event destinations
      template.resourceCountIs('AWS::SES::ConfigurationSetEventDestination', 3);

      // Bounce event destination
      template.hasResourceProperties('AWS::SES::ConfigurationSetEventDestination', {
        EventDestination: {
          Name: 'BounceEvents',
          Enabled: true,
          MatchingEventTypes: ['bounce'],
          SnsDestination: {
            TopicARN: Match.anyValue(),
          },
        },
      });

      // Complaint event destination
      template.hasResourceProperties('AWS::SES::ConfigurationSetEventDestination', {
        EventDestination: {
          Name: 'ComplaintEvents',
          Enabled: true,
          MatchingEventTypes: ['complaint'],
          SnsDestination: {
            TopicARN: Match.anyValue(),
          },
        },
      });

      // Delivery event destination
      template.hasResourceProperties('AWS::SES::ConfigurationSetEventDestination', {
        EventDestination: {
          Name: 'DeliveryEvents',
          Enabled: true,
          MatchingEventTypes: ['delivery'],
          SnsDestination: {
            TopicARN: Match.anyValue(),
          },
        },
      });
    });

    test('creates SNS topics for SES events', () => {
      // Bounce topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-bounces-dev',
        DisplayName: 'Travel AI SES Bounces - dev',
      });

      // Complaint topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-complaints-dev',
        DisplayName: 'Travel AI SES Complaints - dev',
      });

      // Delivery topic
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-deliveries-dev',
        DisplayName: 'Travel AI SES Deliveries - dev',
      });
    });

    test('creates email templates', () => {
      // Should have 4 email templates
      template.resourceCountIs('AWS::SES::Template', 4);

      // Booking confirmation template
      template.hasResourceProperties('AWS::SES::Template', {
        Template: {
          TemplateName: 'travel-ai-booking-confirmation-dev',
          SubjectPart: 'Booking Confirmation - {{bookingId}}',
        },
      });

      // Travel update template
      template.hasResourceProperties('AWS::SES::Template', {
        Template: {
          TemplateName: 'travel-ai-travel-update-dev',
          SubjectPart: 'Travel Update: {{updateType}}',
        },
      });

      // Password reset template
      template.hasResourceProperties('AWS::SES::Template', {
        Template: {
          TemplateName: 'travel-ai-password-reset-dev',
          SubjectPart: 'Reset Your Password - Travel AI',
        },
      });

      // Welcome email template
      template.hasResourceProperties('AWS::SES::Template', {
        Template: {
          TemplateName: 'travel-ai-welcome-dev',
          SubjectPart: 'Welcome to Travel AI - Start Your Journey!',
        },
      });
    });

    test('creates CloudWatch alarms for SES bounce and complaint rates', () => {
      // Bounce rate alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-ses-bounce-rate-dev',
        AlarmDescription: 'Alert when SES bounce rate is high',
        Threshold: 0.05,
        ComparisonOperator: 'GreaterThanThreshold',
      });

      // Complaint rate alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-ses-complaint-rate-dev',
        AlarmDescription: 'Alert when SES complaint rate is high',
        Threshold: 0.001,
        ComparisonOperator: 'GreaterThanThreshold',
      });
    });

    test('creates CloudFormation outputs for SES resources', () => {
      const outputs = template.findOutputs('*');
      
      expect(outputs).toHaveProperty('SESBounceTopicArn');
      expect(outputs).toHaveProperty('SESComplaintTopicArn');
      expect(outputs).toHaveProperty('SESDeliveryTopicArn');
      expect(outputs).toHaveProperty('SESConfigurationSetName');
      expect(outputs).toHaveProperty('SESEmailIdentityOutput');
    });

    test('configures email identity with configuration set', () => {
      template.hasResourceProperties('AWS::SES::EmailIdentity', {
        ConfigurationSetAttributes: {
          ConfigurationSetName: 'travel-ai-emails-dev',
        },
      });
    });
  });

  describe('SES Configuration - Domain Identity', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        sesEmailIdentity: 'travelai.com', // Domain instead of email
      });
      template = Template.fromStack(notificationStack);
    });

    test('enables DKIM for domain identity', () => {
      template.hasResourceProperties('AWS::SES::EmailIdentity', {
        EmailIdentity: 'travelai.com',
        DkimAttributes: {
          SigningEnabled: true,
        },
      });
    });
  });

  describe('SES Configuration - Without Email Identity', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        // No sesEmailIdentity provided
      });
      template = Template.fromStack(notificationStack);
    });

    test('does not create SES resources when email identity is not provided', () => {
      // Should not have SES configuration set
      template.resourceCountIs('AWS::SES::ConfigurationSet', 0);
      
      // Should not have SES email identity
      template.resourceCountIs('AWS::SES::EmailIdentity', 0);
      
      // Should not have SES templates
      template.resourceCountIs('AWS::SES::Template', 0);
      
      // Should not have SES event destinations
      template.resourceCountIs('AWS::SES::ConfigurationSetEventDestination', 0);
    });

    test('still creates SES event topics even without email identity', () => {
      // SES event topics should still be created for future use
      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-bounces-dev',
      });

      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-complaints-dev',
      });

      template.hasResourceProperties('AWS::SNS::Topic', {
        TopicName: 'travel-ai-ses-deliveries-dev',
      });
    });
  });

  describe('Pinpoint Configuration', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        enablePinpoint: true,
      });
      template = Template.fromStack(notificationStack);
    });

    test('creates Pinpoint application', () => {
      template.hasResourceProperties('AWS::Pinpoint::App', {
        Name: 'travel-ai-mobile-dev',
        Tags: {
          Application: 'TravelAI',
          Stage: 'dev',
          Component: 'Notification',
        },
      });
    });

    test('creates APNs channel (disabled by default)', () => {
      template.hasResourceProperties('AWS::Pinpoint::APNSChannel', {
        ApplicationId: Match.anyValue(),
        Enabled: false,
        DefaultAuthenticationMethod: 'TOKEN',
      });
    });

    test('creates GCM/FCM channel (disabled by default)', () => {
      template.hasResourceProperties('AWS::Pinpoint::GCMChannel', {
        ApplicationId: Match.anyValue(),
        Enabled: false,
      });
    });

    test('creates push notification templates', () => {
      // Should have 3 push templates
      template.resourceCountIs('AWS::Pinpoint::PushTemplate', 3);

      // Booking confirmation push template
      template.hasResourceProperties('AWS::Pinpoint::PushTemplate', {
        TemplateName: 'travel-ai-booking-confirmation-push-dev',
        TemplateDescription: 'Push notification template for booking confirmations',
      });

      // Travel alert push template
      template.hasResourceProperties('AWS::Pinpoint::PushTemplate', {
        TemplateName: 'travel-ai-travel-alert-push-dev',
        TemplateDescription: 'Push notification template for travel alerts',
      });

      // General notification push template
      template.hasResourceProperties('AWS::Pinpoint::PushTemplate', {
        TemplateName: 'travel-ai-general-notification-push-dev',
        TemplateDescription: 'Push notification template for general notifications',
      });
    });

    test('creates CloudWatch alarms for Pinpoint push delivery', () => {
      // Should have alarms for push failures and delivery rate
      const alarms = template.findResources('AWS::CloudWatch::Alarm', {
        Properties: {
          AlarmName: Match.stringLikeRegexp('.*pinpoint.*'),
        },
      });

      expect(Object.keys(alarms).length).toBeGreaterThanOrEqual(2);

      // Push failure alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-pinpoint-push-failures-dev',
        AlarmDescription: 'Alert when Pinpoint push notification failure rate is high',
        Threshold: 10,
        ComparisonOperator: 'GreaterThanThreshold',
      });

      // Delivery rate alarm
      template.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'travel-ai-pinpoint-delivery-rate-dev',
        AlarmDescription: 'Alert when Pinpoint push notification delivery rate is low',
        Threshold: 90,
        ComparisonOperator: 'LessThanThreshold',
      });
    });

    test('creates CloudFormation outputs for Pinpoint resources', () => {
      const outputs = template.findOutputs('*');
      
      expect(outputs).toHaveProperty('PinpointAppId');
      expect(outputs).toHaveProperty('PinpointAppArn');
    });
  });

  describe('Pinpoint Configuration - With Event Stream', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        enablePinpoint: true,
        pinpointEventStreamEnabled: true,
      });
      template = Template.fromStack(notificationStack);
    });

    test('creates Kinesis stream for Pinpoint events', () => {
      template.hasResourceProperties('AWS::Kinesis::Stream', {
        Name: 'travel-ai-pinpoint-events-dev',
        ShardCount: 1,
        RetentionPeriodHours: 168, // 7 days
        StreamEncryption: {
          EncryptionType: 'KMS',
          KeyId: Match.anyValue(),
        },
      });
    });

    test('creates IAM role for Pinpoint to write to Kinesis', () => {
      template.hasResourceProperties('AWS::IAM::Role', {
        RoleName: 'travel-ai-pinpoint-kinesis-dev',
        AssumeRolePolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Effect: 'Allow',
              Principal: {
                Service: 'pinpoint.amazonaws.com',
              },
              Action: 'sts:AssumeRole',
            }),
          ]),
        },
      });
    });

    test('grants Pinpoint role permission to write to Kinesis', () => {
      template.hasResourceProperties('AWS::IAM::Policy', {
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Effect: 'Allow',
              Action: Match.arrayWith([
                'kinesis:PutRecord',
                'kinesis:PutRecords',
              ]),
            }),
          ]),
        },
      });
    });

    test('creates Pinpoint event stream configuration', () => {
      template.hasResourceProperties('AWS::Pinpoint::EventStream', {
        ApplicationId: Match.anyValue(),
        DestinationStreamArn: Match.anyValue(),
        RoleArn: Match.anyValue(),
      });
    });

    test('creates CloudFormation outputs for event stream resources', () => {
      const outputs = template.findOutputs('*');
      
      expect(outputs).toHaveProperty('PinpointEventStreamArn');
      expect(outputs).toHaveProperty('PinpointEventStreamName');
      expect(outputs).toHaveProperty('PinpointServiceRoleArn');
    });
  });

  describe('Pinpoint Configuration - Disabled', () => {
    beforeEach(() => {
      const config = getConfig('dev');
      notificationStack = new NotificationStack(stack, 'NotificationStack', {
        config,
        alarmTopic,
        enablePinpoint: false,
      });
      template = Template.fromStack(notificationStack);
    });

    test('does not create Pinpoint resources when disabled', () => {
      // Should not have Pinpoint app
      template.resourceCountIs('AWS::Pinpoint::App', 0);
      
      // Should not have Pinpoint channels
      template.resourceCountIs('AWS::Pinpoint::APNSChannel', 0);
      template.resourceCountIs('AWS::Pinpoint::GCMChannel', 0);
      
      // Should not have push templates
      template.resourceCountIs('AWS::Pinpoint::PushTemplate', 0);
      
      // Should not have Kinesis stream for Pinpoint
      template.resourceCountIs('AWS::Kinesis::Stream', 0);
    });
  });
});
