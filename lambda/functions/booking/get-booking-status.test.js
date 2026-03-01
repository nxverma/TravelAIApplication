/**
 * Unit tests for Get Booking Status Lambda Function
 */

const { handler } = require('./get-booking-status');
const { docClient } = require('/opt/nodejs/index');

// Set environment variables
process.env.BOOKINGS_TABLE = 'test-bookings-table';
process.env.AWS_REGION = 'us-east-1';

describe('Get Booking Status Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    docClient.send = jest.fn();
  });

  const createEvent = (bookingId, userId = 'test-user-123') => ({
    pathParameters: { id: bookingId },
    requestContext: {
      authorizer: {
        claims: {
          sub: userId,
        },
      },
    },
  });

  const createContext = () => ({
    requestId: 'test-request-id',
    functionName: 'test-function',
  });

  const mockBooking = {
    bookingId: 'booking-123',
    userId: 'test-user-123',
    type: 'flight',
    status: 'confirmed',
    details: {
      destination: 'Paris, France',
      startDate: '2024-06-01',
      endDate: '2024-06-08',
      travelers: 2,
      totalCost: 400,
    },
    providerInfo: {
      provider: 'internal',
      confirmationCode: 'ABC12345',
    },
    createdAt: '2024-01-15T10:00:00.000Z',
    updatedAt: '2024-01-16T12:00:00.000Z',
  };

  describe('Successful Retrieval', () => {
    test('should retrieve booking successfully', async () => {
      docClient.send.mockResolvedValueOnce({ Item: mockBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.bookingId).toBe('booking-123');
      expect(body.data.userId).toBe('test-user-123');
      expect(body.data.status).toBe('confirmed');
      expect(body.data.type).toBe('flight');
      expect(body.data.details).toEqual(mockBooking.details);
      expect(body.data.providerInfo).toEqual(mockBooking.providerInfo);
    });

    test('should retrieve pending booking', async () => {
      const pendingBooking = { ...mockBooking, status: 'pending' };
      docClient.send.mockResolvedValueOnce({ Item: pendingBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('pending');
    });

    test('should retrieve cancelled booking', async () => {
      const cancelledBooking = { ...mockBooking, status: 'cancelled' };
      docClient.send.mockResolvedValueOnce({ Item: cancelledBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('cancelled');
    });

    test('should retrieve hotel booking', async () => {
      const hotelBooking = { ...mockBooking, type: 'hotel' };
      docClient.send.mockResolvedValueOnce({ Item: hotelBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('hotel');
    });

    test('should retrieve package booking', async () => {
      const packageBooking = { ...mockBooking, type: 'package' };
      docClient.send.mockResolvedValueOnce({ Item: packageBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('package');
    });
  });

  describe('Authorization Errors', () => {
    test('should reject request without authentication', async () => {
      const event = createEvent('booking-123', null);
      event.requestContext.authorizer = {};

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('should reject access to booking owned by different user', async () => {
      const otherUserBooking = { ...mockBooking, userId: 'other-user-456' };
      docClient.send.mockResolvedValueOnce({ Item: otherUserBooking });

      const event = createEvent('booking-123', 'test-user-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('Unauthorized');
    });
  });

  describe('Validation Errors', () => {
    test('should reject request without booking ID', async () => {
      const event = createEvent(null);
      delete event.pathParameters.id;

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_BOOKING_ID');
    });

    test('should reject request with missing path parameters', async () => {
      const event = createEvent(null);
      delete event.pathParameters;

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_BOOKING_ID');
    });

    test('should return 404 for non-existent booking', async () => {
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent('non-existent-booking');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('BOOKING_NOT_FOUND');
    });
  });

  describe('DynamoDB Errors', () => {
    test('should handle DynamoDB read failure', async () => {
      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('RETRIEVAL_FAILED');
    });

    test('should handle DynamoDB timeout', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.code = 'RequestTimeout';
      docClient.send.mockRejectedValueOnce(timeoutError);

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('RETRIEVAL_FAILED');
    });
  });

  describe('Edge Cases', () => {
    test('should handle booking with minimal details', async () => {
      const minimalBooking = {
        bookingId: 'booking-123',
        userId: 'test-user-123',
        type: 'flight',
        status: 'pending',
        details: {},
        providerInfo: {},
        createdAt: '2024-01-15T10:00:00.000Z',
        updatedAt: '2024-01-15T10:00:00.000Z',
      };
      docClient.send.mockResolvedValueOnce({ Item: minimalBooking });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.details).toEqual({});
    });

    test('should handle booking with status history', async () => {
      const bookingWithHistory = {
        ...mockBooking,
        statusHistory: [
          { from: 'pending', to: 'confirmed', timestamp: '2024-01-16T12:00:00.000Z' },
        ],
      };
      docClient.send.mockResolvedValueOnce({ Item: bookingWithHistory });

      const event = createEvent('booking-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should handle booking with special characters in ID', async () => {
      const specialIdBooking = { ...mockBooking, bookingId: 'booking-123-abc-xyz' };
      docClient.send.mockResolvedValueOnce({ Item: specialIdBooking });

      const event = createEvent('booking-123-abc-xyz');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.bookingId).toBe('booking-123-abc-xyz');
    });
  });
});
