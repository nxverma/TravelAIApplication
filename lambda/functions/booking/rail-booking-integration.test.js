/**
 * Unit tests for Rail Booking Integration
 */

const { RailBookingIntegration } = require('./rail-booking-integration');

// Mock the external API client
jest.mock('/opt/nodejs/index', () => ({
  RailApiClient: jest.fn().mockImplementation(() => ({
    searchTrains: jest.fn(),
    bookTrain: jest.fn(),
    getBooking: jest.fn(),
    cancelBooking: jest.fn(),
  })),
  Logger: jest.fn().mockImplementation(() => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  })),
}));

describe('RailBookingIntegration', () => {
  let integration;
  let mockClient;
  let mockLogger;

  beforeEach(() => {
    jest.clearAllMocks();
    
    const { RailApiClient, Logger } = require('/opt/nodejs/index');
    mockLogger = new Logger();
    
    integration = new RailBookingIntegration('test-api-key', {
      logger: mockLogger,
      maxRetries: 3,
      retryDelay: 100,
    });
    
    mockClient = integration.client;
  });

  describe('Constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new RailBookingIntegration()).toThrow('Rail API key is required');
    });

    it('should initialize with default options', () => {
      const instance = new RailBookingIntegration('test-key');
      expect(instance.maxRetries).toBe(3);
      expect(instance.retryDelay).toBe(1000);
    });

    it('should initialize with custom options', () => {
      const instance = new RailBookingIntegration('test-key', {
        maxRetries: 5,
        retryDelay: 2000,
      });
      expect(instance.maxRetries).toBe(5);
      expect(instance.retryDelay).toBe(2000);
    });
  });

  describe('searchTrains', () => {
    const validSearchParams = {
      origin: 'NYC',
      destination: 'BOS',
      departureDate: '2024-06-01',
      passengers: 2,
    };

    it('should search trains successfully', async () => {
      const mockResponse = {
        searchId: 'search-123',
        trains: [
          {
            id: 'train-1',
            number: 'NE123',
            operator: 'Amtrak',
            origin: { station: 'New York Penn', code: 'NYC', time: '2024-06-01T08:00:00Z' },
            destination: { station: 'Boston South', code: 'BOS', time: '2024-06-01T12:00:00Z' },
            duration: '4h 0m',
            price: { amount: 89.99, currency: 'USD' },
            availability: 50,
            class: 'standard',
          },
        ],
      };

      mockClient.searchTrains.mockResolvedValue(mockResponse);

      const result = await integration.searchTrains(validSearchParams);

      expect(mockClient.searchTrains).toHaveBeenCalledWith(validSearchParams);
      expect(result.trains).toHaveLength(1);
      expect(result.trains[0].trainId).toBe('train-1');
      expect(result.trains[0].operator).toBe('Amtrak');
      expect(mockLogger.info).toHaveBeenCalledWith('Searching trains', { searchParams: validSearchParams });
    });

    it('should throw error for missing required fields', async () => {
      const invalidParams = { origin: 'NYC', destination: 'BOS' };

      await expect(integration.searchTrains(invalidParams)).rejects.toThrow('Missing required fields');
    });

    it('should throw error for invalid date format', async () => {
      const invalidParams = { ...validSearchParams, departureDate: '01-06-2024' };

      await expect(integration.searchTrains(invalidParams)).rejects.toThrow('Departure date must be in YYYY-MM-DD format');
    });

    it('should throw error for invalid passenger count', async () => {
      const invalidParams = { ...validSearchParams, passengers: 0 };

      await expect(integration.searchTrains(invalidParams)).rejects.toThrow('Passengers must be between 1 and 9');
    });

    it('should throw error for invalid station code', async () => {
      const invalidParams = { ...validSearchParams, origin: 'NEWYORK' };

      await expect(integration.searchTrains(invalidParams)).rejects.toThrow('Origin must be a 3-letter station code');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('API Error');
      apiError.response = { status: 500, data: { message: 'Server error' } };
      mockClient.searchTrains.mockRejectedValue(apiError);

      await expect(integration.searchTrains(validSearchParams)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should map external results correctly', async () => {
      const mockResponse = {
        searchId: 'search-123',
        trains: [
          {
            trainId: 'train-1',
            trainNumber: 'NE123',
            operator: 'Amtrak',
            departureStation: 'New York Penn',
            departureCode: 'NYC',
            departureTime: '2024-06-01T08:00:00Z',
            arrivalStation: 'Boston South',
            arrivalCode: 'BOS',
            arrivalTime: '2024-06-01T12:00:00Z',
            price: 89.99,
            seatsAvailable: 50,
            serviceClass: 'standard',
          },
        ],
      };

      mockClient.searchTrains.mockResolvedValue(mockResponse);

      const result = await integration.searchTrains(validSearchParams);

      expect(result.trains[0].origin.station).toBe('New York Penn');
      expect(result.trains[0].destination.station).toBe('Boston South');
      expect(result.trains[0].price.amount).toBe(89.99);
    });
  });

  describe('createBooking', () => {
    const validBookingData = {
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

    it('should create booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'ABC12345',
        status: 'confirmed',
        trainId: 'train-1',
        trainNumber: 'NE123',
        operator: 'Amtrak',
        origin: 'NYC',
        destination: 'BOS',
        departureTime: '2024-06-01T08:00:00Z',
        passengers: validBookingData.passengerDetails,
        totalAmount: 179.98,
        currency: 'USD',
        createdAt: '2024-01-15T10:00:00Z',
      };

      mockClient.bookTrain.mockResolvedValue(mockResponse);

      const result = await integration.createBooking(validBookingData);

      expect(mockClient.bookTrain).toHaveBeenCalledWith(validBookingData);
      expect(result.bookingId).toBe('booking-123');
      expect(result.confirmationCode).toBe('ABC12345');
      expect(result.status).toBe('confirmed');
      expect(mockLogger.info).toHaveBeenCalledWith('Creating rail booking', { trainId: 'train-1' });
    });

    it('should throw error for missing required fields', async () => {
      const invalidData = { trainId: 'train-1', origin: 'NYC' };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Missing required fields');
    });

    it('should throw error for mismatched passenger details', async () => {
      const invalidData = {
        ...validBookingData,
        passengers: 3,
        passengerDetails: [{ firstName: 'John', lastName: 'Doe', email: 'john@example.com' }],
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Passenger details must match passenger count');
    });

    it('should throw error for incomplete passenger details', async () => {
      const invalidData = {
        ...validBookingData,
        passengerDetails: [
          { firstName: 'John', lastName: 'Doe' }, // Missing email
          { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
        ],
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Passenger 1 missing required fields');
    });

    it('should throw error for incomplete payment information', async () => {
      const invalidData = {
        ...validBookingData,
        payment: { method: 'credit_card' }, // Missing amount
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Payment information incomplete');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('Booking failed');
      apiError.response = { status: 400, data: { message: 'Invalid booking data' } };
      mockClient.bookTrain.mockRejectedValue(apiError);

      await expect(integration.createBooking(validBookingData)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });
  });

  describe('getBooking', () => {
    it('should fetch booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'ABC12345',
        status: 'confirmed',
        train: {
          id: 'train-1',
          number: 'NE123',
          operator: 'Amtrak',
          departureTime: '2024-06-01T08:00:00Z',
        },
        origin: 'NYC',
        destination: 'BOS',
        passengers: [],
        totalAmount: 179.98,
        currency: 'USD',
        createdAt: '2024-01-15T10:00:00Z',
      };

      mockClient.getBooking.mockResolvedValue(mockResponse);

      const result = await integration.getBooking('booking-123');

      expect(mockClient.getBooking).toHaveBeenCalledWith('booking-123');
      expect(result.bookingId).toBe('booking-123');
      expect(result.status).toBe('confirmed');
    });

    it('should throw error if booking ID is not provided', async () => {
      await expect(integration.getBooking()).rejects.toThrow('External booking ID is required');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('Not found');
      apiError.response = { status: 404 };
      mockClient.getBooking.mockRejectedValue(apiError);

      await expect(integration.getBooking('booking-123')).rejects.toThrow();
    });
  });

  describe('cancelBooking', () => {
    it('should cancel booking successfully', async () => {
      const mockResponse = {
        success: true,
        refundAmount: 179.98,
        refundStatus: 'pending',
      };

      mockClient.cancelBooking.mockResolvedValue(mockResponse);

      const result = await integration.cancelBooking('booking-123');

      expect(mockClient.cancelBooking).toHaveBeenCalledWith('booking-123');
      expect(result.success).toBe(true);
      expect(result.bookingId).toBe('booking-123');
      expect(result.status).toBe('cancelled');
      expect(result.refundAmount).toBe(179.98);
    });

    it('should throw error if booking ID is not provided', async () => {
      await expect(integration.cancelBooking()).rejects.toThrow('External booking ID is required');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('Cancellation failed');
      apiError.response = { status: 400 };
      mockClient.cancelBooking.mockRejectedValue(apiError);

      await expect(integration.cancelBooking('booking-123')).rejects.toThrow();
    });
  });

  describe('Retry Logic', () => {
    it('should retry on server errors', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 500 };

      mockClient.searchTrains
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce({ searchId: 'search-123', trains: [] });

      const result = await integration.searchTrains({
        origin: 'NYC',
        destination: 'BOS',
        departureDate: '2024-06-01',
        passengers: 1,
      });

      expect(mockClient.searchTrains).toHaveBeenCalledTimes(3);
      expect(result.searchId).toBe('search-123');
    });

    it('should not retry on client errors', async () => {
      const clientError = new Error('Bad request');
      clientError.response = { status: 400 };

      mockClient.searchTrains.mockRejectedValue(clientError);

      await expect(integration.searchTrains({
        origin: 'NYC',
        destination: 'BOS',
        departureDate: '2024-06-01',
        passengers: 1,
      })).rejects.toThrow();

      expect(mockClient.searchTrains).toHaveBeenCalledTimes(1);
    });

    it('should fail after max retries', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 503 };

      mockClient.searchTrains.mockRejectedValue(serverError);

      await expect(integration.searchTrains({
        origin: 'NYC',
        destination: 'BOS',
        departureDate: '2024-06-01',
        passengers: 1,
      })).rejects.toThrow();

      expect(mockClient.searchTrains).toHaveBeenCalledTimes(3);
    });
  });

  describe('Error Handling', () => {
    it('should handle unauthorized errors', async () => {
      const error = new Error('Unauthorized');
      error.response = { status: 401 };
      mockClient.searchTrains.mockRejectedValue(error);

      try {
        await integration.searchTrains({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('UNAUTHORIZED');
        expect(err.message).toBe('Invalid API credentials');
      }
    });

    it('should handle rate limit errors', async () => {
      const error = new Error('Rate limit exceeded');
      error.response = { status: 429 };
      mockClient.searchTrains.mockRejectedValue(error);

      try {
        await integration.searchTrains({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('RATE_LIMIT_EXCEEDED');
      }
    });

    it('should handle timeout errors', async () => {
      const error = new Error('Timeout');
      error.code = 'ETIMEDOUT';
      mockClient.searchTrains.mockRejectedValue(error);

      try {
        await integration.searchTrains({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('TIMEOUT');
        expect(err.message).toBe('Request timeout');
      }
    });

    it('should handle connection errors', async () => {
      const error = new Error('Connection refused');
      error.code = 'ECONNREFUSED';
      mockClient.searchTrains.mockRejectedValue(error);

      try {
        await integration.searchTrains({
          origin: 'NYC',
          destination: 'BOS',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('CONNECTION_ERROR');
        expect(err.message).toBe('Unable to connect to rail API');
      }
    });
  });

  describe('Status Mapping', () => {
    it('should map booking statuses correctly', () => {
      expect(integration.mapBookingStatus('confirmed')).toBe('confirmed');
      expect(integration.mapBookingStatus('CONFIRMED')).toBe('confirmed');
      expect(integration.mapBookingStatus('pending')).toBe('pending');
      expect(integration.mapBookingStatus('cancelled')).toBe('cancelled');
      expect(integration.mapBookingStatus('unknown')).toBe('pending');
    });
  });

  describe('Duration Calculation', () => {
    it('should calculate duration correctly', () => {
      const train = {
        origin: { time: '2024-06-01T08:00:00Z' },
        destination: { time: '2024-06-01T12:30:00Z' },
      };

      const duration = integration.calculateDuration(train);
      expect(duration).toBe('4h 30m');
    });

    it('should handle invalid times', () => {
      const train = {
        origin: { time: 'invalid' },
        destination: { time: 'invalid' },
      };

      const duration = integration.calculateDuration(train);
      expect(duration).toBe('N/A');
    });
  });
});
