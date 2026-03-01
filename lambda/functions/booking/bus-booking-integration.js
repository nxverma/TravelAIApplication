/**
 * Bus Booking Integration Module
 * 
 * Provides integration with external bus booking APIs (Greyhound, FlixBus)
 * Handles API authentication, rate limiting, error handling, and retry logic
 */

const { BusApiClient } = require('/opt/nodejs/index');
const { Logger } = require('/opt/nodejs/index');

// Rate limiting configuration
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100;
const requestCounts = new Map();

/**
 * Bus Booking Integration Class
 */
class BusBookingIntegration {
  constructor(apiKey, options = {}) {
    if (!apiKey) {
      throw new Error('Bus API key is required');
    }

    this.client = new BusApiClient(apiKey);
    this.logger = options.logger || console;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  /**
   * Search for available buses
   * @param {Object} searchParams - Search parameters
   * @param {string} searchParams.origin - Origin city/station
   * @param {string} searchParams.destination - Destination city/station
   * @param {string} searchParams.departureDate - Departure date (YYYY-MM-DD)
   * @param {number} searchParams.passengers - Number of passengers
   * @param {string} [searchParams.returnDate] - Return date for round trip
   * @returns {Promise<Object>} Search results
   */
  async searchBuses(searchParams) {
    this.logger.info('Searching buses', { searchParams });

    // Validate search parameters
    this.validateSearchParams(searchParams);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute search with retry logic
      const results = await this.executeWithRetry(
        () => this.client.searchBuses(searchParams)
      );

      // Map external API response to internal format
      const mappedResults = this.mapSearchResults(results);

      this.logger.info('Bus search completed', { 
        resultCount: mappedResults.buses?.length || 0 
      });

      return mappedResults;

    } catch (error) {
      this.logger.error('Bus search failed', { 
        error: error.message,
        searchParams 
      });
      throw this.handleApiError(error, 'SEARCH_FAILED');
    }
  }

  /**
   * Create a bus booking
   * @param {Object} bookingData - Booking details
   * @param {string} bookingData.busId - Bus identifier
   * @param {string} bookingData.origin - Origin city/station
   * @param {string} bookingData.destination - Destination city/station
   * @param {string} bookingData.departureDate - Departure date
   * @param {number} bookingData.passengers - Number of passengers
   * @param {Array} bookingData.passengerDetails - Passenger information
   * @param {Object} bookingData.payment - Payment information
   * @returns {Promise<Object>} Booking confirmation
   */
  async createBooking(bookingData) {
    this.logger.info('Creating bus booking', { 
      busId: bookingData.busId 
    });

    // Validate booking data
    this.validateBookingData(bookingData);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute booking with retry logic
      const result = await this.executeWithRetry(
        () => this.client.bookBus(bookingData)
      );

      // Map external API response to internal format
      const mappedBooking = this.mapBookingResponse(result);

      this.logger.info('Bus booking created', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Bus booking failed', { 
        error: error.message,
        busId: bookingData.busId 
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
    this.logger.info('Fetching bus booking', { externalBookingId });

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

      this.logger.info('Bus booking fetched', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Failed to fetch bus booking', { 
        error: error.message,
        externalBookingId 
      });
      throw this.handleApiError(error, 'FETCH_FAILED');
    }
  }

  /**
   * Cancel a bus booking
   * @param {string} externalBookingId - External booking ID
   * @returns {Promise<Object>} Cancellation confirmation
   */
  async cancelBooking(externalBookingId) {
    this.logger.info('Cancelling bus booking', { externalBookingId });

    if (!externalBookingId) {
      throw new Error('External booking ID is required');
    }

    // Check rate limit
    await this.checkRateLimit();

    try {
      const result = await this.executeWithRetry(
        () => this.client.cancelBooking(externalBookingId)
      );

      this.logger.info('Bus booking cancelled', { externalBookingId });

      return {
        success: true,
        bookingId: externalBookingId,
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        refundAmount: result.refundAmount || 0,
        refundStatus: result.refundStatus || 'pending',
      };

    } catch (error) {
      this.logger.error('Failed to cancel bus booking', { 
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
    const required = ['origin', 'destination', 'departureDate'];
    const missing = required.filter(field => !params[field] || (typeof params[field] === 'string' && params[field].trim().length === 0));

    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }

    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(params.departureDate)) {
      throw new Error('Departure date must be in YYYY-MM-DD format');
    }

    if (params.returnDate && !dateRegex.test(params.returnDate)) {
      throw new Error('Return date must be in YYYY-MM-DD format');
    }

    // Validate passengers (check if provided and valid)
    if (params.passengers !== undefined && (!Number.isInteger(params.passengers) || params.passengers < 1 || params.passengers > 50)) {
      throw new Error('Passengers must be between 1 and 50');
    }
  }

  /**
   * Validate booking data
   */
  validateBookingData(data) {
    const required = ['busId', 'origin', 'destination', 'departureDate', 'passengers', 'passengerDetails', 'payment'];
    const missing = required.filter(field => !data[field]);

    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }

    // Validate passenger details match passenger count
    if (!Array.isArray(data.passengerDetails) || data.passengerDetails.length !== data.passengers) {
      throw new Error('Passenger details must match passenger count');
    }

    // Validate each passenger has required fields
    data.passengerDetails.forEach((passenger, index) => {
      if (!passenger.firstName || !passenger.lastName || !passenger.email) {
        throw new Error(`Passenger ${index + 1} missing required fields (firstName, lastName, email)`);
      }
    });

    // Validate payment information
    if (!data.payment.method || !data.payment.amount) {
      throw new Error('Payment information incomplete');
    }
  }

  /**
   * Map external search results to internal format
   */
  mapSearchResults(externalResults) {
    if (!externalResults || !externalResults.buses) {
      return { buses: [], searchId: externalResults?.searchId };
    }

    return {
      searchId: externalResults.searchId,
      buses: externalResults.buses.map(bus => ({
        busId: bus.id || bus.busId,
        busNumber: bus.number || bus.busNumber,
        operator: bus.operator || 'Unknown',
        origin: {
          station: bus.origin?.station || bus.departureStation,
          city: bus.origin?.city || bus.departureCity,
          time: bus.origin?.time || bus.departureTime,
        },
        destination: {
          station: bus.destination?.station || bus.arrivalStation,
          city: bus.destination?.city || bus.arrivalCity,
          time: bus.destination?.time || bus.arrivalTime,
        },
        duration: bus.duration || this.calculateDuration(bus),
        price: {
          amount: bus.price?.amount || bus.price,
          currency: bus.price?.currency || 'USD',
        },
        availability: bus.availability || bus.seatsAvailable || 0,
        amenities: bus.amenities || [],
        class: bus.class || bus.serviceClass || 'standard',
      })),
    };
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
      provider: 'bus',
      busDetails: {
        busId: externalBooking.bus?.id || externalBooking.busId,
        busNumber: externalBooking.bus?.number || externalBooking.busNumber,
        operator: externalBooking.bus?.operator || externalBooking.operator,
        origin: externalBooking.origin || externalBooking.departure,
        destination: externalBooking.destination || externalBooking.arrival,
        departureTime: externalBooking.departureTime || externalBooking.bus?.departureTime,
      },
      passengers: externalBooking.passengers || [],
      totalAmount: externalBooking.totalAmount || externalBooking.price,
      currency: externalBooking.currency || 'USD',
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
      'failed': 'failed',
    };

    return statusMap[externalStatus?.toLowerCase()] || 'pending';
  }

  /**
   * Calculate duration from departure and arrival times
   */
  calculateDuration(bus) {
    try {
      const departure = new Date(bus.origin?.time || bus.departureTime);
      const arrival = new Date(bus.destination?.time || bus.arrivalTime);
      
      // Check if dates are valid
      if (isNaN(departure.getTime()) || isNaN(arrival.getTime())) {
        return 'N/A';
      }
      
      const durationMs = arrival - departure;
      const hours = Math.floor(durationMs / (1000 * 60 * 60));
      const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
      return `${hours}h ${minutes}m`;
    } catch (error) {
      return 'N/A';
    }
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
    const apiError = new Error(error.message || 'Bus API request failed');
    apiError.code = defaultCode;
    apiError.statusCode = error.response?.status || 500;
    apiError.details = error.response?.data || {};

    // Map specific error codes
    if (error.response?.status === 401) {
      apiError.code = 'UNAUTHORIZED';
      apiError.message = 'Invalid API credentials';
    } else if (error.response?.status === 403) {
      apiError.code = 'FORBIDDEN';
      apiError.message = 'Access denied to bus API';
    } else if (error.response?.status === 404) {
      apiError.code = 'NOT_FOUND';
      apiError.message = 'Resource not found';
    } else if (error.response?.status === 429) {
      apiError.code = 'RATE_LIMIT_EXCEEDED';
      apiError.message = 'Rate limit exceeded';
    } else if (error.response?.status >= 500) {
      apiError.code = 'SERVER_ERROR';
      apiError.message = 'Bus API server error';
    } else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      apiError.code = 'TIMEOUT';
      apiError.message = 'Request timeout';
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      apiError.code = 'CONNECTION_ERROR';
      apiError.message = 'Unable to connect to bus API';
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

module.exports = { BusBookingIntegration };
