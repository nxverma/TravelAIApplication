/**
 * Unit tests for Update Booking Status Lambda Function
 */

const { handler, validateStatusTransition } = require('./update-booking-status');
const { docClient } = require('/opt/nodejs/index');

// Set environment variables
process.env.BOOKINGS_TABLE = 'test-bookings-table';
process.env.AWS_REGION = 'us-east-1';

describe('Update Booking Status Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    docClient.send = jest.fn();
    // Mock Date.prototype.toISOString for consistent timestamps
    const mockISOString = '2024-01-16T12:00:00.000Z';
    jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(mockISOString);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createEvent = (bookingId, body, userId = 'test-user-123') => ({
    pathParameters: { id: bookingId },
    body: JSON.stringify(body),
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
    status: 'pending',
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
    updatedAt: '2024-01-15T10:00:00.000Z',
  };

  describe('Successful Status Updates', () => {
    test('should update status from pending to confirmed', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...mockBooking,
          status: 'confirmed',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.bookingId).toBe('booking-123');
      expect(body.data.status).toBe('confirmed');
      expect(body.data.previousStatus).toBe('pending');
      expect(body.data.message).toContain('pending to confirmed');
    });

    test('should update status from pending to cancelled', async () => {
      const requestBody = { status: 'cancelled', reason: 'User requested cancellation' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...mockBooking,
          status: 'cancelled',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('cancelled');
      expect(body.data.previousStatus).toBe('pending');
    });

    test('should update status from confirmed to cancelled', async () => {
      const confirmedBooking = { ...mockBooking, status: 'confirmed' };
      const requestBody = { status: 'cancelled', reason: 'Flight cancelled by airline' };

      docClient.send.mockResolvedValueOnce({ Item: confirmedBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...confirmedBooking,
          status: 'cancelled',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('cancelled');
      expect(body.data.previousStatus).toBe('confirmed');
    });

    test('should update status without reason', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...mockBooking,
          status: 'confirmed',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should return success when status is already set to target value', async () => {
      const confirmedBooking = { ...mockBooking, status: 'confirmed' };
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: confirmedBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.status).toBe('confirmed');
      expect(body.data.message).toContain('already set');
    });
  });

  describe('Invalid Status Transitions', () => {
    test('should reject transition from cancelled to confirmed', async () => {
      const cancelledBooking = { ...mockBooking, status: 'cancelled' };
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: cancelledBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRANSITION');
      expect(body.error.message).toContain('final state');
    });

    test('should reject transition from cancelled to pending', async () => {
      const cancelledBooking = { ...mockBooking, status: 'cancelled' };
      const requestBody = { status: 'pending' };

      docClient.send.mockResolvedValueOnce({ Item: cancelledBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRANSITION');
    });

    test('should reject transition from confirmed to pending', async () => {
      const confirmedBooking = { ...mockBooking, status: 'confirmed' };
      const requestBody = { status: 'pending' };

      docClient.send.mockResolvedValueOnce({ Item: confirmedBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRANSITION');
      expect(body.error.message).toContain('Invalid transition');
    });
  });

  describe('Authorization Errors', () => {
    test('should reject request without authentication', async () => {
      const requestBody = { status: 'confirmed' };
      const event = createEvent('booking-123', requestBody, null);
      event.requestContext.authorizer = {};

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('should reject update to booking owned by different user', async () => {
      const otherUserBooking = { ...mockBooking, userId: 'other-user-456' };
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: otherUserBooking });

      const event = createEvent('booking-123', requestBody, 'test-user-123');
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Validation Errors', () => {
    test('should reject request without booking ID', async () => {
      const requestBody = { status: 'confirmed' };
      const event = createEvent(null, requestBody);
      delete event.pathParameters.id;

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_BOOKING_ID');
    });

    test('should reject request without status', async () => {
      const requestBody = { reason: 'Some reason' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_STATUS');
    });

    test('should reject request with invalid status value', async () => {
      const requestBody = { status: 'invalid-status' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_STATUS');
      expect(body.error.message).toContain('pending, confirmed, cancelled');
    });

    test('should return 404 for non-existent booking', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({});

      const event = createEvent('non-existent-booking', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('BOOKING_NOT_FOUND');
    });

    test('should handle invalid JSON in request body', async () => {
      const event = createEvent('booking-123', {});
      event.body = 'invalid json';

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_JSON');
    });
  });

  describe('DynamoDB Errors', () => {
    test('should handle DynamoDB read failure', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('UPDATE_FAILED');
    });

    test('should handle DynamoDB update failure', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('UPDATE_FAILED');
    });

    test('should handle conditional check failure (optimistic locking)', async () => {
      const requestBody = { status: 'confirmed' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      const conditionalError = new Error('Conditional check failed');
      conditionalError.name = 'ConditionalCheckFailedException';
      docClient.send.mockRejectedValueOnce(conditionalError);

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(409);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toContain('changed');
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty reason field', async () => {
      const requestBody = { status: 'confirmed', reason: '' };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...mockBooking,
          status: 'confirmed',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should handle long reason text', async () => {
      const longReason = 'A'.repeat(1000);
      const requestBody = { status: 'cancelled', reason: longReason };

      docClient.send.mockResolvedValueOnce({ Item: mockBooking });
      docClient.send.mockResolvedValueOnce({
        Attributes: {
          ...mockBooking,
          status: 'cancelled',
          updatedAt: '2024-01-16T12:00:00.000Z',
        },
      });

      const event = createEvent('booking-123', requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });
  });

  describe('State Machine Validation', () => {
    test('validateStatusTransition should allow pending to confirmed', () => {
      const result = validateStatusTransition('pending', 'confirmed');
      expect(result.valid).toBe(true);
    });

    test('validateStatusTransition should allow pending to cancelled', () => {
      const result = validateStatusTransition('pending', 'cancelled');
      expect(result.valid).toBe(true);
    });

    test('validateStatusTransition should allow confirmed to cancelled', () => {
      const result = validateStatusTransition('confirmed', 'cancelled');
      expect(result.valid).toBe(true);
    });

    test('validateStatusTransition should reject confirmed to pending', () => {
      const result = validateStatusTransition('confirmed', 'pending');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('Invalid transition');
    });

    test('validateStatusTransition should reject cancelled to any status', () => {
      const result1 = validateStatusTransition('cancelled', 'pending');
      expect(result1.valid).toBe(false);
      expect(result1.message).toContain('final state');

      const result2 = validateStatusTransition('cancelled', 'confirmed');
      expect(result2.valid).toBe(false);
      expect(result2.message).toContain('final state');
    });

    test('validateStatusTransition should handle unknown current status', () => {
      const result = validateStatusTransition('unknown', 'confirmed');
      expect(result.valid).toBe(false);
      expect(result.message).toContain('Unknown current status');
    });
  });
});
