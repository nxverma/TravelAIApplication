/**
 * Booking Cancellation Lambda Function
 * 
 * Handles booking cancellations with state machine validation,
 * external provider integration, and refund processing
 * 
 * Endpoint: DELETE /bookings/{id}
 * Response: { bookingId, status, refundAmount, refundStatus, message }
 * 
 * Valid cancellation transitions:
 * - pending → cancelled
 * - confirmed → cancelled
 * - No cancellations from cancelled state
 */

const { docClient, GetCommand, UpdateCommand } = require('/opt/nodejs/index');
const { Logger, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');
const { RailBookingIntegration } = require('./rail-booking-integration');
const { BusBookingIntegration } = require('./bus-booking-integration');
const { HotelBookingIntegration } = require('./hotel-booking-integration');
const { PaymentProcessor } = require('./payment-processor');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

// Environment variables
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize Secrets Manager client
const secretsClient = new SecretsManagerClient({ region: AWS_REGION });

// Cache for API keys
let cachedApiKeys = null;

// Valid statuses that can be cancelled
const CANCELLABLE_STATUSES = ['pending', 'confirmed'];

/**
 * Lambda handler for booking cancellation
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Booking cancellation request received');

  try {
    // Extract user ID from authorizer context
    const userId = getUserId(event);
    if (!userId) {
      logger.warn('Unauthorized request - no user ID');
      return errorResponse('Unauthorized', 401, 'UNAUTHORIZED');
    }

    // Extract booking ID from path parameters
    const bookingId = event.pathParameters?.id;
    if (!bookingId) {
      logger.warn('Missing booking ID in path parameters');
      return errorResponse('Booking ID is required', 400, 'MISSING_BOOKING_ID');
    }

    logger.info('Processing cancellation', { bookingId, userId });

    // Retrieve current booking
    const booking = await getBooking(bookingId);

    if (!booking) {
      logger.warn('Booking not found', { bookingId });
      return errorResponse('Booking not found', 404, 'BOOKING_NOT_FOUND');
    }

    // Verify booking belongs to the requesting user
    if (booking.userId !== userId) {
      logger.warn('Unauthorized access attempt', { 
        bookingId, 
        userId, 
        bookingUserId: booking.userId 
      });
      return errorResponse('Unauthorized to cancel this booking', 403, 'FORBIDDEN');
    }

    // Validate booking can be cancelled
    const validationResult = validateCancellation(booking);
    if (!validationResult.valid) {
      logger.warn('Cancellation validation failed', { 
        bookingId, 
        status: booking.status,
        reason: validationResult.message 
      });
      return errorResponse(validationResult.message, 400, validationResult.code);
    }

    logger.info('Cancellation validation passed', { bookingId, status: booking.status });

    // Initialize cancellation result
    let cancellationResult = {
      success: true,
      refundAmount: 0,
      refundStatus: 'not_applicable',
      providerCancelled: false,
    };

    // Cancel with external provider if booking has external provider info
    if (booking.providerInfo?.externalBookingId) {
      logger.info('Cancelling with external provider', { 
        bookingId,
        provider: booking.type 
      });

      try {
        const providerResult = await cancelWithProvider(booking, logger);
        cancellationResult = {
          ...cancellationResult,
          ...providerResult,
          providerCancelled: true,
        };
        logger.info('Provider cancellation successful', { 
          bookingId,
          refundAmount: providerResult.refundAmount 
        });
      } catch (error) {
        logger.error('Provider cancellation failed', { 
          bookingId,
          error: error.message,
          code: error.code 
        });
        
        // If provider cancellation fails, we still proceed with internal cancellation
        // but mark it for manual review
        cancellationResult.providerCancelled = false;
        cancellationResult.providerError = error.message;
        cancellationResult.requiresManualReview = true;
      }
    }

    // Process refund if payment was made
    if (booking.paymentInfo?.paymentId && cancellationResult.refundAmount > 0) {
      logger.info('Processing refund', { 
        bookingId,
        refundAmount: cancellationResult.refundAmount 
      });

      try {
        const refundResult = await processRefund(booking, cancellationResult.refundAmount, logger);
        cancellationResult.refundStatus = refundResult.status;
        cancellationResult.refundId = refundResult.refundId;
        logger.info('Refund processed', { 
          bookingId,
          refundId: refundResult.refundId,
          status: refundResult.status 
        });
      } catch (error) {
        logger.error('Refund processing failed', { 
          bookingId,
          error: error.message 
        });
        
        // Mark for manual refund processing
        cancellationResult.refundStatus = 'failed';
        cancellationResult.refundError = error.message;
        cancellationResult.requiresManualReview = true;
      }
    }

    // Update booking status in DynamoDB
    logger.info('Updating booking status to cancelled', { bookingId });
    const updatedBooking = await updateBookingToCancelled(
      bookingId,
      booking.status,
      cancellationResult
    );

    logger.info('Booking cancelled successfully', { 
      bookingId,
      refundAmount: cancellationResult.refundAmount,
      refundStatus: cancellationResult.refundStatus 
    });

    // Return success response
    return successResponse({
      bookingId: updatedBooking.bookingId,
      status: updatedBooking.status,
      previousStatus: booking.status,
      cancelledAt: updatedBooking.updatedAt,
      refundAmount: cancellationResult.refundAmount,
      refundStatus: cancellationResult.refundStatus,
      refundId: cancellationResult.refundId,
      providerCancelled: cancellationResult.providerCancelled,
      requiresManualReview: cancellationResult.requiresManualReview || false,
      message: 'Booking cancelled successfully',
    });

  } catch (error) {
    logger.error('Booking cancellation failed', { 
      error: error.message, 
      stack: error.stack,
      code: error.code 
    });

    // Handle specific errors
    if (error.name === 'ConditionalCheckFailedException') {
      return errorResponse(
        'Booking status has changed. Please refresh and try again.',
        409,
        'CONFLICT'
      );
    }

    // Generic error response
    return errorResponse(
      'Booking cancellation failed. Please try again or contact support.',
      500,
      'CANCELLATION_FAILED'
    );
  }
};

/**
 * Retrieve booking from DynamoDB
 */
async function getBooking(bookingId) {
  try {
    const getCommand = new GetCommand({
      TableName: BOOKINGS_TABLE,
      Key: { bookingId },
    });

    const response = await docClient.send(getCommand);
    return response.Item || null;
  } catch (error) {
    console.error('Error retrieving booking:', error);
    throw error;
  }
}

/**
 * Validate booking can be cancelled
 */
function validateCancellation(booking) {
  // Check if booking is in a cancellable state
  if (!CANCELLABLE_STATUSES.includes(booking.status)) {
    if (booking.status === 'cancelled') {
      return {
        valid: false,
        code: 'ALREADY_CANCELLED',
        message: 'Booking is already cancelled',
      };
    }
    return {
      valid: false,
      code: 'INVALID_STATUS',
      message: `Cannot cancel booking with status: ${booking.status}. Only pending or confirmed bookings can be cancelled.`,
    };
  }

  // Check if booking has already started (past start date)
  if (booking.details?.startDate) {
    const startDate = new Date(booking.details.startDate + 'T00:00:00.000Z');
    const now = new Date();
    
    if (startDate < now) {
      return {
        valid: false,
        code: 'BOOKING_STARTED',
        message: 'Cannot cancel booking that has already started',
      };
    }
  }

  return { valid: true };
}

/**
 * Cancel booking with external provider
 */
async function cancelWithProvider(booking, logger) {
  const apiKeys = await getApiKeys();
  const bookingType = booking.type;
  const externalBookingId = booking.providerInfo?.externalBookingId;

  if (!externalBookingId) {
    throw new Error('No external booking ID found');
  }

  let integration;
  let result;

  try {
    switch (bookingType) {
      case 'flight':
        // Determine if it's rail or bus based on provider info
        const provider = booking.providerInfo?.provider?.toLowerCase();
        
        if (provider?.includes('rail') || provider?.includes('train')) {
          integration = new RailBookingIntegration(apiKeys.railApiKey, { logger });
          result = await integration.cancelBooking(externalBookingId);
        } else if (provider?.includes('bus')) {
          integration = new BusBookingIntegration(apiKeys.busApiKey, { logger });
          result = await integration.cancelBooking(externalBookingId);
        } else {
          // Default to rail for backward compatibility
          integration = new RailBookingIntegration(apiKeys.railApiKey, { logger });
          result = await integration.cancelBooking(externalBookingId);
        }
        break;

      case 'hotel':
        integration = new HotelBookingIntegration(apiKeys.hotelApiKey, { logger });
        result = await integration.cancelBooking(externalBookingId);
        break;

      case 'package':
        // For package bookings, cancel all components
        // This is a simplified version - production would need more complex logic
        const results = await Promise.allSettled([
          new RailBookingIntegration(apiKeys.railApiKey, { logger })
            .cancelBooking(externalBookingId).catch(() => ({ refundAmount: 0 })),
          new HotelBookingIntegration(apiKeys.hotelApiKey, { logger })
            .cancelBooking(externalBookingId).catch(() => ({ refundAmount: 0 })),
        ]);
        
        // Aggregate refund amounts
        const totalRefund = results.reduce((sum, r) => {
          return sum + (r.status === 'fulfilled' ? (r.value?.refundAmount || 0) : 0);
        }, 0);
        
        result = {
          success: true,
          refundAmount: totalRefund,
          refundStatus: 'pending',
        };
        break;

      default:
        throw new Error(`Unsupported booking type: ${bookingType}`);
    }

    return {
      success: result.success,
      refundAmount: result.refundAmount || 0,
      refundStatus: result.refundStatus || 'pending',
    };

  } catch (error) {
    logger.error('Provider cancellation error', { 
      bookingType,
      externalBookingId,
      error: error.message 
    });
    throw error;
  }
}

/**
 * Process refund through payment processor
 */
async function processRefund(booking, refundAmount, logger) {
  const paymentProcessor = new PaymentProcessor(logger);
  await paymentProcessor.initialize();

  const paymentInfo = booking.paymentInfo || {};
  const provider = paymentInfo.provider || 'stripe';
  const paymentId = paymentInfo.paymentId || paymentInfo.chargeId;

  if (!paymentId) {
    throw new Error('No payment ID found for refund');
  }

  try {
    const refundResult = await paymentProcessor.refundPayment({
      provider,
      paymentId,
      amount: refundAmount,
    });

    return {
      refundId: refundResult.refundId,
      status: refundResult.status,
      amount: refundResult.amount,
    };
  } catch (error) {
    logger.error('Refund processing error', { 
      paymentId,
      provider,
      error: error.message 
    });
    throw error;
  }
}

/**
 * Update booking status to cancelled in DynamoDB
 */
async function updateBookingToCancelled(bookingId, currentStatus, cancellationResult) {
  const timestamp = new Date().toISOString();

  const updateCommand = new UpdateCommand({
    TableName: BOOKINGS_TABLE,
    Key: { bookingId },
    UpdateExpression: `
      SET #status = :cancelled,
          #updatedAt = :timestamp,
          #cancellationInfo = :cancellationInfo,
          #statusHistory = list_append(
            if_not_exists(#statusHistory, :emptyList),
            :historyEntry
          )
    `,
    ConditionExpression: '#status = :currentStatus',
    ExpressionAttributeNames: {
      '#status': 'status',
      '#updatedAt': 'updatedAt',
      '#cancellationInfo': 'cancellationInfo',
      '#statusHistory': 'statusHistory',
    },
    ExpressionAttributeValues: {
      ':cancelled': 'cancelled',
      ':currentStatus': currentStatus,
      ':timestamp': timestamp,
      ':cancellationInfo': {
        cancelledAt: timestamp,
        refundAmount: cancellationResult.refundAmount,
        refundStatus: cancellationResult.refundStatus,
        refundId: cancellationResult.refundId,
        providerCancelled: cancellationResult.providerCancelled,
        providerError: cancellationResult.providerError,
        refundError: cancellationResult.refundError,
        requiresManualReview: cancellationResult.requiresManualReview || false,
      },
      ':emptyList': [],
      ':historyEntry': [{
        from: currentStatus,
        to: 'cancelled',
        timestamp,
        reason: 'User requested cancellation',
      }],
    },
    ReturnValues: 'ALL_NEW',
  });

  const response = await docClient.send(updateCommand);
  return response.Attributes;
}

/**
 * Get API keys from Secrets Manager
 */
async function getApiKeys() {
  if (cachedApiKeys) {
    return cachedApiKeys;
  }

  try {
    const secretName = process.env.BOOKING_API_SECRETS_NAME || 'travel-ai/booking-api-keys';
    
    const command = new GetSecretValueCommand({
      SecretId: secretName,
    });

    const response = await secretsClient.send(command);
    const secrets = JSON.parse(response.SecretString);
    
    cachedApiKeys = {
      railApiKey: secrets.railApiKey || 'mock-rail-key',
      busApiKey: secrets.busApiKey || 'mock-bus-key',
      hotelApiKey: secrets.hotelApiKey || 'mock-hotel-key',
    };

    return cachedApiKeys;
  } catch (error) {
    console.error('Failed to retrieve API keys:', error);
    
    // Return mock keys for development/testing
    return {
      railApiKey: 'mock-rail-key',
      busApiKey: 'mock-bus-key',
      hotelApiKey: 'mock-hotel-key',
    };
  }
}

// Export for testing
module.exports.validateCancellation = validateCancellation;
