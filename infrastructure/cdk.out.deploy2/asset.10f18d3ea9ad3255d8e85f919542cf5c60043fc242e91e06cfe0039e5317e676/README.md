# Notification Manager Lambda Function

Multi-channel notification manager for the Travel AI application. Handles email, SMS, and push notifications with user preference management.

## Features

- **Multi-Channel Support**: Email (SES), SMS (SNS), Push (Pinpoint)
- **User Preferences**: Respect user notification preferences and opt-out settings
- **Notification Types**: Booking confirmations, travel updates, password resets, welcome messages
- **Template Management**: Pre-configured email templates with dynamic data
- **Error Handling**: Graceful degradation with partial failure support
- **Retry Logic**: Built-in retry mechanisms for failed notifications

## API Endpoints

### POST /notifications/send

Send a notification through one or more channels.

**Request Body:**
```json
{
  "type": "booking_confirmation",
  "channels": ["email", "sms", "push"],
  "data": {
    "bookingId": "booking-123",
    "destination": "Paris",
    "confirmationCode": "ABC123",
    "startDate": "2024-06-01",
    "endDate": "2024-06-10",
    "travelers": 2,
    "totalAmount": 1500,
    "currency": "USD"
  },
  "priority": "normal"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "message": "Notification sent successfully",
    "sent": true,
    "channels": ["email", "sms", "push"],
    "failed": []
  }
}
```

### GET /notifications/preferences

Get user notification preferences.

**Response:**
```json
{
  "success": true,
  "data": {
    "userId": "user-123",
    "preferences": {
      "emailEnabled": true,
      "smsEnabled": true,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": true
    }
  }
}
```

### PUT /notifications/preferences

Update user notification preferences.

**Request Body:**
```json
{
  "emailEnabled": false,
  "smsEnabled": true,
  "pushEnabled": true,
  "bookingConfirmations": true,
  "travelUpdates": true,
  "generalNotifications": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "userId": "user-123",
    "preferences": {
      "emailEnabled": false,
      "smsEnabled": true,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": false,
      "updatedAt": "2024-01-01T00:00:00.000Z"
    },
    "message": "Preferences updated successfully"
  }
}
```

## Notification Types

### 1. Booking Confirmation
Sent when a booking is successfully created.

**Required Data:**
- `bookingId`: Booking identifier
- `destination`: Travel destination
- `confirmationCode`: Booking confirmation code
- `startDate`: Trip start date
- `endDate`: Trip end date
- `travelers`: Number of travelers
- `totalAmount`: Total booking cost
- `currency`: Currency code (USD, EUR, etc.)

### 2. Travel Update
Sent for travel alerts and updates (delays, cancellations, etc.).

**Required Data:**
- `bookingId`: Booking identifier
- `updateType`: Type of update (e.g., "Flight Delay", "Gate Change")
- `updateMessage`: Detailed update message
- `updateTime`: Timestamp of the update
- `newDetails`: (Optional) New travel details

### 3. Password Reset
Sent when user requests password reset.

**Required Data:**
- `resetUrl`: Password reset link
- `expiryHours`: Link expiration time in hours

### 4. Welcome
Sent when a new user registers.

**Required Data:**
- None (uses default template data)

### 5. General
Generic notification for custom messages.

**Required Data:**
- `title`: Notification title
- `message`: Notification message

## Channels

### Email (SES)
- Uses pre-configured SES templates
- Supports HTML and plain text formats
- Includes unsubscribe and preference management links
- Tracks bounces, complaints, and deliveries

### SMS (SNS)
- Transactional SMS via SNS
- Character limit: 160 characters
- Requires valid phone number in E.164 format (+1234567890)
- Fallback to email if phone number missing

### Push (Pinpoint)
- iOS (APNs) and Android (FCM/GCM) support
- Requires device token and platform
- Deep linking to app screens
- Badge and sound support

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `USERS_TABLE` | DynamoDB users table name | Yes |
| `NOTIFICATION_PREFERENCES_TABLE` | DynamoDB preferences table name | Yes |
| `SES_CONFIGURATION_SET` | SES configuration set name | Yes |
| `SES_FROM_EMAIL` | Sender email address | Yes |
| `PINPOINT_APP_ID` | Pinpoint application ID | No |
| `AWS_REGION` | AWS region | Yes |
| `STAGE` | Deployment stage (dev, staging, prod) | Yes |
| `FRONTEND_URL` | Frontend application URL | Yes |

## User Preferences

Users can control notifications through preferences:

### Channel Preferences
- `emailEnabled`: Enable/disable email notifications
- `smsEnabled`: Enable/disable SMS notifications
- `pushEnabled`: Enable/disable push notifications

### Type Preferences
- `bookingConfirmations`: Enable/disable booking confirmation notifications
- `travelUpdates`: Enable/disable travel update notifications
- `generalNotifications`: Enable/disable general notifications

**Default Behavior:**
- All channels enabled by default
- All notification types enabled by default
- Preferences are checked before sending each notification

## Error Handling

### Partial Failures
The function handles partial failures gracefully:
- If email fails but SMS succeeds, the response includes both successful and failed channels
- Failed channels are logged with error details
- Successful notifications are not rolled back

### Retry Logic
- SES: Automatic retries via AWS SDK
- SNS: Automatic retries via AWS SDK
- Pinpoint: Automatic retries via AWS SDK
- DynamoDB: Exponential backoff for throttling

### Common Errors

| Error Code | Description | HTTP Status |
|------------|-------------|-------------|
| `UNAUTHORIZED` | Missing or invalid authentication | 401 |
| `INVALID_TYPE` | Invalid notification type | 400 |
| `INVALID_CHANNELS` | Invalid channel specification | 400 |
| `MISSING_FIELDS` | Required fields missing | 400 |
| `USER_NOT_FOUND` | User does not exist | 404 |
| `SEND_FAILED` | Notification send failed | 500 |

## Testing

### Run Tests
```bash
npm test
```

### Run Tests with Coverage
```bash
npm run test:verbose
```

### Watch Mode
```bash
npm run test:watch
```

### Coverage Requirements
- Branches: 80%
- Functions: 80%
- Lines: 80%
- Statements: 80%

## Email Templates

Email templates are managed in the NotificationStack CDK infrastructure:

1. **Booking Confirmation** (`travel-ai-booking-confirmation-{stage}`)
2. **Travel Update** (`travel-ai-travel-update-{stage}`)
3. **Password Reset** (`travel-ai-password-reset-{stage}`)
4. **Welcome Email** (`travel-ai-welcome-{stage}`)

Templates use Mustache syntax for variable substitution.

## Integration with Other Services

### Booking Service
When a booking is created, the booking service should call:
```javascript
POST /notifications/send
{
  "type": "booking_confirmation",
  "channels": ["email", "sms"],
  "data": {
    "bookingId": "...",
    "destination": "...",
    // ... other booking details
  }
}
```

### Auth Service
When a user registers, the auth service should call:
```javascript
POST /notifications/send
{
  "type": "welcome",
  "channels": ["email"],
  "data": {}
}
```

### External APIs
Travel update notifications can be triggered by external API webhooks:
```javascript
POST /notifications/send
{
  "type": "travel_update",
  "channels": ["email", "sms", "push"],
  "data": {
    "bookingId": "...",
    "updateType": "Flight Delay",
    "updateMessage": "..."
  }
}
```

## Security

### Authentication
- All endpoints require valid JWT token
- User ID extracted from Cognito authorizer claims
- Users can only access their own preferences

### Data Protection
- Sensitive data encrypted at rest (DynamoDB encryption)
- Sensitive data encrypted in transit (TLS 1.2+)
- PII handled according to GDPR requirements

### Rate Limiting
- API Gateway throttling: 100 requests/minute per user
- SES sending limits: Varies by account
- SNS SMS limits: Varies by region

## Monitoring

### CloudWatch Metrics
- Notification send success/failure rates
- Channel-specific delivery rates
- DLQ message counts
- Lambda execution duration and errors

### CloudWatch Alarms
- High notification failure rate
- DLQ messages present
- SES bounce/complaint rate high
- Pinpoint delivery rate low

### Logs
All operations are logged with structured JSON:
```json
{
  "timestamp": "2024-01-01T00:00:00.000Z",
  "level": "INFO",
  "requestId": "...",
  "functionName": "notification-manager",
  "message": "Notification sent successfully",
  "userId": "user-123",
  "type": "booking_confirmation",
  "channels": ["email", "sms"]
}
```

## Best Practices

1. **Always check user preferences** before sending notifications
2. **Handle missing contact info gracefully** (no phone, no device token)
3. **Use appropriate notification types** for better tracking
4. **Include all required data** for templates to render correctly
5. **Monitor delivery rates** and adjust strategies accordingly
6. **Respect opt-out requests** immediately
7. **Test templates** before deploying to production

## Troubleshooting

### Email not received
1. Check SES sending limits
2. Verify email identity is verified
3. Check spam folder
4. Review SES bounce/complaint notifications
5. Verify user preferences allow email

### SMS not received
1. Check phone number format (E.164)
2. Verify SNS SMS spending limit
3. Check user preferences allow SMS
4. Review SNS delivery logs
5. Verify phone number is not on suppression list

### Push notification not received
1. Verify Pinpoint is configured
2. Check device token is valid
3. Verify APNs/FCM credentials
4. Check user preferences allow push
5. Review Pinpoint delivery logs

## Future Enhancements

- [ ] Notification scheduling (send at specific time)
- [ ] Notification batching (combine multiple notifications)
- [ ] Rich push notifications (images, actions)
- [ ] In-app notifications
- [ ] Notification history/audit log
- [ ] A/B testing for notification content
- [ ] Multi-language support
- [ ] Custom notification templates per user
- [ ] Notification analytics dashboard
