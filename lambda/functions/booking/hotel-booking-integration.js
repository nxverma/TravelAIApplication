/**
 * Hotel Booking Integration Module
 * 
 * Provides integration with external hotel booking APIs (Booking.com, Expedia)
 * Handles API authentication, rate limiting, error handling, and retry logic
 */

const { HotelApiClient } = require('/opt/nodejs/index');
const { Logger } = require('/opt/nodejs/index');

// Rate limiting configuration
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100;
const requestCounts = new Map();

/**
 * Hotel Booking Integration Class
 */
class HotelBookingIntegration {
  constructor(apiKey, options = {}) {
    if (!apiKey) {
      throw new Error('Hotel API key is required');
    }

    this.client = new HotelApiClient(apiKey);
    this.logger = options.logger || console;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  /**
   * Search for available hotels
   * @param {Object} searchParams - Search parameters
   * @param {string} searchParams.destination - Destination city or location
   * @param {string} searchParams.checkInDate - Check-in date (YYYY-MM-DD)
   * @param {string} searchParams.checkOutDate - Check-out date (YYYY-MM-DD)
   * @param {number} searchParams.guests - Number of guests
   * @param {number} [searchParams.rooms] - Number of rooms (default: 1)
   * @returns {Promise<Object>} Search results
   */
  async searchHotels(searchParams) {
    this.logger.info('Searching hotels', { searchParams });

    // Validate search parameters
    this.validateSearchParams(searchParams);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute search with retry logic
      const results = await this.executeWithRetry(
        () => this.client.searchHotels(searchParams)
      );

      // Map external API response to internal format
      const mappedResults = this.mapSearchResults(results);

      this.logger.info('Hotel search completed', { 
        resultCount: mappedResults.hotels?.length || 0 
      });

      return mappedResults;

    } catch (error) {
      this.logger.error('Hotel search failed', { 
        error: error.message,
        searchParams 
      });
      throw this.handleApiError(error, 'SEARCH_FAILED');
    }
  }

  /**
   * Create a hotel booking
   * @param {Object} bookingData - Booking details
   * @param {string} bookingData.hotelId - Hotel identifier
   * @param {string} bookingData.roomType - Room type identifier
   * @param {string} bookingData.checkInDate - Check-in date
   * @param {string} bookingData.checkOutDate - Check-out date
   * @param {number} bookingData.guests - Number of guests
   * @param {number} bookingData.rooms - Number of rooms
   * @param {Array} bookingData.guestDetails - Guest information
   * @param {Object} bookingData.payment - Payment information
   * @param {Object} [bookingData.specialRequests] - Special requests (smoking, bed type, etc.)
   * @returns {Promise<Object>} Booking confirmation
   */
  async createBooking(bookingData) {
    this.logger.info('Creating hotel booking', { 
      hotelId: bookingData.hotelId 
    });

    // Validate booking data
    this.validateBookingData(bookingData);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute booking with retry logic
      const result = await this.executeWithRetry(
        () => this.client.bookHotel(bookingData)
      );

      // Map external API response to internal format
      const mappedBooking = this.mapBookingResponse(result);

      this.logger.info('Hotel booking created', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Hotel booking failed', { 
        error: error.message,
        hotelId: bookingData.hotelId 
      });
      throw this.handleApiError(error, 'BOOKING_FAILED');
    }
  }

  /**
   * Get booking details
   * @param {string} externalBookingId - External booking ID
   * @returns {Promise<Object>} Booking details
   */
  async getBooking(externalBookingId) {
    this.logger.info('Fetching hotel booking', { externalBookingId });

    if (!externalBookingId) {
      throw new Error('External booking ID is required');
    }

    // Check rate limit
    await this.checkRateLimit();

    try {
      const result = await this.executeWithRetry(
        () => this.client.getBooking(externalBookingId)
      );

      const mappedBooking = this.mapBookingResponse(result);

      this.logger.info('Hotel booking fetched', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Failed to fetch hotel booking', { 
        error: error.message,
        externalBookingId 
      });
      throw this.handleApiError(error, 'FETCH_FAILED');
    }
  }

  /**
   * Cancel a hotel booking
   * @param {string} externalBookingId - External booking ID
   * @returns {Promise<Object>} Cancellation confirmation
   */
  async cancelBooking(externalBookingId) {
    this.logger.info('Cancelling hotel booking', { externalBookingId });

    if (!externalBookingId) {
      throw new Error('External booking ID is required');
    }

    // Check rate limit
    await this.checkRateLimit();

    try {
      const result = await this.executeWithRetry(
        () => this.client.cancelBooking(externalBookingId)
      );

      this.logger.info('Hotel booking cancelled', { externalBookingId });

      return {
        success: true,
        bookingId: externalBookingId,
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        refundAmount: result.refundAmount || 0,
        refundStatus: result.refundStatus || 'pending',
        cancellationPolicy: result.cancellationPolicy || 'standard',
      };

    } catch (error) {
      this.logger.error('Failed to cancel hotel booking', { 
        error: error.message,
        externalBookingId 
      });
      throw this.handleApiError(error, 'CANCELLATION_FAILED');
    }
  }

  /**
   * Validate search parameters
   */
  validateSearchParams(params) {
    // Validate guests first (before checking if it's missing)
    if (params.guests !== undefined && (!Number.isInteger(params.guests) || params.guests < 1 || params.guests > 20)) {
      throw new Error('Guests must be between 1 and 20');
    }

    // Validate rooms if provided
    if (params.rooms !== undefined && (!Number.isInteger(params.rooms) || params.rooms < 1 || params.rooms > 10)) {
      throw new Error('Rooms must be between 1 and 10');
    }

    const required = ['destination', 'checkInDate', 'checkOutDate', 'guests'];
    const missing = required.filter(field => !params[field] || (typeof params[field] === 'string' && params[field].trim().length === 0));

    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(params.checkInDate)) {
      throw new Error('Check-in date must be in YYYY-MM-DD format');
    }

    if (!dateRegex.test(params.checkOutDate)) {
      throw new Error('Check-out date must be in YYYY-MM-DD format');
    }

    // Validate check-out is after check-in
    const checkIn = new Date(params.checkInDate);
    const checkOut = new Date(params.checkOutDate);
    
    if (checkOut <= checkIn) {
      throw new Error('Check-out date must be after check-in date');
    }
  }

  /**
   * Validate booking data
   */
  validateBookingData(data) {
    const required = ['hotelId', 'roomType', 'checkInDate', 'checkOutDate', 'guests', 'rooms', 'guestDetails', 'payment'];
    const missing = required.filter(field => !data[field]);

    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }

    // Validate guest details
    if (!Array.isArray(data.guestDetails) || data.guestDetails.length === 0) {
      throw new Error('Guest details must be a non-empty array');
    }

    // Validate primary guest has required fields
    const primaryGuest = data.guestDetails[0];
    if (!primaryGuest.firstName || !primaryGuest.lastName || !primaryGuest.email || !primaryGuest.phone) {
      throw new Error('Primary guest missing required fields (firstName, lastName, email, phone)');
    }

    // Validate payment information
    if (!data.payment.method || !data.payment.amount) {
      throw new Error('Payment information incomplete');
    }

    // Validate dates
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(data.checkInDate) || !dateRegex.test(data.checkOutDate)) {
      throw new Error('Invalid date format');
    }
  }

  /**
   * Map external search results to internal format
   */
  mapSearchResults(externalResults) {
    if (!externalResults || !externalResults.hotels) {
      return { hotels: [], searchId: externalResults?.searchId };
    }

    return {
      searchId: externalResults.searchId,
      hotels: externalResults.hotels.map(hotel => ({
        hotelId: hotel.id || hotel.hotelId,
        name: hotel.name || 'Unknown Hotel',
        address: {
          street: hotel.address?.street || hotel.street,
          city: hotel.address?.city || hotel.city,
          state: hotel.address?.state || hotel.state,
          country: hotel.address?.country || hotel.country,
          postalCode: hotel.address?.postalCode || hotel.postalCode,
        },
        rating: hotel.rating || hotel.starRating || 0,
        reviewScore: hotel.reviewScore || hotel.guestRating || 0,
        reviewCount: hotel.reviewCount || hotel.numberOfReviews || 0,
        amenities: hotel.amenities || hotel.facilities || [],
        images: hotel.images || hotel.photos || [],
        rooms: this.mapRoomTypes(hotel.rooms || hotel.roomTypes || []),
        location: {
          latitude: hotel.location?.latitude || hotel.latitude,
          longitude: hotel.location?.longitude || hotel.longitude,
        },
        distanceFromCenter: hotel.distanceFromCenter || hotel.distance,
      })),
    };
  }

  /**
   * Map room types from external format
   */
  mapRoomTypes(externalRooms) {
    return externalRooms.map(room => ({
      roomTypeId: room.id || room.roomTypeId,
      name: room.name || room.roomName || 'Standard Room',
      description: room.description || '',
      maxGuests: room.maxGuests || room.capacity || 2,
      bedType: room.bedType || room.beds || 'Unknown',
      size: room.size || room.roomSize,
      price: {
        amount: room.price?.amount || room.price || room.rate,
        currency: room.price?.currency || room.currency || 'USD',
        perNight: room.price?.perNight !== false,
      },
      availability: room.availability || room.roomsAvailable || 0,
      amenities: room.amenities || room.features || [],
      cancellationPolicy: room.cancellationPolicy || 'standard',
    }));
  }

  /**
   * Map external booking response to internal format
   */
  mapBookingResponse(externalBooking) {
    return {
      bookingId: externalBooking.id || externalBooking.bookingId,
      externalBookingId: externalBooking.id || externalBooking.bookingId,
      confirmationCode: externalBooking.confirmationCode || externalBooking.reference,
      status: this.mapBookingStatus(externalBooking.status),
      provider: 'hotel',
      hotelDetails: {
        hotelId: externalBooking.hotel?.id || externalBooking.hotelId,
        name: externalBooking.hotel?.name || externalBooking.hotelName,
        address: externalBooking.hotel?.address || externalBooking.address,
        roomType: externalBooking.roomType || externalBooking.room?.type,
        checkInDate: externalBooking.checkInDate || externalBooking.checkIn,
        checkOutDate: externalBooking.checkOutDate || externalBooking.checkOut,
        checkInTime: externalBooking.checkInTime || '15:00',
        checkOutTime: externalBooking.checkOutTime || '11:00',
      },
      guests: externalBooking.guests || externalBooking.guestDetails || [],
      rooms: externalBooking.rooms || 1,
      totalAmount: externalBooking.totalAmount || externalBooking.price,
      currency: externalBooking.currency || 'USD',
      specialRequests: externalBooking.specialRequests || {},
      bookedAt: externalBooking.bookedAt || externalBooking.createdAt || new Date().toISOString(),
    };
  }

  /**
   * Map external booking status to internal status
   */
  mapBookingStatus(externalStatus) {
    const statusMap = {
      'confirmed': 'confirmed',
      'pending': 'pending',
      'cancelled': 'cancelled',
      'completed': 'completed',
      'checked-in': 'completed',
      'checked-out': 'completed',
      'failed': 'failed',
    };

    return statusMap[externalStatus?.toLowerCase()] || 'pending';
  }

  /**
   * Execute function with retry logic for transient failures
   */
  async executeWithRetry(fn, attempt = 1) {
    try {
      return await fn();
    } catch (error) {
      // Don't retry on client errors (4xx)
      if (error.response?.status >= 400 && error.response?.status < 500) {
        throw error;
      }

      // Retry on server errors (5xx) or network errors
      if (attempt < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1); // Exponential backoff
        this.logger.warn(`Retry attempt ${attempt} after ${delay}ms`, { 
          error: error.message 
        });
        
        await this.sleep(delay);
        return this.executeWithRetry(fn, attempt + 1);
      }

      throw error;
    }
  }

  /**
   * Check rate limit before making API call
   */
  async checkRateLimit() {
    const now = Date.now();
    const windowStart = now - RATE_LIMIT_WINDOW_MS;

    // Clean up old entries
    for (const [timestamp] of requestCounts) {
      if (timestamp < windowStart) {
        requestCounts.delete(timestamp);
      }
    }

    // Check if we've exceeded the rate limit
    if (requestCounts.size >= MAX_REQUESTS_PER_WINDOW) {
      const oldestRequest = Math.min(...requestCounts.keys());
      const waitTime = oldestRequest + RATE_LIMIT_WINDOW_MS - now;
      
      this.logger.warn('Rate limit reached, waiting', { waitTime });
      
      if (waitTime > 0) {
        await this.sleep(waitTime);
      }
    }

    // Record this request
    requestCounts.set(now, true);
  }

  /**
   * Handle API errors and convert to standardized format
   */
  handleApiError(error, defaultCode) {
    const apiError = new Error(error.message || 'Hotel API request failed');
    apiError.code = defaultCode;
    apiError.statusCode = error.response?.status || 500;
    apiError.details = error.response?.data || {};

    // Map specific error codes
    if (error.response?.status === 401) {
      apiError.code = 'UNAUTHORIZED';
      apiError.message = 'Invalid API credentials';
    } else if (error.response?.status === 403) {
      apiError.code = 'FORBIDDEN';
      apiError.message = 'Access denied to hotel API';
    } else if (error.response?.status === 404) {
      apiError.code = 'NOT_FOUND';
      apiError.message = 'Resource not found';
    } else if (error.response?.status === 429) {
      apiError.code = 'RATE_LIMIT_EXCEEDED';
      apiError.message = 'Rate limit exceeded';
    } else if (error.response?.status >= 500) {
      apiError.code = 'SERVER_ERROR';
      apiError.message = 'Hotel API server error';
    } else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      apiError.code = 'TIMEOUT';
      apiError.message = 'Request timeout';
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      apiError.code = 'CONNECTION_ERROR';
      apiError.message = 'Unable to connect to hotel API';
    }

    return apiError;
  }

  /**
   * Sleep utility for delays
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = { HotelBookingIntegration };
