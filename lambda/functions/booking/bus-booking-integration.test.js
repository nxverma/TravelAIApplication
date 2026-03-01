/**
 * Unit tests for Bus Booking Integration
 */

const { BusBookingIntegration } = require('./bus-booking-integration');

// Mock the external API client
jest.mock('/opt/nodejs/index', () => ({
  BusApiClient: jest.fn().mockImplementation(() => ({
    searchBuses: jest.fn(),
    bookBus: jest.fn(),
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

describe('BusBookingIntegration', () => {
  let integration;
  let mockClient;
  let mockLogger;

  beforeEach(() => {
    jest.clearAllMocks();
    
    const { BusApiClient, Logger } = require('/opt/nodejs/index');
    mockLogger = new Logger();
    
    integration = new BusBookingIntegration('test-api-key', {
      logger: mockLogger,
      maxRetries: 3,
      retryDelay: 100,
    });
    
    mockClient = integration.client;
  });

  describe('Constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new BusBookingIntegration()).toThrow('Bus API key is required');
    });

    it('should initialize with default options', () => {
      const instance = new BusBookingIntegration('test-key');
      expect(instance.maxRetries).toBe(3);
      expect(instance.retryDelay).toBe(1000);
    });

    it('should initialize with custom options', () => {
      const instance = new BusBookingIntegration('test-key', {
        maxRetries: 5,
        retryDelay: 2000,
      });
      expect(instance.maxRetries).toBe(5);
      expect(instance.retryDelay).toBe(2000);
    });
  });

  describe('searchBuses', () => {
    const validSearchParams = {
      origin: 'New York',
      destination: 'Boston',
      departureDate: '2024-06-01',
      passengers: 2,
    };

    it('should search buses successfully', async () => {
      const mockResponse = {
        searchId: 'search-123',
        buses: [
          {
            id: 'bus-1',
            number: 'GH123',
            operator: 'Greyhound',
            origin: { station: 'Port Authority', city: 'New York', time: '2024-06-01T08:00:00Z' },
            destination: { station: 'South Station', city: 'Boston', time: '2024-06-01T12:30:00Z' },
            duration: '4h 30m',
            price: { amount: 45.99, currency: 'USD' },
            availability: 30,
            amenities: ['WiFi', 'Power Outlets'],
            class: 'standard',
          },
        ],
      };

      mockClient.searchBuses.mockResolvedValue(mockResponse);

      const result = await integration.searchBuses(validSearchParams);

      expect(mockClient.searchBuses).toHaveBeenCalledWith(validSearchParams);
      expect(result.buses).toHaveLength(1);
      expect(result.buses[0].busId).toBe('bus-1');
      expect(result.buses[0].operator).toBe('Greyhound');
      expect(mockLogger.info).toHaveBeenCalledWith('Searching buses', { searchParams: validSearchParams });
    });

    it('should throw error for missing required fields', async () => {
      const invalidParams = { origin: 'New York', destination: 'Boston' };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Missing required fields');
    });

    it('should throw error for invalid date format', async () => {
      const invalidParams = { ...validSearchParams, departureDate: '01-06-2024' };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Departure date must be in YYYY-MM-DD format');
    });

    it('should throw error for invalid passenger count', async () => {
      const invalidParams = { ...validSearchParams, passengers: 0 };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Passengers must be between 1 and 50');
    });

    it('should throw error for empty origin', async () => {
      const invalidParams = { ...validSearchParams, origin: '   ' };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Missing required fields: origin');
    });

    it('should throw error for empty destination', async () => {
      const invalidParams = { ...validSearchParams, destination: '' };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Missing required fields: destination');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('API Error');
      apiError.response = { status: 500, data: { message: 'Server error' } };
      mockClient.searchBuses.mockRejectedValue(apiError);

      await expect(integration.searchBuses(validSearchParams)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should map external results correctly', async () => {
      const mockResponse = {
        searchId: 'search-123',
        buses: [
          {
            busId: 'bus-1',
            busNumber: 'GH123',
            operator: 'Greyhound',
            departureStation: 'Port Authority',
            departureCity: 'New York',
            departureTime: '2024-06-01T08:00:00Z',
            arrivalStation: 'South Station',
            arrivalCity: 'Boston',
            arrivalTime: '2024-06-01T12:30:00Z',
            price: 45.99,
            seatsAvailable: 30,
            amenities: ['WiFi'],
            serviceClass: 'standard',
          },
        ],
      };

      mockClient.searchBuses.mockResolvedValue(mockResponse);

      const result = await integration.searchBuses(validSearchParams);

      expect(result.buses[0].origin.station).toBe('Port Authority');
      expect(result.buses[0].destination.station).toBe('South Station');
      expect(result.buses[0].price.amount).toBe(45.99);
      expect(result.buses[0].amenities).toEqual(['WiFi']);
    });

    it('should handle empty results', async () => {
      const mockResponse = {
        searchId: 'search-123',
        buses: [],
      };

      mockClient.searchBuses.mockResolvedValue(mockResponse);

      const result = await integration.searchBuses(validSearchParams);

      expect(result.buses).toHaveLength(0);
      expect(result.searchId).toBe('search-123');
    });
  });

  describe('createBooking', () => {
    const validBookingData = {
      busId: 'bus-1',
      origin: 'New York',
      destination: 'Boston',
      departureDate: '2024-06-01',
      passengers: 2,
      passengerDetails: [
        { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
        { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
      ],
      payment: { method: 'credit_card', amount: 91.98 },
    };

    it('should create booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'BUS12345',
        status: 'confirmed',
        busId: 'bus-1',
        busNumber: 'GH123',
        operator: 'Greyhound',
        origin: 'New York',
        destination: 'Boston',
        departureTime: '2024-06-01T08:00:00Z',
        passengers: validBookingData.passengerDetails,
        totalAmount: 91.98,
        currency: 'USD',
        createdAt: '2024-01-15T10:00:00Z',
      };

      mockClient.bookBus.mockResolvedValue(mockResponse);

      const result = await integration.createBooking(validBookingData);

      expect(mockClient.bookBus).toHaveBeenCalledWith(validBookingData);
      expect(result.bookingId).toBe('booking-123');
      expect(result.confirmationCode).toBe('BUS12345');
      expect(result.status).toBe('confirmed');
      expect(mockLogger.info).toHaveBeenCalledWith('Creating bus booking', { busId: 'bus-1' });
    });

    it('should throw error for missing required fields', async () => {
      const invalidData = { busId: 'bus-1', origin: 'New York' };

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
      mockClient.bookBus.mockRejectedValue(apiError);

      await expect(integration.createBooking(validBookingData)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });
  });

  describe('getBooking', () => {
    it('should fetch booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'BUS12345',
        status: 'confirmed',
        bus: {
          id: 'bus-1',
          number: 'GH123',
          operator: 'Greyhound',
          departureTime: '2024-06-01T08:00:00Z',
        },
        origin: 'New York',
        destination: 'Boston',
        passengers: [],
        totalAmount: 91.98,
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
        refundAmount: 91.98,
        refundStatus: 'pending',
      };

      mockClient.cancelBooking.mockResolvedValue(mockResponse);

      const result = await integration.cancelBooking('booking-123');

      expect(mockClient.cancelBooking).toHaveBeenCalledWith('booking-123');
      expect(result.success).toBe(true);
      expect(result.bookingId).toBe('booking-123');
      expect(result.status).toBe('cancelled');
      expect(result.refundAmount).toBe(91.98);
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

      mockClient.searchBuses
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce({ searchId: 'search-123', buses: [] });

      const result = await integration.searchBuses({
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        passengers: 1,
      });

      expect(mockClient.searchBuses).toHaveBeenCalledTimes(3);
      expect(result.searchId).toBe('search-123');
    });

    it('should not retry on client errors', async () => {
      const clientError = new Error('Bad request');
      clientError.response = { status: 400 };

      mockClient.searchBuses.mockRejectedValue(clientError);

      await expect(integration.searchBuses({
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        passengers: 1,
      })).rejects.toThrow();

      expect(mockClient.searchBuses).toHaveBeenCalledTimes(1);
    });

    it('should fail after max retries', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 503 };

      mockClient.searchBuses.mockRejectedValue(serverError);

      await expect(integration.searchBuses({
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        passengers: 1,
      })).rejects.toThrow();

      expect(mockClient.searchBuses).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 500 };

      const sleepSpy = jest.spyOn(integration, 'sleep').mockResolvedValue();

      mockClient.searchBuses
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce({ searchId: 'search-123', buses: [] });

      await integration.searchBuses({
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        passengers: 1,
      });

      expect(sleepSpy).toHaveBeenCalledWith(100); // First retry: 100ms
      expect(sleepSpy).toHaveBeenCalledWith(200); // Second retry: 200ms

      sleepSpy.mockRestore();
    });
  });

  describe('Error Handling', () => {
    it('should handle unauthorized errors', async () => {
      const error = new Error('Unauthorized');
      error.response = { status: 401 };
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('UNAUTHORIZED');
        expect(err.message).toBe('Invalid API credentials');
      }
    });

    it('should handle forbidden errors', async () => {
      const error = new Error('Forbidden');
      error.response = { status: 403 };
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('FORBIDDEN');
        expect(err.message).toBe('Access denied to bus API');
      }
    });

    it('should handle not found errors', async () => {
      const error = new Error('Not found');
      error.response = { status: 404 };
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('NOT_FOUND');
        expect(err.message).toBe('Resource not found');
      }
    });

    it('should handle rate limit errors', async () => {
      const error = new Error('Rate limit exceeded');
      error.response = { status: 429 };
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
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
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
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
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('CONNECTION_ERROR');
        expect(err.message).toBe('Unable to connect to bus API');
      }
    });

    it('should handle server errors', async () => {
      const error = new Error('Server error');
      error.response = { status: 502 };
      mockClient.searchBuses.mockRejectedValue(error);

      try {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      } catch (err) {
        expect(err.code).toBe('SERVER_ERROR');
        expect(err.message).toBe('Bus API server error');
      }
    });
  });

  describe('Status Mapping', () => {
    it('should map booking statuses correctly', () => {
      expect(integration.mapBookingStatus('confirmed')).toBe('confirmed');
      expect(integration.mapBookingStatus('CONFIRMED')).toBe('confirmed');
      expect(integration.mapBookingStatus('pending')).toBe('pending');
      expect(integration.mapBookingStatus('cancelled')).toBe('cancelled');
      expect(integration.mapBookingStatus('completed')).toBe('completed');
      expect(integration.mapBookingStatus('failed')).toBe('failed');
      expect(integration.mapBookingStatus('unknown')).toBe('pending');
    });
  });

  describe('Duration Calculation', () => {
    it('should calculate duration correctly', () => {
      const bus = {
        origin: { time: '2024-06-01T08:00:00Z' },
        destination: { time: '2024-06-01T12:30:00Z' },
      };

      const duration = integration.calculateDuration(bus);
      expect(duration).toBe('4h 30m');
    });

    it('should handle different time formats', () => {
      const bus = {
        departureTime: '2024-06-01T08:00:00Z',
        arrivalTime: '2024-06-01T14:15:00Z',
      };

      const duration = integration.calculateDuration(bus);
      expect(duration).toBe('6h 15m');
    });

    it('should handle invalid times', () => {
      const bus = {
        origin: { time: 'invalid' },
        destination: { time: 'invalid' },
      };

      const duration = integration.calculateDuration(bus);
      expect(duration).toBe('N/A');
    });

    it('should handle missing times', () => {
      const bus = {};

      const duration = integration.calculateDuration(bus);
      expect(duration).toBe('N/A');
    });
  });

  describe('Rate Limiting', () => {
    it('should track requests within rate limit window', async () => {
      const mockResponse = { searchId: 'search-123', buses: [] };
      mockClient.searchBuses.mockResolvedValue(mockResponse);

      // Make multiple requests
      for (let i = 0; i < 5; i++) {
        await integration.searchBuses({
          origin: 'New York',
          destination: 'Boston',
          departureDate: '2024-06-01',
          passengers: 1,
        });
      }

      expect(mockClient.searchBuses).toHaveBeenCalledTimes(5);
    });
  });

  describe('Validation', () => {
    it('should validate return date format', async () => {
      const invalidParams = {
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        returnDate: 'invalid-date',
        passengers: 1,
      };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Return date must be in YYYY-MM-DD format');
    });

    it('should accept valid return date', async () => {
      const validParams = {
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        returnDate: '2024-06-05',
        passengers: 1,
      };

      const mockResponse = { searchId: 'search-123', buses: [] };
      mockClient.searchBuses.mockResolvedValue(mockResponse);

      const result = await integration.searchBuses(validParams);
      expect(result.searchId).toBe('search-123');
    });

    it('should validate passenger count upper limit', async () => {
      const invalidParams = {
        origin: 'New York',
        destination: 'Boston',
        departureDate: '2024-06-01',
        passengers: 51,
      };

      await expect(integration.searchBuses(invalidParams)).rejects.toThrow('Passengers must be between 1 and 50');
    });
  });
});
