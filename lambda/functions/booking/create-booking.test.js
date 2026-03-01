/**
 * Unit tests for Booking Creation Lambda Function
 */

// Mock UUID generation for consistent testing
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-booking-id-123'),
}));

const { handler } = require('./create-booking');
const { docClient } = require('/opt/nodejs/index');

// Set environment variables
process.env.BOOKINGS_TABLE = 'test-bookings-table';
process.env.USERS_TABLE = 'test-users-table';
process.env.AWS_REGION = 'us-east-1';

describe('Booking Creation Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    docClient.send = jest.fn();
    // Mock Date.prototype.toISOString for consistent timestamps
    const mockISOString = '2024-01-15T10:00:00.000Z';
    jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(mockISOString);
    // Mock Math.random for consistent confirmation codes
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createEvent = (body, userId = 'test-user-123') => ({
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

  describe('Successful Booking Creation', () => {
    test('should create flight booking with valid data', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris, France',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
        details: {
          flightNumber: 'AA123',
          airline: 'American Airlines',
        },
      };

      // Mock user exists check
      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      // Mock booking creation
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.bookingId).toBe('test-booking-id-123');
      expect(body.data.status).toBe('pending');
      expect(body.data.type).toBe('flight');
      expect(body.data.destination).toBe('Paris, France');
      expect(body.data.totalCost).toBe(400); // 200 * 2 travelers
      expect(body.data.confirmationCode).toHaveLength(8);
    });

    test('should create hotel booking with duration-based pricing', async () => {
      const requestBody = {
        type: 'hotel',
        destination: 'Tokyo, Japan',
        startDate: '2024-07-01',
        endDate: '2024-07-05',
        travelers: 1,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('hotel');
      expect(body.data.totalCost).toBe(600); // 150 * 4 days * 1 traveler
    });

    test('should create package booking with multiple travelers', async () => {
      const requestBody = {
        type: 'package',
        destination: 'Bali, Indonesia',
        startDate: '2024-08-10',
        endDate: '2024-08-17',
        travelers: 4,
        details: {
          includesFlights: true,
          includesHotel: true,
          includesActivities: true,
        },
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.type).toBe('package');
      expect(body.data.travelers).toBe(4);
      expect(body.data.totalCost).toBe(14000); // 500 * 7 days * 4 travelers
    });

    test('should apply destination multiplier when provided', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Sydney, Australia',
        startDate: '2024-09-01',
        endDate: '2024-09-10',
        travelers: 1,
        details: {
          destinationMultiplier: 1.5,
        },
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.totalCost).toBe(300); // 200 * 1 * 1.5
    });

    test('should include additional costs when provided', async () => {
      const requestBody = {
        type: 'hotel',
        destination: 'New York, USA',
        startDate: '2024-10-01',
        endDate: '2024-10-03',
        travelers: 2,
        details: {
          additionalCosts: 100,
        },
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.data.totalCost).toBe(700); // (150 * 2 days * 2 travelers) + 100
    });
  });

  describe('Validation Errors', () => {
    test('should reject booking without authentication', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
      };

      const event = createEvent(requestBody, null);
      event.requestContext.authorizer = {};

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    test('should reject booking with missing required fields', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        // Missing startDate, endDate, travelers
      };

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });

    test('should reject booking with invalid type', async () => {
      const requestBody = {
        type: 'invalid-type',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TYPE');
    });

    test('should reject booking with invalid date format', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '01/06/2024',
        endDate: '08/06/2024',
        travelers: 2,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_DATES');
      expect(body.error.message).toContain('YYYY-MM-DD');
    });

    test('should reject booking with end date before start date', async () => {
      const requestBody = {
        type: 'hotel',
        destination: 'London',
        startDate: '2024-06-08',
        endDate: '2024-06-01',
        travelers: 1,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_DATES');
      expect(body.error.message).toContain('after start date');
    });

    test('should reject booking with duration exceeding 365 days', async () => {
      const requestBody = {
        type: 'package',
        destination: 'World Tour',
        startDate: '2024-06-01',
        endDate: '2025-07-01',
        travelers: 1,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_DATES');
      expect(body.error.message).toContain('365 days');
    });

    test('should reject booking with invalid travelers count (too low)', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 0,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRAVELERS');
    });

    test('should reject booking with invalid travelers count (too high)', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 25,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRAVELERS');
    });

    test('should reject booking with non-integer travelers count', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2.5,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRAVELERS');
    });

    test('should reject booking for non-existent user', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
      };

      // Mock user not found
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('DynamoDB Errors', () => {
    test('should handle DynamoDB write failure', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('BOOKING_FAILED');
    });

    test('should handle user verification failure', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
      };

      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('Edge Cases', () => {
    test('should handle booking with empty details object', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 1,
        details: {},
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should handle booking without details field', async () => {
      const requestBody = {
        type: 'flight',
        destination: 'Paris',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 1,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should handle same-day booking (start and end on same date)', async () => {
      const requestBody = {
        type: 'hotel',
        destination: 'Local City',
        startDate: '2024-06-01',
        endDate: '2024-06-01',
        travelers: 1,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    test('should handle maximum allowed travelers (20)', async () => {
      const requestBody = {
        type: 'package',
        destination: 'Group Tour',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 20,
      };

      docClient.send.mockResolvedValueOnce({ Item: { userId: 'test-user-123' } });
      docClient.send.mockResolvedValueOnce({});

      const event = createEvent(requestBody);
      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.travelers).toBe(20);
    });

    test('should handle invalid JSON in request body', async () => {
      const event = {
        body: 'invalid json',
        requestContext: {
          authorizer: {
            claims: {
              sub: 'test-user-123',
            },
          },
        },
      };

      const context = createContext();
      const response = await handler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_JSON');
    });
  });
});
