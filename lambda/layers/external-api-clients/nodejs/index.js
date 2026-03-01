/**
 * External API clients for Travel AI Lambda functions
 * Includes clients for rail, bus, hotel, and payment APIs
 */

const axios = require('axios');
const axiosRetry = require('axios-retry').default;

// Configure axios with retry logic
axiosRetry(axios, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.response?.status >= 500;
  },
});

/**
 * Base API client with common functionality
 */
class BaseApiClient {
  constructor(baseURL, apiKey) {
    this.client = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    // Request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('API Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        console.log(`API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        console.error('API Response Error:', error.response?.status, error.message);
        return Promise.reject(error);
      }
    );
  }

  async get(endpoint, params = {}) {
    const response = await this.client.get(endpoint, { params });
    return response.data;
  }

  async post(endpoint, data = {}) {
    const response = await this.client.post(endpoint, data);
    return response.data;
  }

  async put(endpoint, data = {}) {
    const response = await this.client.put(endpoint, data);
    return response.data;
  }

  async delete(endpoint) {
    const response = await this.client.delete(endpoint);
    return response.data;
  }
}

/**
 * Rail Booking API Client
 */
class RailApiClient extends BaseApiClient {
  constructor(apiKey) {
    super(process.env.RAIL_API_BASE_URL || 'https://api.rail-provider.com/v1', apiKey);
  }

  async searchTrains(params) {
    return this.get('/search', params);
  }

  async bookTrain(bookingData) {
    return this.post('/bookings', bookingData);
  }

  async getBooking(bookingId) {
    return this.get(`/bookings/${bookingId}`);
  }

  async cancelBooking(bookingId) {
    return this.delete(`/bookings/${bookingId}`);
  }
}

/**
 * Bus Booking API Client
 */
class BusApiClient extends BaseApiClient {
  constructor(apiKey) {
    super(process.env.BUS_API_BASE_URL || 'https://api.bus-provider.com/v1', apiKey);
  }

  async searchBuses(params) {
    return this.get('/search', params);
  }

  async bookBus(bookingData) {
    return this.post('/bookings', bookingData);
  }

  async getBooking(bookingId) {
    return this.get(`/bookings/${bookingId}`);
  }

  async cancelBooking(bookingId) {
    return this.delete(`/bookings/${bookingId}`);
  }
}

/**
 * Hotel Booking API Client
 */
class HotelApiClient extends BaseApiClient {
  constructor(apiKey) {
    super(process.env.HOTEL_API_BASE_URL || 'https://api.hotel-provider.com/v1', apiKey);
  }

  async searchHotels(params) {
    return this.get('/search', params);
  }

  async getHotelDetails(hotelId) {
    return this.get(`/hotels/${hotelId}`);
  }

  async bookHotel(bookingData) {
    return this.post('/bookings', bookingData);
  }

  async getBooking(bookingId) {
    return this.get(`/bookings/${bookingId}`);
  }

  async cancelBooking(bookingId) {
    return this.delete(`/bookings/${bookingId}`);
  }
}

/**
 * Stripe Payment API Client
 */
class StripeApiClient extends BaseApiClient {
  constructor(apiKey) {
    super(process.env.STRIPE_API_BASE_URL || 'https://api.stripe.com/v1', apiKey);
  }

  async createPaymentIntent(amount, currency = 'usd', metadata = {}) {
    return this.post('/payment_intents', {
      amount,
      currency,
      metadata,
    });
  }

  async confirmPayment(paymentIntentId) {
    return this.post(`/payment_intents/${paymentIntentId}/confirm`);
  }

  async refundPayment(paymentIntentId, amount) {
    return this.post('/refunds', {
      payment_intent: paymentIntentId,
      amount,
    });
  }
}

/**
 * PayPal Payment API Client
 */
class PayPalApiClient extends BaseApiClient {
  constructor(apiKey) {
    super(process.env.PAYPAL_API_BASE_URL || 'https://api.paypal.com/v2', apiKey);
  }

  async createOrder(orderData) {
    return this.post('/checkout/orders', orderData);
  }

  async captureOrder(orderId) {
    return this.post(`/checkout/orders/${orderId}/capture`);
  }

  async refundCapture(captureId, amount) {
    return this.post(`/payments/captures/${captureId}/refund`, {
      amount,
    });
  }
}

module.exports = {
  BaseApiClient,
  RailApiClient,
  BusApiClient,
  HotelApiClient,
  StripeApiClient,
  PayPalApiClient,
};
