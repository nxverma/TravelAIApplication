/**
 * Unit tests for Rail Booking Handler
 */

const { handler } = require('./rail-booking-handler');

// Mock dependencies
jest.mock('./rail-booking-integration');
jest.mock('/opt/nodejs/index', () => ({
  Logger: jest.fn().mockImplementation(() => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  })),
  parseBody: jest.fn((event) => JSON.parse(event.body)),
  getUserId: jest.fn((event) => event.requestContext?.authorizer?.claims?.sub),
  successResponse: jest.fn((data, statusCode = 200) => ({
    statusCode,
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json' },
  })),
  errorResponse: jest.fn((message, statusCode, code) => ({
    statusCode,
    body: JSON.stringify({ error: message, code }),
    headers: { 'Content-Type': 'application/json' },
  })),
}));

jest.mock('@aws-sdk/client-secrets-manager', () => ({
  SecretsManagerClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  GetSecretValueCommand: jest.fn(),
}));

const { RailBookingIntegration } = require('./rail-booking-integration');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

describe('Rail Booking Handler', () => {
  let mockRailIntegration;
  let mockSecretsManager;

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock Secrets Manager
    mockSecretsManager = {
      send: jest.fn().mockResolvedValue({
        SecretString: JSON.stringify({ apiKey: 'test-api-key' }),
      }),
    };
    SecretsManagerClient.mockImplementation(() => mockSecretsManager);

    // Mock Rail Integration
    mockRailIntegration = {
      searchTrains: jest.fn(),
      createBooking: jest.fn(),
      getBooking: jest.fn(),
      cancelBooking: jest.fn(),
    };
    RailBookingIntegration.mockImplementation(() => mockRailIntegration);

    // Reset getUserId to return a valid user ID by default
    const { getUserId } = require('/opt/nodejs/index');
    getUserId.mockImplementation((event) => event.requestContext?.authorizer?.claims?.sub || 'user-123');
  });

  describe('Authentication', () => {
    it('should return 401 if user is not authenticated', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify({}),
        requestContext: {},
      };

      const { getUserId } = require('/opt/nodejs/index');
      getUserId.mockReturnValue(null);

      const result = await handler(event, {});

      expect(result.statusCode).toBe(401);
    });
  });

  describe('Search Trains', () => {
    it('should search trains successfully', async () => {
      const searchParams = {
        origin: 'NYC',
        destination: 'BOS',
        departureDate: '2024-06-01',
        passengers: 2,
      };

      const mockResults = {
        searchId: 'search-123',
        trains: [
          {
            trainId: 'train-1',
            trainNumber: 'NE123',
            operator: 'Amtrak',
            price: { amount: 89.99, currency: 'USD' },
          },
        ],
      };

      mockRailIntegration.searchTrains.mockResolvedValue(mockResults);

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify(searchParams),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(mockRailIntegration.searchTrains).toHaveBeenCalledWith(searchParams);
      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.trains).toHaveLength(1);
      expect(body.searchId).toBe('search-123');
    });

    it('should handle search validation errors', async () => {
      const invalidParams = {
        origin: 'NYC',
        // Missing required fields
      };

      mockRailIntegration.searchTrains.mockRejectedValue(
        new Error('Missing required fields: destination, departureDate')
      );

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify(invalidParams),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
    });
  });

  describe('Create Booking', () => {
    it('should create booking successfully', async () => {
      const bookingData = {
        trainId: 'train-1',
        origin: 'NYC',
        destination: 'BOS',
        departureDate: '2024-06-01',
        passengers: 2,
        passengerDetails: [
          { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
          { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
        ],
        payment: { method: 'credit_card', amount: 179.98 },
      };

      const mockBooking = {
        bookingId: 'booking-123',
        confirmationCode: 'ABC12345',
        status: 'confirmed',
        provider: 'rail',
      };

      mockRailIntegration.createBooking.mockResolvedValue(mockBooking);

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail',
        body: JSON.stringify(bookingData),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(mockRailIntegration.createBooking).toHaveBeenCalledWith(bookingData);
      expect(result.statusCode).toBe(201);
      
      const body = JSON.parse(result.body);
      expect(body.bookingId).toBe('booking-123');
      expect(body.userId).toBe('user-123');
    });

    it('should handle booking validation errors', async () => {
      const invalidData = {
        trainId: 'train-1',
        // Missing required fields
      };

      mockRailIntegration.createBooking.mockRejectedValue(
        new Error('Missing required fields: origin, destination')
      );

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail',
        body: JSON.stringify(invalidData),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
    });
  });

  describe('Get Booking', () => {
    it('should get booking successfully', async () => {
      const mockBooking = {
        bookingId: 'booking-123',
        confirmationCode: 'ABC12345',
        status: 'confirmed',
      };

      mockRailIntegration.getBooking.mockResolvedValue(mockBooking);

      const event = {
        httpMethod: 'GET',
        path: '/bookings/rail/booking-123',
        pathParameters: { id: 'booking-123' },
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(mockRailIntegration.getBooking).toHaveBeenCalledWith('booking-123');
      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.bookingId).toBe('booking-123');
    });

    it('should return 400 if booking ID is missing', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/bookings/rail',
        pathParameters: {},
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
    });

    it('should handle not found errors', async () => {
      const error = new Error('Resource not found');
      error.code = 'NOT_FOUND';
      mockRailIntegration.getBooking.mockRejectedValue(error);

      const event = {
        httpMethod: 'GET',
        path: '/bookings/rail/booking-999',
        pathParameters: { id: 'booking-999' },
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(404);
    });
  });

  describe('Cancel Booking', () => {
    it('should cancel booking successfully', async () => {
      const mockResult = {
        success: true,
        bookingId: 'booking-123',
        status: 'cancelled',
        refundAmount: 179.98,
      };

      mockRailIntegration.cancelBooking.mockResolvedValue(mockResult);

      const event = {
        httpMethod: 'DELETE',
        path: '/bookings/rail/booking-123',
        pathParameters: { id: 'booking-123' },
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(mockRailIntegration.cancelBooking).toHaveBeenCalledWith('booking-123');
      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.status).toBe('cancelled');
    });

    it('should return 400 if booking ID is missing', async () => {
      const event = {
        httpMethod: 'DELETE',
        path: '/bookings/rail',
        pathParameters: {},
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(400);
    });
  });

  describe('Error Handling', () => {
    it('should handle rate limit errors', async () => {
      const error = new Error('Rate limit exceeded');
      error.code = 'RATE_LIMIT_EXCEEDED';
      mockRailIntegration.searchTrains.mockRejectedValue(error);

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        }),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(429);
    });

    it('should handle unauthorized errors', async () => {
      const error = new Error('Invalid API credentials');
      error.code = 'UNAUTHORIZED';
      mockRailIntegration.searchTrains.mockRejectedValue(error);

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        }),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(401);
    });

    it('should handle generic errors', async () => {
      mockRailIntegration.searchTrains.mockRejectedValue(new Error('Unexpected error'));

      const event = {
        httpMethod: 'POST',
        path: '/bookings/rail/search',
        body: JSON.stringify({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        }),
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(500);
    });
  });

  describe('Method Not Allowed', () => {
    it('should return 405 for unsupported methods', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/bookings/rail',
        requestContext: {
          authorizer: { claims: { sub: 'user-123' } },
        },
      };

      const result = await handler(event, {});

      expect(result.statusCode).toBe(405);
    });
  });
});
