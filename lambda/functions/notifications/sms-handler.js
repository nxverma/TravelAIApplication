/**
 * SMS Handler Module
 * 
 * Handles SMS notification logic including:
 * - Phone number validation and formatting
 * - SMS message templates
 * - Character limit handling
 * - International phone number support
 * - Retry logic for failed SMS
 */

const { snsClient, PublishCommand } = require('/opt/nodejs/index');

// SMS Configuration
const SMS_CONFIG = {
  MAX_LENGTH: 160, // Standard SMS length
  MAX_LENGTH_UNICODE: 70, // Unicode SMS length (for emojis, special chars)
  TRUNCATION_SUFFIX: '...',
  DEFAULT_COUNTRY_CODE: '+1', // US default
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 1000,
};

// SMS Message Types
const SMS_TYPES = {
  BOOKING_CONFIRMATION: 'booking_confirmation',
  TRAVEL_UPDATE: 'travel_update',
  ALERT: 'alert',
  PASSWORD_RESET: 'password_reset',
  WELCOME: 'welcome',
  GENERAL: 'general',
};

/**
 * Validate and format phone number
 * Supports E.164 format: +[country code][number]
 */
function validateAndFormatPhoneNumber(phoneNumber) {
  if (!phoneNumber) {
    return { valid: false, error: 'Phone number is required' };
  }

  // Remove all non-digit characters except +
  let cleaned = String(phoneNumber).replace(/[^\d+]/g, '');

  // Check if it starts with +
  if (!cleaned.startsWith('+')) {
    // If no country code, add default
    cleaned = SMS_CONFIG.DEFAULT_COUNTRY_CODE + cleaned;
  }

  // Validate E.164 format: + followed by 7-15 digits total
  // Minimum 7 digits (e.g., +1234567) for shortest valid numbers
  // Maximum 15 digits as per E.164 standard
  const e164Regex = /^\+[1-9]\d{6,14}$/;
  
  if (!e164Regex.test(cleaned)) {
    return { 
      valid: false, 
      error: 'Invalid phone number format. Must be in E.164 format (+[country code][number])' 
    };
  }

  // Additional validation: check common country code patterns
  const countryCode = cleaned.substring(1, 3);
  const validCountryCodes = ['1', '44', '61', '91', '86', '81', '49', '33', '39', '34', '52', '55', '62', '63', '84', '66', '60', '65', '82', '886', '852', '853', '971', '966', '20', '27', '234', '254', '233', '256'];
  
  // Check if starts with valid country code (1-3 digits)
  const hasValidCountryCode = validCountryCodes.some(code => cleaned.startsWith('+' + code));
  
  if (!hasValidCountryCode) {
    // Still allow it but log warning
    console.warn('Phone number has uncommon country code:', cleaned);
  }

  return { valid: true, formatted: cleaned };
}

/**
 * Check if message contains unicode characters
 */
function containsUnicode(message) {
  // Check for characters outside basic ASCII range
  return /[^\x00-\x7F]/.test(message);
}

/**
 * Truncate message to fit SMS character limits
 */
function truncateMessage(message, maxLength = SMS_CONFIG.MAX_LENGTH) {
  if (!message) return '';

  // Check if message contains unicode
  const isUnicode = containsUnicode(message);
  const limit = isUnicode ? SMS_CONFIG.MAX_LENGTH_UNICODE : maxLength;

  if (message.length <= limit) {
    return message;
  }

  // Truncate and add suffix
  const truncateAt = limit - SMS_CONFIG.TRUNCATION_SUFFIX.length;
  return message.substring(0, truncateAt) + SMS_CONFIG.TRUNCATION_SUFFIX;
}

/**
 * Generate SMS message based on type and data
 */
function generateSMSMessage(type, data) {
  let message = '';

  switch (type) {
    case SMS_TYPES.BOOKING_CONFIRMATION:
      message = generateBookingConfirmationSMS(data);
      break;

    case SMS_TYPES.TRAVEL_UPDATE:
      message = generateTravelUpdateSMS(data);
      break;

    case SMS_TYPES.ALERT:
      message = generateAlertSMS(data);
      break;

    case SMS_TYPES.PASSWORD_RESET:
      message = generatePasswordResetSMS(data);
      break;

    case SMS_TYPES.WELCOME:
      message = generateWelcomeSMS(data);
      break;

    case SMS_TYPES.GENERAL:
    default:
      message = data.message || 'Travel AI notification';
      break;
  }

  // Truncate if necessary
  return truncateMessage(message);
}

/**
 * Generate booking confirmation SMS
 */
function generateBookingConfirmationSMS(data) {
  const { bookingId, destination, confirmationCode, bookingType, startDate } = data;

  let message = 'Travel AI: ';

  if (bookingType) {
    const typeLabel = bookingType.charAt(0).toUpperCase() + bookingType.slice(1);
    message += `${typeLabel} booking confirmed! `;
  } else {
    message += 'Booking confirmed! ';
  }

  if (destination) {
    message += `Destination: ${destination}. `;
  }

  if (startDate) {
    message += `Date: ${startDate}. `;
  }

  if (bookingId) {
    message += `ID: ${bookingId}. `;
  }

  if (confirmationCode) {
    message += `Confirmation: ${confirmationCode}`;
  }

  return message.trim();
}

/**
 * Generate travel update SMS
 */
function generateTravelUpdateSMS(data) {
  const { updateType, updateMessage, bookingId, urgency } = data;

  let message = 'Travel AI';

  if (urgency === 'high') {
    message += ' URGENT';
  }

  message += ': ';

  if (updateType) {
    message += `${updateType} - `;
  }

  if (updateMessage) {
    message += updateMessage;
  }

  if (bookingId) {
    message += ` (Booking: ${bookingId})`;
  }

  return message.trim();
}

/**
 * Generate alert SMS
 */
function generateAlertSMS(data) {
  const { alertType, alertMessage, bookingId } = data;

  let message = 'Travel AI ALERT: ';

  if (alertType) {
    message += `${alertType} - `;
  }

  if (alertMessage) {
    message += alertMessage;
  }

  if (bookingId) {
    message += ` (Booking: ${bookingId})`;
  }

  return message.trim();
}

/**
 * Generate password reset SMS
 */
function generatePasswordResetSMS(data) {
  const { resetUrl, resetCode } = data;

  let message = 'Travel AI: Password reset requested. ';

  if (resetCode) {
    message += `Code: ${resetCode}`;
  } else if (resetUrl) {
    message += `Link: ${resetUrl}`;
  }

  return message.trim();
}

/**
 * Generate welcome SMS
 */
function generateWelcomeSMS(data) {
  const { userName } = data;
  const frontendUrl = process.env.FRONTEND_URL || 'https://travelai.com';

  let message = 'Welcome to Travel AI';

  if (userName) {
    message += `, ${userName}`;
  }

  message += `! Start exploring destinations at ${frontendUrl}`;

  return message.trim();
}

/**
 * Send SMS with retry logic
 */
async function sendSMSWithRetry(phoneNumber, message, attributes = {}, logger, attempt = 1) {
  try {
    const params = {
      PhoneNumber: phoneNumber,
      Message: message,
      MessageAttributes: {
        'AWS.SNS.SMS.SMSType': {
          DataType: 'String',
          StringValue: attributes.smsType || 'Transactional',
        },
        ...attributes.customAttributes,
      },
    };

    // Add sender ID if provided (not supported in all countries)
    if (attributes.senderId) {
      params.MessageAttributes['AWS.SNS.SMS.SenderID'] = {
        DataType: 'String',
        StringValue: attributes.senderId,
      };
    }

    // Add max price if provided (to prevent unexpected charges)
    if (attributes.maxPrice) {
      params.MessageAttributes['AWS.SNS.SMS.MaxPrice'] = {
        DataType: 'String',
        StringValue: attributes.maxPrice,
      };
    }

    const command = new PublishCommand(params);
    const response = await snsClient.send(command);

    logger.info('SMS sent successfully', {
      phoneNumber: maskPhoneNumber(phoneNumber),
      messageId: response.MessageId,
      attempt,
    });

    return {
      success: true,
      messageId: response.MessageId,
      attempt,
    };

  } catch (error) {
    logger.error('SMS send failed', {
      phoneNumber: maskPhoneNumber(phoneNumber),
      error: error.message,
      attempt,
    });

    // Retry logic
    if (attempt < SMS_CONFIG.RETRY_ATTEMPTS) {
      logger.info('Retrying SMS send', {
        phoneNumber: maskPhoneNumber(phoneNumber),
        nextAttempt: attempt + 1,
      });

      // Wait before retry with exponential backoff
      await sleep(SMS_CONFIG.RETRY_DELAY_MS * attempt);

      return sendSMSWithRetry(phoneNumber, message, attributes, logger, attempt + 1);
    }

    return {
      success: false,
      error: error.message,
      attempts: attempt,
    };
  }
}

/**
 * Main function to send SMS notification
 */
async function sendSMS(user, type, data, logger) {
  try {
    // Validate phone number
    if (!user.phoneNumber) {
      logger.warn('User has no phone number', { userId: user.userId });
      return { success: false, error: 'No phone number' };
    }

    // Validate and format phone number
    const phoneValidation = validateAndFormatPhoneNumber(user.phoneNumber);
    if (!phoneValidation.valid) {
      logger.warn('Invalid phone number', {
        userId: user.userId,
        error: phoneValidation.error,
      });
      return { success: false, error: phoneValidation.error };
    }

    const formattedPhone = phoneValidation.formatted;

    // Generate SMS message
    const message = generateSMSMessage(type, data);

    if (!message) {
      logger.warn('Empty SMS message generated', { userId: user.userId, type });
      return { success: false, error: 'Empty message' };
    }

    logger.debug('Sending SMS notification', {
      userId: user.userId,
      phoneNumber: maskPhoneNumber(formattedPhone),
      type,
      messageLength: message.length,
    });

    // Determine SMS attributes based on type
    const attributes = {
      smsType: type === SMS_TYPES.ALERT ? 'Promotional' : 'Transactional',
      senderId: 'TravelAI', // May not work in all countries
      maxPrice: '0.50', // Max price per SMS in USD
    };

    // Send SMS with retry logic
    const result = await sendSMSWithRetry(formattedPhone, message, attributes, logger);

    return result;

  } catch (error) {
    logger.error('SMS notification failed', {
      userId: user.userId,
      error: error.message,
      stack: error.stack,
    });
    return { success: false, error: error.message };
  }
}

/**
 * Mask phone number for logging (show only last 4 digits)
 */
function maskPhoneNumber(phoneNumber) {
  if (!phoneNumber || phoneNumber.length < 4) {
    return '****';
  }
  const lastFour = phoneNumber.slice(-4);
  return `****${lastFour}`;
}

/**
 * Sleep utility for retry delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Validate SMS data based on type
 */
function validateSMSData(type, data) {
  const errors = [];

  switch (type) {
    case SMS_TYPES.BOOKING_CONFIRMATION:
      if (!data.bookingId) errors.push('bookingId is required');
      break;

    case SMS_TYPES.TRAVEL_UPDATE:
      if (!data.updateMessage) errors.push('updateMessage is required');
      break;

    case SMS_TYPES.ALERT:
      if (!data.alertMessage) errors.push('alertMessage is required');
      break;

    case SMS_TYPES.PASSWORD_RESET:
      if (!data.resetUrl && !data.resetCode) {
        errors.push('resetUrl or resetCode is required');
      }
      break;

    case SMS_TYPES.GENERAL:
      if (!data.message) errors.push('message is required');
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

module.exports = {
  sendSMS,
  validateAndFormatPhoneNumber,
  generateSMSMessage,
  truncateMessage,
  validateSMSData,
  SMS_TYPES,
  SMS_CONFIG,
};
