/**
 * Unit tests for Payment Webhook Handler
 */

const { handler } = require('./payment-webhook-handler');
const { PaymentProcessor } = require('./payment-processor');

// Mock dependencies
jest.mock('/opt/nodejs/index');
jest.mock('./payment-processor');

const { docClient, UpdateCommand, GetCommand } = require('/opt/nodejs/index');
const { Logger, successResponse, errorResponse } = require('/opt/nodejs/index');

describe('Payment Webhook Handler', () => {
  let mockContext;
  let mockLogger;

  beforeEach(() => {
    jest.clearAllMocks();

    mockContext = {
      requestId: 'test-request-id',
      functionName: 'payment-webhook-handler',
    };

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    };

    Logger.mockImplementation(() => mockLogger);

    successResponse.mockImplementation((data, statusCode = 200) => ({
      statusCode,
      body: JSON.stringify(data),
    }));

    errorResponse.mockImplementation((message, statusCode, code) => ({
      statusCode,
      body: JSON.stringify({ error: message, code }),
    }));

    // Mock PaymentProcessor
    PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(true);

    // Mock DynamoDB
    docClient.send = jest.fn();
  });

  describe('Provider Detection', () => {
    it('should detect Stripe from header', async () => {
      const event = {
        headers: {
          'stripe-signature': 'test_signature',
        },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_test',
              metadata: { bookingId: 'booking-123' },
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-123', userId: 'user-123', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(PaymentProcessor.prototype.validateWebhook).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'stripe' })
      );
    });

    it('should detect PayPal from header', async () => {
      const event = {
        headers: {
          'paypal-transmission-id': 'test_id',
          'paypal-transmission-sig': 'test_signature',
        },
        body: JSON.stringify({
          event_type: 'PAYMENT.CAPTURE.COMPLETED',
          resource: {
            id: 'CAPTURE123',
            custom_id: 'booking-456',
            amount: { value: '100.00', currency_code: 'USD' },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-456', userId: 'user-456', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(PaymentProcessor.prototype.validateWebhook).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'paypal' })
      );
    });

    it('should detect provider from path parameter', async () => {
      const event = {
        pathParameters: {
          provider: 'stripe',
        },
        headers: {},
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_test',
              metadata: { bookingId: 'booking-123' },
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-123', userId: 'user-123', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(PaymentProcessor.prototype.validateWebhook).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'stripe' })
      );
    });

    it('should return error if provider cannot be determined', async () => {
      const event = {
        headers: {},
        body: JSON.stringify({}),
      };

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body).code).toBe('INVALID_PROVIDER');
    });
  });

  describe('Webhook Signature Validation', () => {
    it('should reject webhook with invalid signature', async () => {
      PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(false);

      const event = {
        headers: {
          'stripe-signature': 'invalid_signature',
        },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: { object: {} },
        }),
      };

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(401);
      expect(JSON.parse(result.body).code).toBe('INVALID_SIGNATURE');
    });

    it('should accept webhook with valid signature', async () => {
      PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(true);

      const event = {
        headers: {
          'stripe-signature': 'valid_signature',
        },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_test',
              metadata: { bookingId: 'booking-123' },
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-123', userId: 'user-123', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body).received).toBe(true);
    });
  });

  describe('Stripe Webhook Events', () => {
    beforeEach(() => {
      PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(true);
    });

    it('should handle payment_intent.succeeded event', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_success',
              metadata: { bookingId: 'booking-123' },
              amount: 15000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-123', userId: 'user-123', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);
      expect(body.bookingId).toBe('booking-123');

      // Verify booking was updated
      expect(docClient.send).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Booking payment status updated',
        expect.objectContaining({ bookingId: 'booking-123', paymentStatus: 'paid' })
      );
    });

    it('should handle payment_intent.payment_failed event', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'payment_intent.payment_failed',
          data: {
            object: {
              id: 'pi_failed',
              metadata: { bookingId: 'booking-456' },
              last_payment_error: {
                message: 'Card declined',
              },
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-456', userId: 'user-456', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);

      // Verify booking status updated to payment_failed
      expect(docClient.send).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Booking payment status updated',
        expect.objectContaining({ bookingId: 'booking-456', paymentStatus: 'payment_failed' })
      );
    });

    it('should handle charge.refunded event', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'charge.refunded',
          data: {
            object: {
              id: 'ch_refunded',
              metadata: { bookingId: 'booking-789' },
              amount_refunded: 15000,
            },
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-789', userId: 'user-789', status: 'confirmed' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);

      // Verify booking status updated to cancelled
      expect(docClient.send).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Booking payment status updated',
        expect.objectContaining({ bookingId: 'booking-789', paymentStatus: 'refunded' })
      );
    });

    it('should handle unhandled Stripe event types', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'customer.created',
          data: { object: {} },
        }),
      };

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(false);
    });

    it('should handle missing booking ID in metadata', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_no_booking',
              metadata: {},
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(false);
    });
  });

  describe('PayPal Webhook Events', () => {
    beforeEach(() => {
      PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(true);
    });

    it('should handle PAYMENT.CAPTURE.COMPLETED event', async () => {
      const event = {
        headers: {
          'paypal-transmission-id': 'id',
          'paypal-transmission-sig': 'sig',
        },
        body: JSON.stringify({
          event_type: 'PAYMENT.CAPTURE.COMPLETED',
          resource: {
            id: 'CAPTURE123',
            custom_id: 'booking-123',
            amount: {
              value: '200.00',
              currency_code: 'USD',
            },
            create_time: '2024-01-01T00:00:00Z',
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-123', userId: 'user-123', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);
      expect(body.bookingId).toBe('booking-123');

      // Verify booking was updated
      expect(docClient.send).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Booking payment status updated',
        expect.objectContaining({ bookingId: 'booking-123', paymentStatus: 'paid' })
      );
    });

    it('should handle PAYMENT.CAPTURE.DENIED event', async () => {
      const event = {
        headers: {
          'paypal-transmission-id': 'id',
          'paypal-transmission-sig': 'sig',
        },
        body: JSON.stringify({
          event_type: 'PAYMENT.CAPTURE.DENIED',
          resource: {
            id: 'CAPTURE456',
            custom_id: 'booking-456',
            status_details: {
              reason: 'INSUFFICIENT_FUNDS',
            },
            update_time: '2024-01-01T00:00:00Z',
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-456', userId: 'user-456', status: 'pending' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);

      // Verify booking status updated to payment_failed
      expect(docClient.send).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Booking payment status updated',
        expect.objectContaining({ bookingId: 'booking-456', paymentStatus: 'payment_failed' })
      );
    });

    it('should handle PAYMENT.CAPTURE.REFUNDED event', async () => {
      const event = {
        headers: {
          'paypal-transmission-id': 'id',
          'paypal-transmission-sig': 'sig',
        },
        body: JSON.stringify({
          event_type: 'PAYMENT.CAPTURE.REFUNDED',
          resource: {
            id: 'REFUND789',
            custom_id: 'booking-789',
            amount: {
              value: '150.00',
              currency_code: 'USD',
            },
            create_time: '2024-01-01T00:00:00Z',
          },
        }),
      };

      // Mock booking retrieval
      docClient.send.mockResolvedValueOnce({
        Item: { bookingId: 'booking-789', userId: 'user-789', status: 'confirmed' },
      });

      // Mock booking update
      docClient.send.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.processed).toBe(true);
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      PaymentProcessor.prototype.validateWebhook = jest.fn().mockResolvedValue(true);
    });

    it('should handle DynamoDB errors gracefully', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_test',
              metadata: { bookingId: 'booking-123' },
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock DynamoDB error
      docClient.send.mockRejectedValue(new Error('DynamoDB error'));

      const result = await handler(event, mockContext);

      // Should return 200 to prevent webhook retries
      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.received).toBe(true);
      expect(body.processed).toBe(false);
    });

    it('should handle invalid JSON payload', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: 'invalid json{',
      };

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.received).toBe(true);
      expect(body.processed).toBe(false);
    });

    it('should handle booking not found', async () => {
      const event = {
        headers: { 'stripe-signature': 'sig' },
        body: JSON.stringify({
          type: 'payment_intent.succeeded',
          data: {
            object: {
              id: 'pi_test',
              metadata: { bookingId: 'nonexistent' },
              amount: 10000,
              currency: 'usd',
            },
          },
        }),
      };

      // Mock booking not found
      docClient.send.mockResolvedValueOnce({
        Item: null,
      });

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.received).toBe(true);
      expect(body.processed).toBe(false);
    });
  });
});
