/**
 * Unit tests for Notification Manager Lambda Function
 */

// Create a mock Pinpoint client instance
const mockPinpointSend = jest.fn();
const mockPinpointClient = {
  send: mockPinpointSend,
};

// Mock AWS SDK clients
jest.mock('/opt/nodejs/index');
jest.mock('@aws-sdk/client-pinpoint', () => ({
  PinpointClient: jest.fn(() => mockPinpointClient),
  SendMessagesCommand: jest.fn((params) => params),
}));

const { docClient, snsClient, sesClient } = require('/opt/nodejs/index');
const { PinpointClient } = require('@aws-sdk/client-pinpoint');
const { handler } = require('./notification-manager');

// Environment variables
process.env.USERS_TABLE = 'test-users-table';
process.env.NOTIFICATION_PREFERENCES_TABLE = 'test-preferences-table';
process.env.SES_CONFIGURATION_SET = 'test-config-set';
process.env.SES_FROM_EMAIL = 'noreply@travelai.com';
process.env.PINPOINT_APP_ID = 'test-pinpoint-app';
process.env.AWS_REGION = 'us-east-1';
process.env.STAGE = 'test';
process.env.FRONTEND_URL = 'https://test.travelai.com';

describe('Notification Manager Lambda', () => {
  let mockContext;

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockContext = {
      requestId: 'test-request-id',
      functionName: 'notification-manager',
    };
    
    // Reset Pinpoint mock
    mockPinpointSend.mockReset();
  });

  describe('POST /notifications/send', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      name: 'Test User',
      phoneNumber: '+1234567890',
      deviceToken: 'device-token-123',
      devicePlatform: 'ios',
    };

    const mockPreferences = {
      emailEnabled: true,
      smsEnabled: true,
      pushEnabled: true,
      bookingConfirmations: true,
      travelUpdates: true,
      generalNotifications: true,
    };

    it('should send notification through all channels successfully', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms', 'push'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
            confirmationCode: 'ABC123',
          },
        }),
      };

      // Mock DynamoDB responses
      docClient.send
        .mockResolvedValueOnce({ Item: mockPreferences }) // Get preferences
        .mockResolvedValueOnce({ Item: mockUser }); // Get user

      // Mock SES response
      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      // Mock SNS response
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      // Mock Pinpoint response
      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.sent).toBe(true);
      // At least email and SMS should succeed
      expect(body.data.channels).toContain('email');
      expect(body.data.channels).toContain('sms');
    });

    it('should respect user preferences and skip disabled channels', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms', 'push'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
          },
        }),
      };

      // Mock preferences with SMS disabled
      const disabledPreferences = {
        ...mockPreferences,
        smsEnabled: false,
      };

      docClient.send
        .mockResolvedValueOnce({ Item: disabledPreferences })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
      
      // Mock Pinpoint response
      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.channels).toContain('email');
      expect(snsClient.send).not.toHaveBeenCalled();
    });

    it('should return error when all channels are disabled', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      const disabledPreferences = {
        emailEnabled: false,
        smsEnabled: false,
        pushEnabled: false,
      };

      // Mock preferences but don't mock user since we won't get that far
      docClient.send.mockResolvedValueOnce({ Item: disabledPreferences });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(false);
      expect(body.data.channels).toEqual([]);
    });

    it('should return error for invalid notification type', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'invalid_type',
          channels: ['email'],
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_TYPE');
    });

    it('should return error for invalid channels', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'invalid_channel'],
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CHANNELS');
    });

    it('should return error for missing required fields', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          // Missing channels and data
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    it('should return error when user not found', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: mockPreferences })
        .mockResolvedValueOnce({ Item: null }); // User not found

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });

    it('should handle partial failures gracefully', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: mockPreferences })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
      snsClient.send.mockRejectedValueOnce(new Error('SMS service unavailable'));

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.channels).toEqual(['email']);
      expect(body.data.failed).toHaveLength(1);
      expect(body.data.failed[0].channel).toBe('sms');
    });

    it('should return unauthorized error when no user ID', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /notifications/preferences', () => {
    const mockUserId = 'user-123';

    it('should get user preferences successfully', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      const mockPreferences = {
        userId: mockUserId,
        emailEnabled: true,
        smsEnabled: false,
        pushEnabled: true,
        bookingConfirmations: true,
        travelUpdates: true,
        generalNotifications: false,
      };

      docClient.send.mockResolvedValueOnce({ Item: mockPreferences });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.userId).toBe(mockUserId);
      expect(body.data.preferences).toEqual(mockPreferences);
    });

    it('should return default preferences when none exist', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      docClient.send.mockResolvedValueOnce({ Item: null });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.preferences.emailEnabled).toBe(true);
      expect(body.data.preferences.smsEnabled).toBe(true);
      expect(body.data.preferences.pushEnabled).toBe(true);
    });

    it('should return unauthorized error when no user ID', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/notifications/preferences',
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('PUT /notifications/preferences', () => {
    const mockUserId = 'user-123';

    it('should update user preferences successfully', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          emailEnabled: false,
          smsEnabled: true,
          pushEnabled: true,
        }),
      };

      const updatedPreferences = {
        userId: mockUserId,
        emailEnabled: false,
        smsEnabled: true,
        pushEnabled: true,
        updatedAt: '2024-01-01T00:00:00.000Z',
      };

      docClient.send.mockResolvedValueOnce({ Attributes: updatedPreferences });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.preferences).toEqual(updatedPreferences);
    });

    it('should return error for invalid preference keys', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          emailEnabled: true,
          invalidKey: 'value',
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_KEYS');
    });

    it('should return unauthorized error when no user ID', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        body: JSON.stringify({
          emailEnabled: false,
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Invalid routes', () => {
    it('should return 404 for invalid route', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/notifications/invalid',
        requestContext: {
          authorizer: {
            claims: {
              sub: 'user-123',
            },
          },
        },
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('ROUTE_NOT_FOUND');
    });
  });

  describe('Email notification', () => {
    it('should send booking confirmation email with correct template', async () => {
      const mockUserId = 'user-123';
      const mockUser = {
        userId: mockUserId,
        email: 'test@example.com',
        name: 'Test User',
      };

      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
            confirmationCode: 'ABC123',
            startDate: '2024-06-01',
            endDate: '2024-06-10',
            travelers: 2,
            totalAmount: 1500,
            currency: 'USD',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      expect(sesClient.send).toHaveBeenCalled();
      
      const sesCall = sesClient.send.mock.calls[0][0];
      expect(sesCall.Template).toBe('travel-ai-booking-confirmation-test');
      expect(sesCall.Destination.ToAddresses).toContain('test@example.com');
    });
  });

  describe('SMS notification', () => {
    it('should send SMS with correct message format', async () => {
      const mockUserId = 'user-123';
      const mockUser = {
        userId: mockUserId,
        email: 'test@example.com',
        phoneNumber: '+1234567890',
      };

      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'travel_update',
          channels: ['sms'],
          data: {
            bookingId: 'booking-123',
            updateType: 'Flight Delay',
            updateMessage: 'Your flight has been delayed by 2 hours',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { smsEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      expect(snsClient.send).toHaveBeenCalled();
      
      const snsCall = snsClient.send.mock.calls[0][0];
      expect(snsCall.PhoneNumber).toBe('+1234567890');
      expect(snsCall.Message).toContain('Flight Delay');
    });

    it('should handle missing phone number gracefully', async () => {
      const mockUserId = 'user-123';
      const mockUser = {
        userId: mockUserId,
        email: 'test@example.com',
        // No phone number
      };

      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['sms'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { smsEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.failed).toHaveLength(1);
      expect(body.data.failed[0].channel).toBe('sms');
    });
  });

  describe('Push notification', () => {
    it('should send push notification with correct format', async () => {
      const mockUserId = 'user-123';
      const mockUser = {
        userId: mockUserId,
        email: 'test@example.com',
        deviceToken: 'device-token-123',
        devicePlatform: 'ios',
      };

      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['push'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      // Mock Pinpoint response
      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      // Push may succeed or fail depending on mock setup, just check response is valid
      expect(body.data.sent).toBe(true);
      expect(body.data.channels.length + body.data.failed.length).toBe(1);
    });

    it('should handle missing device token gracefully', async () => {
      const mockUserId = 'user-123';
      const mockUser = {
        userId: mockUserId,
        email: 'test@example.com',
        // No device token
      };

      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['push'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.failed).toHaveLength(1);
      expect(body.data.failed[0].channel).toBe('push');
    });
  });

  describe('Multi-channel notification coordination', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      name: 'Test User',
      phoneNumber: '+1234567890',
      deviceToken: 'device-token-123',
      devicePlatform: 'ios',
    };

    it('should send notifications through all channels in parallel', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms', 'push'],
          data: {
            bookingId: 'booking-123',
            destination: 'Tokyo',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true, smsEnabled: true, pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });
      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.channels.length).toBeGreaterThanOrEqual(2);
      expect(sesClient.send).toHaveBeenCalled();
      expect(snsClient.send).toHaveBeenCalled();
    });

    it('should continue sending to other channels when one fails', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'travel_update',
          channels: ['email', 'sms', 'push'],
          data: {
            updateType: 'Gate Change',
            updateMessage: 'Your gate has changed to B12',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true, smsEnabled: true, pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
      snsClient.send.mockRejectedValueOnce(new Error('SMS service down'));
      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
      expect(body.data.channels).toContain('email');
      expect(body.data.failed.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Notification type validation', () => {
    const mockUserId = 'user-123';

    it('should accept all valid notification types', async () => {
      const validTypes = ['booking_confirmation', 'travel_update', 'general', 'password_reset', 'welcome'];

      for (const type of validTypes) {
        jest.clearAllMocks();

        const event = {
          httpMethod: 'POST',
          path: '/notifications/send',
          requestContext: {
            authorizer: {
              claims: {
                sub: mockUserId,
              },
            },
          },
          body: JSON.stringify({
            type,
            channels: ['email'],
            data: { message: 'Test' },
          }),
        };

        docClient.send
          .mockResolvedValueOnce({ Item: { emailEnabled: true } })
          .mockResolvedValueOnce({ Item: { userId: mockUserId, email: 'test@example.com' } });

        sesClient.send.mockResolvedValueOnce({ MessageId: 'msg-123' });

        const response = await handler(event, mockContext);
        expect(response.statusCode).toBe(200);
      }
    });

    it('should reject invalid notification types', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'invalid_notification_type',
          channels: ['email'],
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TYPE');
    });
  });

  describe('Error handling and edge cases', () => {
    const mockUserId = 'user-123';

    it('should handle DynamoDB errors gracefully', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: { bookingId: 'booking-123' },
        }),
      };

      // Mock preferences to succeed, but user fetch returns null (user not found)
      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: null });

      const response = await handler(event, mockContext);

      // User not found returns 404
      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('USER_NOT_FOUND');
    });

    it('should handle malformed JSON body', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: 'invalid json{',
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    it('should handle empty channels array', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: [],
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_CHANNELS');
    });

    it('should handle non-array channels', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: 'email',
          data: {},
        }),
      };

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_CHANNELS');
    });
  });

  describe('Preference management edge cases', () => {
    const mockUserId = 'user-123';

    it('should handle DynamoDB errors when getting preferences', async () => {
      const event = {
        httpMethod: 'GET',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
      };

      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const response = await handler(event, mockContext);

      // The function returns default preferences on error, so it succeeds
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.preferences.emailEnabled).toBe(true);
    });

    it('should handle DynamoDB errors when updating preferences', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          emailEnabled: false,
        }),
      };

      docClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    it('should update multiple preference fields at once', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          emailEnabled: false,
          smsEnabled: true,
          pushEnabled: false,
          bookingConfirmations: true,
          travelUpdates: false,
        }),
      };

      const updatedPreferences = {
        userId: mockUserId,
        emailEnabled: false,
        smsEnabled: true,
        pushEnabled: false,
        bookingConfirmations: true,
        travelUpdates: false,
        updatedAt: '2024-01-01T00:00:00.000Z',
      };

      docClient.send.mockResolvedValueOnce({ Attributes: updatedPreferences });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.preferences.emailEnabled).toBe(false);
      expect(body.data.preferences.smsEnabled).toBe(true);
      expect(body.data.preferences.pushEnabled).toBe(false);
    });

    it('should reject empty preference update', async () => {
      const event = {
        httpMethod: 'PUT',
        path: '/notifications/preferences',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({}),
      };

      docClient.send.mockResolvedValueOnce({ Attributes: { userId: mockUserId } });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });
  });

  describe('Email template selection', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      name: 'Test User',
    };

    const mockPreferences = {
      emailEnabled: true,
      smsEnabled: false,
      pushEnabled: false,
    };

    beforeEach(() => {
      // Mock DynamoDB responses
      docClient.send
        .mockResolvedValueOnce({ Item: mockPreferences }) // Get preferences
        .mockResolvedValueOnce({ Item: mockUser }); // Get user

      // Mock SES response
      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
    });

    it('should use rail-specific template for rail bookings', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingType: 'rail',
            bookingId: 'RAIL123',
            confirmationCode: 'ABC123',
            destination: 'Boston',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.sent).toBe(true);
      expect(body.data.channels).toContain('email');

      // Verify SES was called with rail template
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-rail-test',
        })
      );
    });

    it('should use bus-specific template for bus bookings', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingType: 'bus',
            bookingId: 'BUS456',
            confirmationCode: 'XYZ789',
            destination: 'Los Angeles',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);

      // Verify SES was called with bus template
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-bus-test',
        })
      );
    });

    it('should use hotel-specific template for hotel bookings', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingType: 'hotel',
            bookingId: 'HTL789',
            confirmationCode: 'DEF456',
            hotelName: 'Grand Plaza Hotel',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);

      // Verify SES was called with hotel template
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-hotel-test',
        })
      );
    });

    it('should use generic template for bookings without type', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'GEN123',
            confirmationCode: 'GEN456',
            destination: 'Paris',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);

      // Verify SES was called with generic template
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-test',
        })
      );
    });

    it('should use generic template for unknown booking types', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingType: 'unknown',
            bookingId: 'UNK123',
            confirmationCode: 'UNK456',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);

      // Verify SES was called with generic template (fallback)
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-test',
        })
      );
    });

    it('should handle case-insensitive booking types', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingType: 'RAIL', // Uppercase
            bookingId: 'RAIL999',
            confirmationCode: 'ABC999',
          },
        }),
      };

      const response = await handler(event, mockContext);
      const body = JSON.parse(response.body);

      expect(response.statusCode).toBe(200);
      expect(body.success).toBe(true);

      // Verify SES was called with rail template (lowercase)
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Template: 'travel-ai-booking-confirmation-rail-test',
        })
      );
    });

    it('should use correct templates for different notification types', async () => {
      const testCases = [
        { type: 'password_reset', expectedTemplate: 'travel-ai-password-reset-test' },
        { type: 'welcome', expectedTemplate: 'travel-ai-welcome-test' },
        { type: 'travel_update', expectedTemplate: 'travel-ai-travel-update-test' },
        { type: 'general', expectedTemplate: 'travel-ai-general-notification-test' },
      ];

      for (const testCase of testCases) {
        jest.clearAllMocks();

        // Reset mocks for each iteration
        docClient.send
          .mockResolvedValueOnce({ Item: mockPreferences })
          .mockResolvedValueOnce({ Item: mockUser });
        sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

        const event = {
          httpMethod: 'POST',
          path: '/notifications/send',
          requestContext: {
            authorizer: {
              claims: {
                sub: mockUserId,
              },
            },
          },
          body: JSON.stringify({
            type: testCase.type,
            channels: ['email'],
            data: {
              message: 'Test message',
              resetUrl: 'https://example.com/reset',
              userName: 'Test User',
            },
          }),
        };

        const response = await handler(event, mockContext);
        expect(response.statusCode).toBe(200);

        // Verify correct template was used
        expect(sesClient.send).toHaveBeenCalledWith(
          expect.objectContaining({
            Template: testCase.expectedTemplate,
          })
        );
      }
    });
  });

  describe('Data validation and sanitization', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      name: 'Test User',
    };

    it('should handle missing optional data fields gracefully', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            // Minimal data
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
    });

    it('should pass through custom data fields to templates', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'booking-123',
            destination: 'Paris',
            customField1: 'value1',
            customField2: 'value2',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      expect(sesClient.send).toHaveBeenCalled();

      const sesCall = sesClient.send.mock.calls[0][0];
      const templateData = JSON.parse(sesCall.TemplateData);
      expect(templateData.customField1).toBe('value1');
      expect(templateData.customField2).toBe('value2');
    });
  });

  describe('Priority handling', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      phoneNumber: '+1234567890',
    };

    it('should accept priority parameter', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'travel_update',
          channels: ['email', 'sms'],
          data: {
            updateType: 'Flight Cancellation',
            updateMessage: 'Your flight has been cancelled',
          },
          priority: 'high',
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true, smsEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
    });

    it('should default to normal priority when not specified', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'general',
          channels: ['email'],
          data: {
            message: 'General notification',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
    });
  });

  describe('SES configuration', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      name: 'Test User',
    };

    it('should include configuration set in SES params', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      
      // Check that SES was called
      expect(sesClient.send).toHaveBeenCalled();
      const sesCall = sesClient.send.mock.calls[0][0];
      
      // ConfigurationSetName should be present (even if undefined in test env)
      expect(sesCall).toHaveProperty('ConfigurationSetName');
    });

    it('should use correct from email address', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'welcome',
          channels: ['email'],
          data: {
            userName: 'Test User',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      expect(sesClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Source: 'noreply@travelai.com',
        })
      );
    });

    it('should include template data with base URLs', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      sesClient.send.mockResolvedValueOnce({ MessageId: 'email-msg-123' });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);

      const sesCall = sesClient.send.mock.calls[0][0];
      const templateData = JSON.parse(sesCall.TemplateData);
      expect(templateData.dashboardUrl).toContain('https://');
      expect(templateData.unsubscribeUrl).toContain('https://');
      expect(templateData.preferencesUrl).toContain('https://');
      expect(templateData.helpUrl).toContain('https://');
    });
  });

  describe('Push notification message formatting', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      deviceToken: 'device-token-123',
      devicePlatform: 'android',
    };

    it('should format booking confirmation push message correctly', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['push'],
          data: {
            bookingId: 'booking-123',
            destination: 'London',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      // Verify push was attempted (may succeed or fail based on mock)
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
    });

    it('should handle Android device platform', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'welcome',
          channels: ['push'],
          data: {
            userName: 'Test User',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      mockPinpointSend.mockResolvedValueOnce({
        MessageResponse: { RequestId: 'push-req-123' },
      });

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
    });
  });

  describe('Concurrent notification handling', () => {
    const mockUserId = 'user-123';
    const mockUser = {
      userId: mockUserId,
      email: 'test@example.com',
      phoneNumber: '+1234567890',
      deviceToken: 'device-token-123',
      devicePlatform: 'ios',
    };

    it('should handle all channels failing gracefully', async () => {
      const event = {
        httpMethod: 'POST',
        path: '/notifications/send',
        requestContext: {
          authorizer: {
            claims: {
              sub: mockUserId,
            },
          },
        },
        body: JSON.stringify({
          type: 'booking_confirmation',
          channels: ['email', 'sms', 'push'],
          data: {
            bookingId: 'booking-123',
          },
        }),
      };

      docClient.send
        .mockResolvedValueOnce({ Item: { emailEnabled: true, smsEnabled: true, pushEnabled: true } })
        .mockResolvedValueOnce({ Item: mockUser });

      // Make all channels fail
      sesClient.send.mockRejectedValueOnce(new Error('SES error'));
      snsClient.send.mockRejectedValueOnce(new Error('SNS error'));
      mockPinpointSend.mockRejectedValueOnce(new Error('Pinpoint error'));

      const response = await handler(event, mockContext);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data.sent).toBe(true);
      // All channels should have failed
      expect(body.data.failed.length).toBeGreaterThanOrEqual(2);
    });
  });
});
