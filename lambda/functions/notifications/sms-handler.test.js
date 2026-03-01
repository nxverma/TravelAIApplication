/**
 * Unit tests for SMS Handler Module
 */

// Mock AWS SDK
jest.mock('/opt/nodejs/index');

const { snsClient } = require('/opt/nodejs/index');
const {
  sendSMS,
  validateAndFormatPhoneNumber,
  generateSMSMessage,
  truncateMessage,
  validateSMSData,
  SMS_TYPES,
  SMS_CONFIG,
} = require('./sms-handler');

describe('SMS Handler', () => {
  let mockLogger;

  beforeEach(() => {
    jest.clearAllMocks();

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
  });

  describe('validateAndFormatPhoneNumber', () => {
    it('should validate and format US phone number with country code', () => {
      const result = validateAndFormatPhoneNumber('+12025551234');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+12025551234');
    });

    it('should add default country code to US number without +', () => {
      const result = validateAndFormatPhoneNumber('2025551234');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+12025551234');
    });

    it('should format phone number with spaces and dashes', () => {
      const result = validateAndFormatPhoneNumber('+1 (202) 555-1234');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+12025551234');
    });

    it('should validate UK phone number', () => {
      const result = validateAndFormatPhoneNumber('+442071234567');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+442071234567');
    });

    it('should validate Indian phone number', () => {
      const result = validateAndFormatPhoneNumber('+919876543210');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+919876543210');
    });

    it('should validate Australian phone number', () => {
      const result = validateAndFormatPhoneNumber('+61412345678');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+61412345678');
    });

    it('should reject empty phone number', () => {
      const result = validateAndFormatPhoneNumber('');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('required');
    });

    it('should reject null phone number', () => {
      const result = validateAndFormatPhoneNumber(null);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('required');
    });

    it('should reject phone number with too many digits', () => {
      const result = validateAndFormatPhoneNumber('+12025551234567890');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });

    it('should reject phone number with too few digits', () => {
      const result = validateAndFormatPhoneNumber('+1234');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });

    it('should reject phone number starting with 0', () => {
      const result = validateAndFormatPhoneNumber('+02025551234');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });

    it('should handle phone number with letters', () => {
      const result = validateAndFormatPhoneNumber('+1-202-CALL-NOW');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
    });
  });

  describe('truncateMessage', () => {
    it('should not truncate message within limit', () => {
      const message = 'This is a short message';
      const result = truncateMessage(message);
      expect(result).toBe(message);
    });

    it('should truncate long message to 160 characters', () => {
      const message = 'a'.repeat(200);
      const result = truncateMessage(message);
      expect(result.length).toBe(160);
      expect(result.endsWith('...')).toBe(true);
    });

    it('should truncate unicode message to 70 characters', () => {
      const message = '😀'.repeat(100);
      const result = truncateMessage(message);
      expect(result.length).toBeLessThanOrEqual(70);
      expect(result.endsWith('...')).toBe(true);
    });

    it('should handle empty message', () => {
      const result = truncateMessage('');
      expect(result).toBe('');
    });

    it('should handle null message', () => {
      const result = truncateMessage(null);
      expect(result).toBe('');
    });

    it('should use custom max length', () => {
      const message = 'a'.repeat(100);
      const result = truncateMessage(message, 50);
      expect(result.length).toBe(50);
      expect(result.endsWith('...')).toBe(true);
    });
  });

  describe('generateSMSMessage', () => {
    describe('Booking Confirmation', () => {
      it('should generate booking confirmation SMS with all details', () => {
        const data = {
          bookingId: 'BOOK123',
          destination: 'Paris',
          confirmationCode: 'ABC123',
          bookingType: 'hotel',
          startDate: '2024-06-01',
        };

        const message = generateSMSMessage(SMS_TYPES.BOOKING_CONFIRMATION, data);

        expect(message).toContain('Travel AI');
        expect(message).toContain('Hotel booking confirmed');
        expect(message).toContain('Paris');
        expect(message).toContain('BOOK123');
        expect(message).toContain('ABC123');
        expect(message).toContain('2024-06-01');
      });

      it('should generate booking confirmation SMS with minimal details', () => {
        const data = {
          bookingId: 'BOOK123',
        };

        const message = generateSMSMessage(SMS_TYPES.BOOKING_CONFIRMATION, data);

        expect(message).toContain('Travel AI');
        expect(message).toContain('Booking confirmed');
        expect(message).toContain('BOOK123');
      });

      it('should handle rail booking type', () => {
        const data = {
          bookingId: 'RAIL123',
          bookingType: 'rail',
          destination: 'Boston',
        };

        const message = generateSMSMessage(SMS_TYPES.BOOKING_CONFIRMATION, data);

        expect(message).toContain('Rail booking confirmed');
      });

      it('should handle bus booking type', () => {
        const data = {
          bookingId: 'BUS123',
          bookingType: 'bus',
          destination: 'New York',
        };

        const message = generateSMSMessage(SMS_TYPES.BOOKING_CONFIRMATION, data);

        expect(message).toContain('Bus booking confirmed');
      });
    });

    describe('Travel Update', () => {
      it('should generate travel update SMS with all details', () => {
        const data = {
          updateType: 'Flight Delay',
          updateMessage: 'Your flight has been delayed by 2 hours',
          bookingId: 'BOOK123',
          urgency: 'high',
        };

        const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

        expect(message).toContain('Travel AI URGENT');
        expect(message).toContain('Flight Delay');
        expect(message).toContain('delayed by 2 hours');
        expect(message).toContain('BOOK123');
      });

      it('should generate travel update SMS without urgency', () => {
        const data = {
          updateType: 'Gate Change',
          updateMessage: 'Gate changed to B12',
          bookingId: 'BOOK123',
        };

        const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

        expect(message).toContain('Travel AI');
        expect(message).not.toContain('URGENT');
        expect(message).toContain('Gate Change');
      });

      it('should generate travel update SMS with minimal details', () => {
        const data = {
          updateMessage: 'Please check your email for updates',
        };

        const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

        expect(message).toContain('Travel AI');
        expect(message).toContain('check your email');
      });
    });

    describe('Alert', () => {
      it('should generate alert SMS', () => {
        const data = {
          alertType: 'Weather Warning',
          alertMessage: 'Severe weather expected at destination',
          bookingId: 'BOOK123',
        };

        const message = generateSMSMessage(SMS_TYPES.ALERT, data);

        expect(message).toContain('Travel AI ALERT');
        expect(message).toContain('Weather Warning');
        expect(message).toContain('Severe weather');
        expect(message).toContain('BOOK123');
      });
    });

    describe('Password Reset', () => {
      it('should generate password reset SMS with code', () => {
        const data = {
          resetCode: '123456',
        };

        const message = generateSMSMessage(SMS_TYPES.PASSWORD_RESET, data);

        expect(message).toContain('Travel AI');
        expect(message).toContain('Password reset');
        expect(message).toContain('123456');
      });

      it('should generate password reset SMS with URL', () => {
        const data = {
          resetUrl: 'https://travelai.com/reset/abc123',
        };

        const message = generateSMSMessage(SMS_TYPES.PASSWORD_RESET, data);

        expect(message).toContain('Travel AI');
        expect(message).toContain('Password reset');
        expect(message).toContain('https://travelai.com/reset/abc123');
      });
    });

    describe('Welcome', () => {
      it('should generate welcome SMS with user name', () => {
        const data = {
          userName: 'John',
        };

        const message = generateSMSMessage(SMS_TYPES.WELCOME, data);

        expect(message).toContain('Welcome to Travel AI');
        expect(message).toContain('John');
        expect(message).toContain('travelai.com');
      });

      it('should generate welcome SMS without user name', () => {
        const data = {};

        const message = generateSMSMessage(SMS_TYPES.WELCOME, data);

        expect(message).toContain('Welcome to Travel AI');
        expect(message).toContain('travelai.com');
      });
    });

    describe('General', () => {
      it('should generate general SMS', () => {
        const data = {
          message: 'This is a custom notification',
        };

        const message = generateSMSMessage(SMS_TYPES.GENERAL, data);

        expect(message).toBe('This is a custom notification');
      });

      it('should use default message if none provided', () => {
        const data = {};

        const message = generateSMSMessage(SMS_TYPES.GENERAL, data);

        expect(message).toBe('Travel AI notification');
      });
    });

    it('should truncate long messages automatically', () => {
      const data = {
        updateMessage: 'a'.repeat(200),
      };

      const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

      expect(message.length).toBeLessThanOrEqual(SMS_CONFIG.MAX_LENGTH);
    });
  });

  describe('validateSMSData', () => {
    it('should validate booking confirmation data', () => {
      const data = { bookingId: 'BOOK123' };
      const result = validateSMSData(SMS_TYPES.BOOKING_CONFIRMATION, data);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject booking confirmation without bookingId', () => {
      const data = {};
      const result = validateSMSData(SMS_TYPES.BOOKING_CONFIRMATION, data);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('bookingId is required');
    });

    it('should validate travel update data', () => {
      const data = { updateMessage: 'Flight delayed' };
      const result = validateSMSData(SMS_TYPES.TRAVEL_UPDATE, data);
      expect(result.valid).toBe(true);
    });

    it('should reject travel update without updateMessage', () => {
      const data = {};
      const result = validateSMSData(SMS_TYPES.TRAVEL_UPDATE, data);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('updateMessage is required');
    });

    it('should validate alert data', () => {
      const data = { alertMessage: 'Weather warning' };
      const result = validateSMSData(SMS_TYPES.ALERT, data);
      expect(result.valid).toBe(true);
    });

    it('should validate password reset with code', () => {
      const data = { resetCode: '123456' };
      const result = validateSMSData(SMS_TYPES.PASSWORD_RESET, data);
      expect(result.valid).toBe(true);
    });

    it('should validate password reset with URL', () => {
      const data = { resetUrl: 'https://example.com/reset' };
      const result = validateSMSData(SMS_TYPES.PASSWORD_RESET, data);
      expect(result.valid).toBe(true);
    });

    it('should reject password reset without code or URL', () => {
      const data = {};
      const result = validateSMSData(SMS_TYPES.PASSWORD_RESET, data);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('resetUrl or resetCode is required');
    });

    it('should validate general message data', () => {
      const data = { message: 'Custom message' };
      const result = validateSMSData(SMS_TYPES.GENERAL, data);
      expect(result.valid).toBe(true);
    });
  });

  describe('sendSMS', () => {
    const mockUser = {
      userId: 'user-123',
      phoneNumber: '+12025551234',
      name: 'Test User',
    };

    it('should send SMS successfully', async () => {
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const result = await sendSMS(
        mockUser,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123', destination: 'Paris' },
        mockLogger
      );

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('sms-msg-123');
      expect(snsClient.send).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith(
        'SMS sent successfully',
        expect.objectContaining({
          messageId: 'sms-msg-123',
        })
      );
    });

    it('should handle missing phone number', async () => {
      const userWithoutPhone = { ...mockUser, phoneNumber: null };

      const result = await sendSMS(
        userWithoutPhone,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('No phone number');
      expect(snsClient.send).not.toHaveBeenCalled();
    });

    it('should handle invalid phone number', async () => {
      const userWithInvalidPhone = { ...mockUser, phoneNumber: 'invalid' };

      const result = await sendSMS(
        userWithInvalidPhone,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid phone number format');
      expect(snsClient.send).not.toHaveBeenCalled();
    });

    it('should format phone number before sending', async () => {
      const userWithUnformattedPhone = {
        ...mockUser,
        phoneNumber: '(202) 555-1234',
      };

      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const result = await sendSMS(
        userWithUnformattedPhone,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(true);
      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          PhoneNumber: '+12025551234',
        })
      );
    });

    it('should retry on failure', async () => {
      snsClient.send
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const result = await sendSMS(
        mockUser,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('sms-msg-123');
      expect(result.attempt).toBe(3);
      expect(snsClient.send).toHaveBeenCalledTimes(3);
    });

    it('should fail after max retries', async () => {
      snsClient.send.mockRejectedValue(new Error('Network error'));

      const result = await sendSMS(
        mockUser,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Network error');
      expect(result.attempts).toBe(SMS_CONFIG.RETRY_ATTEMPTS);
      expect(snsClient.send).toHaveBeenCalledTimes(SMS_CONFIG.RETRY_ATTEMPTS);
    });

    it('should include SMS attributes', async () => {
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      await sendSMS(
        mockUser,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          MessageAttributes: expect.objectContaining({
            'AWS.SNS.SMS.SMSType': {
              DataType: 'String',
              StringValue: 'Transactional',
            },
            'AWS.SNS.SMS.SenderID': {
              DataType: 'String',
              StringValue: 'TravelAI',
            },
            'AWS.SNS.SMS.MaxPrice': {
              DataType: 'String',
              StringValue: '0.50',
            },
          }),
        })
      );
    });

    it('should mask phone number in logs', async () => {
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      await sendSMS(
        mockUser,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(mockLogger.debug).toHaveBeenCalledWith(
        'Sending SMS notification',
        expect.objectContaining({
          phoneNumber: '****1234',
        })
      );
    });

    it('should handle international phone numbers', async () => {
      const userWithUKPhone = {
        ...mockUser,
        phoneNumber: '+442071234567',
      };

      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      const result = await sendSMS(
        userWithUKPhone,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(true);
      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          PhoneNumber: '+442071234567',
        })
      );
    });

    it('should send different message types correctly', async () => {
      snsClient.send.mockResolvedValue({ MessageId: 'sms-msg-123' });

      // Test travel update
      await sendSMS(
        mockUser,
        SMS_TYPES.TRAVEL_UPDATE,
        { updateMessage: 'Flight delayed', bookingId: 'BOOK123' },
        mockLogger
      );

      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Message: expect.stringContaining('Flight delayed'),
        })
      );

      // Test welcome
      await sendSMS(mockUser, SMS_TYPES.WELCOME, { userName: 'John' }, mockLogger);

      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          Message: expect.stringContaining('Welcome to Travel AI'),
        })
      );
    });
  });
});

  describe('Edge cases and additional coverage', () => {
    let mockLogger;
    
    const mockUser = {
      userId: 'user-123',
      phoneNumber: '+12025551234',
      name: 'Test User',
    };

    beforeEach(() => {
      jest.clearAllMocks();

      mockLogger = {
        debug: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
      };
    });

    it('should use Promotional SMS type for alerts', async () => {
      snsClient.send.mockResolvedValueOnce({ MessageId: 'sms-msg-123' });

      await sendSMS(
        mockUser,
        SMS_TYPES.ALERT,
        { alertMessage: 'Test alert' },
        mockLogger
      );

      expect(snsClient.send).toHaveBeenCalledWith(
        expect.objectContaining({
          MessageAttributes: expect.objectContaining({
            'AWS.SNS.SMS.SMSType': {
              DataType: 'String',
              StringValue: 'Promotional',
            },
          }),
        })
      );
    });

    it('should handle phone numbers with uncommon country codes', () => {
      // Test with a less common country code
      const result = validateAndFormatPhoneNumber('+3721234567');
      // Should still be valid even if country code is uncommon
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+3721234567');
    });

    it('should handle very short phone numbers at minimum length', () => {
      const result = validateAndFormatPhoneNumber('+1234567');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+1234567');
    });

    it('should handle phone numbers at maximum length', () => {
      const result = validateAndFormatPhoneNumber('+123456789012345');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('+123456789012345');
    });

    it('should handle alert SMS without booking ID', () => {
      const data = {
        alertType: 'Security Alert',
        alertMessage: 'Unusual activity detected',
      };

      const message = generateSMSMessage(SMS_TYPES.ALERT, data);

      expect(message).toContain('Travel AI ALERT');
      expect(message).toContain('Security Alert');
      expect(message).not.toContain('Booking');
    });

    it('should handle travel update without booking ID', () => {
      const data = {
        updateType: 'System Maintenance',
        updateMessage: 'System will be down for maintenance',
      };

      const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

      expect(message).toContain('Travel AI');
      expect(message).toContain('System Maintenance');
      expect(message).not.toContain('Booking');
    });

    it('should handle password reset with both code and URL', () => {
      const data = {
        resetCode: '123456',
        resetUrl: 'https://example.com/reset',
      };

      const message = generateSMSMessage(SMS_TYPES.PASSWORD_RESET, data);

      expect(message).toContain('Travel AI');
      expect(message).toContain('123456');
      // Code takes precedence over URL
    });

    it('should handle booking confirmation without any optional fields', () => {
      const data = {
        bookingId: 'BOOK123',
      };

      const message = generateSMSMessage(SMS_TYPES.BOOKING_CONFIRMATION, data);

      expect(message).toContain('Travel AI');
      expect(message).toContain('Booking confirmed');
      expect(message).toContain('BOOK123');
    });

    it('should handle travel update without update type', () => {
      const data = {
        updateMessage: 'Important update',
        bookingId: 'BOOK123',
      };

      const message = generateSMSMessage(SMS_TYPES.TRAVEL_UPDATE, data);

      expect(message).toContain('Travel AI');
      expect(message).toContain('Important update');
      expect(message).toContain('BOOK123');
    });

    it('should handle alert without alert type', () => {
      const data = {
        alertMessage: 'Important alert',
        bookingId: 'BOOK123',
      };

      const message = generateSMSMessage(SMS_TYPES.ALERT, data);

      expect(message).toContain('Travel AI ALERT');
      expect(message).toContain('Important alert');
    });

    it('should validate general message without message field', () => {
      const data = {};
      const result = validateSMSData(SMS_TYPES.GENERAL, data);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('message is required');
    });

    it('should handle empty object data in message generation', () => {
      const message = generateSMSMessage(SMS_TYPES.GENERAL, {});
      expect(message).toBe('Travel AI notification');
    });

    it('should handle catch block in sendSMS', async () => {
      const userWithValidPhone = { ...mockUser };
      
      // Mock to throw an unexpected error
      snsClient.send.mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await sendSMS(
        userWithValidPhone,
        SMS_TYPES.BOOKING_CONFIRMATION,
        { bookingId: 'BOOK123' },
        mockLogger
      );

      expect(result.success).toBe(false);
      // The error is logged in the retry function, not the main catch block
      expect(mockLogger.error).toHaveBeenCalledWith(
        'SMS send failed',
        expect.objectContaining({
          error: expect.any(String),
        })
      );
    });
  });

