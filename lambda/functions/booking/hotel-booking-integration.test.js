/**
 * Unit tests for Hotel Booking Integration
 */

const { HotelBookingIntegration } = require('./hotel-booking-integration');

// Mock the external API client
jest.mock('/opt/nodejs/index', () => ({
  HotelApiClient: jest.fn().mockImplementation(() => ({
    searchHotels: jest.fn(),
    bookHotel: jest.fn(),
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

describe('HotelBookingIntegration', () => {
  let integration;
  let mockClient;
  let mockLogger;

  beforeEach(() => {
    jest.clearAllMocks();
    
    const { HotelApiClient, Logger } = require('/opt/nodejs/index');
    mockLogger = new Logger();
    
    integration = new HotelBookingIntegration('test-api-key', {
      logger: mockLogger,
      maxRetries: 3,
      retryDelay: 100,
    });
    
    mockClient = integration.client;
  });

  describe('Constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new HotelBookingIntegration()).toThrow('Hotel API key is required');
    });

    it('should initialize with default options', () => {
      const instance = new HotelBookingIntegration('test-key');
      expect(instance.maxRetries).toBe(3);
      expect(instance.retryDelay).toBe(1000);
    });

    it('should initialize with custom options', () => {
      const instance = new HotelBookingIntegration('test-key', {
        maxRetries: 5,
        retryDelay: 2000,
      });
      expect(instance.maxRetries).toBe(5);
      expect(instance.retryDelay).toBe(2000);
    });
  });

  describe('searchHotels', () => {
    const validSearchParams = {
      destination: 'New York',
      checkInDate: '2024-06-01',
      checkOutDate: '2024-06-05',
      guests: 2,
      rooms: 1,
    };

    it('should search hotels successfully', async () => {
      const mockResponse = {
        searchId: 'search-123',
        hotels: [
          {
            id: 'hotel-1',
            name: 'Grand Hotel',
            address: {
              street: '123 Main St',
              city: 'New York',
              state: 'NY',
              country: 'USA',
              postalCode: '10001',
            },
            rating: 4.5,
            reviewScore: 8.5,
            reviewCount: 1200,
            amenities: ['WiFi', 'Pool', 'Gym'],
            images: ['image1.jpg', 'image2.jpg'],
            rooms: [
              {
                id: 'room-1',
                name: 'Deluxe Room',
                description: 'Spacious room with city view',
                maxGuests: 2,
                bedType: 'King',
                size: '35 sqm',
                price: { amount: 199.99, currency: 'USD', perNight: true },
                availability: 5,
                amenities: ['WiFi', 'TV'],
                cancellationPolicy: 'free',
              },
            ],
            location: { latitude: 40.7128, longitude: -74.0060 },
            distanceFromCenter: '0.5 km',
          },
        ],
      };

      mockClient.searchHotels.mockResolvedValue(mockResponse);

      const result = await integration.searchHotels(validSearchParams);

      expect(mockClient.searchHotels).toHaveBeenCalledWith(validSearchParams);
      expect(result.hotels).toHaveLength(1);
      expect(result.hotels[0].hotelId).toBe('hotel-1');
      expect(result.hotels[0].name).toBe('Grand Hotel');
      expect(result.hotels[0].rooms).toHaveLength(1);
      expect(mockLogger.info).toHaveBeenCalledWith('Searching hotels', { searchParams: validSearchParams });
    });

    it('should throw error for missing required fields', async () => {
      const invalidParams = { destination: 'New York', checkInDate: '2024-06-01' };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Missing required fields');
    });

    it('should throw error for invalid check-in date format', async () => {
      const invalidParams = { ...validSearchParams, checkInDate: '01-06-2024' };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Check-in date must be in YYYY-MM-DD format');
    });

    it('should throw error for invalid check-out date format', async () => {
      const invalidParams = { ...validSearchParams, checkOutDate: '05/06/2024' };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Check-out date must be in YYYY-MM-DD format');
    });

    it('should throw error when check-out is before check-in', async () => {
      const invalidParams = { 
        ...validSearchParams, 
        checkInDate: '2024-06-05',
        checkOutDate: '2024-06-01',
      };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Check-out date must be after check-in date');
    });

    it('should throw error when check-out equals check-in', async () => {
      const invalidParams = { 
        ...validSearchParams, 
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-01',
      };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Check-out date must be after check-in date');
    });

    it('should throw error for invalid guest count', async () => {
      const invalidParams = { ...validSearchParams, guests: 0 };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Guests must be between 1 and 20');
    });

    it('should throw error for too many guests', async () => {
      const invalidParams = { ...validSearchParams, guests: 21 };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Guests must be between 1 and 20');
    });

    it('should throw error for invalid room count', async () => {
      const invalidParams = { ...validSearchParams, rooms: 0 };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Rooms must be between 1 and 10');
    });

    it('should throw error for too many rooms', async () => {
      const invalidParams = { ...validSearchParams, rooms: 11 };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Rooms must be between 1 and 10');
    });

    it('should throw error for empty destination', async () => {
      const invalidParams = { ...validSearchParams, destination: '   ' };

      await expect(integration.searchHotels(invalidParams)).rejects.toThrow('Missing required fields: destination');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('API Error');
      apiError.response = { status: 500, data: { message: 'Server error' } };
      mockClient.searchHotels.mockRejectedValue(apiError);

      await expect(integration.searchHotels(validSearchParams)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should map external results correctly with alternative field names', async () => {
      const mockResponse = {
        searchId: 'search-123',
        hotels: [
          {
            hotelId: 'hotel-1',
            name: 'Grand Hotel',
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            country: 'USA',
            postalCode: '10001',
            starRating: 4,
            guestRating: 8.5,
            numberOfReviews: 1200,
            facilities: ['WiFi', 'Pool'],
            photos: ['photo1.jpg'],
            roomTypes: [
              {
                roomTypeId: 'room-1',
                roomName: 'Standard Room',
                capacity: 2,
                beds: 'Queen',
                roomSize: '30 sqm',
                rate: 149.99,
                currency: 'USD',
                roomsAvailable: 3,
                features: ['WiFi'],
              },
            ],
            latitude: 40.7128,
            longitude: -74.0060,
            distance: '1 km',
          },
        ],
      };

      mockClient.searchHotels.mockResolvedValue(mockResponse);

      const result = await integration.searchHotels(validSearchParams);

      expect(result.hotels[0].hotelId).toBe('hotel-1');
      expect(result.hotels[0].rating).toBe(4);
      expect(result.hotels[0].reviewScore).toBe(8.5);
      expect(result.hotels[0].amenities).toEqual(['WiFi', 'Pool']);
      expect(result.hotels[0].rooms[0].roomTypeId).toBe('room-1');
      expect(result.hotels[0].rooms[0].price.amount).toBe(149.99);
    });

    it('should handle empty results', async () => {
      const mockResponse = {
        searchId: 'search-123',
        hotels: [],
      };

      mockClient.searchHotels.mockResolvedValue(mockResponse);

      const result = await integration.searchHotels(validSearchParams);

      expect(result.hotels).toHaveLength(0);
      expect(result.searchId).toBe('search-123');
    });

    it('should handle missing optional fields', async () => {
      const mockResponse = {
        searchId: 'search-123',
        hotels: [
          {
            id: 'hotel-1',
            name: 'Basic Hotel',
          },
        ],
      };

      mockClient.searchHotels.mockResolvedValue(mockResponse);

      const result = await integration.searchHotels(validSearchParams);

      expect(result.hotels[0].hotelId).toBe('hotel-1');
      expect(result.hotels[0].rating).toBe(0);
      expect(result.hotels[0].amenities).toEqual([]);
      expect(result.hotels[0].rooms).toEqual([]);
    });
  });

  describe('createBooking', () => {
    const validBookingData = {
      hotelId: 'hotel-1',
      roomType: 'room-1',
      checkInDate: '2024-06-01',
      checkOutDate: '2024-06-05',
      guests: 2,
      rooms: 1,
      guestDetails: [
        { 
          firstName: 'John', 
          lastName: 'Doe', 
          email: 'john@example.com',
          phone: '+1234567890',
        },
      ],
      payment: { method: 'credit_card', amount: 799.96 },
      specialRequests: { smoking: false, bedType: 'King' },
    };

    it('should create booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'HTL12345',
        status: 'confirmed',
        hotelId: 'hotel-1',
        hotelName: 'Grand Hotel',
        address: '123 Main St, New York',
        roomType: 'Deluxe Room',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        checkInTime: '15:00',
        checkOutTime: '11:00',
        guests: validBookingData.guestDetails,
        rooms: 1,
        totalAmount: 799.96,
        currency: 'USD',
        specialRequests: validBookingData.specialRequests,
        createdAt: '2024-01-15T10:00:00Z',
      };

      mockClient.bookHotel.mockResolvedValue(mockResponse);

      const result = await integration.createBooking(validBookingData);

      expect(mockClient.bookHotel).toHaveBeenCalledWith(validBookingData);
      expect(result.bookingId).toBe('booking-123');
      expect(result.confirmationCode).toBe('HTL12345');
      expect(result.status).toBe('confirmed');
      expect(result.hotelDetails.checkInTime).toBe('15:00');
      expect(mockLogger.info).toHaveBeenCalledWith('Creating hotel booking', { hotelId: 'hotel-1' });
    });

    it('should throw error for missing required fields', async () => {
      const invalidData = { hotelId: 'hotel-1', roomType: 'room-1' };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Missing required fields');
    });

    it('should throw error for empty guest details', async () => {
      const invalidData = {
        ...validBookingData,
        guestDetails: [],
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Guest details must be a non-empty array');
    });

    it('should throw error for incomplete primary guest details', async () => {
      const invalidData = {
        ...validBookingData,
        guestDetails: [
          { firstName: 'John', lastName: 'Doe' }, // Missing email and phone
        ],
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Primary guest missing required fields');
    });

    it('should throw error for incomplete payment information', async () => {
      const invalidData = {
        ...validBookingData,
        payment: { method: 'credit_card' }, // Missing amount
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Payment information incomplete');
    });

    it('should throw error for invalid date format', async () => {
      const invalidData = {
        ...validBookingData,
        checkInDate: 'invalid-date',
      };

      await expect(integration.createBooking(invalidData)).rejects.toThrow('Invalid date format');
    });

    it('should handle API errors', async () => {
      const apiError = new Error('Booking failed');
      apiError.response = { status: 400, data: { message: 'Invalid booking data' } };
      mockClient.bookHotel.mockRejectedValue(apiError);

      await expect(integration.createBooking(validBookingData)).rejects.toThrow();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should map booking response with alternative field names', async () => {
      const mockResponse = {
        bookingId: 'booking-123',
        reference: 'REF123',
        status: 'pending',
        hotel: {
          id: 'hotel-1',
          name: 'Grand Hotel',
          address: '123 Main St',
        },
        room: { type: 'Deluxe' },
        checkIn: '2024-06-01',
        checkOut: '2024-06-05',
        guestDetails: validBookingData.guestDetails,
        price: 799.96,
      };

      mockClient.bookHotel.mockResolvedValue(mockResponse);

      const result = await integration.createBooking(validBookingData);

      expect(result.bookingId).toBe('booking-123');
      expect(result.confirmationCode).toBe('REF123');
      expect(result.hotelDetails.name).toBe('Grand Hotel');
      expect(result.hotelDetails.roomType).toBe('Deluxe');
    });
  });

  describe('getBooking', () => {
    it('should fetch booking successfully', async () => {
      const mockResponse = {
        id: 'booking-123',
        confirmationCode: 'HTL12345',
        status: 'confirmed',
        hotel: {
          id: 'hotel-1',
          name: 'Grand Hotel',
          address: '123 Main St',
        },
        roomType: 'Deluxe Room',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: [],
        rooms: 1,
        totalAmount: 799.96,
        currency: 'USD',
        createdAt: '2024-01-15T10:00:00Z',
      };

      mockClient.getBooking.mockResolvedValue(mockResponse);

      const result = await integration.getBooking('booking-123');

      expect(mockClient.getBooking).toHaveBeenCalledWith('booking-123');
      expect(result.bookingId).toBe('booking-123');
      expect(result.status).toBe('confirmed');
      expect(result.hotelDetails.name).toBe('Grand Hotel');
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
        refundAmount: 799.96,
        refundStatus: 'pending',
        cancellationPolicy: 'free',
      };

      mockClient.cancelBooking.mockResolvedValue(mockResponse);

      const result = await integration.cancelBooking('booking-123');

      expect(mockClient.cancelBooking).toHaveBeenCalledWith('booking-123');
      expect(result.success).toBe(true);
      expect(result.bookingId).toBe('booking-123');
      expect(result.status).toBe('cancelled');
      expect(result.refundAmount).toBe(799.96);
      expect(result.cancellationPolicy).toBe('free');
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

    it('should use default values when not provided', async () => {
      const mockResponse = { success: true };

      mockClient.cancelBooking.mockResolvedValue(mockResponse);

      const result = await integration.cancelBooking('booking-123');

      expect(result.refundAmount).toBe(0);
      expect(result.refundStatus).toBe('pending');
      expect(result.cancellationPolicy).toBe('standard');
    });
  });

  describe('Retry Logic', () => {
    it('should retry on server errors', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 500 };

      mockClient.searchHotels
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce({ searchId: 'search-123', hotels: [] });

      const result = await integration.searchHotels({
        destination: 'New York',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: 2,
      });

      expect(mockClient.searchHotels).toHaveBeenCalledTimes(3);
      expect(result.searchId).toBe('search-123');
    });

    it('should not retry on client errors', async () => {
      const clientError = new Error('Bad request');
      clientError.response = { status: 400 };

      mockClient.searchHotels.mockRejectedValue(clientError);

      await expect(integration.searchHotels({
        destination: 'New York',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: 2,
      })).rejects.toThrow();

      expect(mockClient.searchHotels).toHaveBeenCalledTimes(1);
    });

    it('should fail after max retries', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 503 };

      mockClient.searchHotels.mockRejectedValue(serverError);

      await expect(integration.searchHotels({
        destination: 'New York',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: 2,
      })).rejects.toThrow();

      expect(mockClient.searchHotels).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff', async () => {
      const serverError = new Error('Server error');
      serverError.response = { status: 500 };

      const sleepSpy = jest.spyOn(integration, 'sleep').mockResolvedValue();

      mockClient.searchHotels
        .mockRejectedValueOnce(serverError)
        .mockRejectedValueOnce(serverError)
        .mockResolvedValueOnce({ searchId: 'search-123', hotels: [] });

      await integration.searchHotels({
        destination: 'New York',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: 2,
      });

      expect(sleepSpy).toHaveBeenCalledWith(100); // First retry: 100ms
      expect(sleepSpy).toHaveBeenCalledWith(200); // Second retry: 200ms

      sleepSpy.mockRestore();
    });
  });

  describe('Error Handling', () => {
    const validParams = {
      destination: 'New York',
      checkInDate: '2024-06-01',
      checkOutDate: '2024-06-05',
      guests: 2,
    };

    it('should handle unauthorized errors', async () => {
      const error = new Error('Unauthorized');
      error.response = { status: 401 };
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('UNAUTHORIZED');
        expect(err.message).toBe('Invalid API credentials');
      }
    });

    it('should handle forbidden errors', async () => {
      const error = new Error('Forbidden');
      error.response = { status: 403 };
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('FORBIDDEN');
        expect(err.message).toBe('Access denied to hotel API');
      }
    });

    it('should handle not found errors', async () => {
      const error = new Error('Not found');
      error.response = { status: 404 };
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('NOT_FOUND');
        expect(err.message).toBe('Resource not found');
      }
    });

    it('should handle rate limit errors', async () => {
      const error = new Error('Rate limit exceeded');
      error.response = { status: 429 };
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('RATE_LIMIT_EXCEEDED');
      }
    });

    it('should handle timeout errors', async () => {
      const error = new Error('Timeout');
      error.code = 'ETIMEDOUT';
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('TIMEOUT');
        expect(err.message).toBe('Request timeout');
      }
    });

    it('should handle connection errors', async () => {
      const error = new Error('Connection refused');
      error.code = 'ECONNREFUSED';
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('CONNECTION_ERROR');
        expect(err.message).toBe('Unable to connect to hotel API');
      }
    });

    it('should handle server errors', async () => {
      const error = new Error('Server error');
      error.response = { status: 502 };
      mockClient.searchHotels.mockRejectedValue(error);

      try {
        await integration.searchHotels(validParams);
      } catch (err) {
        expect(err.code).toBe('SERVER_ERROR');
        expect(err.message).toBe('Hotel API server error');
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
      expect(integration.mapBookingStatus('checked-in')).toBe('completed');
      expect(integration.mapBookingStatus('checked-out')).toBe('completed');
      expect(integration.mapBookingStatus('failed')).toBe('failed');
      expect(integration.mapBookingStatus('unknown')).toBe('pending');
    });
  });

  describe('Room Type Mapping', () => {
    it('should map room types correctly', () => {
      const externalRooms = [
        {
          id: 'room-1',
          name: 'Deluxe Room',
          description: 'Spacious room',
          maxGuests: 2,
          bedType: 'King',
          size: '35 sqm',
          price: { amount: 199.99, currency: 'USD', perNight: true },
          availability: 5,
          amenities: ['WiFi', 'TV'],
          cancellationPolicy: 'free',
        },
      ];

      const result = integration.mapRoomTypes(externalRooms);

      expect(result).toHaveLength(1);
      expect(result[0].roomTypeId).toBe('room-1');
      expect(result[0].name).toBe('Deluxe Room');
      expect(result[0].price.amount).toBe(199.99);
    });

    it('should handle alternative field names', () => {
      const externalRooms = [
        {
          roomTypeId: 'room-1',
          roomName: 'Standard Room',
          capacity: 2,
          beds: 'Queen',
          roomSize: '30 sqm',
          rate: 149.99,
          currency: 'USD',
          roomsAvailable: 3,
          features: ['WiFi'],
        },
      ];

      const result = integration.mapRoomTypes(externalRooms);

      expect(result[0].roomTypeId).toBe('room-1');
      expect(result[0].name).toBe('Standard Room');
      expect(result[0].maxGuests).toBe(2);
      expect(result[0].price.amount).toBe(149.99);
      expect(result[0].amenities).toEqual(['WiFi']);
    });

    it('should handle missing optional fields', () => {
      const externalRooms = [
        {
          id: 'room-1',
        },
      ];

      const result = integration.mapRoomTypes(externalRooms);

      expect(result[0].roomTypeId).toBe('room-1');
      expect(result[0].name).toBe('Standard Room');
      expect(result[0].maxGuests).toBe(2);
      expect(result[0].amenities).toEqual([]);
    });
  });

  describe('Rate Limiting', () => {
    it('should track requests within rate limit window', async () => {
      const mockResponse = { searchId: 'search-123', hotels: [] };
      mockClient.searchHotels.mockResolvedValue(mockResponse);

      const validParams = {
        destination: 'New York',
        checkInDate: '2024-06-01',
        checkOutDate: '2024-06-05',
        guests: 2,
      };

      // Make multiple requests
      for (let i = 0; i < 5; i++) {
        await integration.searchHotels(validParams);
      }

      expect(mockClient.searchHotels).toHaveBeenCalledTimes(5);
    });
  });
});
