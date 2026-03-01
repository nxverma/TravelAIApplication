/**
 * Rail Booking Integration Module
 * 
 * Provides integration with external rail booking APIs (Trainline, Amtrak)
 * Handles API authentication, rate limiting, error handling, and retry logic
 */

const { RailApiClient } = require('/opt/nodejs/index');
const { Logger } = require('/opt/nodejs/index');

// Rate limiting configuration
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 100;
const requestCounts = new Map();

/**
 * Rail Booking Integration Class
 */
class RailBookingIntegration {
  constructor(apiKey, options = {}) {
    if (!apiKey) {
      throw new Error('Rail API key is required');
    }

    this.client = new RailApiClient(apiKey);
    this.logger = options.logger || console;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  /**
   * Search for available trains
   * @param {Object} searchParams - Search parameters
   * @param {string} searchParams.origin - Origin station code
   * @param {string} searchParams.destination - Destination station code
   * @param {string} searchParams.departureDate - Departure date (YYYY-MM-DD)
   * @param {number} searchParams.passengers - Number of passengers
   * @param {string} [searchParams.returnDate] - Return date for round trip
   * @returns {Promise<Object>} Search results
   */
  async searchTrains(searchParams) {
    this.logger.info('Searching trains', { searchParams });

    // Validate search parameters
    this.validateSearchParams(searchParams);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute search with retry logic
      const results = await this.executeWithRetry(
        () => this.client.searchTrains(searchParams)
      );

      // Map external API response to internal format
      const mappedResults = this.mapSearchResults(results);

      this.logger.info('Train search completed', { 
        resultCount: mappedResults.trains?.length || 0 
      });

      return mappedResults;

    } catch (error) {
      this.logger.error('Train search failed', { 
        error: error.message,
        searchParams 
      });
      throw this.handleApiError(error, 'SEARCH_FAILED');
    }
  }

  /**
   * Create a rail booking
   * @param {Object} bookingData - Booking details
   * @param {string} bookingData.trainId - Train identifier
   * @param {string} bookingData.origin - Origin station code
   * @param {string} bookingData.destination - Destination station code
   * @param {string} bookingData.departureDate - Departure date
   * @param {number} bookingData.passengers - Number of passengers
   * @param {Array} bookingData.passengerDetails - Passenger information
   * @param {Object} bookingData.payment - Payment information
   * @returns {Promise<Object>} Booking confirmation
   */
  async createBooking(bookingData) {
    this.logger.info('Creating rail booking', { 
      trainId: bookingData.trainId 
    });

    // Validate booking data
    this.validateBookingData(bookingData);

    // Check rate limit
    await this.checkRateLimit();

    try {
      // Execute booking with retry logic
      const result = await this.executeWithRetry(
        () => this.client.bookTrain(bookingData)
      );

      // Map external API response to internal format
      const mappedBooking = this.mapBookingResponse(result);

      this.logger.info('Rail booking created', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Rail booking failed', { 
        error: error.message,
        trainId: bookingData.trainId 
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
    this.logger.info('Fetching rail booking', { externalBookingId });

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

      this.logger.info('Rail booking fetched', { 
        bookingId: mappedBooking.bookingId 
      });

      return mappedBooking;

    } catch (error) {
      this.logger.error('Failed to fetch rail booking', { 
        error: error.message,
        externalBookingId 
      });
      throw this.handleApiError(error, 'FETCH_FAILED');
    }
  }

  /**
   * Cancel a rail booking
   * @param {string} externalBookingId - External booking ID
   * @returns {Promise<Object>} Cancellation confirmation
   */
  async cancelBooking(externalBookingId) {
    this.logger.info('Cancelling rail booking', { externalBookingId });

    if (!externalBookingId) {
      throw new Error('External booking ID is required');
    }

    // Check rate limit
    await this.checkRateLimit();

    try {
      const result = await this.executeWithRetry(
        () => this.client.cancelBooking(externalBookingId)
      );

      this.logger.info('Rail booking cancelled', { externalBookingId });

      return {
        success: true,
        bookingId: externalBookingId,
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        refundAmount: result.refundAmount || 0,
        refundStatus: result.refundStatus || 'pending',
      };

    } catch (error) {
      this.logger.error('Failed to cancel rail booking', { 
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
    const missing = required.filter(field => !params[field]);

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
    if (params.passengers !== undefined && (!Number.isInteger(params.passengers) || params.passengers < 1 || params.passengers > 9)) {
      throw new Error('Passengers must be between 1 and 9');
    }

    // Validate station codes (3-letter codes)
    const stationRegex = /^[A-Z]{3}$/;
    if (!stationRegex.test(params.origin)) {
      throw new Error('Origin must be a 3-letter station code');
    }
    if (!stationRegex.test(params.destination)) {
      throw new Error('Destination must be a 3-letter station code');
    }
  }

  /**
   * Validate booking data
   */
  validateBookingData(data) {
    const required = ['trainId', 'origin', 'destination', 'departureDate', 'passengers', 'passengerDetails', 'payment'];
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
    if (!externalResults || !externalResults.trains) {
      return { trains: [], searchId: externalResults?.searchId };
    }

    return {
      searchId: externalResults.searchId,
      trains: externalResults.trains.map(train => ({
        trainId: train.id || train.trainId,
        trainNumber: train.number || train.trainNumber,
        operator: train.operator || 'Unknown',
        origin: {
          station: train.origin?.station || train.departureStation,
          code: train.origin?.code || train.departureCode,
          time: train.origin?.time || train.departureTime,
        },
        destination: {
          station: train.destination?.station || train.arrivalStation,
          code: train.destination?.code || train.arrivalCode,
          time: train.destination?.time || train.arrivalTime,
        },
        duration: train.duration || this.calculateDuration(train),
        price: {
          amount: train.price?.amount || train.price,
          currency: train.price?.currency || 'USD',
        },
        availability: train.availability || train.seatsAvailable || 0,
        class: train.class || train.serviceClass || 'standard',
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
      provider: 'rail',
      trainDetails: {
        trainId: externalBooking.train?.id || externalBooking.trainId,
        trainNumber: externalBooking.train?.number || externalBooking.trainNumber,
        operator: externalBooking.train?.operator || externalBooking.operator,
        origin: externalBooking.origin || externalBooking.departure,
        destination: externalBooking.destination || externalBooking.arrival,
        departureTime: externalBooking.departureTime || externalBooking.train?.departureTime,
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
  calculateDuration(train) {
    try {
      const departure = new Date(train.origin?.time || train.departureTime);
      const arrival = new Date(train.destination?.time || train.arrivalTime);
      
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
    const apiError = new Error(error.message || 'Rail API request failed');
    apiError.code = defaultCode;
    apiError.statusCode = error.response?.status || 500;
    apiError.details = error.response?.data || {};

    // Map specific error codes
    if (error.response?.status === 401) {
      apiError.code = 'UNAUTHORIZED';
      apiError.message = 'Invalid API credentials';
    } else if (error.response?.status === 403) {
      apiError.code = 'FORBIDDEN';
      apiError.message = 'Access denied to rail API';
    } else if (error.response?.status === 404) {
      apiError.code = 'NOT_FOUND';
      apiError.message = 'Resource not found';
    } else if (error.response?.status === 429) {
      apiError.code = 'RATE_LIMIT_EXCEEDED';
      apiError.message = 'Rate limit exceeded';
    } else if (error.response?.status >= 500) {
      apiError.code = 'SERVER_ERROR';
      apiError.message = 'Rail API server error';
    } else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      apiError.code = 'TIMEOUT';
      apiError.message = 'Request timeout';
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      apiError.code = 'CONNECTION_ERROR';
      apiError.message = 'Unable to connect to rail API';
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

module.exports = { RailBookingIntegration };
