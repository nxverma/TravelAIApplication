# Notification Stack Documentation

## Overview

The Notification Stack provides a comprehensive multi-channel notification infrastructure for the Travel AI application using Amazon SNS (Simple Notification Service) and Amazon SES (Simple Email Service). It supports email, SMS, and push notifications for booking confirmations, travel updates, and general notifications.

## Architecture

### Components

1. **SNS Topics**
   - Booking Confirmation Topic: For booking confirmations and receipts
   - Travel Updates Topic: For flight delays, gate changes, and travel alerts
   - General Notifications Topic: For account updates and promotional messages
   - SES Event Topics: For bounce, complaint, and delivery notifications

2. **SES Configuration**
   - Email Identity: Verified domain or email address for sending emails
   - Configuration Set: Tracks email sending metrics and events
   - Email Templates: Pre-designed templates for various notification types
   - Event Destinations: SNS topics for bounce, complaint, and delivery events

3. **Dead Letter Queues (DLQ)**
   - Separate SQS DLQ for each SNS topic
   - 14-day message retention for failed notifications
   - KMS encryption for sensitive data

4. **KMS Encryption**
   - Dedicated KMS key for notification data encryption
   - Automatic key rotation enabled
   - Service-level permissions for SNS and SQS

5. **CloudWatch Alarms**
   - DLQ message monitoring (triggers on first message)
   - Overall notification failure rate monitoring
   - SES bounce and complaint rate monitoring
   - Automatic alerts via SNS alarm topic

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Notification Stack                        │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────────┐      ┌──────────────────┐            │
│  │  Lambda Function │─────▶│ Booking Confirm  │            │
│  │  (Booking)       │      │   SNS Topic      │            │
│  └──────────────────┘      └────────┬─────────┘            │
│                                      │                       │
│                                      ├─────▶ Email          │
│                                      ├─────▶ SMS            │
│                                      └─────▶ Lambda         │
│                                      │                       │
│                                      ▼                       │
│                            ┌──────────────────┐             │
│                            │  DLQ (Failed)    │             │
│                            └────────┬─────────┘             │
│                                     │                        │
│                                     ▼                        │
│                            ┌──────────────────┐             │
│                            │ CloudWatch Alarm │             │
│                            └──────────────────┘             │
│                                                               │
│  ┌──────────────────┐      ┌──────────────────┐            │
│  │  Lambda Function │─────▶│ Travel Updates   │            │
│  │  (Monitoring)    │      │   SNS Topic      │            │
│  └──────────────────┘      └──────────────────┘            │
│                                                               │
│  ┌──────────────────┐      ┌──────────────────┐            │
│  │  Lambda Function │─────▶│ General Notif.   │            │
│  │  (User Service)  │      │   SNS Topic      │            │
│  └──────────────────┘      └──────────────────┘            │
│                                                               │
│                     ┌──────────────────┐                    │
│                     │   KMS Key        │                    │
│                     │  (Encryption)    │                    │
│                     └──────────────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

## SNS Topics

### Booking Confirmation Topic

**Purpose**: Send booking confirmations, receipts, and booking status updates

**Use Cases**:
- Flight booking confirmations
- Hotel reservation confirmations
- Booking cancellation notifications
- Payment receipts

**Naming Convention**: `travel-ai-booking-confirmation-{stage}`

**Example Message**:
```json
{
  "type": "booking_confirmation",
  "bookingId": "BK123456",
  "userId": "user-abc-123",
  "bookingType": "flight",
  "destination": "New York",
  "confirmationCode": "ABC123",
  "totalAmount": 450.00,
  "currency": "USD",
  "channels": ["email", "sms"]
}
```

### Travel Updates Topic

**Purpose**: Send time-sensitive travel alerts and updates

**Use Cases**:
- Flight delay notifications
- Gate change alerts
- Weather warnings
- Travel advisory updates
- Check-in reminders

**Naming Convention**: `travel-ai-travel-updates-{stage}`

**Example Message**:
```json
{
  "type": "travel_alert",
  "bookingId": "BK123456",
  "userId": "user-abc-123",
  "alertType": "flight_delay",
  "severity": "high",
  "message": "Your flight AA123 is delayed by 2 hours",
  "newDepartureTime": "2024-01-15T14:30:00Z",
  "channels": ["sms", "push"]
}
```

### General Notifications Topic

**Purpose**: Send non-urgent account and promotional notifications

**Use Cases**:
- Account updates
- Password reset confirmations
- Promotional offers
- Newsletter subscriptions
- Feature announcements

**Naming Convention**: `travel-ai-general-notifications-{stage}`

**Example Message**:
```json
{
  "type": "account_update",
  "userId": "user-abc-123",
  "subject": "Profile Updated Successfully",
  "message": "Your travel preferences have been updated",
  "channels": ["email"]
}
```

## SES Configuration

### Email Identity

The stack supports both email address and domain identities:

**Email Address Identity**: Use for development and testing
- Example: `noreply@travelai.com`
- Requires email verification via AWS console
- Suitable for low-volume sending

**Domain Identity**: Use for production
- Example: `travelai.com`
- Requires DNS configuration (DKIM, SPF, DMARC)
- DKIM signing enabled automatically
- Suitable for high-volume sending
- Better deliverability and reputation management

### Configuration Set

The SES configuration set tracks email metrics and publishes events:

**Name**: `travel-ai-emails-{stage}`

**Event Destinations**:
- **Bounce Events**: Published to SES Bounce Topic
- **Complaint Events**: Published to SES Complaint Topic
- **Delivery Events**: Published to SES Delivery Topic

**Use Cases**:
- Monitor email deliverability
- Track bounce and complaint rates
- Maintain sender reputation
- Automate bounce handling

### Email Templates

Four pre-configured email templates are included:

#### 1. Booking Confirmation Template
- **Template Name**: `travel-ai-booking-confirmation-{stage}`
- **Purpose**: Confirm successful bookings
- **Variables**: userName, bookingId, confirmationCode, destination, dates, amount

#### 2. Travel Update Template
- **Template Name**: `travel-ai-travel-update-{stage}`
- **Purpose**: Send travel alerts and updates
- **Variables**: userName, updateType, updateMessage, bookingId, updateTime

#### 3. Password Reset Template
- **Template Name**: `travel-ai-password-reset-{stage}`
- **Purpose**: Secure password reset flow
- **Variables**: userName, resetUrl, expiryHours

#### 4. Welcome Email Template
- **Template Name**: `travel-ai-welcome-{stage}`
- **Purpose**: Onboard new users
- **Variables**: userName, dashboardUrl, helpUrl

### SES Event Topics

#### Bounce Topic
- **Name**: `travel-ai-ses-bounces-{stage}`
- **Purpose**: Receive bounce notifications
- **Action**: Remove hard bounces from mailing list

#### Complaint Topic
- **Name**: `travel-ai-ses-complaints-{stage}`
- **Purpose**: Receive spam complaints
- **Action**: Immediately unsubscribe complainants

#### Delivery Topic
- **Name**: `travel-ai-ses-deliveries-{stage}`
- **Purpose**: Track successful deliveries
- **Action**: Update delivery metrics

### CloudWatch Alarms

#### Bounce Rate Alarm
- **Threshold**: 5% (AWS recommends < 5%)
- **Action**: Alert operations team

#### Complaint Rate Alarm
- **Threshold**: 0.1% (AWS recommends < 0.1%)
- **Action**: Immediate investigation required

## Security

### Encryption at Rest

All SNS topics and SQS queues use KMS encryption:

```typescript
// KMS key with automatic rotation
const encryptionKey = new kms.Key(this, 'NotificationEncryptionKey', {
  enableKeyRotation: true,
  description: 'Encryption key for Travel AI notifications',
});

// SNS topic with encryption
const topic = new sns.Topic(this, 'BookingConfirmationTopic', {
  masterEncryptionKey: encryptionKey,
});
```

### Access Control

Topic policies restrict access to authorized services:

1. **Lambda Functions**: Can publish to topics from same AWS account
2. **SES Service**: Can publish bounce/complaint notifications
3. **Account Restriction**: All access limited to same AWS account

```typescript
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
```

## Dead Letter Queues

### Purpose

DLQs capture failed notification deliveries for:
- Debugging notification issues
- Retry mechanisms
- Compliance and audit trails

### Configuration

- **Retention Period**: 14 days
- **Encryption**: KMS encrypted
- **Monitoring**: CloudWatch alarms trigger on first message

### Processing Failed Notifications

Failed notifications in DLQ can be:
1. Manually inspected via AWS Console
2. Processed by a Lambda function for retry logic
3. Logged for analysis and debugging

## CloudWatch Alarms

### DLQ Alarms

Three alarms monitor DLQ message counts:

| Alarm | Threshold | Description |
|-------|-----------|-------------|
| Booking Confirmation DLQ | ≥1 message | Alerts on booking notification failures |
| Travel Updates DLQ | ≥1 message | Alerts on travel update failures |
| General Notifications DLQ | ≥1 message | Alerts on general notification failures |

### Notification Failure Alarm

Composite alarm monitoring overall failure rate:

- **Metric**: Sum of failed notifications across all topics
- **Threshold**: >10 failures in 5 minutes
- **Evaluation**: 2 consecutive periods
- **Action**: Sends alert to monitoring team

## Usage Examples

### Publishing to Booking Confirmation Topic

```typescript
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const snsClient = new SNSClient({ region: 'us-east-1' });

const publishBookingConfirmation = async (booking: Booking) => {
  const message = {
    type: 'booking_confirmation',
    bookingId: booking.id,
    userId: booking.userId,
    bookingType: booking.type,
    destination: booking.destination,
    confirmationCode: booking.confirmationCode,
    totalAmount: booking.totalAmount,
    currency: booking.currency,
    channels: ['email', 'sms'],
  };

  const command = new PublishCommand({
    TopicArn: process.env.BOOKING_CONFIRMATION_TOPIC_ARN,
    Message: JSON.stringify(message),
    Subject: 'Booking Confirmation',
    MessageAttributes: {
      bookingType: {
        DataType: 'String',
        StringValue: booking.type,
      },
      userId: {
        DataType: 'String',
        StringValue: booking.userId,
      },
    },
  });

  await snsClient.send(command);
};
```

### Publishing to Travel Updates Topic

```typescript
const publishTravelAlert = async (alert: TravelAlert) => {
  const message = {
    type: 'travel_alert',
    bookingId: alert.bookingId,
    userId: alert.userId,
    alertType: alert.type,
    severity: alert.severity,
    message: alert.message,
    channels: ['sms', 'push'],
  };

  const command = new PublishCommand({
    TopicArn: process.env.TRAVEL_UPDATES_TOPIC_ARN,
    Message: JSON.stringify(message),
    Subject: `Travel Alert: ${alert.type}`,
    MessageAttributes: {
      severity: {
        DataType: 'String',
        StringValue: alert.severity,
      },
      alertType: {
        DataType: 'String',
        StringValue: alert.type,
      },
    },
  });

  await snsClient.send(command);
};
```

### Subscribing Lambda Function to Topic

```typescript
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';

// Create Lambda function
const notificationHandler = new lambda.Function(this, 'NotificationHandler', {
  runtime: lambda.Runtime.NODEJS_18_X,
  handler: 'index.handler',
  code: lambda.Code.fromAsset('lambda/functions/notifications'),
});

// Subscribe to booking confirmation topic
bookingConfirmationTopic.addSubscription(
  new subscriptions.LambdaSubscription(notificationHandler, {
    filterPolicy: {
      bookingType: sns.SubscriptionFilter.stringFilter({
        allowlist: ['flight', 'hotel'],
      }),
    },
  })
);

// Grant permissions
bookingConfirmationTopic.grantPublish(notificationHandler);
```

### Sending Email with SES Template

```typescript
import { SESClient, SendTemplatedEmailCommand } from '@aws-sdk/client-ses';

const sesClient = new SESClient({ region: 'us-east-1' });

const sendBookingConfirmationEmail = async (booking: Booking, user: User) => {
  const command = new SendTemplatedEmailCommand({
    Source: 'noreply@travelai.com',
    Destination: {
      ToAddresses: [user.email],
    },
    Template: process.env.SES_BOOKING_CONFIRMATION_TEMPLATE,
    TemplateData: JSON.stringify({
      userName: user.name,
      bookingId: booking.id,
      confirmationCode: booking.confirmationCode,
      destination: booking.destination,
      startDate: booking.startDate,
      endDate: booking.endDate,
      travelers: booking.travelers,
      totalAmount: booking.totalAmount,
      currency: booking.currency,
      dashboardUrl: `https://travelai.com/dashboard/bookings/${booking.id}`,
      unsubscribeUrl: `https://travelai.com/unsubscribe?email=${user.email}`,
      preferencesUrl: `https://travelai.com/preferences`,
    }),
    ConfigurationSetName: process.env.SES_CONFIGURATION_SET_NAME,
  });

  try {
    const response = await sesClient.send(command);
    console.log('Email sent successfully:', response.MessageId);
    return response.MessageId;
  } catch (error) {
    console.error('Failed to send email:', error);
    throw error;
  }
};
```

### Handling SES Bounce Events

```typescript
import { SNSEvent } from 'aws-lambda';

export const handler = async (event: SNSEvent) => {
  for (const record of event.Records) {
    const message = JSON.parse(record.Sns.Message);
    
    if (message.eventType === 'Bounce') {
      const bounce = message.bounce;
      
      for (const recipient of bounce.bouncedRecipients) {
        const email = recipient.emailAddress;
        const bounceType = bounce.bounceType; // 'Permanent' or 'Transient'
        
        if (bounceType === 'Permanent') {
          // Remove from mailing list
          await removeEmailFromMailingList(email);
          console.log(`Removed ${email} due to permanent bounce`);
        } else {
          // Log transient bounce for monitoring
          console.log(`Transient bounce for ${email}, will retry later`);
        }
      }
    }
  }
};
```

### Handling SES Complaint Events

```typescript
export const handleComplaint = async (event: SNSEvent) => {
  for (const record of event.Records) {
    const message = JSON.parse(record.Sns.Message);
    
    if (message.eventType === 'Complaint') {
      const complaint = message.complaint;
      
      for (const recipient of complaint.complainedRecipients) {
        const email = recipient.emailAddress;
        
        // Immediately unsubscribe
        await unsubscribeEmail(email);
        
        // Log for investigation
        console.error(`Complaint received from ${email}`);
        
        // Alert operations team
        await alertOpsTeam({
          type: 'SES_COMPLAINT',
          email,
          timestamp: complaint.timestamp,
        });
      }
    }
  }
};
```

## Environment Variables

Lambda functions should use these environment variables:

```bash
# SNS Topics
BOOKING_CONFIRMATION_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-booking-confirmation-dev
TRAVEL_UPDATES_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-travel-updates-dev
GENERAL_NOTIFICATIONS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-general-notifications-dev
NOTIFICATION_ENCRYPTION_KEY_ID=12345678-1234-1234-1234-123456789012

# SES Configuration
SES_CONFIGURATION_SET_NAME=travel-ai-emails-dev
SES_EMAIL_IDENTITY=noreply@travelai.com
SES_BOOKING_CONFIRMATION_TEMPLATE=travel-ai-booking-confirmation-dev
SES_TRAVEL_UPDATE_TEMPLATE=travel-ai-travel-update-dev
SES_PASSWORD_RESET_TEMPLATE=travel-ai-password-reset-dev
SES_WELCOME_TEMPLATE=travel-ai-welcome-dev

# SES Event Topics
SES_BOUNCE_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-ses-bounces-dev
SES_COMPLAINT_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-ses-complaints-dev
SES_DELIVERY_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:travel-ai-ses-deliveries-dev

# Pinpoint Configuration
PINPOINT_APP_ID=1234567890abcdef1234567890abcdef
PINPOINT_APP_ARN=arn:aws:mobiletargeting:us-east-1:123456789012:apps/1234567890abcdef1234567890abcdef
PINPOINT_EVENT_STREAM_ARN=arn:aws:kinesis:us-east-1:123456789012:stream/travel-ai-pinpoint-events-dev
PINPOINT_BOOKING_CONFIRMATION_TEMPLATE=travel-ai-booking-confirmation-push-dev
PINPOINT_TRAVEL_ALERT_TEMPLATE=travel-ai-travel-alert-push-dev
PINPOINT_GENERAL_NOTIFICATION_TEMPLATE=travel-ai-general-notification-push-dev
```

## Monitoring and Debugging

### CloudWatch Metrics

Monitor these SNS metrics:

- `NumberOfMessagesPublished`: Total messages published
- `NumberOfNotificationsFailed`: Failed delivery attempts
- `NumberOfNotificationsDelivered`: Successful deliveries

### CloudWatch Logs

Enable SNS delivery status logging:

```typescript
topic.addLoggingConfig({
  protocol: sns.LoggingProtocol.HTTP,
  successFeedbackRoleArn: loggingRole.roleArn,
  successFeedbackSampleRate: 100,
  failureFeedbackRoleArn: loggingRole.roleArn,
});
```

### Debugging Failed Notifications

1. Check CloudWatch Alarms for DLQ alerts
2. View DLQ messages in SQS console
3. Inspect message attributes and content
4. Check SNS delivery logs in CloudWatch
5. Verify subscription endpoints are valid

## Cost Optimization

### SNS Pricing

- First 1 million requests/month: Free
- Additional requests: $0.50 per million
- SMS: Variable by destination country
- Email: Free (via SNS to SES)

### Recommendations

1. Use message filtering to reduce unnecessary Lambda invocations
2. Batch notifications when possible
3. Use SES directly for bulk emails (cheaper than SNS)
4. Monitor DLQ to identify and fix recurring failures

## Best Practices

1. **Message Structure**: Use consistent JSON schema for all messages
2. **Idempotency**: Include unique message IDs to prevent duplicates
3. **Retry Logic**: Implement exponential backoff in subscribers
4. **Filtering**: Use message attributes for subscription filtering
5. **Monitoring**: Set up alarms for all critical notification paths
6. **Testing**: Test notification delivery in dev environment first
7. **Compliance**: Respect user notification preferences and opt-outs

## Integration with Other Services

### SES (Email)

```typescript
// Subscribe SES to SNS topic for email delivery
topic.addSubscription(
  new subscriptions.EmailSubscription('user@example.com')
);
```

### Pinpoint (Push Notifications)

Pinpoint is configured for iOS (APNs) and Android (FCM/GCM) push notifications.

#### Configuration Overview

The Notification Stack creates:
- **Pinpoint Application**: Central application for managing push notifications
- **APNs Channel**: For iOS push notifications (disabled by default until credentials are provided)
- **GCM/FCM Channel**: For Android push notifications (disabled by default until credentials are provided)
- **Push Templates**: Pre-configured templates for booking confirmations, travel alerts, and general notifications
- **Event Stream** (optional): Kinesis stream for capturing Pinpoint events
- **CloudWatch Alarms**: Monitoring for push delivery failures and delivery rates

#### Enabling Pinpoint

Pinpoint is enabled by default. To disable it:

```typescript
const notificationStack = new NotificationStack(this, 'NotificationStack', {
  config,
  alarmTopic,
  enablePinpoint: false, // Disable Pinpoint
});
```

#### Enabling Event Stream

To enable Pinpoint event streaming to Kinesis:

```typescript
const notificationStack = new NotificationStack(this, 'NotificationStack', {
  config,
  alarmTopic,
  enablePinpoint: true,
  pinpointEventStreamEnabled: true, // Enable event stream
});
```

#### Configuring APNs (iOS)

To enable iOS push notifications, you need to provide APNs credentials:

**Option 1: Token-Based Authentication (Recommended)**

1. Generate an APNs auth key from Apple Developer Portal
2. Store credentials in AWS Secrets Manager:
   ```bash
   aws secretsmanager create-secret \
     --name travel-ai-apns-credentials-dev \
     --secret-string '{
       "tokenKey": "YOUR_APNS_AUTH_KEY",
       "tokenKeyId": "YOUR_KEY_ID",
       "teamId": "YOUR_TEAM_ID",
       "bundleId": "com.travelai.app"
     }'
   ```

3. Update the APNs channel via AWS Console or CLI:
   ```bash
   aws pinpoint update-apns-channel \
     --application-id YOUR_PINPOINT_APP_ID \
     --apns-channel-request \
       Enabled=true,\
       DefaultAuthenticationMethod=TOKEN,\
       TokenKey=YOUR_APNS_AUTH_KEY,\
       TokenKeyId=YOUR_KEY_ID,\
       TeamId=YOUR_TEAM_ID,\
       BundleId=com.travelai.app
   ```

**Option 2: Certificate-Based Authentication**

1. Generate an APNs certificate from Apple Developer Portal
2. Store certificate and private key in AWS Secrets Manager
3. Update the APNs channel with certificate credentials

#### Configuring FCM (Android)

To enable Android push notifications:

1. Get your FCM server key from Firebase Console
2. Store the key in AWS Secrets Manager:
   ```bash
   aws secretsmanager create-secret \
     --name travel-ai-fcm-credentials-dev \
     --secret-string '{"apiKey": "YOUR_FCM_SERVER_KEY"}'
   ```

3. Update the GCM channel:
   ```bash
   aws pinpoint update-gcm-channel \
     --application-id YOUR_PINPOINT_APP_ID \
     --gcm-channel-request \
       Enabled=true,\
       ApiKey=YOUR_FCM_SERVER_KEY
   ```

#### Sending Push Notifications

```typescript
import { PinpointClient, SendMessagesCommand } from '@aws-sdk/client-pinpoint';

const pinpointClient = new PinpointClient({ region: 'us-east-1' });

const sendPushNotification = async (userId: string, deviceToken: string, platform: 'ios' | 'android') => {
  const command = new SendMessagesCommand({
    ApplicationId: process.env.PINPOINT_APP_ID,
    MessageRequest: {
      Addresses: {
        [deviceToken]: {
          ChannelType: platform === 'ios' ? 'APNS' : 'GCM',
        },
      },
      MessageConfiguration: {
        APNSMessage: platform === 'ios' ? {
          Title: 'Booking Confirmed! ✈️',
          Body: 'Your trip to New York is confirmed.',
          Sound: 'default',
          Badge: 1,
          Data: {
            type: 'booking_confirmation',
            bookingId: 'BK123456',
            screen: 'BookingDetails',
          },
        } : undefined,
        GCMMessage: platform === 'android' ? {
          Title: 'Booking Confirmed! ✈️',
          Body: 'Your trip to New York is confirmed.',
          Sound: 'default',
          Data: {
            type: 'booking_confirmation',
            bookingId: 'BK123456',
            screen: 'BookingDetails',
          },
        } : undefined,
      },
    },
  });

  try {
    const response = await pinpointClient.send(command);
    console.log('Push notification sent:', response);
    return response;
  } catch (error) {
    console.error('Failed to send push notification:', error);
    throw error;
  }
};
```

#### Using Push Templates

```typescript
import { PinpointClient, SendMessagesCommand } from '@aws-sdk/client-pinpoint';

const sendTemplatedPush = async (deviceToken: string, platform: 'ios' | 'android', templateData: any) => {
  const command = new SendMessagesCommand({
    ApplicationId: process.env.PINPOINT_APP_ID,
    MessageRequest: {
      Addresses: {
        [deviceToken]: {
          ChannelType: platform === 'ios' ? 'APNS' : 'GCM',
          Substitutions: templateData,
        },
      },
      TemplateConfiguration: {
        PushTemplate: {
          Name: 'travel-ai-booking-confirmation-push-dev',
          Version: 'latest',
        },
      },
    },
  });

  const response = await pinpointClient.send(command);
  return response;
};

// Usage
await sendTemplatedPush(
  'device-token-here',
  'ios',
  {
    bookingId: ['BK123456'],
    destination: ['New York'],
    confirmationCode: ['ABC123'],
  }
);
```

#### Managing User Endpoints

Before sending push notifications, register user devices as endpoints:

```typescript
import { PinpointClient, UpdateEndpointCommand } from '@aws-sdk/client-pinpoint';

const registerDevice = async (userId: string, deviceToken: string, platform: 'ios' | 'android') => {
  const command = new UpdateEndpointCommand({
    ApplicationId: process.env.PINPOINT_APP_ID,
    EndpointId: deviceToken,
    EndpointRequest: {
      ChannelType: platform === 'ios' ? 'APNS' : 'GCM',
      Address: deviceToken,
      User: {
        UserId: userId,
        UserAttributes: {
          // Add custom user attributes
        },
      },
      Attributes: {
        platform: [platform],
      },
      OptOut: 'NONE', // User has opted in
    },
  });

  await pinpointClient.send(command);
};
```

#### Monitoring Push Notifications

CloudWatch metrics for Pinpoint:

- `DirectSendMessageSuccess`: Successful push deliveries
- `DirectSendMessagePermanentFailure`: Failed push deliveries
- `DirectSendMessageThrottled`: Throttled requests

CloudWatch alarms:
- **Push Failure Alarm**: Triggers when >10 failures in 5 minutes
- **Delivery Rate Alarm**: Triggers when delivery rate drops below 90%

#### Event Stream Processing

If event streaming is enabled, process Pinpoint events from Kinesis:

```typescript
import { KinesisClient } from '@aws-sdk/client-kinesis';

export const handler = async (event: any) => {
  for (const record of event.Records) {
    const data = Buffer.from(record.kinesis.data, 'base64').toString('utf-8');
    const pinpointEvent = JSON.parse(data);
    
    // Process different event types
    switch (pinpointEvent.event_type) {
      case '_push.delivered':
        console.log('Push delivered:', pinpointEvent);
        break;
      case '_push.opened':
        console.log('Push opened:', pinpointEvent);
        break;
      case '_push.failed':
        console.log('Push failed:', pinpointEvent);
        // Handle failed delivery (e.g., remove invalid tokens)
        break;
    }
  }
};
```

#### Best Practices

1. **Token Management**: Regularly clean up invalid device tokens
2. **Opt-Out Handling**: Respect user notification preferences
3. **Rate Limiting**: Be mindful of Pinpoint rate limits
4. **Testing**: Test push notifications in sandbox mode first
5. **Monitoring**: Set up alerts for high failure rates
6. **Personalization**: Use user attributes for targeted notifications
7. **Quiet Hours**: Avoid sending notifications during user's quiet hours

### Lambda (Custom Processing)

```typescript
// Lambda function for custom notification logic
const customHandler = new lambda.Function(this, 'CustomHandler', {
  // ... configuration
});

bookingConfirmationTopic.addSubscription(
  new subscriptions.LambdaSubscription(customHandler, {
    filterPolicy: {
      channels: sns.SubscriptionFilter.stringFilter({
        allowlist: ['email', 'sms'],
      }),
    },
  })
);
```

## Deployment

### Deploy Notification Stack

```bash
# Deploy to development
cdk deploy TravelAIStack-dev --context stage=dev

# Deploy to production
cdk deploy TravelAIStack-prod --context stage=prod
```

### Verify Deployment

```bash
# List SNS topics
aws sns list-topics --region us-east-1

# Get topic attributes
aws sns get-topic-attributes \
  --topic-arn arn:aws:sns:us-east-1:123456789012:travel-ai-booking-confirmation-dev

# List subscriptions
aws sns list-subscriptions-by-topic \
  --topic-arn arn:aws:sns:us-east-1:123456789012:travel-ai-booking-confirmation-dev

# Verify SES configuration set
aws ses describe-configuration-set \
  --configuration-set-name travel-ai-emails-dev \
  --region us-east-1

# List SES email identities
aws sesv2 list-email-identities --region us-east-1

# Check SES email templates
aws ses list-templates --region us-east-1
```

### SES Setup Steps

#### 1. Verify Email Identity (Development)

For email address identity:
```bash
# The verification email is sent automatically during stack deployment
# Check your inbox for verification email from AWS
# Click the verification link

# Verify identity status
aws sesv2 get-email-identity \
  --email-identity noreply@travelai.com \
  --region us-east-1
```

#### 2. Configure Domain Identity (Production)

For domain identity:
```bash
# Get DKIM tokens
aws sesv2 get-email-identity \
  --email-identity travelai.com \
  --region us-east-1

# Add DNS records:
# 1. DKIM records (3 CNAME records provided by AWS)
# 2. SPF record: "v=spf1 include:amazonses.com ~all"
# 3. DMARC record: "v=DMARC1; p=quarantine; rua=mailto:dmarc@travelai.com"

# Verify DNS propagation
dig CNAME _domainkey.travelai.com
dig TXT travelai.com

# Check verification status
aws sesv2 get-email-identity \
  --email-identity travelai.com \
  --region us-east-1
```

#### 3. Request Production Access

```bash
# Move out of SES sandbox mode
# 1. Open AWS Support Center
# 2. Create case: "Service Limit Increase"
# 3. Select "SES Sending Limits"
# 4. Provide:
#    - Use case description
#    - Bounce/complaint handling process
#    - Email sending volume estimate
#    - Compliance with AWS policies

# Check current sending limits
aws sesv2 get-account --region us-east-1
```

#### 4. Test Email Sending

```bash
# Send test email using template
aws ses send-templated-email \
  --source noreply@travelai.com \
  --destination ToAddresses=test@example.com \
  --template travel-ai-booking-confirmation-dev \
  --template-data '{"userName":"Test User","bookingId":"TEST123","confirmationCode":"ABC123","destination":"New York","startDate":"2024-02-01","endDate":"2024-02-05","travelers":"2","totalAmount":"1200.00","currency":"USD","dashboardUrl":"https://travelai.com/dashboard","unsubscribeUrl":"https://travelai.com/unsubscribe","preferencesUrl":"https://travelai.com/preferences"}' \
  --configuration-set-name travel-ai-emails-dev \
  --region us-east-1
```

## Troubleshooting

### Issue: Notifications not being delivered

**Solutions**:
1. Check topic subscription is confirmed
2. Verify Lambda function has SNS publish permissions
3. Check CloudWatch Logs for errors
4. Verify KMS key permissions

### Issue: SES emails not sending

**Solutions**:
1. Verify email identity is verified (check AWS console)
2. Check if account is in sandbox mode (can only send to verified addresses)
3. Verify sender email matches verified identity
4. Check SES sending limits and quotas
5. Review CloudWatch Logs for SES errors

### Issue: High bounce rate

**Solutions**:
1. Clean email list regularly
2. Use double opt-in for subscriptions
3. Remove hard bounces immediately
4. Monitor email list quality
5. Check email content for spam triggers

### Issue: High complaint rate

**Solutions**:
1. Review email content and frequency
2. Make unsubscribe process easy and visible
3. Send only to opted-in users
4. Segment email lists appropriately
5. Monitor complaint feedback loops

### Issue: High DLQ message count

**Solutions**:
1. Check subscription endpoint validity
2. Review Lambda function errors
3. Verify message format matches subscriber expectations
4. Check for throttling issues

### Issue: CloudWatch alarms not triggering

**Solutions**:
1. Verify alarm topic subscription is confirmed
2. Check alarm threshold configuration
3. Review alarm evaluation periods
4. Verify SNS permissions for alarm actions

### Issue: SES templates not rendering correctly

**Solutions**:
1. Verify template data JSON is valid
2. Check variable names match template placeholders
3. Test templates with sample data
4. Review template syntax (uses Handlebars-like syntax)
5. Check for missing required variables

### Issue: Pinpoint push notifications not delivering

**Solutions**:
1. Verify APNs/FCM channels are enabled
2. Check credentials are valid and not expired
3. Verify device tokens are registered as endpoints
4. Check user has not opted out of notifications
5. Review CloudWatch Logs for Pinpoint errors
6. Verify app bundle ID (iOS) matches APNs configuration
7. Check FCM server key is valid (Android)

### Issue: APNs channel fails to enable

**Solutions**:
1. Verify APNs auth key or certificate is valid
2. Check Team ID and Key ID are correct
3. Ensure bundle ID matches your iOS app
4. For certificates, verify they haven't expired
5. Use token-based auth (recommended over certificates)

### Issue: High push notification failure rate

**Solutions**:
1. Clean up invalid device tokens regularly
2. Handle token refresh on mobile apps
3. Remove endpoints that consistently fail
4. Check for expired APNs certificates
5. Verify FCM server key hasn't been rotated
6. Monitor Pinpoint event stream for failure patterns

### Issue: Pinpoint event stream not receiving events

**Solutions**:
1. Verify Kinesis stream exists and is active
2. Check IAM role has permission to write to Kinesis
3. Verify event stream is enabled in Pinpoint
4. Check CloudWatch Logs for permission errors
5. Ensure KMS key permissions allow Kinesis encryption

## References

- [AWS SNS Documentation](https://docs.aws.amazon.com/sns/)
- [AWS CDK SNS Module](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_sns-readme.html)
- [SNS Best Practices](https://docs.aws.amazon.com/sns/latest/dg/sns-best-practices.html)
- [SNS Message Filtering](https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html)
- [AWS Pinpoint Documentation](https://docs.aws.amazon.com/pinpoint/)
- [Pinpoint Push Notifications](https://docs.aws.amazon.com/pinpoint/latest/developerguide/channels-push.html)
- [APNs Configuration](https://docs.aws.amazon.com/pinpoint/latest/developerguide/channels-push-setup-apns.html)
- [FCM Configuration](https://docs.aws.amazon.com/pinpoint/latest/developerguide/channels-push-setup-fcm.html)
