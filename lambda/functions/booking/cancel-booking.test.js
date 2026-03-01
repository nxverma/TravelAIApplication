/**
 * Unit Tests for Booking Cancellation Lambda Function
 */

// Mock dependencies
jest.mock('/opt/nodejs/index', () => ({
  docClient: {
    send: jest.fn(),
  },
  GetCommand: jest.fn((params) => params),
  UpdateCommand: jest.fn((params) => params),
  Logger: jest.fn().mockImplementation(() => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  })),
  getUserId: jest.fn(),
  successResponse: jest.fn((data, statusCode) => ({
    statusCode: statusCode || 200,
    body: JSON.stringify(data),
  })),
  errorResponse: jest.fn((message, statusCode, code) => ({
    statusCode,
    body: JSON.stringify({ error: message, code }),
  })),
}));

jest.mock('./rail-booking-integration', () => ({
  RailBookingIntegration: jest.fn().mockImplementation(() => ({
    cancelBooking: jest.fn().mockResolvedValue({
      success: true,
      refundAmount: 150,
      refundStatus: 'pending',
    }),
  })),
}));

jest.mock('./bus-booking-integration', () => ({
  BusBookingIntegration: jest.fn().mockImplementation(() => ({
    cancelBooking: jest.fn().mockResolvedValue({
      success: true,
      refundAmount: 100,
      refundStatus: 'pending',
    }),
  })),
}));

jest.mock('./hotel-booking-integration', () => ({
  HotelBookingIntegration: jest.fn().mockImplementation(() => ({
    cancelBooking: jest.fn().mockResolvedValue({
      success: true,
      refundAmount: 200,
      refundStatus: 'pending',
    }),
  })),
}));

jest.mock('./payment-processor', () => ({
  PaymentProcessor: jest.fn().mockImplementation(() => ({
    initialize: jest.fn().mockResolvedValue(undefined),
    refundPayment: jest.fn().mockResolvedValue({
      refundId: 'refund_123',
      status: 'succeeded',
      amount: 150,
    }),
  })),
}));

jest.mock('@aws-sdk/client-secrets-manager', () => ({
  SecretsManagerClient: jest.fn().mockImplementation(() => ({})),
  GetSecretValueCommand: jest.fn((params) => params),
}));

const { handler, validateCancellation } = require('./cancel-booking');
const { docClient, getUserId, successResponse, errorResponse } = require('/opt/nodejs/index');

// Helper function to get a future date
function getFutureDate(daysFromNow = 30) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().split('T')[0];
}

describe('Booking Cancellation Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.BOOKINGS_TABLE = 'test-bookings-table';
    process.env.AWS_REGION = 'us-east-1';
  });

  describe('handler', () => {
    it('should successfully cancel a pending booking', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
        requestContext: {
          authorizer: {
            claims: { sub: 'user-123' },
          },
        },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
          type: 'flight',
          details: {
            startDate: getFutureDate(),
            totalCost: 200,
          },
          providerInfo: {
            provider: 'rail',
            externalBookingId: 'ext-123',
          },
          paymentInfo: {
            provider: 'stripe',
            paymentId: 'pay_123',
          },
        },
      });

      // Mock update booking
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          bookingId: 'booking-123',
          status: 'cancelled',
          updatedAt: '2024-01-15T10:00:00.000Z',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.bookingId).toBe('booking-123');
      expect(body.status).toBe('cancelled');
      expect(body.refundAmount).toBeGreaterThan(0);
    });

    it('should return 401 if user is not authenticated', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue(null);

      const result = await handler(event, {});

      expect(result.statusCode).toBe(401);
      expect(errorResponse).toHaveBeenCalledWith('Unauthorized', 401, 'UNAUTHORIZED');
    });

    it('should return 400 if booking ID is missing', async () => {
      const event = {
        pathParameters: {},
      };

      getUserId.mockReturnValue('user-123');

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
      expect(errorResponse).toHaveBeenCalledWith(
        'Booking ID is required',
        400,
        'MISSING_BOOKING_ID'
      );
    });

    it('should return 404 if booking is not found', async () => {
      const event = {
        pathParameters: { id: 'booking-999' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking - not found
      docClient.send.mockResolvedValueOnce({
        Item: null,
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(404);
      expect(errorResponse).toHaveBeenCalledWith(
        'Booking not found',
        404,
        'BOOKING_NOT_FOUND'
      );
    });

    it('should return 403 if user does not own the booking', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-456');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(403);
      expect(errorResponse).toHaveBeenCalledWith(
        'Unauthorized to cancel this booking',
        403,
        'FORBIDDEN'
      );
    });

    it('should return 400 if booking is already cancelled', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'cancelled',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.code).toBe('ALREADY_CANCELLED');
    });

    it('should return 400 if booking has already started', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking with past start date
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'confirmed',
          details: {
            startDate: '2020-01-01',
          },
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.code).toBe('BOOKING_STARTED');
    });

    it('should successfully cancel confirmed booking', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'confirmed',
          type: 'hotel',
          details: {
            startDate: getFutureDate(),
          },
          providerInfo: {
            provider: 'hotel',
            externalBookingId: 'hotel-ext-123',
          },
          paymentInfo: {
            provider: 'stripe',
            paymentId: 'pay_456',
          },
        },
      });

      // Mock update booking
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          bookingId: 'booking-123',
          status: 'cancelled',
          updatedAt: '2024-01-15T10:00:00.000Z',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.status).toBe('cancelled');
      expect(body.previousStatus).toBe('confirmed');
    });

    it('should handle provider cancellation failure gracefully', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
          type: 'flight',
          details: {
            startDate: getFutureDate(),
          },
          providerInfo: {
            provider: 'rail',
            externalBookingId: 'ext-123',
          },
        },
      });

      // Mock provider cancellation failure
      const { RailBookingIntegration } = require('./rail-booking-integration');
      RailBookingIntegration.mockImplementationOnce(() => ({
        cancelBooking: jest.fn().mockRejectedValue(new Error('Provider API error')),
      }));

      // Mock update booking
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          bookingId: 'booking-123',
          status: 'cancelled',
          updatedAt: '2024-01-15T10:00:00.000Z',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.requiresManualReview).toBe(true);
    });

    it('should handle refund processing failure gracefully', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
          type: 'flight',
          details: {
            startDate: getFutureDate(),
          },
          providerInfo: {
            provider: 'rail',
            externalBookingId: 'ext-123',
          },
          paymentInfo: {
            provider: 'stripe',
            paymentId: 'pay_123',
          },
        },
      });

      // Mock refund failure
      const { PaymentProcessor } = require('./payment-processor');
      PaymentProcessor.mockImplementationOnce(() => ({
        initialize: jest.fn().mockResolvedValue(undefined),
        refundPayment: jest.fn().mockRejectedValue(new Error('Refund failed')),
      }));

      // Mock update booking
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          bookingId: 'booking-123',
          status: 'cancelled',
          updatedAt: '2024-01-15T10:00:00.000Z',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.refundStatus).toBe('failed');
      expect(body.requiresManualReview).toBe(true);
    });

    it('should handle booking without external provider', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking without external provider
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
          type: 'flight',
          details: {
            startDate: getFutureDate(),
          },
          providerInfo: {
            provider: 'internal',
          },
        },
      });

      // Mock update booking
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          bookingId: 'booking-123',
          status: 'cancelled',
          updatedAt: '2024-01-15T10:00:00.000Z',
        },
      });

      const result = await handler(event, {});

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.status).toBe('cancelled');
      expect(body.providerCancelled).toBe(false);
    });

    it('should handle ConditionalCheckFailedException', async () => {
      const event = {
        pathParameters: { id: 'booking-123' },
      };

      getUserId.mockReturnValue('user-123');

      // Mock get booking
      docClient.send.mockResolvedValueOnce({
        Item: {
          bookingId: 'booking-123',
          userId: 'user-123',
          status: 'pending',
          type: 'flight',
          details: {
            startDate: getFutureDate(),
          },
        },
      });

      // Mock update booking with conditional check failure
      const error = new Error('Conditional check failed');
      error.name = 'ConditionalCheckFailedException';
      docClient.send.mockRejectedValueOnce(error);

      const result = await handler(event, {});

      expect(result.statusCode).toBe(409);
      expect(errorResponse).toHaveBeenCalledWith(
        'Booking status has changed. Please refresh and try again.',
        409,
        'CONFLICT'
      );
    });
  });

  describe('validateCancellation', () => {
    it('should allow cancellation of pending booking', () => {
      const booking = {
        status: 'pending',
        details: {
          startDate: getFutureDate(),
        },
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(true);
    });

    it('should allow cancellation of confirmed booking', () => {
      const booking = {
        status: 'confirmed',
        details: {
          startDate: getFutureDate(),
        },
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(true);
    });

    it('should reject cancellation of already cancelled booking', () => {
      const booking = {
        status: 'cancelled',
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(false);
      expect(result.code).toBe('ALREADY_CANCELLED');
      expect(result.message).toBe('Booking is already cancelled');
    });

    it('should reject cancellation of booking with invalid status', () => {
      const booking = {
        status: 'completed',
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(false);
      expect(result.code).toBe('INVALID_STATUS');
    });

    it('should reject cancellation of booking that has started', () => {
      const booking = {
        status: 'confirmed',
        details: {
          startDate: '2020-01-01',
        },
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(false);
      expect(result.code).toBe('BOOKING_STARTED');
      expect(result.message).toBe('Cannot cancel booking that has already started');
    });

    it('should allow cancellation of booking without start date', () => {
      const booking = {
        status: 'pending',
        details: {},
      };

      const result = validateCancellation(booking);

      expect(result.valid).toBe(true);
    });
  });
});
