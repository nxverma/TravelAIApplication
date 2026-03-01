/**
 * Payment Webhook Handler Lambda Function
 * 
 * Handles webhook events from payment providers (Stripe, PayPal)
 * Updates booking status based on payment events
 * 
 * Endpoint: POST /webhooks/payment
 */

const { docClient, UpdateCommand, GetCommand } = require('/opt/nodejs/index');
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');
const { PaymentProcessor } = require('./payment-processor');

// Environment variables
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;

/**
 * Lambda handler for payment webhooks
 */
exports.handler = async (event, context) => {
  const logger = new Logger(context);
  logger.info('Payment webhook received');

  try {
    // Determine provider from path or headers
    const provider = determineProvider(event);
    if (!provider) {
      logger.warn('Unable to determine payment provider');
      return errorResponse('Invalid webhook request', 400, 'INVALID_PROVIDER');
    }

    logger.info('Processing webhook', { provider });

    // Validate webhook signature
    const processor = new PaymentProcessor(logger);
    const signature = extractSignature(event, provider);
    const payload = event.body;

    const isValid = await processor.validateWebhook({
      provider,
      signature,
      payload,
    });

    if (!isValid) {
      logger.warn('Invalid webhook signature', { provider });
      return errorResponse('Invalid webhook signature', 401, 'INVALID_SIGNATURE');
    }

    // Parse webhook payload
    const webhookData = JSON.parse(payload);
    logger.debug('Webhook data parsed', { provider, eventType: webhookData.type || webhookData.event_type });

    // Process webhook based on provider
    let result;
    if (provider === 'stripe') {
      result = await processStripeWebhook(webhookData, logger);
    } else if (provider === 'paypal') {
      result = await processPayPalWebhook(webhookData, logger);
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }

    logger.info('Webhook processed successfully', { provider, result });

    return successResponse({
      received: true,
      processed: result.processed,
      bookingId: result.bookingId,
    });

  } catch (error) {
    logger.error('Webhook processing failed', { 
      error: error.message, 
      stack: error.stack 
    });

    // Return 200 to prevent webhook retries for unrecoverable errors
    return successResponse({
      received: true,
      processed: false,
      error: 'Processing failed',
    });
  }
};

/**
 * Determine payment provider from request
 */
function determineProvider(event) {
  // Check path parameter
  if (event.pathParameters?.provider) {
    return event.pathParameters.provider.toLowerCase();
  }

  // Check query parameter
  if (event.queryStringParameters?.provider) {
    return event.queryStringParameters.provider.toLowerCase();
  }

  // Check headers
  const headers = event.headers || {};
  
  // Stripe sends a specific header
  if (headers['stripe-signature']) {
    return 'stripe';
  }

  // PayPal sends specific headers
  if (headers['paypal-transmission-id']) {
    return 'paypal';
  }

  return null;
}

/**
 * Extract webhook signature from request
 */
function extractSignature(event, provider) {
  const headers = event.headers || {};

  if (provider === 'stripe') {
    return headers['stripe-signature'] || headers['Stripe-Signature'];
  }

  if (provider === 'paypal') {
    return headers['paypal-transmission-sig'] || headers['Paypal-Transmission-Sig'];
  }

  return null;
}

/**
 * Process Stripe webhook event
 */
async function processStripeWebhook(webhookData, logger) {
  const eventType = webhookData.type;
  const paymentIntent = webhookData.data?.object;

  logger.info('Processing Stripe event', { eventType, paymentIntentId: paymentIntent?.id });

  // Extract booking ID from metadata
  const bookingId = paymentIntent?.metadata?.bookingId;
  if (!bookingId) {
    logger.warn('No booking ID in payment intent metadata');
    return { processed: false, reason: 'No booking ID' };
  }

  // Handle different event types
  switch (eventType) {
    case 'payment_intent.succeeded':
      await updateBookingPaymentStatus(bookingId, 'paid', {
        provider: 'stripe',
        paymentIntentId: paymentIntent.id,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency,
        paidAt: new Date().toISOString(),
      }, logger);
      return { processed: true, bookingId, status: 'paid' };

    case 'payment_intent.payment_failed':
      await updateBookingPaymentStatus(bookingId, 'payment_failed', {
        provider: 'stripe',
        paymentIntentId: paymentIntent.id,
        failureReason: paymentIntent.last_payment_error?.message,
        failedAt: new Date().toISOString(),
      }, logger);
      return { processed: true, bookingId, status: 'payment_failed' };

    case 'charge.refunded':
      const charge = webhookData.data?.object;
      const refundBookingId = charge?.metadata?.bookingId;
      if (refundBookingId) {
        await updateBookingPaymentStatus(refundBookingId, 'refunded', {
          provider: 'stripe',
          chargeId: charge.id,
          refundedAmount: charge.amount_refunded / 100,
          refundedAt: new Date().toISOString(),
        }, logger);
        return { processed: true, bookingId: refundBookingId, status: 'refunded' };
      }
      break;

    default:
      logger.info('Unhandled Stripe event type', { eventType });
      return { processed: false, reason: 'Unhandled event type' };
  }

  return { processed: false };
}

/**
 * Process PayPal webhook event
 */
async function processPayPalWebhook(webhookData, logger) {
  const eventType = webhookData.event_type;
  const resource = webhookData.resource;

  logger.info('Processing PayPal event', { eventType, resourceId: resource?.id });

  // Extract booking ID from custom_id or reference_id
  const bookingId = resource?.custom_id || 
                    resource?.purchase_units?.[0]?.reference_id;

  if (!bookingId) {
    logger.warn('No booking ID in PayPal webhook');
    return { processed: false, reason: 'No booking ID' };
  }

  // Handle different event types
  switch (eventType) {
    case 'PAYMENT.CAPTURE.COMPLETED':
      await updateBookingPaymentStatus(bookingId, 'paid', {
        provider: 'paypal',
        captureId: resource.id,
        orderId: resource.supplementary_data?.related_ids?.order_id,
        amount: parseFloat(resource.amount?.value || 0),
        currency: resource.amount?.currency_code,
        paidAt: resource.create_time,
      }, logger);
      return { processed: true, bookingId, status: 'paid' };

    case 'PAYMENT.CAPTURE.DENIED':
      await updateBookingPaymentStatus(bookingId, 'payment_failed', {
        provider: 'paypal',
        captureId: resource.id,
        failureReason: resource.status_details?.reason,
        failedAt: resource.update_time,
      }, logger);
      return { processed: true, bookingId, status: 'payment_failed' };

    case 'PAYMENT.CAPTURE.REFUNDED':
      await updateBookingPaymentStatus(bookingId, 'refunded', {
        provider: 'paypal',
        refundId: resource.id,
        captureId: resource.links?.find(l => l.rel === 'up')?.href?.split('/').pop(),
        refundedAmount: parseFloat(resource.amount?.value || 0),
        refundedAt: resource.create_time,
      }, logger);
      return { processed: true, bookingId, status: 'refunded' };

    default:
      logger.info('Unhandled PayPal event type', { eventType });
      return { processed: false, reason: 'Unhandled event type' };
  }
}

/**
 * Update booking payment status in DynamoDB
 */
async function updateBookingPaymentStatus(bookingId, paymentStatus, paymentDetails, logger) {
  try {
    logger.info('Updating booking payment status', { bookingId, paymentStatus });

    // First, get the booking to retrieve userId (needed for composite key)
    const getCommand = new GetCommand({
      TableName: BOOKINGS_TABLE,
      Key: { bookingId },
    });

    const getResponse = await docClient.send(getCommand);
    if (!getResponse.Item) {
      logger.warn('Booking not found', { bookingId });
      throw new Error('Booking not found');
    }

    const booking = getResponse.Item;

    // Update booking status based on payment status
    let bookingStatus = booking.status;
    if (paymentStatus === 'paid') {
      bookingStatus = 'confirmed';
    } else if (paymentStatus === 'payment_failed') {
      bookingStatus = 'payment_failed';
    } else if (paymentStatus === 'refunded') {
      bookingStatus = 'cancelled';
    }

    // Update the booking
    const updateCommand = new UpdateCommand({
      TableName: BOOKINGS_TABLE,
      Key: { bookingId },
      UpdateExpression: 'SET #status = :status, paymentStatus = :paymentStatus, paymentDetails = :paymentDetails, updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
      },
      ExpressionAttributeValues: {
        ':status': bookingStatus,
        ':paymentStatus': paymentStatus,
        ':paymentDetails': paymentDetails,
        ':updatedAt': new Date().toISOString(),
      },
    });

    await docClient.send(updateCommand);

    logger.info('Booking payment status updated', { 
      bookingId, 
      paymentStatus, 
      bookingStatus 
    });

  } catch (error) {
    logger.error('Failed to update booking payment status', { 
      bookingId, 
      error: error.message 
    });
    throw error;
  }
}
