/**
 * Unit tests for Payment Processor
 */

const { PaymentProcessor } = require('./payment-processor');

// Mock AWS SDK
jest.mock('@aws-sdk/client-secrets-manager');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

// Mock https module
jest.mock('https');
const https = require('https');

describe('PaymentProcessor', () => {
  let processor;
  let mockLogger;
  let mockSecrets;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock logger
    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    };

    // Mock secrets
    mockSecrets = {
      stripeSecretKey: 'sk_test_mock_stripe_key',
      stripeWebhookSecret: 'whsec_mock_webhook_secret',
      paypalClientId: 'mock_paypal_client_id',
      paypalClientSecret: 'mock_paypal_client_secret',
      paypalWebhookSecret: 'mock_paypal_webhook_secret',
      paypalSandbox: 'true',
    };

    // Mock Secrets Manager
    SecretsManagerClient.prototype.send = jest.fn().mockResolvedValue({
      SecretString: JSON.stringify(mockSecrets),
    });

    processor = new PaymentProcessor(mockLogger);
  });

  describe('initialize', () => {
    it('should initialize with secrets from Secrets Manager', async () => {
      await processor.initialize();

      expect(processor.secrets).toEqual(mockSecrets);
      expect(mockLogger.info).toHaveBeenCalledWith('Payment processor initialized');
    });

    it('should use cached secrets on subsequent calls', async () => {
      // Clear cache first
      const PaymentProcessorModule = require('./payment-processor');
      const newProcessor = new PaymentProcessorModule.PaymentProcessor(mockLogger);
      
      await newProcessor.initialize();
      const callCount1 = SecretsManagerClient.prototype.send.mock.calls.length;
      
      await newProcessor.initialize();
      const callCount2 = SecretsManagerClient.prototype.send.mock.calls.length;

      // Should not increase call count on second call
      expect(callCount2).toBe(callCount1);
    });
  });

  describe('validatePaymentParams', () => {
    it('should validate correct payment parameters', () => {
      const params = {
        provider: 'stripe',
        amount: 100.50,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).not.toThrow();
    });

    it('should reject invalid provider', () => {
      const params = {
        provider: 'invalid',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid payment provider'
      );
    });

    it('should reject negative amount', () => {
      const params = {
        provider: 'stripe',
        amount: -50,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid amount'
      );
    });

    it('should reject zero amount', () => {
      const params = {
        provider: 'stripe',
        amount: 0,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid amount'
      );
    });

    it('should reject amount exceeding maximum', () => {
      const params = {
        provider: 'stripe',
        amount: 150000,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Amount exceeds maximum allowed'
      );
    });

    it('should reject invalid currency code', () => {
      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'invalid',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid currency code'
      );
    });

    it('should reject missing booking ID', () => {
      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'usd',
        bookingId: '',
        userId: 'user-456',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid booking ID'
      );
    });

    it('should reject missing user ID', () => {
      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: '',
      };

      expect(() => processor.validatePaymentParams(params)).toThrow(
        'Invalid user ID'
      );
    });
  });

  describe('createPaymentIntent - Stripe', () => {
    it('should validate parameters before creating intent', async () => {
      const params = {
        provider: 'stripe',
        amount: -100, // Invalid amount
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow(
        'Invalid amount'
      );
    });
  });

  describe('createPaymentIntent - PayPal', () => {
    it('should validate parameters before creating order', async () => {
      const params = {
        provider: 'paypal',
        amount: 0, // Invalid amount
        currency: 'usd',
        bookingId: 'booking-789',
        userId: 'user-101',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow(
        'Invalid amount'
      );
    });
  });

  describe('confirmPayment - Stripe', () => {
    it('should require valid parameters', async () => {
      const params = {
        provider: 'stripe',
        paymentIntentId: '',
        paymentMethodId: 'pm_test',
      };

      await expect(processor.confirmPayment(params)).rejects.toThrow();
    });
  });

  describe('confirmPayment - PayPal', () => {
    it('should require valid parameters', async () => {
      const params = {
        provider: 'paypal',
        paymentIntentId: '',
      };

      await expect(processor.confirmPayment(params)).rejects.toThrow();
    });
  });

  describe('refundPayment - Stripe', () => {
    it('should require valid parameters', async () => {
      const params = {
        provider: 'stripe',
        paymentId: '',
      };

      await expect(processor.refundPayment(params)).rejects.toThrow();
    });
  });

  describe('refundPayment - PayPal', () => {
    it('should require valid parameters', async () => {
      const params = {
        provider: 'paypal',
        paymentId: '',
      };

      await expect(processor.refundPayment(params)).rejects.toThrow();
    });
  });

  describe('validateWebhook', () => {
    it('should validate Stripe webhook signature', async () => {
      await processor.initialize();

      const payload = 'test_payload';
      const crypto = require('crypto');
      const signature = crypto
        .createHmac('sha256', mockSecrets.stripeWebhookSecret)
        .update(payload)
        .digest('hex');

      const result = await processor.validateWebhook({
        provider: 'stripe',
        signature,
        payload,
      });

      expect(result).toBe(true);
    });

    it('should reject invalid Stripe webhook signature', async () => {
      await processor.initialize();

      const result = await processor.validateWebhook({
        provider: 'stripe',
        signature: 'invalid_signature',
        payload: 'test_payload',
      });

      expect(result).toBe(false);
    });

    it('should validate PayPal webhook signature', async () => {
      await processor.initialize();

      const payload = 'test_payload';
      const crypto = require('crypto');
      const signature = crypto
        .createHmac('sha256', mockSecrets.paypalWebhookSecret)
        .update(payload)
        .digest('base64');

      const result = await processor.validateWebhook({
        provider: 'paypal',
        signature,
        payload,
      });

      expect(result).toBe(true);
    });

    it('should handle unsupported provider', async () => {
      await processor.initialize();

      const result = await processor.validateWebhook({
        provider: 'unsupported',
        signature: 'sig',
        payload: 'payload',
      });

      expect(result).toBe(false);
      expect(mockLogger.error).toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should handle unsupported provider', async () => {
      const params = {
        provider: 'unsupported',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow(
        'Invalid payment provider'
      );
    });
  });

  describe('Stripe API methods', () => {
    beforeEach(() => {
      // Mock https.request for Stripe API calls
      const mockRequest = {
        write: jest.fn(),
        end: jest.fn(),
        on: jest.fn(),
      };

      https.request = jest.fn((options, callback) => {
        // Simulate successful response
        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify({
                id: 'pi_test_123',
                client_secret: 'pi_test_123_secret',
                status: 'requires_payment_method',
                amount: 10050,
                currency: 'usd',
                charges: {
                  data: [{ id: 'ch_test_123' }]
                }
              }));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        return mockRequest;
      });
    });

    it('should create Stripe payment intent successfully', async () => {
      await processor.initialize();

      const params = {
        provider: 'stripe',
        amount: 100.50,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
        metadata: { test: 'value' },
      };

      const result = await processor.createPaymentIntent(params);

      expect(result).toMatchObject({
        provider: 'stripe',
        paymentIntentId: 'pi_test_123',
        clientSecret: 'pi_test_123_secret',
        status: 'requires_payment_method',
        amount: 100.50,
        currency: 'usd',
      });
    });

    it('should confirm Stripe payment successfully', async () => {
      await processor.initialize();

      const result = await processor.confirmPayment({
        provider: 'stripe',
        paymentIntentId: 'pi_test_123',
        paymentMethodId: 'pm_test_456',
      });

      expect(result).toMatchObject({
        provider: 'stripe',
        paymentId: 'pi_test_123',
        status: 'requires_payment_method',
      });
    });

    it('should refund Stripe payment successfully', async () => {
      await processor.initialize();

      const result = await processor.refundPayment({
        provider: 'stripe',
        paymentId: 'ch_test_123',
        amount: 50.25,
      });

      expect(result).toMatchObject({
        provider: 'stripe',
        refundId: 'pi_test_123',
      });
    });

    it('should handle Stripe API errors', async () => {
      await processor.initialize();

      https.request = jest.fn((options, callback) => {
        const mockResponse = {
          statusCode: 400,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify({
                error: { message: 'Invalid request' }
              }));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow('Invalid request');
    });

    it('should handle Stripe network errors', async () => {
      await processor.initialize();

      const mockRequest = {
        write: jest.fn(),
        end: jest.fn(),
        on: jest.fn((event, handler) => {
          if (event === 'error') {
            setTimeout(() => handler(new Error('Network error')), 0);
          }
        }),
      };

      https.request = jest.fn(() => mockRequest);

      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow('Network error');
    });

    it('should handle invalid JSON response from Stripe', async () => {
      await processor.initialize();

      https.request = jest.fn((options, callback) => {
        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler('invalid json');
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const params = {
        provider: 'stripe',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-123',
        userId: 'user-456',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow('Failed to parse Stripe response');
    });
  });

  describe('PayPal API methods', () => {
    beforeEach(() => {
      // Mock https.request for PayPal API calls
      https.request = jest.fn((options, callback) => {
        let responseData;
        
        // Different responses based on the path
        if (options.path.includes('/oauth2/token')) {
          responseData = { access_token: 'mock_access_token' };
        } else if (options.path.includes('/checkout/orders') && !options.path.includes('/capture')) {
          responseData = {
            id: 'order_123',
            status: 'CREATED',
            links: [{ rel: 'approve', href: 'https://paypal.com/approve' }]
          };
        } else if (options.path.includes('/capture')) {
          responseData = {
            id: 'order_123',
            status: 'COMPLETED',
            purchase_units: [{
              payments: {
                captures: [{
                  id: 'capture_123',
                  amount: { value: '100.50', currency_code: 'USD' }
                }]
              }
            }]
          };
        } else if (options.path.includes('/refund')) {
          responseData = {
            id: 'refund_123',
            status: 'COMPLETED',
            amount: { value: '50.25', currency_code: 'USD' }
          };
        }

        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify(responseData));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        
        const mockRequest = {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
        
        return mockRequest;
      });
    });

    it('should create PayPal order successfully', async () => {
      await processor.initialize();

      const params = {
        provider: 'paypal',
        amount: 100.50,
        currency: 'usd',
        bookingId: 'booking-789',
        userId: 'user-101',
      };

      const result = await processor.createPaymentIntent(params);

      expect(result).toMatchObject({
        provider: 'paypal',
        paymentIntentId: 'order_123',
        status: 'CREATED',
        amount: 100.50,
        currency: 'usd',
        approvalUrl: 'https://paypal.com/approve',
      });
    });

    it('should capture PayPal order successfully', async () => {
      await processor.initialize();

      const result = await processor.confirmPayment({
        provider: 'paypal',
        paymentIntentId: 'order_123',
      });

      expect(result).toMatchObject({
        provider: 'paypal',
        paymentId: 'order_123',
        status: 'COMPLETED',
        amount: 100.50,
        currency: 'USD',
        captureId: 'capture_123',
      });
    });

    it('should refund PayPal payment successfully', async () => {
      await processor.initialize();

      // Override the mock for this specific test
      https.request = jest.fn((options, callback) => {
        let responseData;
        
        if (options.path.includes('/oauth2/token')) {
          responseData = { access_token: 'mock_access_token' };
        } else if (options.path.includes('/refund')) {
          responseData = {
            id: 'refund_123',
            status: 'COMPLETED',
            amount: { value: '50.25', currency_code: 'USD' }
          };
        }

        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify(responseData));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const result = await processor.refundPayment({
        provider: 'paypal',
        paymentId: 'capture_123',
        amount: 50.25,
      });

      expect(result).toMatchObject({
        provider: 'paypal',
        refundId: 'refund_123',
        status: 'COMPLETED',
        amount: 50.25,
        currency: 'USD',
      });
    });

    it('should refund PayPal payment without amount (full refund)', async () => {
      await processor.initialize();

      // Override the mock for this specific test
      https.request = jest.fn((options, callback) => {
        let responseData;
        
        if (options.path.includes('/oauth2/token')) {
          responseData = { access_token: 'mock_access_token' };
        } else if (options.path.includes('/refund')) {
          responseData = {
            id: 'refund_456',
            status: 'COMPLETED',
            amount: { value: '100.00', currency_code: 'USD' }
          };
        }

        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify(responseData));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const result = await processor.refundPayment({
        provider: 'paypal',
        paymentId: 'capture_123',
      });

      expect(result).toMatchObject({
        provider: 'paypal',
        refundId: 'refund_456',
        status: 'COMPLETED',
      });
    });

    it('should handle PayPal API errors', async () => {
      await processor.initialize();

      https.request = jest.fn((options, callback) => {
        const mockResponse = {
          statusCode: 400,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler(JSON.stringify({
                message: 'Invalid request'
              }));
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const params = {
        provider: 'paypal',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-789',
        userId: 'user-101',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow('Invalid request');
    });

    it('should handle PayPal network errors', async () => {
      await processor.initialize();

      const mockRequest = {
        write: jest.fn(),
        end: jest.fn(),
        on: jest.fn((event, handler) => {
          if (event === 'error') {
            setTimeout(() => handler(new Error('Network error')), 0);
          }
        }),
      };

      https.request = jest.fn(() => mockRequest);

      const params = {
        provider: 'paypal',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-789',
        userId: 'user-101',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow();
    });

    it('should handle invalid JSON response from PayPal', async () => {
      await processor.initialize();

      https.request = jest.fn((options, callback) => {
        const mockResponse = {
          statusCode: 200,
          on: jest.fn((event, handler) => {
            if (event === 'data') {
              handler('invalid json');
            } else if (event === 'end') {
              handler();
            }
          }),
        };
        
        setTimeout(() => callback(mockResponse), 0);
        return {
          write: jest.fn(),
          end: jest.fn(),
          on: jest.fn(),
        };
      });

      const params = {
        provider: 'paypal',
        amount: 100,
        currency: 'usd',
        bookingId: 'booking-789',
        userId: 'user-101',
      };

      await expect(processor.createPaymentIntent(params)).rejects.toThrow('Failed to parse PayPal response');
    });
  });
});
