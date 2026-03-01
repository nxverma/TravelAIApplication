# Notification Preferences Management

## Overview

The notification preferences management system allows users to control which types of notifications they receive and through which channels (email, SMS, push). This feature ensures compliance with user preferences and provides a better user experience by respecting communication preferences.

## Features

- **Channel Control**: Users can enable/disable email, SMS, and push notifications independently
- **Notification Type Control**: Users can control specific notification types (booking confirmations, travel updates, general notifications)
- **Default Preferences**: New users get sensible defaults (all notifications enabled)
- **Opt-out Support**: Users can completely opt out of specific channels
- **Unsubscribe Links**: All emails include unsubscribe links for easy opt-out
- **Preference Persistence**: Preferences are stored in DynamoDB for durability

## Data Model

### Notification Preferences Table

**Table Name**: `travel-ai-notification-preferences-{stage}`

**Primary Key**: `userId` (String)

**Attributes**:
```typescript
interface NotificationPreferences {
  userId: string;                    // Primary key
  emailEnabled: boolean;             // Enable/disable email channel
  smsEnabled: boolean;               // Enable/disable SMS channel
  pushEnabled: boolean;              // Enable/disable push notifications
  bookingConfirmations: boolean;     // Enable/disable booking confirmations
  travelUpdates: boolean;            // Enable/disable travel updates
  generalNotifications: boolean;     // Enable/disable general notifications
  updatedAt: string;                 // ISO 8601 timestamp
  createdAt?: string;                // ISO 8601 timestamp (optional)
}
```

**Default Preferences** (for new users):
```json
{
  "emailEnabled": true,
  "smsEnabled": true,
  "pushEnabled": true,
  "bookingConfirmations": true,
  "travelUpdates": true,
  "generalNotifications": true
}
```

## API Endpoints

### GET /notifications/preferences

Get the current user's notification preferences.

**Authentication**: Required (JWT token)

**Request**:
```http
GET /notifications/preferences HTTP/1.1
Authorization: Bearer <jwt-token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "data": {
    "userId": "user-123",
    "preferences": {
      "userId": "user-123",
      "emailEnabled": true,
      "smsEnabled": false,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": false,
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

**Response** (401 Unauthorized):
```json
{
  "success": false,
  "error": {
    "message": "Unauthorized",
    "code": "UNAUTHORIZED"
  }
}
```

### PUT /notifications/preferences

Update the current user's notification preferences.

**Authentication**: Required (JWT token)

**Request**:
```http
PUT /notifications/preferences HTTP/1.1
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "emailEnabled": false,
  "smsEnabled": true,
  "bookingConfirmations": true
}
```

**Valid Preference Keys**:
- `emailEnabled` (boolean)
- `smsEnabled` (boolean)
- `pushEnabled` (boolean)
- `bookingConfirmations` (boolean)
- `travelUpdates` (boolean)
- `generalNotifications` (boolean)

**Response** (200 OK):
```json
{
  "success": true,
  "data": {
    "userId": "user-123",
    "preferences": {
      "userId": "user-123",
      "emailEnabled": false,
      "smsEnabled": true,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": true,
      "updatedAt": "2024-01-15T10:35:00.000Z"
    },
    "message": "Preferences updated successfully"
  }
}
```

**Response** (400 Bad Request - Invalid Keys):
```json
{
  "success": false,
  "error": {
    "message": "Invalid preference keys: invalidKey, anotherInvalidKey",
    "code": "INVALID_KEYS"
  }
}
```

**Response** (401 Unauthorized):
```json
{
  "success": false,
  "error": {
    "message": "Unauthorized",
    "code": "UNAUTHORIZED"
  }
}
```

## Notification Flow with Preferences

### 1. Sending Notifications

When sending a notification, the system:

1. Retrieves user preferences from DynamoDB
2. Filters requested channels based on user preferences
3. Sends notifications only through enabled channels
4. Returns results indicating which channels were used

**Example**:
```javascript
// Request to send notification
POST /notifications/send
{
  "type": "booking_confirmation",
  "channels": ["email", "sms", "push"],
  "data": {
    "bookingId": "BK123",
    "destination": "Paris"
  }
}

// User has SMS disabled in preferences
// Response:
{
  "success": true,
  "data": {
    "message": "Notification sent successfully",
    "sent": true,
    "channels": ["email", "push"],  // SMS excluded
    "failed": []
  }
}
```

### 2. All Channels Disabled

If all requested channels are disabled by user preferences:

```json
{
  "success": true,
  "data": {
    "message": "Notification not sent - all channels disabled by user preferences",
    "sent": false,
    "channels": []
  }
}
```

## Implementation Details

### Preference Checking Logic

```javascript
// Get user preferences (returns defaults if none exist)
const preferences = await getNotificationPreferences(userId);

// Filter channels based on preferences
const allowedChannels = channels.filter(channel => {
  const prefKey = `${channel}Enabled`;
  return preferences[prefKey] !== false;
});
```

### Default Preferences

If a user has no preferences stored, the system returns default preferences:

```javascript
async function getNotificationPreferences(userId) {
  try {
    const response = await docClient.send(new GetCommand({
      TableName: NOTIFICATION_PREFERENCES_TABLE,
      Key: { userId },
    }));
    
    // Return default preferences if none exist
    if (!response.Item) {
      return {
        emailEnabled: true,
        smsEnabled: true,
        pushEnabled: true,
        bookingConfirmations: true,
        travelUpdates: true,
        generalNotifications: true,
      };
    }

    return response.Item;
  } catch (error) {
    console.error('Error getting notification preferences:', error);
    // Return default preferences on error
    return {
      emailEnabled: true,
      smsEnabled: true,
      pushEnabled: true,
      bookingConfirmations: true,
      travelUpdates: true,
      generalNotifications: true,
    };
  }
}
```

### Updating Preferences

```javascript
async function updateNotificationPreferences(userId, preferences) {
  const timestamp = new Date().toISOString();

  // Build update expression dynamically
  const updateExpressions = [];
  const expressionAttributeNames = {};
  const expressionAttributeValues = {};

  Object.keys(preferences).forEach((key, index) => {
    updateExpressions.push(`#attr${index} = :val${index}`);
    expressionAttributeNames[`#attr${index}`] = key;
    expressionAttributeValues[`:val${index}`] = preferences[key];
  });

  updateExpressions.push('#updatedAt = :updatedAt');
  expressionAttributeNames['#updatedAt'] = 'updatedAt';
  expressionAttributeValues[':updatedAt'] = timestamp;

  const response = await docClient.send(new UpdateCommand({
    TableName: NOTIFICATION_PREFERENCES_TABLE,
    Key: { userId },
    UpdateExpression: `SET ${updateExpressions.join(', ')}`,
    ExpressionAttributeNames: expressionAttributeNames,
    ExpressionAttributeValues: expressionAttributeValues,
    ReturnValues: 'ALL_NEW',
  }));

  return response.Attributes;
}
```

## Frontend Integration

### React Component Example

```typescript
import { useState, useEffect } from 'react';
import axios from 'axios';

interface NotificationPreferences {
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  bookingConfirmations: boolean;
  travelUpdates: boolean;
  generalNotifications: boolean;
}

export function NotificationPreferencesPage() {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const response = await axios.get('/notifications/preferences');
      setPreferences(response.data.data.preferences);
    } catch (error) {
      console.error('Failed to load preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const updatePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    setSaving(true);
    try {
      const response = await axios.put('/notifications/preferences', {
        [key]: value,
      });
      setPreferences(response.data.data.preferences);
    } catch (error) {
      console.error('Failed to update preference:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!preferences) return <div>Failed to load preferences</div>;

  return (
    <div className="notification-preferences">
      <h2>Notification Preferences</h2>
      
      <section>
        <h3>Channels</h3>
        <label>
          <input
            type="checkbox"
            checked={preferences.emailEnabled}
            onChange={(e) => updatePreference('emailEnabled', e.target.checked)}
            disabled={saving}
          />
          Email Notifications
        </label>
        <label>
          <input
            type="checkbox"
            checked={preferences.smsEnabled}
            onChange={(e) => updatePreference('smsEnabled', e.target.checked)}
            disabled={saving}
          />
          SMS Notifications
        </label>
        <label>
          <input
            type="checkbox"
            checked={preferences.pushEnabled}
            onChange={(e) => updatePreference('pushEnabled', e.target.checked)}
            disabled={saving}
          />
          Push Notifications
        </label>
      </section>

      <section>
        <h3>Notification Types</h3>
        <label>
          <input
            type="checkbox"
            checked={preferences.bookingConfirmations}
            onChange={(e) => updatePreference('bookingConfirmations', e.target.checked)}
            disabled={saving}
          />
          Booking Confirmations
        </label>
        <label>
          <input
            type="checkbox"
            checked={preferences.travelUpdates}
            onChange={(e) => updatePreference('travelUpdates', e.target.checked)}
            disabled={saving}
          />
          Travel Updates & Alerts
        </label>
        <label>
          <input
            type="checkbox"
            checked={preferences.generalNotifications}
            onChange={(e) => updatePreference('generalNotifications', e.target.checked)}
            disabled={saving}
          />
          General Notifications
        </label>
      </section>
    </div>
  );
}
```

## Unsubscribe Flow

### Email Unsubscribe Link

All email templates include an unsubscribe link:

```html
<a href="{{unsubscribeUrl}}">Unsubscribe</a>
```

The unsubscribe URL should point to a page that:
1. Identifies the user (via token or email parameter)
2. Disables email notifications
3. Shows confirmation message

### Unsubscribe Handler Example

```typescript
// Frontend route: /unsubscribe?token=<jwt-token>
export async function handleUnsubscribe(token: string) {
  try {
    // Verify token and get user ID
    const userId = await verifyUnsubscribeToken(token);
    
    // Disable email notifications
    await axios.put('/notifications/preferences', {
      emailEnabled: false,
    }, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    return { success: true, message: 'You have been unsubscribed from email notifications.' };
  } catch (error) {
    return { success: false, message: 'Failed to unsubscribe. Please try again.' };
  }
}
```

## Environment Variables

The notification manager Lambda requires:

```bash
# DynamoDB Tables
USERS_TABLE=travel-ai-users-dev
NOTIFICATION_PREFERENCES_TABLE=travel-ai-notification-preferences-dev

# SES Configuration
SES_CONFIGURATION_SET=travel-ai-emails-dev
SES_FROM_EMAIL=noreply@travelai.com

# Pinpoint Configuration
PINPOINT_APP_ID=1234567890abcdef

# Frontend URLs
FRONTEND_URL=https://dev.travelai.com
```

## IAM Permissions

The notification manager Lambda role needs:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem"
      ],
      "Resource": [
        "arn:aws:dynamodb:*:*:table/travel-ai-notification-preferences-*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem"
      ],
      "Resource": [
        "arn:aws:dynamodb:*:*:table/travel-ai-users-*"
      ]
    }
  ]
}
```

## Testing

### Unit Tests

The notification manager includes comprehensive unit tests:

```bash
cd lambda/functions/notifications
npm test -- notification-manager.test.js
```

**Test Coverage**:
- ✓ Get preferences successfully
- ✓ Return default preferences when none exist
- ✓ Update preferences successfully
- ✓ Validate preference keys
- ✓ Respect user preferences when sending notifications
- ✓ Handle all channels disabled scenario
- ✓ Unauthorized access handling

### Manual Testing

#### 1. Get Default Preferences

```bash
curl -X GET https://api.travelai.com/notifications/preferences \
  -H "Authorization: Bearer <jwt-token>"
```

#### 2. Update Preferences

```bash
curl -X PUT https://api.travelai.com/notifications/preferences \
  -H "Authorization: Bearer <jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "emailEnabled": false,
    "smsEnabled": true
  }'
```

#### 3. Send Notification with Preferences

```bash
# First, disable SMS
curl -X PUT https://api.travelai.com/notifications/preferences \
  -H "Authorization: Bearer <jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{"smsEnabled": false}'

# Then send notification requesting SMS
curl -X POST https://api.travelai.com/notifications/send \
  -H "Authorization: Bearer <jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "booking_confirmation",
    "channels": ["email", "sms"],
    "data": {
      "bookingId": "BK123",
      "destination": "Paris"
    }
  }'

# Response should show SMS was skipped
```

## Best Practices

1. **Default to Opt-In**: New users should have all notifications enabled by default
2. **Granular Control**: Provide both channel-level and type-level controls
3. **Easy Opt-Out**: Include unsubscribe links in all emails
4. **Respect Preferences**: Always check preferences before sending notifications
5. **Audit Trail**: Log preference changes for compliance
6. **Clear Communication**: Explain what each preference controls
7. **Immediate Effect**: Preference changes should take effect immediately
8. **Error Handling**: Gracefully handle preference retrieval failures with defaults

## Compliance

### GDPR Compliance

- Users can view their preferences (right to access)
- Users can update their preferences (right to rectification)
- Users can opt out of all communications (right to object)
- Preference changes are logged (accountability)

### CAN-SPAM Compliance

- All emails include unsubscribe links
- Unsubscribe requests are honored within 10 business days
- Physical mailing address included in email footer
- Clear identification of sender

### TCPA Compliance (SMS)

- Users must explicitly opt-in to SMS notifications
- SMS includes opt-out instructions (e.g., "Reply STOP to unsubscribe")
- Opt-out requests are honored immediately

## Monitoring

### CloudWatch Metrics

Monitor these custom metrics:

```javascript
// Log preference updates
console.log(JSON.stringify({
  metric: 'PreferenceUpdate',
  userId: userId,
  changes: preferences,
  timestamp: new Date().toISOString(),
}));

// Log notifications skipped due to preferences
console.log(JSON.stringify({
  metric: 'NotificationSkipped',
  userId: userId,
  reason: 'user_preference',
  channel: channel,
  timestamp: new Date().toISOString(),
}));
```

### Alerts

Set up alerts for:
- High rate of preference changes (potential abuse)
- High rate of opt-outs (user experience issue)
- Preference retrieval failures

## Future Enhancements

1. **Quiet Hours**: Allow users to set quiet hours for notifications
2. **Frequency Capping**: Limit notification frequency per channel
3. **Category Preferences**: More granular control over notification categories
4. **Channel Priorities**: Allow users to set preferred channels
5. **Notification History**: Show users their notification history
6. **Bulk Preferences**: Allow users to quickly enable/disable all notifications
7. **Preference Sync**: Sync preferences across devices
8. **A/B Testing**: Test different default preferences for new users
