# SMS Notification Implementation

## Overview

The SMS notification system provides robust, reliable text message delivery for the Travel AI application using Amazon SNS. It includes phone number validation, message formatting, character limit handling, retry logic, and support for international phone numbers.

## Features

### 1. Phone Number Validation and Formatting

- **E.164 Format Support**: All phone numbers are validated and formatted to E.164 standard (+[country code][number])
- **Automatic Country Code Addition**: US numbers without country codes automatically get +1 prefix
- **International Support**: Validates phone numbers from 30+ countries
- **Format Cleaning**: Removes spaces, dashes, parentheses, and other formatting characters
- **Validation Rules**:
  - Minimum 7 digits (shortest valid phone numbers)
  - Maximum 15 digits (E.164 standard)
  - Must start with non-zero digit after country code
  - Must be in valid E.164 format

### 2. SMS Message Templates

The system provides pre-built templates for different notification types:

#### Booking Confirmation
```
Travel AI: Hotel booking confirmed! Destination: Paris. Date: 2024-06-01. ID: BOOK123. Confirmation: ABC123
```

#### Travel Update
```
Travel AI URGENT: Flight Delay - Your flight has been delayed by 2 hours (Booking: BOOK123)
```

#### Alert
```
Travel AI ALERT: Weather Warning - Severe weather expected at destination (Booking: BOOK123)
```

#### Password Reset
```
Travel AI: Password reset requested. Code: 123456
```

#### Welcome
```
Welcome to Travel AI, John! Start exploring destinations at https://travelai.com
```

### 3. Character Limit Handling

- **Standard SMS**: 160 characters maximum
- **Unicode SMS**: 70 characters maximum (for emojis and special characters)
- **Automatic Truncation**: Messages exceeding limits are automatically truncated with "..." suffix
- **Smart Truncation**: Preserves message integrity while staying within limits

### 4. Error Handling and Retry Logic

- **Automatic Retries**: Up to 3 attempts for failed SMS sends
- **Exponential Backoff**: Increasing delays between retry attempts (1s, 2s, 3s)
- **Graceful Degradation**: Returns detailed error information on failure
- **Validation Before Send**: Validates phone number and message before attempting to send

### 5. International Phone Number Support

Supports phone numbers from these countries:
- United States (+1)
- United Kingdom (+44)
- Australia (+61)
- India (+91)
- China (+86)
- Japan (+81)
- Germany (+49)
- France (+33)
- Italy (+39)
- Spain (+34)
- Mexico (+52)
- Brazil (+55)
- And 18+ more countries

### 6. Security and Privacy

- **Phone Number Masking**: Phone numbers are masked in logs (shows only last 4 digits)
- **Cost Control**: Maximum price per SMS set to $0.50 to prevent unexpected charges
- **Transactional SMS**: Uses transactional SMS type for important notifications
- **Sender ID**: Configurable sender ID (where supported by carrier)

## Usage

### Basic Usage

```javascript
const { sendSMS, SMS_TYPES } = require('./sms-handler');

// Send booking confirmation SMS
const result = await sendSMS(
  user,
  SMS_TYPES.BOOKING_CONFIRMATION,
  {
    bookingId: 'BOOK123',
    destination: 'Paris',
    confirmationCode: 'ABC123',
    bookingType: 'hotel',
    startDate: '2024-06-01'
  },
  logger
);

if (result.success) {
  console.log('SMS sent:', result.messageId);
} else {
  console.error('SMS failed:', result.error);
}
```

### Phone Number Validation

```javascript
const { validateAndFormatPhoneNumber } = require('./sms-handler');

const result = validateAndFormatPhoneNumber('(202) 555-1234');

if (result.valid) {
  console.log('Formatted:', result.formatted); // +12025551234
} else {
  console.error('Invalid:', result.error);
}
```

### Message Generation

```javascript
const { generateSMSMessage, SMS_TYPES } = require('./sms-handler');

const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, {
  updateType: 'Flight Delay',
  updateMessage: 'Your flight has been delayed by 2 hours',
  bookingId: 'BOOK123',
  urgency: 'high'
});

console.log(message);
// Output: Travel AI URGENT: Flight Delay - Your flight has been delayed by 2 hours (Booking: BOOK123)
```

### Data Validation

```javascript
const { validateSMSData, SMS_TYPES } = require('./sms-handler');

const validation = validateSMSData(SMS_TYPES.BOOKING_CONFIRMATION, {
  bookingId: 'BOOK123'
});

if (validation.valid) {
  console.log('Data is valid');
} else {
  console.error('Validation errors:', validation.errors);
}
```

## SMS Types

The system supports the following SMS types:

| Type | Constant | Required Data | Description |
|------|----------|---------------|-------------|
| Booking Confirmation | `SMS_TYPES.BOOKING_CONFIRMATION` | `bookingId` | Sent when a booking is confirmed |
| Travel Update | `SMS_TYPES.TRAVEL_UPDATE` | `updateMessage` | Sent for travel updates and changes |
| Alert | `SMS_TYPES.ALERT` | `alertMessage` | Sent for urgent alerts |
| Password Reset | `SMS_TYPES.PASSWORD_RESET` | `resetUrl` or `resetCode` | Sent for password reset requests |
| Welcome | `SMS_TYPES.WELCOME` | - | Sent to new users |
| General | `SMS_TYPES.GENERAL` | `message` | Generic notification |

## Configuration

### Environment Variables

The SMS handler uses the following configuration:

```javascript
const SMS_CONFIG = {
  MAX_LENGTH: 160,              // Standard SMS length
  MAX_LENGTH_UNICODE: 70,       // Unicode SMS length
  TRUNCATION_SUFFIX: '...',     // Suffix for truncated messages
  DEFAULT_COUNTRY_CODE: '+1',   // Default country code (US)
  RETRY_ATTEMPTS: 3,            // Number of retry attempts
  RETRY_DELAY_MS: 1000,         // Base delay between retries
};
```

### SNS Message Attributes

Each SMS includes these attributes:

- **AWS.SNS.SMS.SMSType**: `Transactional` (for important notifications) or `Promotional`
- **AWS.SNS.SMS.SenderID**: `TravelAI` (where supported)
- **AWS.SNS.SMS.MaxPrice**: `0.50` (maximum price per SMS in USD)

## Error Handling

The SMS handler returns a result object with the following structure:

### Success Response
```javascript
{
  success: true,
  messageId: 'sms-msg-123',
  attempt: 1
}
```

### Error Response
```javascript
{
  success: false,
  error: 'Error message',
  attempts: 3  // Number of attempts made
}
```

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `No phone number` | User has no phone number | Ensure user profile has phone number |
| `Invalid phone number format` | Phone number doesn't match E.164 | Provide valid phone number in E.164 format |
| `Empty message` | Message generation failed | Check SMS data is complete |
| `Network error` | SNS service unavailable | Automatic retry will be attempted |

## Testing

The SMS handler includes comprehensive unit tests covering:

- Phone number validation (12 test cases)
- Message truncation (6 test cases)
- Message generation for all types (15 test cases)
- Data validation (9 test cases)
- SMS sending with retry logic (10 test cases)

Run tests:
```bash
npm test -- sms-handler.test.js
```

## Integration with Notification Manager

The SMS handler is integrated into the notification manager:

```javascript
// In notification-manager.js
const { sendSMS } = require('./sms-handler');

async function sendSMSNotification(user, type, data, logger) {
  return await sendSMS(user, type, data, logger);
}
```

## Best Practices

1. **Always Validate**: Validate phone numbers before storing in database
2. **Keep Messages Concise**: Aim for under 160 characters to avoid truncation
3. **Use Appropriate Types**: Use correct SMS type for proper message formatting
4. **Handle Errors Gracefully**: Check result.success and handle failures appropriately
5. **Respect User Preferences**: Check user notification preferences before sending
6. **Monitor Costs**: Set appropriate MaxPrice to control SMS costs
7. **Test Internationally**: Test with phone numbers from different countries

## Limitations

1. **Sender ID**: Not supported in all countries (e.g., US, Canada)
2. **Unicode Characters**: Reduce message length to 70 characters
3. **Delivery Reports**: Not automatically tracked (requires additional SNS configuration)
4. **Rate Limits**: Subject to SNS rate limits (varies by region)
5. **Cost**: SMS costs vary by destination country

## Future Enhancements

Potential improvements for future versions:

1. **Delivery Tracking**: Implement SNS delivery status tracking
2. **Template Management**: Store templates in database for easy updates
3. **A/B Testing**: Test different message formats for better engagement
4. **Localization**: Support multiple languages based on user preference
5. **Rich Messaging**: Support for MMS and rich content
6. **Analytics**: Track SMS open rates and engagement metrics
7. **Opt-out Management**: Automated handling of STOP/UNSUBSCRIBE requests

## Support

For issues or questions about SMS notifications:
- Check CloudWatch logs for detailed error messages
- Review SNS delivery status in AWS Console
- Verify phone number format using validation function
- Ensure SNS has appropriate IAM permissions

## References

- [E.164 Phone Number Format](https://en.wikipedia.org/wiki/E.164)
- [AWS SNS SMS Documentation](https://docs.aws.amazon.com/sns/latest/dg/sms_publish-to-phone.html)
- [SMS Character Limits](https://www.twilio.com/docs/glossary/what-sms-character-limit)
- [International Phone Number Formats](https://www.itu.int/rec/T-REC-E.164/)
