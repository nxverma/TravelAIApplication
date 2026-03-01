/**
 * Notification Manager Lambda Function
 * 
 * Handles multi-channel notifications (Email, SMS, Push)
 * 
 * Endpoints:
 * - POST /notifications/send - Send notification
 * - GET /notifications/preferences - Get user notification preferences
 * - PUT /notifications/preferences - Update user notification preferences
 */

const { docClient, GetCommand, PutCommand, UpdateCommand, snsClient, sesClient, PublishCommand, SendTemplatedEmailCommand } = require('/opt/nodejs/index');
const { Logger, parseBody, validateRequiredFields, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');
const { sendSMS } = require('./sms-handler');

// Lazy load Pinpoint to allow for mocking
let PinpointClient, SendMessagesCommand, pinpointClient;

function getPinpointClient() {
  if (!pinpointClient) {
    const pinpoint = require('@aws-sdk/client-pinpoint');
    PinpointClient = pinpoint.PinpointClient;
    SendMessagesCommand = pinpoint.SendMessagesCommand;
    pinpointClient = new PinpointClient({ region: AWS_REGION });
  }
  return pinpointClient;
}

// Environment variables
const USERS_TABLE = process.env.USERS_TABLE;
const NOTIFICATION_PREFERENCES_TABLE = process.env.NOTIFICATION_PREFERENCES_TABLE;
const SES_CONFIGURATION_SET = process.env.SES_CONFIGURATION_SET;
const SES_FROM_EMAIL = process.env.SES_FROM_EMAIL || 'noreply@travelai.com';
const PINPOINT_APP_ID = process.env.PINPOINT_APP_ID;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Notification types
const NOTIFICATION_TYPES = {
  BOOKING_CONFIRMATION: 'booking_confirmation',
  TRAVEL_UPDATE: 'travel_update',
  GENERAL: 'general',
  PASSWORD_RESET: 'password_reset',
  WELCOME: 'welcome',
};

// Channel types
const CHANNELS = {
  EMAIL: 'email',
  SMS: 'sms',
  PUSH: 'push',
};

/**
 * Lambda handler for notification operations
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Notification manager request received', { 
    path: event.path,
    httpMethod: event.httpMethod 
  });

  try {
    const { httpMethod, path } = event;

    // Route to appropriate handler
    if (httpMethod === 'POST' && path.includes('/send')) {
      return await handleSendNotification(event, logger);
    } else if (httpMethod === 'GET' && path.includes('/preferences')) {
      return await handleGetPreferences(event, logger);
    } else if (httpMethod === 'PUT' && path.includes('/preferences')) {
      return await handleUpdatePreferences(event, logger);
    } else {
      logger.warn('Invalid route', { httpMethod, path });
      return errorResponse('Invalid route', 404, 'ROUTE_NOT_FOUND');
    }

  } catch (error) {
    logger.error('Notification manager error', { 
      error: error.message, 
      stack: error.stack 
    });
    return errorResponse('Internal server error', 500, 'INTERNAL_ERROR');
  }
};

/**
 * Handle send notification request
 */
async function handleSendNotification(event, logger) {
  try {
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    const body = parseBody(event);
    logger.debug('Send notification request', { userId, type: body.type });

    // Validate required fields
    validateRequiredFields(body, ['type', 'channels', 'data']);

    const { type, channels, data, priority } = body;

    // Validate notification type
    if (!Object.values(NOTIFICATION_TYPES).includes(type)) {
      logger.warn('Invalid notification type', { type });
      return errorResponse('Invalid notification type', 400, 'INVALID_TYPE');
    }

    // Validate channels
    if (!Array.isArray(channels) || channels.length === 0) {
      logger.warn('Invalid channels', { channels });
      return errorResponse('Channels must be a non-empty array', 400, 'INVALID_CHANNELS');
    }

    const invalidChannels = channels.filter(ch => !Object.values(CHANNELS).includes(ch));
    if (invalidChannels.length > 0) {
      logger.warn('Invalid channel types', { invalidChannels });
      return errorResponse(`Invalid channels: ${invalidChannels.join(', ')}`, 400, 'INVALID_CHANNELS');
    }

    // Get user preferences
    const preferences = await getNotificationPreferences(userId);
    logger.debug('User preferences retrieved', { userId, preferences });

    // Filter channels based on user preferences
    const allowedChannels = channels.filter(channel => {
      const prefKey = `${channel}Enabled`;
      return preferences[prefKey] !== false;
    });

    if (allowedChannels.length === 0) {
      logger.info('All channels disabled by user preferences', { userId });
      return successResponse({
        message: 'Notification not sent - all channels disabled by user preferences',
        sent: false,
        channels: [],
      });
    }

    // Get user details
    const user = await getUserDetails(userId);
    if (!user) {
      logger.warn('User not found', { userId });
      return errorResponse('User not found', 404, 'USER_NOT_FOUND');
    }

    // Send notifications through allowed channels
    const results = await sendMultiChannelNotification({
      user,
      type,
      channels: allowedChannels,
      data,
      priority: priority || 'normal',
      logger,
    });

    logger.info('Notifications sent', { userId, results });

    return successResponse({
      message: 'Notification sent successfully',
      sent: true,
      channels: results.successful,
      failed: results.failed,
    });

  } catch (error) {
    logger.error('Send notification failed', { 
      error: error.message, 
      stack: error.stack 
    });

    if (error.message.includes('Missing required fields')) {
      return errorResponse(error.message, 400, 'MISSING_FIELDS');
    }

    return errorResponse('Failed to send notification', 500, 'SEND_FAILED');
  }
}

/**
 * Handle get preferences request
 */
async function handleGetPreferences(event, logger) {
  try {
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    logger.debug('Get preferences request', { userId });

    const preferences = await getNotificationPreferences(userId);

    logger.info('Preferences retrieved', { userId });

    return successResponse({
      userId,
      preferences,
    });

  } catch (error) {
    logger.error('Get preferences failed', { 
      error: error.message, 
      stack: error.stack 
    });
    return errorResponse('Failed to get preferences', 500, 'GET_PREFERENCES_FAILED');
  }
}

/**
 * Handle update preferences request
 */
async function handleUpdatePreferences(event, logger) {
  try {
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    const body = parseBody(event);
    logger.debug('Update preferences request', { userId });

    // Validate preferences structure
    const validKeys = ['emailEnabled', 'smsEnabled', 'pushEnabled', 'bookingConfirmations', 'travelUpdates', 'generalNotifications'];
    const invalidKeys = Object.keys(body).filter(key => !validKeys.includes(key));
    
    if (invalidKeys.length > 0) {
      logger.warn('Invalid preference keys', { invalidKeys });
      return errorResponse(`Invalid preference keys: ${invalidKeys.join(', ')}`, 400, 'INVALID_KEYS');
    }

    // Update preferences
    const updatedPreferences = await updateNotificationPreferences(userId, body);

    logger.info('Preferences updated', { userId });

    return successResponse({
      userId,
      preferences: updatedPreferences,
      message: 'Preferences updated successfully',
    });

  } catch (error) {
    logger.error('Update preferences failed', { 
      error: error.message, 
      stack: error.stack 
    });
    return errorResponse('Failed to update preferences', 500, 'UPDATE_PREFERENCES_FAILED');
  }
}

/**
 * Get user details from DynamoDB
 */
async function getUserDetails(userId) {
  try {
    const getCommand = new GetCommand({
      TableName: USERS_TABLE,
      Key: { userId },
    });

    const response = await docClient.send(getCommand);
    return response?.Item || null;
  } catch (error) {
    console.error('Error getting user details:', error);
    return null;
  }
}

/**
 * Get notification preferences for a user
 */
async function getNotificationPreferences(userId) {
  try {
    const getCommand = new GetCommand({
      TableName: NOTIFICATION_PREFERENCES_TABLE,
      Key: { userId },
    });

    const response = await docClient.send(getCommand);
    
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

/**
 * Update notification preferences for a user
 */
async function updateNotificationPreferences(userId, preferences) {
  try {
    const timestamp = new Date().toISOString();

    // Build update expression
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

    const updateCommand = new UpdateCommand({
      TableName: NOTIFICATION_PREFERENCES_TABLE,
      Key: { userId },
      UpdateExpression: `SET ${updateExpressions.join(', ')}`,
      ExpressionAttributeNames: expressionAttributeNames,
      ExpressionAttributeValues: expressionAttributeValues,
      ReturnValues: 'ALL_NEW',
    });

    const response = await docClient.send(updateCommand);
    return response.Attributes;
  } catch (error) {
    console.error('Error updating notification preferences:', error);
    throw error;
  }
}

/**
 * Send notification through multiple channels
 */
async function sendMultiChannelNotification({ user, type, channels, data, priority, logger }) {
  const results = {
    successful: [],
    failed: [],
  };

  const sendPromises = channels.map(async (channel) => {
    try {
      let result;
      
      switch (channel) {
        case CHANNELS.EMAIL:
          result = await sendEmailNotification(user, type, data, logger);
          break;
        case CHANNELS.SMS:
          result = await sendSMSNotification(user, type, data, logger);
          break;
        case CHANNELS.PUSH:
          result = await sendPushNotification(user, type, data, logger);
          break;
        default:
          throw new Error(`Unsupported channel: ${channel}`);
      }

      if (result.success) {
        results.successful.push(channel);
      } else {
        results.failed.push({ channel, error: result.error });
      }
    } catch (error) {
      logger.error(`Failed to send ${channel} notification`, { 
        error: error.message,
        userId: user.userId 
      });
      results.failed.push({ channel, error: error.message });
    }
  });

  await Promise.allSettled(sendPromises);

  return results;
}

/**
 * Send email notification via SES
 */
async function sendEmailNotification(user, type, data, logger) {
  try {
    const templateName = getEmailTemplateName(type, data);
    const templateData = prepareEmailTemplateData(user, type, data);

    logger.debug('Sending email notification', { 
      userId: user.userId, 
      email: user.email,
      template: templateName 
    });

    const params = {
      Source: SES_FROM_EMAIL,
      Destination: {
        ToAddresses: [user.email],
      },
      Template: templateName,
      TemplateData: JSON.stringify(templateData),
      ConfigurationSetName: SES_CONFIGURATION_SET,
    };

    const command = new SendTemplatedEmailCommand(params);
    const response = await sesClient.send(command);

    logger.info('Email sent successfully', { 
      userId: user.userId,
      messageId: response.MessageId 
    });

    return { success: true, messageId: response.MessageId };
  } catch (error) {
    logger.error('Email send failed', { 
      error: error.message,
      userId: user.userId 
    });
    return { success: false, error: error.message };
  }
}

/**
 * Send SMS notification via SNS
 * Uses enhanced SMS handler with validation, formatting, and retry logic
 */
async function sendSMSNotification(user, type, data, logger) {
  return await sendSMS(user, type, data, logger);
}

/**
 * Send push notification via Pinpoint
 */
async function sendPushNotification(user, type, data, logger) {
  try {
    if (!PINPOINT_APP_ID) {
      logger.warn('Pinpoint not configured');
      return { success: false, error: 'Pinpoint not configured' };
    }

    if (!user.deviceToken) {
      logger.warn('User has no device token', { userId: user.userId });
      return { success: false, error: 'No device token' };
    }

    const { title, body } = preparePushMessage(type, data);

    logger.debug('Sending push notification', { 
      userId: user.userId,
      deviceToken: user.deviceToken 
    });

    const client = getPinpointClient();
    const pinpoint = require('@aws-sdk/client-pinpoint');
    
    const params = {
      ApplicationId: PINPOINT_APP_ID,
      MessageRequest: {
        Addresses: {
          [user.deviceToken]: {
            ChannelType: user.devicePlatform === 'ios' ? 'APNS' : 'GCM',
          },
        },
        MessageConfiguration: {
          APNSMessage: {
            Action: 'OPEN_APP',
            Title: title,
            Body: body,
            Sound: 'default',
          },
          GCMMessage: {
            Action: 'OPEN_APP',
            Title: title,
            Body: body,
            Sound: 'default',
          },
        },
      },
    };

    const command = new pinpoint.SendMessagesCommand(params);
    const response = await client.send(command);

    logger.info('Push notification sent successfully', { 
      userId: user.userId,
      requestId: response.MessageResponse.RequestId 
    });

    return { success: true, requestId: response.MessageResponse.RequestId };
  } catch (error) {
    logger.error('Push notification send failed', { 
      error: error.message,
      userId: user.userId 
    });
    return { success: false, error: error.message };
  }
}

/**
 * Get email template name based on notification type and booking type
 */
function getEmailTemplateName(type, data = {}) {
  const stage = process.env.STAGE || 'dev';
  
  // For booking confirmations, use booking-type-specific templates
  if (type === NOTIFICATION_TYPES.BOOKING_CONFIRMATION && data.bookingType) {
    const bookingType = data.bookingType.toLowerCase();
    const validTypes = ['rail', 'bus', 'hotel'];
    
    if (validTypes.includes(bookingType)) {
      return `travel-ai-booking-confirmation-${bookingType}-${stage}`;
    }
  }
  
  // Default template map for other notification types
  const templateMap = {
    [NOTIFICATION_TYPES.BOOKING_CONFIRMATION]: `travel-ai-booking-confirmation-${stage}`,
    [NOTIFICATION_TYPES.TRAVEL_UPDATE]: `travel-ai-travel-update-${stage}`,
    [NOTIFICATION_TYPES.PASSWORD_RESET]: `travel-ai-password-reset-${stage}`,
    [NOTIFICATION_TYPES.WELCOME]: `travel-ai-welcome-${stage}`,
    [NOTIFICATION_TYPES.GENERAL]: `travel-ai-general-notification-${stage}`,
  };

  return templateMap[type] || `travel-ai-general-notification-${stage}`;
}

/**
 * Prepare email template data
 */
function prepareEmailTemplateData(user, type, data) {
  const baseData = {
    userName: user.name || user.email,
    dashboardUrl: `${process.env.FRONTEND_URL || 'https://travelai.com'}/dashboard`,
    unsubscribeUrl: `${process.env.FRONTEND_URL || 'https://travelai.com'}/unsubscribe`,
    preferencesUrl: `${process.env.FRONTEND_URL || 'https://travelai.com'}/preferences`,
    helpUrl: `${process.env.FRONTEND_URL || 'https://travelai.com'}/help`,
  };

  return { ...baseData, ...data };
}

/**
 * Prepare push notification message
 */
function preparePushMessage(type, data) {
  switch (type) {
    case NOTIFICATION_TYPES.BOOKING_CONFIRMATION:
      return {
        title: 'Booking Confirmed! ✈️',
        body: `Your trip to ${data.destination} is confirmed. Booking ID: ${data.bookingId}`,
      };
    
    case NOTIFICATION_TYPES.TRAVEL_UPDATE:
      return {
        title: `⚠️ Travel Alert: ${data.updateType}`,
        body: data.updateMessage,
      };
    
    case NOTIFICATION_TYPES.PASSWORD_RESET:
      return {
        title: 'Password Reset Request',
        body: 'We received a request to reset your password. Tap to continue.',
      };
    
    case NOTIFICATION_TYPES.WELCOME:
      return {
        title: 'Welcome to Travel AI! 🌍',
        body: 'Start exploring amazing destinations and book your next adventure.',
      };
    
    default:
      return {
        title: data.title || 'Travel AI',
        body: data.message || 'You have a new notification',
      };
  }
}
