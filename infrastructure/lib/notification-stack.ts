import * as cdk from 'aws-cdk-lib';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as pinpoint from 'aws-cdk-lib/aws-pinpoint';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface NotificationStackProps extends cdk.StackProps {
  config: EnvironmentConfig;
  alarmTopic: sns.Topic;
  sesEmailIdentity?: string; // Email address or domain for SES (e.g., 'noreply@travelai.com' or 'travelai.com')
  enablePinpoint?: boolean; // Enable Pinpoint for push notifications (default: true)
  pinpointEventStreamEnabled?: boolean; // Enable Pinpoint event stream to Kinesis (default: false)
}

/**
 * Notification Stack - SNS Topics for Multi-Channel Notifications
 * 
 * Creates notification infrastructure for the Travel AI application:
 * - SNS topics for booking confirmations, travel updates, and general notifications
 * - Dead letter queues (DLQ) for failed notification handling
 * - KMS encryption for sensitive notification data
 * - CloudWatch alarms for notification failures
 * - Topic policies for secure access control
 * - SES configuration for email notifications
 * - Pinpoint configuration for push notifications (iOS and Android)
 */
export class NotificationStack extends cdk.NestedStack {
  public readonly bookingConfirmationTopic: sns.Topic;
  public readonly travelUpdatesTopic: sns.Topic;
  public readonly generalNotificationsTopic: sns.Topic;
  public readonly encryptionKey: kms.Key;
  public readonly bookingConfirmationDLQ: sqs.Queue;
  public readonly travelUpdatesDLQ: sqs.Queue;
  public readonly generalNotificationsDLQ: sqs.Queue;
  public sesConfigurationSet?: ses.CfnConfigurationSet;
  public readonly sesBounceTopic: sns.Topic;
  public readonly sesComplaintTopic: sns.Topic;
  public readonly sesDeliveryTopic: sns.Topic;
  public sesEmailIdentity?: ses.CfnEmailIdentity;
  public pinpointApp?: pinpoint.CfnApp;
  public pinpointApnsChannel?: pinpoint.CfnAPNSChannel;
  public pinpointGcmChannel?: pinpoint.CfnGCMChannel;
  public pinpointEventStream?: pinpoint.CfnEventStream;
  public pinpointKinesisStream?: kinesis.Stream;
  public pinpointServiceRole?: iam.Role;

  constructor(scope: Construct, id: string, props: NotificationStackProps) {
    super(scope, id, props);

    const { config, alarmTopic } = props;
    const enablePinpoint = props.enablePinpoint !== false; // Default to true
    const pinpointEventStreamEnabled = props.pinpointEventStreamEnabled || false;

    // Create KMS key for encrypting notification data at rest
    this.encryptionKey = new kms.Key(this, 'NotificationEncryptionKey', {
      description: `Encryption key for Travel AI notifications - ${config.stage}`,
      enableKeyRotation: true,
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
      alias: `travel-ai-notifications-${config.stage}`,
    });

    // Grant SNS service permission to use the key
    this.encryptionKey.addToResourcePolicy(new iam.PolicyStatement({
      sid: 'Allow SNS to use the key',
      effect: iam.Effect.ALLOW,
      principals: [new iam.ServicePrincipal('sns.amazonaws.com')],
      actions: [
        'kms:Decrypt',
        'kms:GenerateDataKey',
      ],
      resources: ['*'],
    }));

    // Create Dead Letter Queues for failed notifications
    this.bookingConfirmationDLQ = new sqs.Queue(this, 'BookingConfirmationDLQ', {
      queueName: `travel-ai-booking-confirmation-dlq-${config.stage}`,
      encryption: sqs.QueueEncryption.KMS,
      encryptionMasterKey: this.encryptionKey,
      retentionPeriod: cdk.Duration.days(14),
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    this.travelUpdatesDLQ = new sqs.Queue(this, 'TravelUpdatesDLQ', {
      queueName: `travel-ai-travel-updates-dlq-${config.stage}`,
      encryption: sqs.QueueEncryption.KMS,
      encryptionMasterKey: this.encryptionKey,
      retentionPeriod: cdk.Duration.days(14),
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    this.generalNotificationsDLQ = new sqs.Queue(this, 'GeneralNotificationsDLQ', {
      queueName: `travel-ai-general-notifications-dlq-${config.stage}`,
      encryption: sqs.QueueEncryption.KMS,
      encryptionMasterKey: this.encryptionKey,
      retentionPeriod: cdk.Duration.days(14),
      removalPolicy: config.stage === 'prod'
        ? cdk.RemovalPolicy.RETAIN
        : cdk.RemovalPolicy.DESTROY,
    });

    // Create SNS Topic for Booking Confirmations
    this.bookingConfirmationTopic = new sns.Topic(this, 'BookingConfirmationTopic', {
      topicName: `travel-ai-booking-confirmation-${config.stage}`,
      displayName: `Travel AI Booking Confirmations - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    // Create SNS Topic for Travel Updates/Alerts
    this.travelUpdatesTopic = new sns.Topic(this, 'TravelUpdatesTopic', {
      topicName: `travel-ai-travel-updates-${config.stage}`,
      displayName: `Travel AI Travel Updates - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    // Create SNS Topic for General Notifications
    this.generalNotificationsTopic = new sns.Topic(this, 'GeneralNotificationsTopic', {
      topicName: `travel-ai-general-notifications-${config.stage}`,
      displayName: `Travel AI General Notifications - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    // Create SNS Topics for SES Events
    this.sesBounceTopic = new sns.Topic(this, 'SESBounceTopic', {
      topicName: `travel-ai-ses-bounces-${config.stage}`,
      displayName: `Travel AI SES Bounces - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    this.sesComplaintTopic = new sns.Topic(this, 'SESComplaintTopic', {
      topicName: `travel-ai-ses-complaints-${config.stage}`,
      displayName: `Travel AI SES Complaints - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    this.sesDeliveryTopic = new sns.Topic(this, 'SESDeliveryTopic', {
      topicName: `travel-ai-ses-deliveries-${config.stage}`,
      displayName: `Travel AI SES Deliveries - ${config.stage}`,
      masterKey: this.encryptionKey,
    });

    // Configure SES if email identity is provided
    if (props.sesEmailIdentity) {
      this.configureSES(props.sesEmailIdentity, config);
    }

    // Configure Pinpoint if enabled
    if (enablePinpoint) {
      this.configurePinpoint(config, pinpointEventStreamEnabled);
    }

    // Add topic policies for secure access control
    this.addTopicPolicies();

    // Create CloudWatch alarms for notification failures
    this.createNotificationAlarms(alarmTopic, config);

    // Add tags
    cdk.Tags.of(this).add('Component', 'Notification');
    cdk.Tags.of(this).add('Stage', config.stage);

    // Create outputs
    this.createOutputs(config);
  }

  /**
   * Configure SES for email notifications
   */
  private configureSES(emailIdentity: string, config: EnvironmentConfig): void {
    // Create SES Configuration Set for tracking and event publishing
    this.sesConfigurationSet = new ses.CfnConfigurationSet(this, 'SESConfigurationSet', {
      name: `travel-ai-emails-${config.stage}`,
    });

    // Configure event destinations for bounces, complaints, and deliveries
    new ses.CfnConfigurationSetEventDestination(this, 'SESBounceEventDestination', {
      configurationSetName: this.sesConfigurationSet.name!,
      eventDestination: {
        name: 'BounceEvents',
        enabled: true,
        matchingEventTypes: ['bounce'],
        snsDestination: {
          topicArn: this.sesBounceTopic.topicArn,
        },
      },
    });

    new ses.CfnConfigurationSetEventDestination(this, 'SESComplaintEventDestination', {
      configurationSetName: this.sesConfigurationSet.name!,
      eventDestination: {
        name: 'ComplaintEvents',
        enabled: true,
        matchingEventTypes: ['complaint'],
        snsDestination: {
          topicArn: this.sesComplaintTopic.topicArn,
        },
      },
    });

    new ses.CfnConfigurationSetEventDestination(this, 'SESDeliveryEventDestination', {
      configurationSetName: this.sesConfigurationSet.name!,
      eventDestination: {
        name: 'DeliveryEvents',
        enabled: true,
        matchingEventTypes: ['delivery'],
        snsDestination: {
          topicArn: this.sesDeliveryTopic.topicArn,
        },
      },
    });

    // Create email identity (domain or email address)
    const isEmailAddress = emailIdentity.includes('@');
    
    if (isEmailAddress) {
      // Email address identity
      this.sesEmailIdentity = new ses.CfnEmailIdentity(this, 'SESEmailIdentity', {
        emailIdentity: emailIdentity,
        configurationSetAttributes: {
          configurationSetName: this.sesConfigurationSet.name,
        },
      });
    } else {
      // Domain identity
      this.sesEmailIdentity = new ses.CfnEmailIdentity(this, 'SESEmailIdentity', {
        emailIdentity: emailIdentity,
        configurationSetAttributes: {
          configurationSetName: this.sesConfigurationSet.name,
        },
        dkimAttributes: {
          signingEnabled: true,
        },
      });
    }

    // Create email templates
    this.createEmailTemplates(config);

    // Create CloudWatch alarms for SES events
    this.createSESAlarms(config);
  }

  /**
   * Create email templates for various notification types
   */
  private createEmailTemplates(config: EnvironmentConfig): void {
    // Booking Confirmation Template
    new ses.CfnTemplate(this, 'BookingConfirmationTemplate', {
      template: {
        templateName: `travel-ai-booking-confirmation-${config.stage}`,
        subjectPart: 'Booking Confirmation - {{bookingId}}',
        htmlPart: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Booking Confirmation</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
    <h1 style="margin: 0;">Travel AI</h1>
    <p style="margin: 10px 0 0 0;">Your Journey Begins Here</p>
  </div>
  
  <div style="background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
    <h2 style="color: #4F46E5; margin-top: 0;">Booking Confirmed!</h2>
    
    <p>Dear {{userName}},</p>
    
    <p>Your booking has been confirmed. Here are your details:</p>
    
    <div style="background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4F46E5;">
      <p style="margin: 5px 0;"><strong>Booking ID:</strong> {{bookingId}}</p>
      <p style="margin: 5px 0;"><strong>Confirmation Code:</strong> {{confirmationCode}}</p>
      <p style="margin: 5px 0;"><strong>Destination:</strong> {{destination}}</p>
      <p style="margin: 5px 0;"><strong>Travel Dates:</strong> {{startDate}} - {{endDate}}</p>
      <p style="margin: 5px 0;"><strong>Travelers:</strong> {{travelers}}</p>
      <p style="margin: 5px 0;"><strong>Total Amount:</strong> {{currency}} {{totalAmount}}</p>
    </div>
    
    <p>We've sent all the details to your email. You can also view your booking in your dashboard.</p>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="{{dashboardUrl}}" style="background-color: #4F46E5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block;">View Booking</a>
    </div>
    
    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
      If you have any questions, please contact our support team at support@travelai.com
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
    <p>&copy; 2024 Travel AI. All rights reserved.</p>
    <p>
      <a href="{{unsubscribeUrl}}" style="color: #6b7280;">Unsubscribe</a> | 
      <a href="{{preferencesUrl}}" style="color: #6b7280;">Email Preferences</a>
    </p>
  </div>
</body>
</html>
        `,
        textPart: `
Travel AI - Booking Confirmation

Dear {{userName}},

Your booking has been confirmed!

Booking Details:
- Booking ID: {{bookingId}}
- Confirmation Code: {{confirmationCode}}
- Destination: {{destination}}
- Travel Dates: {{startDate}} - {{endDate}}
- Travelers: {{travelers}}
- Total Amount: {{currency}} {{totalAmount}}

View your booking: {{dashboardUrl}}

If you have any questions, contact us at support@travelai.com

© 2024 Travel AI. All rights reserved.
Unsubscribe: {{unsubscribeUrl}}
        `,
      },
    });

    // Travel Update Template
    new ses.CfnTemplate(this, 'TravelUpdateTemplate', {
      template: {
        templateName: `travel-ai-travel-update-${config.stage}`,
        subjectPart: 'Travel Update: {{updateType}}',
        htmlPart: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Travel Update</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #F59E0B; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
    <h1 style="margin: 0;">Travel Update</h1>
    <p style="margin: 10px 0 0 0;">Important Information About Your Trip</p>
  </div>
  
  <div style="background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
    <h2 style="color: #F59E0B; margin-top: 0;">{{updateType}}</h2>
    
    <p>Dear {{userName}},</p>
    
    <p>{{updateMessage}}</p>
    
    <div style="background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B;">
      <p style="margin: 5px 0;"><strong>Booking ID:</strong> {{bookingId}}</p>
      <p style="margin: 5px 0;"><strong>Update Time:</strong> {{updateTime}}</p>
      {{#newDetails}}
      <p style="margin: 5px 0;"><strong>New Details:</strong> {{newDetails}}</p>
      {{/newDetails}}
    </div>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="{{bookingUrl}}" style="background-color: #F59E0B; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block;">View Details</a>
    </div>
    
    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
      For immediate assistance, contact us at support@travelai.com or call +1-800-TRAVEL-AI
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
    <p>&copy; 2024 Travel AI. All rights reserved.</p>
  </div>
</body>
</html>
        `,
        textPart: `
Travel AI - Travel Update

Dear {{userName}},

{{updateType}}

{{updateMessage}}

Booking ID: {{bookingId}}
Update Time: {{updateTime}}
{{#newDetails}}
New Details: {{newDetails}}
{{/newDetails}}

View details: {{bookingUrl}}

For immediate assistance, contact us at support@travelai.com or call +1-800-TRAVEL-AI

© 2024 Travel AI. All rights reserved.
        `,
      },
    });

    // Password Reset Template
    new ses.CfnTemplate(this, 'PasswordResetTemplate', {
      template: {
        templateName: `travel-ai-password-reset-${config.stage}`,
        subjectPart: 'Reset Your Password - Travel AI',
        htmlPart: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
    <h1 style="margin: 0;">Travel AI</h1>
    <p style="margin: 10px 0 0 0;">Password Reset Request</p>
  </div>
  
  <div style="background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
    <h2 style="color: #4F46E5; margin-top: 0;">Reset Your Password</h2>
    
    <p>Dear {{userName}},</p>
    
    <p>We received a request to reset your password. Click the button below to create a new password:</p>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="{{resetUrl}}" style="background-color: #4F46E5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block;">Reset Password</a>
    </div>
    
    <p style="color: #6b7280; font-size: 14px;">
      This link will expire in {{expiryHours}} hours. If you didn't request this, please ignore this email.
    </p>
    
    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
      If the button doesn't work, copy and paste this link into your browser:<br>
      <span style="word-break: break-all;">{{resetUrl}}</span>
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
    <p>&copy; 2024 Travel AI. All rights reserved.</p>
  </div>
</body>
</html>
        `,
        textPart: `
Travel AI - Password Reset

Dear {{userName}},

We received a request to reset your password. Click the link below to create a new password:

{{resetUrl}}

This link will expire in {{expiryHours}} hours. If you didn't request this, please ignore this email.

© 2024 Travel AI. All rights reserved.
        `,
      },
    });

    // Welcome Email Template
    new ses.CfnTemplate(this, 'WelcomeEmailTemplate', {
      template: {
        templateName: `travel-ai-welcome-${config.stage}`,
        subjectPart: 'Welcome to Travel AI - Start Your Journey!',
        htmlPart: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Travel AI</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
    <h1 style="margin: 0;">Welcome to Travel AI!</h1>
    <p style="margin: 10px 0 0 0;">Your Journey Begins Here</p>
  </div>
  
  <div style="background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
    <h2 style="color: #4F46E5; margin-top: 0;">Hello {{userName}}!</h2>
    
    <p>Thank you for joining Travel AI. We're excited to help you discover and book amazing travel experiences.</p>
    
    <h3 style="color: #4F46E5;">Get Started:</h3>
    
    <div style="background-color: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
      <p style="margin: 5px 0;"><strong>🔍 Search Destinations</strong></p>
      <p style="margin: 5px 0; color: #6b7280; font-size: 14px;">Use natural language to find your perfect trip</p>
    </div>
    
    <div style="background-color: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
      <p style="margin: 5px 0;"><strong>🤖 AI Recommendations</strong></p>
      <p style="margin: 5px 0; color: #6b7280; font-size: 14px;">Get personalized travel suggestions based on your preferences</p>
    </div>
    
    <div style="background-color: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
      <p style="margin: 5px 0;"><strong>✈️ Easy Booking</strong></p>
      <p style="margin: 5px 0; color: #6b7280; font-size: 14px;">Book flights, hotels, and activities in one place</p>
    </div>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="{{dashboardUrl}}" style="background-color: #4F46E5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block;">Explore Now</a>
    </div>
    
    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
      Need help? Check out our <a href="{{helpUrl}}" style="color: #4F46E5;">Help Center</a> or contact us at support@travelai.com
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
    <p>&copy; 2024 Travel AI. All rights reserved.</p>
    <p>
      <a href="{{unsubscribeUrl}}" style="color: #6b7280;">Unsubscribe</a> | 
      <a href="{{preferencesUrl}}" style="color: #6b7280;">Email Preferences</a>
    </p>
  </div>
</body>
</html>
        `,
        textPart: `
Welcome to Travel AI!

Hello {{userName}},

Thank you for joining Travel AI. We're excited to help you discover and book amazing travel experiences.

Get Started:

🔍 Search Destinations
Use natural language to find your perfect trip

🤖 AI Recommendations
Get personalized travel suggestions based on your preferences

✈️ Easy Booking
Book flights, hotels, and activities in one place

Explore now: {{dashboardUrl}}

Need help? Check out our Help Center: {{helpUrl}}
Or contact us at support@travelai.com

© 2024 Travel AI. All rights reserved.
Unsubscribe: {{unsubscribeUrl}}
        `,
      },
    });
  }

  /**
   * Configure Amazon Pinpoint for push notifications
   */
  private configurePinpoint(config: EnvironmentConfig, eventStreamEnabled: boolean): void {
    // Create Pinpoint Application
    this.pinpointApp = new pinpoint.CfnApp(this, 'PinpointApp', {
      name: `travel-ai-mobile-${config.stage}`,
      tags: {
        Application: 'TravelAI',
        Stage: config.stage,
        Component: 'Notifications',
      },
    });

    // Create IAM role for Pinpoint to publish events to Kinesis
    if (eventStreamEnabled) {
      this.pinpointServiceRole = new iam.Role(this, 'PinpointServiceRole', {
        roleName: `travel-ai-pinpoint-kinesis-${config.stage}`,
        assumedBy: new iam.ServicePrincipal('pinpoint.amazonaws.com'),
        description: 'Role for Pinpoint to publish events to Kinesis',
      });

      // Create Kinesis stream for Pinpoint events
      this.pinpointKinesisStream = new kinesis.Stream(this, 'PinpointEventStream', {
        streamName: `travel-ai-pinpoint-events-${config.stage}`,
        shardCount: 1,
        retentionPeriod: cdk.Duration.days(7),
        encryption: kinesis.StreamEncryption.KMS,
        encryptionKey: this.encryptionKey,
        removalPolicy: config.stage === 'prod'
          ? cdk.RemovalPolicy.RETAIN
          : cdk.RemovalPolicy.DESTROY,
      });

      // Grant Pinpoint permission to write to Kinesis
      this.pinpointKinesisStream.grantWrite(this.pinpointServiceRole);

      // Create Pinpoint Event Stream
      this.pinpointEventStream = new pinpoint.CfnEventStream(this, 'PinpointEventStreamConfig', {
        applicationId: this.pinpointApp.ref,
        destinationStreamArn: this.pinpointKinesisStream.streamArn,
        roleArn: this.pinpointServiceRole.roleArn,
      });
    }

    // Configure APNs (Apple Push Notification service) channel
    // Note: APNs credentials must be provided via Secrets Manager or SSM Parameter Store
    // This creates a placeholder that can be updated with actual credentials
    this.pinpointApnsChannel = new pinpoint.CfnAPNSChannel(this, 'PinpointAPNSChannel', {
      applicationId: this.pinpointApp.ref,
      enabled: false, // Disabled by default until credentials are provided
      // Credentials should be provided via:
      // - certificate: APNs certificate (for certificate-based auth)
      // - privateKey: APNs private key (for certificate-based auth)
      // OR
      // - tokenKey: APNs auth key (for token-based auth - recommended)
      // - tokenKeyId: APNs key ID
      // - teamId: Apple Developer Team ID
      // - bundleId: iOS app bundle ID
      defaultAuthenticationMethod: 'TOKEN', // TOKEN is recommended over CERTIFICATE
    });

    // Configure GCM/FCM (Firebase Cloud Messaging) channel for Android
    // Note: FCM server key must be provided via Secrets Manager or SSM Parameter Store
    // This creates a placeholder that can be updated with actual credentials
    this.pinpointGcmChannel = new pinpoint.CfnGCMChannel(this, 'PinpointGCMChannel', {
      applicationId: this.pinpointApp.ref,
      enabled: false, // Disabled by default until credentials are provided
      // apiKey: FCM server key (must be provided to enable)
    });

    // Create CloudWatch alarms for Pinpoint push delivery
    this.createPinpointAlarms(config);

    // Create push notification templates
    this.createPinpointTemplates(config);
  }

  /**
   * Create push notification templates for Pinpoint
   */
  private createPinpointTemplates(config: EnvironmentConfig): void {
    if (!this.pinpointApp) return;

    // Booking Confirmation Push Template
    new pinpoint.CfnPushTemplate(this, 'BookingConfirmationPushTemplate', {
      templateName: `travel-ai-booking-confirmation-push-${config.stage}`,
      templateDescription: 'Push notification template for booking confirmations',
      defaultSubstitutions: JSON.stringify({
        bookingId: 'N/A',
        destination: 'N/A',
        confirmationCode: 'N/A',
      }),
      gcm: {
        action: 'OPEN_APP',
        title: 'Booking Confirmed! ✈️',
        body: 'Your trip to {{destination}} is confirmed. Booking ID: {{bookingId}}',
        sound: 'default',
      },
      apns: {
        action: 'OPEN_APP',
        title: 'Booking Confirmed! ✈️',
        body: 'Your trip to {{destination}} is confirmed. Booking ID: {{bookingId}}',
        sound: 'default',
      },
    });

    // Travel Alert Push Template
    new pinpoint.CfnPushTemplate(this, 'TravelAlertPushTemplate', {
      templateName: `travel-ai-travel-alert-push-${config.stage}`,
      templateDescription: 'Push notification template for travel alerts',
      defaultSubstitutions: JSON.stringify({
        alertType: 'Update',
        message: 'N/A',
        bookingId: 'N/A',
      }),
      gcm: {
        action: 'OPEN_APP',
        title: '⚠️ Travel Alert: {{alertType}}',
        body: '{{message}}',
        sound: 'default',
      },
      apns: {
        action: 'OPEN_APP',
        title: '⚠️ Travel Alert: {{alertType}}',
        body: '{{message}}',
        sound: 'default',
      },
    });

    // General Notification Push Template
    new pinpoint.CfnPushTemplate(this, 'GeneralNotificationPushTemplate', {
      templateName: `travel-ai-general-notification-push-${config.stage}`,
      templateDescription: 'Push notification template for general notifications',
      defaultSubstitutions: JSON.stringify({
        title: 'Travel AI',
        message: 'N/A',
      }),
      gcm: {
        action: 'OPEN_APP',
        title: '{{title}}',
        body: '{{message}}',
        sound: 'default',
      },
      apns: {
        action: 'OPEN_APP',
        title: '{{title}}',
        body: '{{message}}',
        sound: 'default',
      },
    });
  }

  /**
   * Create CloudWatch alarms for Pinpoint push notifications
   */
  private createPinpointAlarms(config: EnvironmentConfig): void {
    if (!this.pinpointApp) return;

    // Alarm for high push notification failure rate
    const pushFailureAlarm = new cloudwatch.Alarm(this, 'PinpointPushFailureAlarm', {
      alarmName: `travel-ai-pinpoint-push-failures-${config.stage}`,
      alarmDescription: 'Alert when Pinpoint push notification failure rate is high',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Pinpoint',
        metricName: 'DirectSendMessagePermanentFailure',
        dimensionsMap: {
          ApplicationId: this.pinpointApp.ref,
        },
        statistic: 'Sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 10,
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // Alarm for push notification delivery rate
    const pushDeliveryRateAlarm = new cloudwatch.Alarm(this, 'PinpointPushDeliveryRateAlarm', {
      alarmName: `travel-ai-pinpoint-delivery-rate-${config.stage}`,
      alarmDescription: 'Alert when Pinpoint push notification delivery rate is low',
      metric: new cloudwatch.MathExpression({
        expression: '(delivered / (delivered + failed)) * 100',
        usingMetrics: {
          delivered: new cloudwatch.Metric({
            namespace: 'AWS/Pinpoint',
            metricName: 'DirectSendMessageSuccess',
            dimensionsMap: {
              ApplicationId: this.pinpointApp.ref,
            },
            statistic: 'Sum',
            period: cdk.Duration.minutes(15),
          }),
          failed: new cloudwatch.Metric({
            namespace: 'AWS/Pinpoint',
            metricName: 'DirectSendMessagePermanentFailure',
            dimensionsMap: {
              ApplicationId: this.pinpointApp.ref,
            },
            statistic: 'Sum',
            period: cdk.Duration.minutes(15),
          }),
        },
      }),
      threshold: 90, // Alert if delivery rate drops below 90%
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
  }

  /**
   * Create CloudWatch alarms for SES events
   */
  private createSESAlarms(config: EnvironmentConfig): void {
    // Alarm for bounce rate
    const bounceAlarm = new cloudwatch.Alarm(this, 'SESBounceRateAlarm', {
      alarmName: `travel-ai-ses-bounce-rate-${config.stage}`,
      alarmDescription: 'Alert when SES bounce rate is high',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/SES',
        metricName: 'Reputation.BounceRate',
        statistic: 'Average',
        period: cdk.Duration.minutes(15),
      }),
      threshold: 0.05, // 5% bounce rate
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // Alarm for complaint rate
    const complaintAlarm = new cloudwatch.Alarm(this, 'SESComplaintRateAlarm', {
      alarmName: `travel-ai-ses-complaint-rate-${config.stage}`,
      alarmDescription: 'Alert when SES complaint rate is high',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/SES',
        metricName: 'Reputation.ComplaintRate',
        statistic: 'Average',
        period: cdk.Duration.minutes(15),
      }),
      threshold: 0.001, // 0.1% complaint rate
      evaluationPeriods: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
  }

  /**
   * Add topic policies to restrict access to authorized services
   */
  private addTopicPolicies(): void {
    const topics = [
      this.bookingConfirmationTopic,
      this.travelUpdatesTopic,
      this.generalNotificationsTopic,
      this.sesBounceTopic,
      this.sesComplaintTopic,
      this.sesDeliveryTopic,
    ];

    topics.forEach((topic) => {
      // Allow Lambda functions to publish to topics
      topic.addToResourcePolicy(new iam.PolicyStatement({
        sid: 'AllowLambdaPublish',
        effect: iam.Effect.ALLOW,
        principals: [new iam.ServicePrincipal('lambda.amazonaws.com')],
        actions: ['sns:Publish'],
        resources: [topic.topicArn],
        conditions: {
          StringEquals: {
            'aws:SourceAccount': cdk.Aws.ACCOUNT_ID,
          },
        },
      }));

      // Allow SES to publish bounce/complaint notifications
      topic.addToResourcePolicy(new iam.PolicyStatement({
        sid: 'AllowSESPublish',
        effect: iam.Effect.ALLOW,
        principals: [new iam.ServicePrincipal('ses.amazonaws.com')],
        actions: ['sns:Publish'],
        resources: [topic.topicArn],
        conditions: {
          StringEquals: {
            'aws:SourceAccount': cdk.Aws.ACCOUNT_ID,
          },
        },
      }));
    });
  }

  /**
   * Create CloudWatch alarms for monitoring notification failures
   */
  private createNotificationAlarms(alarmTopic: sns.Topic, config: EnvironmentConfig): void {
    // Alarm for booking confirmation DLQ messages
    const bookingDLQAlarm = new cloudwatch.Alarm(this, 'BookingConfirmationDLQAlarm', {
      alarmName: `travel-ai-booking-confirmation-dlq-${config.stage}`,
      alarmDescription: 'Alert when booking confirmation notifications fail and land in DLQ',
      metric: this.bookingConfirmationDLQ.metricApproximateNumberOfMessagesVisible({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    bookingDLQAlarm.addAlarmAction(new actions.SnsAction(alarmTopic));

    // Alarm for travel updates DLQ messages
    const travelUpdatesDLQAlarm = new cloudwatch.Alarm(this, 'TravelUpdatesDLQAlarm', {
      alarmName: `travel-ai-travel-updates-dlq-${config.stage}`,
      alarmDescription: 'Alert when travel update notifications fail and land in DLQ',
      metric: this.travelUpdatesDLQ.metricApproximateNumberOfMessagesVisible({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    travelUpdatesDLQAlarm.addAlarmAction(new actions.SnsAction(alarmTopic));

    // Alarm for general notifications DLQ messages
    const generalNotificationsDLQAlarm = new cloudwatch.Alarm(this, 'GeneralNotificationsDLQAlarm', {
      alarmName: `travel-ai-general-notifications-dlq-${config.stage}`,
      alarmDescription: 'Alert when general notifications fail and land in DLQ',
      metric: this.generalNotificationsDLQ.metricApproximateNumberOfMessagesVisible({
        statistic: 'sum',
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    generalNotificationsDLQAlarm.addAlarmAction(new actions.SnsAction(alarmTopic));

    // Alarm for high number of failed notifications across all topics
    const numberOfNotificationsFailed = new cloudwatch.MathExpression({
      expression: 'm1 + m2 + m3',
      usingMetrics: {
        m1: this.bookingConfirmationTopic.metricNumberOfNotificationsFailed({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
        }),
        m2: this.travelUpdatesTopic.metricNumberOfNotificationsFailed({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
        }),
        m3: this.generalNotificationsTopic.metricNumberOfNotificationsFailed({
          statistic: 'sum',
          period: cdk.Duration.minutes(5),
        }),
      },
    });

    const notificationFailureAlarm = new cloudwatch.Alarm(this, 'NotificationFailureAlarm', {
      alarmName: `travel-ai-notification-failures-${config.stage}`,
      alarmDescription: 'Alert when notification failure rate is high',
      metric: numberOfNotificationsFailed,
      threshold: 10,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    notificationFailureAlarm.addAlarmAction(new actions.SnsAction(alarmTopic));
  }

  /**
   * Create CloudFormation outputs for the notification stack
   */
  private createOutputs(config: EnvironmentConfig): void {
    new cdk.CfnOutput(this, 'BookingConfirmationTopicArn', {
      value: this.bookingConfirmationTopic.topicArn,
      description: 'SNS Topic ARN for Booking Confirmations',
      exportName: `TravelAI-BookingConfirmationTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BookingConfirmationTopicName', {
      value: this.bookingConfirmationTopic.topicName,
      description: 'SNS Topic Name for Booking Confirmations',
      exportName: `TravelAI-BookingConfirmationTopicName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'TravelUpdatesTopicArn', {
      value: this.travelUpdatesTopic.topicArn,
      description: 'SNS Topic ARN for Travel Updates',
      exportName: `TravelAI-TravelUpdatesTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'TravelUpdatesTopicName', {
      value: this.travelUpdatesTopic.topicName,
      description: 'SNS Topic Name for Travel Updates',
      exportName: `TravelAI-TravelUpdatesTopicName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'GeneralNotificationsTopicArn', {
      value: this.generalNotificationsTopic.topicArn,
      description: 'SNS Topic ARN for General Notifications',
      exportName: `TravelAI-GeneralNotificationsTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'GeneralNotificationsTopicName', {
      value: this.generalNotificationsTopic.topicName,
      description: 'SNS Topic Name for General Notifications',
      exportName: `TravelAI-GeneralNotificationsTopicName-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'NotificationEncryptionKeyArn', {
      value: this.encryptionKey.keyArn,
      description: 'KMS Key ARN for Notification Encryption',
      exportName: `TravelAI-NotificationEncryptionKeyArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'NotificationEncryptionKeyId', {
      value: this.encryptionKey.keyId,
      description: 'KMS Key ID for Notification Encryption',
      exportName: `TravelAI-NotificationEncryptionKeyId-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'BookingConfirmationDLQUrl', {
      value: this.bookingConfirmationDLQ.queueUrl,
      description: 'SQS DLQ URL for Booking Confirmation failures',
      exportName: `TravelAI-BookingConfirmationDLQUrl-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'TravelUpdatesDLQUrl', {
      value: this.travelUpdatesDLQ.queueUrl,
      description: 'SQS DLQ URL for Travel Updates failures',
      exportName: `TravelAI-TravelUpdatesDLQUrl-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'GeneralNotificationsDLQUrl', {
      value: this.generalNotificationsDLQ.queueUrl,
      description: 'SQS DLQ URL for General Notifications failures',
      exportName: `TravelAI-GeneralNotificationsDLQUrl-${config.stage}`,
    });

    // SES Outputs
    new cdk.CfnOutput(this, 'SESBounceTopicArn', {
      value: this.sesBounceTopic.topicArn,
      description: 'SNS Topic ARN for SES Bounce Events',
      exportName: `TravelAI-SESBounceTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'SESComplaintTopicArn', {
      value: this.sesComplaintTopic.topicArn,
      description: 'SNS Topic ARN for SES Complaint Events',
      exportName: `TravelAI-SESComplaintTopicArn-${config.stage}`,
    });

    new cdk.CfnOutput(this, 'SESDeliveryTopicArn', {
      value: this.sesDeliveryTopic.topicArn,
      description: 'SNS Topic ARN for SES Delivery Events',
      exportName: `TravelAI-SESDeliveryTopicArn-${config.stage}`,
    });

    if (this.sesConfigurationSet) {
      new cdk.CfnOutput(this, 'SESConfigurationSetName', {
        value: this.sesConfigurationSet.name!,
        description: 'SES Configuration Set Name',
        exportName: `TravelAI-SESConfigurationSetName-${config.stage}`,
      });
    }

    if (this.sesEmailIdentity) {
      new cdk.CfnOutput(this, 'SESEmailIdentityOutput', {
        value: this.sesEmailIdentity.emailIdentity,
        description: 'SES Email Identity (Domain or Email Address)',
        exportName: `TravelAI-SESEmailIdentity-${config.stage}`,
      });
    }

    // Pinpoint Outputs
    if (this.pinpointApp) {
      new cdk.CfnOutput(this, 'PinpointAppId', {
        value: this.pinpointApp.ref,
        description: 'Pinpoint Application ID for Push Notifications',
        exportName: `TravelAI-PinpointAppId-${config.stage}`,
      });

      new cdk.CfnOutput(this, 'PinpointAppArn', {
        value: this.pinpointApp.attrArn,
        description: 'Pinpoint Application ARN',
        exportName: `TravelAI-PinpointAppArn-${config.stage}`,
      });
    }

    if (this.pinpointKinesisStream) {
      new cdk.CfnOutput(this, 'PinpointEventStreamArn', {
        value: this.pinpointKinesisStream.streamArn,
        description: 'Kinesis Stream ARN for Pinpoint Events',
        exportName: `TravelAI-PinpointEventStreamArn-${config.stage}`,
      });

      new cdk.CfnOutput(this, 'PinpointEventStreamName', {
        value: this.pinpointKinesisStream.streamName,
        description: 'Kinesis Stream Name for Pinpoint Events',
        exportName: `TravelAI-PinpointEventStreamName-${config.stage}`,
      });
    }

    if (this.pinpointServiceRole) {
      new cdk.CfnOutput(this, 'PinpointServiceRoleArn', {
        value: this.pinpointServiceRole.roleArn,
        description: 'IAM Role ARN for Pinpoint Service',
        exportName: `TravelAI-PinpointServiceRoleArn-${config.stage}`,
      });
    }
  }
}
