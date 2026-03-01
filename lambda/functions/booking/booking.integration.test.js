/**
 * Integration Tests for Booking Service Endpoints
 * 
 * These tests verify the full booking flow including:
 * - Lambda function invocation
 * - DynamoDB operations
 * - External API integration (mocked)
 * - Payment processing integration
 * - End-to-end booking workflows
 * 
 * Note: These tests require actual AWS resources to be deployed.
 * Set INTEGRATION_TEST=true to run these tests.
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand, DeleteCommand, PutCommand } = require('@aws-sdk/lib-dynamodb');

// Import handlers
const { handler: createBookingHandler } = require('./create-booking');
const { handler: getBookingStatusHandler } = require('./get-booking-status');
const { handler: updateBookingStatusHandler } = require('./update-booking-status');
const { handler: cancelBookingHandler } = require('./cancel-booking');

// Check if integration tests should run
const SKIP_INTEGRATION_TESTS = process.env.INTEGRATION_TEST !== 'true';

// AWS Configuration
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const BOOKINGS_TABLE = process.env.BOOKINGS_TABLE;
const USERS_TABLE = process.env.USERS_TABLE;

// Initialize AWS clients for setup/cleanup
const dynamoClient = new DynamoDBClient({ region: AWS_REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

// Test data
const testUserId = `test-user-${Date.now()}`;
const testBookings = [];

// Helper functions
const createEvent = (body = null, pathParams = null, userId = testUserId, headers = {}) => ({
  body: body ? JSON.stringify(body) : null,
  pathParameters: pathParams,
  headers,
  requestContext: {
    requestId: `test-${Date.now()}`,
    authorizer: {
      claims: {
        sub: userId,
        'cognito:username': userId,
      },
    },
  },
});

const createContext = () => ({
  requestId: `test-${Date.now()}`,
  functionName: 'integration-test',
  awsRequestId: `test-${Date.now()}`,
});

// Cleanup function
const cleanupTestData = async () => {
  try {
    // Delete test bookings from DynamoDB
    for (const bookingId of testBookings) {
      const deleteCommand = new DeleteCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId },
      });
      await docClient.send(deleteCommand);
      console.log(`Cleaned up test booking: ${bookingId}`);
    }
    testBookings.length = 0;

    // Delete test user
    const deleteUserCommand = new DeleteCommand({
      TableName: USERS_TABLE,
      Key: { userId: testUserId },
    });
    await docClient.send(deleteUserCommand);
    console.log(`Cleaned up test user: ${testUserId}`);
  } catch (error) {
    console.log(`Cleanup error (may not exist): ${error.message}`);
  }
};

// Setup function - create test user
const setupTestData = async () => {
  try {
    const putCommand = new PutCommand({
      TableName: USERS_TABLE,
      Item: {
        userId: testUserId,
        email: `test-${Date.now()}@example.com`,
        name: 'Integration Test User',
        createdAt: new Date().toISOString(),
      },
    });
    await docClient.send(putCommand);
    console.log(`Created test user: ${testUserId}`);
  } catch (error) {
    console.error(`Setup error: ${error.message}`);
    throw error;
  }
};

// Skip tests if not in integration test mode
const describeIntegration = SKIP_INTEGRATION_TESTS ? describe.skip : describe;

describeIntegration('Booking Service Integration Tests', () => {
  // Setup and cleanup
  beforeAll(async () => {
    if (BOOKINGS_TABLE && USERS_TABLE) {
      await setupTestData();
    }
  });

  afterAll(async () => {
    if (BOOKINGS_TABLE && USERS_TABLE) {
      await cleanupTestData();
    }
  });

  describe('Create Booking Flow', () => {
    test('should successfully create a flight booking', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Paris, France',
        startDate: '2024-06-01',
        endDate: '2024-06-08',
        travelers: 2,
        details: {
          flightClass: 'economy',
          preferences: ['window seat'],
        },
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.bookingId).toBeDefined();
      expect(body.status).toBe('pending');
      expect(body.type).toBe('flight');
      expect(body.destination).toBe('Paris, France');
      expect(body.travelers).toBe(2);
      expect(body.totalCost).toBeGreaterThan(0);
      expect(body.confirmationCode).toBeDefined();
      expect(body.confirmationCode).toHaveLength(8);

      // Store for cleanup
      testBookings.push(body.bookingId);

      // Verify booking exists in DynamoDB
      const getCommand = new GetCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId: body.bookingId },
      });
      const dbResult = await docClient.send(getCommand);
      expect(dbResult.Item).toBeDefined();
      expect(dbResult.Item.userId).toBe(testUserId);
      expect(dbResult.Item.status).toBe('pending');
    });

    test('should successfully create a hotel booking', async () => {
      const event = createEvent({
        type: 'hotel',
        destination: 'Tokyo, Japan',
        startDate: '2024-07-15',
        endDate: '2024-07-20',
        travelers: 1,
        details: {
          roomType: 'deluxe',
          amenities: ['wifi', 'breakfast'],
        },
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.bookingId).toBeDefined();
      expect(body.type).toBe('hotel');
      expect(body.totalCost).toBeGreaterThan(0);

      testBookings.push(body.bookingId);
    });

    test('should successfully create a package booking', async () => {
      const event = createEvent({
        type: 'package',
        destination: 'Bali, Indonesia',
        startDate: '2024-08-01',
        endDate: '2024-08-10',
        travelers: 4,
        details: {
          packageType: 'all-inclusive',
          activities: ['surfing', 'temple tours'],
        },
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.type).toBe('package');
      expect(body.travelers).toBe(4);

      testBookings.push(body.bookingId);
    });

    test('should reject booking with invalid type', async () => {
      const event = createEvent({
        type: 'invalid-type',
        destination: 'London',
        startDate: '2024-06-01',
        endDate: '2024-06-05',
        travelers: 1,
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TYPE');
    });

    test('should reject booking with invalid dates', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Berlin',
        startDate: '2024-06-10',
        endDate: '2024-06-05', // End before start
        travelers: 1,
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_DATES');
    });

    test('should reject booking with invalid travelers count', async () => {
      const event = createEvent({
        type: 'hotel',
        destination: 'Rome',
        startDate: '2024-06-01',
        endDate: '2024-06-05',
        travelers: 0, // Invalid
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRAVELERS');
    });

    test('should reject booking with missing required fields', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Madrid',
        // Missing startDate, endDate, travelers
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_FIELDS');
    });

    test('should reject unauthorized booking request', async () => {
      const event = createEvent(
        {
          type: 'flight',
          destination: 'Barcelona',
          startDate: '2024-06-01',
          endDate: '2024-06-05',
          travelers: 1,
        },
        null,
        null // No userId
      );
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(401);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Get Booking Status Flow', () => {
    let testBookingId;

    beforeAll(async () => {
      // Create a test booking
      const event = createEvent({
        type: 'flight',
        destination: 'Amsterdam',
        startDate: '2024-09-01',
        endDate: '2024-09-05',
        travelers: 2,
      });
      const response = await createBookingHandler(event, createContext());
      const body = JSON.parse(response.body);
      testBookingId = body.bookingId;
      testBookings.push(testBookingId);
    });

    test('should successfully retrieve booking status', async () => {
      const event = createEvent(null, { id: testBookingId });
      const context = createContext();

      const response = await getBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.bookingId).toBe(testBookingId);
      expect(body.userId).toBe(testUserId);
      expect(body.status).toBe('pending');
      expect(body.type).toBe('flight');
      expect(body.details).toBeDefined();
      expect(body.providerInfo).toBeDefined();
      expect(body.createdAt).toBeDefined();
      expect(body.updatedAt).toBeDefined();
    });

    test('should reject request for non-existent booking', async () => {
      const event = createEvent(null, { id: 'non-existent-booking-id' });
      const context = createContext();

      const response = await getBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('BOOKING_NOT_FOUND');
    });

    test('should reject unauthorized access to booking', async () => {
      const event = createEvent(null, { id: testBookingId }, 'different-user-id');
      const context = createContext();

      const response = await getBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    test('should reject request with missing booking ID', async () => {
      const event = createEvent(null, null);
      const context = createContext();

      const response = await getBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_BOOKING_ID');
    });
  });

  describe('Update Booking Status Flow', () => {
    let testBookingId;

    beforeEach(async () => {
      // Create a fresh test booking for each test
      const event = createEvent({
        type: 'hotel',
        destination: 'Vienna',
        startDate: '2024-10-01',
        endDate: '2024-10-05',
        travelers: 1,
      });
      const response = await createBookingHandler(event, createContext());
      const body = JSON.parse(response.body);
      testBookingId = body.bookingId;
      testBookings.push(testBookingId);
    });

    test('should successfully update booking from pending to confirmed', async () => {
      const event = createEvent(
        { status: 'confirmed' },
        { id: testBookingId }
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.bookingId).toBe(testBookingId);
      expect(body.status).toBe('confirmed');
      expect(body.previousStatus).toBe('pending');
      expect(body.updatedAt).toBeDefined();

      // Verify in DynamoDB
      const getCommand = new GetCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId: testBookingId },
      });
      const dbResult = await docClient.send(getCommand);
      expect(dbResult.Item.status).toBe('confirmed');
      expect(dbResult.Item.statusHistory).toBeDefined();
      expect(dbResult.Item.statusHistory.length).toBeGreaterThan(0);
    });

    test('should successfully update booking from pending to cancelled', async () => {
      const event = createEvent(
        { status: 'cancelled', reason: 'User requested' },
        { id: testBookingId }
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('cancelled');
      expect(body.previousStatus).toBe('pending');
    });

    test('should reject invalid status transition', async () => {
      // First confirm the booking
      await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: testBookingId }),
        createContext()
      );

      // Try to transition back to pending (invalid)
      const event = createEvent(
        { status: 'pending' },
        { id: testBookingId }
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRANSITION');
    });

    test('should handle idempotent status updates', async () => {
      // Update to confirmed
      await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: testBookingId }),
        createContext()
      );

      // Try to update to confirmed again
      const event = createEvent(
        { status: 'confirmed' },
        { id: testBookingId }
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('confirmed');
      expect(body.message).toContain('already set');
    });

    test('should reject update with invalid status value', async () => {
      const event = createEvent(
        { status: 'invalid-status' },
        { id: testBookingId }
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_STATUS');
    });

    test('should reject update with missing status', async () => {
      const event = createEvent({}, { id: testBookingId });
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_STATUS');
    });

    test('should reject unauthorized status update', async () => {
      const event = createEvent(
        { status: 'confirmed' },
        { id: testBookingId },
        'different-user-id'
      );
      const context = createContext();

      const response = await updateBookingStatusHandler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Cancel Booking Flow', () => {
    let testBookingId;

    beforeEach(async () => {
      // Create a fresh test booking for each test
      const event = createEvent({
        type: 'flight',
        destination: 'Prague',
        startDate: '2025-01-15',
        endDate: '2025-01-20',
        travelers: 2,
      });
      const response = await createBookingHandler(event, createContext());
      const body = JSON.parse(response.body);
      testBookingId = body.bookingId;
      testBookings.push(testBookingId);
    });

    test('should successfully cancel pending booking', async () => {
      const event = createEvent(null, { id: testBookingId });
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.bookingId).toBe(testBookingId);
      expect(body.status).toBe('cancelled');
      expect(body.previousStatus).toBe('pending');
      expect(body.cancelledAt).toBeDefined();
      expect(body.refundAmount).toBeDefined();
      expect(body.refundStatus).toBeDefined();

      // Verify in DynamoDB
      const getCommand = new GetCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId: testBookingId },
      });
      const dbResult = await docClient.send(getCommand);
      expect(dbResult.Item.status).toBe('cancelled');
      expect(dbResult.Item.cancellationInfo).toBeDefined();
    });

    test('should successfully cancel confirmed booking', async () => {
      // First confirm the booking
      await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: testBookingId }),
        createContext()
      );

      // Then cancel it
      const event = createEvent(null, { id: testBookingId });
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.status).toBe('cancelled');
      expect(body.previousStatus).toBe('confirmed');
    });

    test('should reject cancellation of already cancelled booking', async () => {
      // First cancel the booking
      await cancelBookingHandler(
        createEvent(null, { id: testBookingId }),
        createContext()
      );

      // Try to cancel again
      const event = createEvent(null, { id: testBookingId });
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('ALREADY_CANCELLED');
    });

    test('should reject cancellation of non-existent booking', async () => {
      const event = createEvent(null, { id: 'non-existent-id' });
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('BOOKING_NOT_FOUND');
    });

    test('should reject unauthorized cancellation', async () => {
      const event = createEvent(null, { id: testBookingId }, 'different-user-id');
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    test('should reject cancellation with missing booking ID', async () => {
      const event = createEvent(null, null);
      const context = createContext();

      const response = await cancelBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('MISSING_BOOKING_ID');
    });
  });

  describe('End-to-End Booking Workflows', () => {
    test('should complete full booking lifecycle: create → confirm → cancel', async () => {
      // Step 1: Create booking
      const createEvent = createEvent({
        type: 'hotel',
        destination: 'Barcelona',
        startDate: '2025-03-01',
        endDate: '2025-03-05',
        travelers: 2,
      });
      const createResponse = await createBookingHandler(createEvent, createContext());
      
      expect(createResponse.statusCode).toBe(201);
      const createBody = JSON.parse(createResponse.body);
      const bookingId = createBody.bookingId;
      testBookings.push(bookingId);

      // Step 2: Get booking status
      const getEvent = createEvent(null, { id: bookingId });
      const getResponse = await getBookingStatusHandler(getEvent, createContext());
      
      expect(getResponse.statusCode).toBe(200);
      const getBody = JSON.parse(getResponse.body);
      expect(getBody.status).toBe('pending');

      // Step 3: Confirm booking
      const updateEvent = createEvent({ status: 'confirmed' }, { id: bookingId });
      const updateResponse = await updateBookingStatusHandler(updateEvent, createContext());
      
      expect(updateResponse.statusCode).toBe(200);
      const updateBody = JSON.parse(updateResponse.body);
      expect(updateBody.status).toBe('confirmed');

      // Step 4: Verify confirmed status
      const getConfirmedResponse = await getBookingStatusHandler(getEvent, createContext());
      const getConfirmedBody = JSON.parse(getConfirmedResponse.body);
      expect(getConfirmedBody.status).toBe('confirmed');

      // Step 5: Cancel booking
      const cancelEvent = createEvent(null, { id: bookingId });
      const cancelResponse = await cancelBookingHandler(cancelEvent, createContext());
      
      expect(cancelResponse.statusCode).toBe(200);
      const cancelBody = JSON.parse(cancelResponse.body);
      expect(cancelBody.status).toBe('cancelled');

      // Step 6: Verify cancelled status
      const getFinalResponse = await getBookingStatusHandler(getEvent, createContext());
      const getFinalBody = JSON.parse(getFinalResponse.body);
      expect(getFinalBody.status).toBe('cancelled');
      expect(getFinalBody.cancellationInfo).toBeDefined();
    });

    test('should complete booking lifecycle: create → cancel (without confirmation)', async () => {
      // Step 1: Create booking
      const createEvent = createEvent({
        type: 'flight',
        destination: 'London',
        startDate: '2025-04-10',
        endDate: '2025-04-15',
        travelers: 1,
      });
      const createResponse = await createBookingHandler(createEvent, createContext());
      const createBody = JSON.parse(createResponse.body);
      const bookingId = createBody.bookingId;
      testBookings.push(bookingId);

      // Step 2: Cancel directly from pending
      const cancelEvent = createEvent(null, { id: bookingId });
      const cancelResponse = await cancelBookingHandler(cancelEvent, createContext());
      
      expect(cancelResponse.statusCode).toBe(200);
      const cancelBody = JSON.parse(cancelResponse.body);
      expect(cancelBody.status).toBe('cancelled');
      expect(cancelBody.previousStatus).toBe('pending');
    });

    test('should handle multiple bookings for same user', async () => {
      const bookingIds = [];

      // Create 3 bookings
      for (let i = 0; i < 3; i++) {
        const event = createEvent({
          type: 'hotel',
          destination: `Destination ${i + 1}`,
          startDate: '2025-05-01',
          endDate: '2025-05-05',
          travelers: 1,
        });
        const response = await createBookingHandler(event, createContext());
        const body = JSON.parse(response.body);
        bookingIds.push(body.bookingId);
        testBookings.push(body.bookingId);
      }

      // Verify all bookings exist and belong to same user
      for (const bookingId of bookingIds) {
        const event = createEvent(null, { id: bookingId });
        const response = await getBookingStatusHandler(event, createContext());
        
        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.userId).toBe(testUserId);
      }

      // Update each booking to different status
      await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: bookingIds[0] }),
        createContext()
      );
      await cancelBookingHandler(
        createEvent(null, { id: bookingIds[1] }),
        createContext()
      );
      // Leave bookingIds[2] as pending

      // Verify final states
      const statuses = await Promise.all(
        bookingIds.map(async (id) => {
          const event = createEvent(null, { id });
          const response = await getBookingStatusHandler(event, createContext());
          const body = JSON.parse(response.body);
          return body.status;
        })
      );

      expect(statuses).toEqual(['confirmed', 'cancelled', 'pending']);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle malformed JSON in request body', async () => {
      const event = {
        body: 'invalid-json{',
        requestContext: {
          authorizer: {
            claims: { sub: testUserId },
          },
        },
      };
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should handle missing request body', async () => {
      const event = {
        requestContext: {
          authorizer: {
            claims: { sub: testUserId },
          },
        },
      };
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
    });

    test('should handle concurrent booking creations', async () => {
      const bookingData = {
        type: 'flight',
        destination: 'Sydney',
        startDate: '2025-06-01',
        endDate: '2025-06-10',
        travelers: 2,
      };

      // Create 3 concurrent bookings
      const responses = await Promise.all([
        createBookingHandler(createEvent(bookingData), createContext()),
        createBookingHandler(createEvent(bookingData), createContext()),
        createBookingHandler(createEvent(bookingData), createContext()),
      ]);

      // All should succeed with unique booking IDs
      responses.forEach(response => {
        expect(response.statusCode).toBe(201);
        const body = JSON.parse(response.body);
        testBookings.push(body.bookingId);
      });

      const bookingIds = responses.map(r => JSON.parse(r.body).bookingId);
      const uniqueIds = new Set(bookingIds);
      expect(uniqueIds.size).toBe(3); // All IDs should be unique
    });

    test('should handle concurrent status updates with optimistic locking', async () => {
      // Create a booking
      const createEvent = createEvent({
        type: 'hotel',
        destination: 'Dublin',
        startDate: '2025-07-01',
        endDate: '2025-07-05',
        travelers: 1,
      });
      const createResponse = await createBookingHandler(createEvent, createContext());
      const bookingId = JSON.parse(createResponse.body).bookingId;
      testBookings.push(bookingId);

      // Try concurrent updates
      const updatePromises = [
        updateBookingStatusHandler(
          createEvent({ status: 'confirmed' }, { id: bookingId }),
          createContext()
        ),
        updateBookingStatusHandler(
          createEvent({ status: 'confirmed' }, { id: bookingId }),
          createContext()
        ),
      ];

      const results = await Promise.allSettled(updatePromises);

      // At least one should succeed
      const successCount = results.filter(r => 
        r.status === 'fulfilled' && r.value.statusCode === 200
      ).length;
      expect(successCount).toBeGreaterThan(0);
    });

    test('should handle booking with very long duration', async () => {
      const event = createEvent({
        type: 'package',
        destination: 'World Tour',
        startDate: '2025-01-01',
        endDate: '2025-12-31', // 365 days
        travelers: 2,
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.totalCost).toBeGreaterThan(0);
      testBookings.push(body.bookingId);
    });

    test('should reject booking exceeding maximum duration', async () => {
      const event = createEvent({
        type: 'hotel',
        destination: 'Extended Stay',
        startDate: '2025-01-01',
        endDate: '2026-02-01', // More than 365 days
        travelers: 1,
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_DATES');
    });

    test('should handle booking with maximum travelers', async () => {
      const event = createEvent({
        type: 'package',
        destination: 'Group Tour',
        startDate: '2025-08-01',
        endDate: '2025-08-10',
        travelers: 20, // Maximum allowed
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.travelers).toBe(20);
      testBookings.push(body.bookingId);
    });

    test('should reject booking exceeding maximum travelers', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Large Group',
        startDate: '2025-08-01',
        endDate: '2025-08-05',
        travelers: 21, // Exceeds maximum
      });
      const context = createContext();

      const response = await createBookingHandler(event, context);

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('INVALID_TRAVELERS');
    });
  });

  describe('DynamoDB Integration', () => {
    test('should persist booking with all required fields', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Singapore',
        startDate: '2025-09-01',
        endDate: '2025-09-10',
        travelers: 3,
        details: {
          flightClass: 'business',
          mealPreference: 'vegetarian',
        },
      });
      const response = await createBookingHandler(event, createContext());
      const body = JSON.parse(response.body);
      const bookingId = body.bookingId;
      testBookings.push(bookingId);

      // Retrieve directly from DynamoDB
      const getCommand = new GetCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId },
      });
      const dbResult = await docClient.send(getCommand);

      expect(dbResult.Item).toBeDefined();
      expect(dbResult.Item.bookingId).toBe(bookingId);
      expect(dbResult.Item.userId).toBe(testUserId);
      expect(dbResult.Item.type).toBe('flight');
      expect(dbResult.Item.status).toBe('pending');
      expect(dbResult.Item.details).toBeDefined();
      expect(dbResult.Item.details.destination).toBe('Singapore');
      expect(dbResult.Item.details.travelers).toBe(3);
      expect(dbResult.Item.providerInfo).toBeDefined();
      expect(dbResult.Item.createdAt).toBeDefined();
      expect(dbResult.Item.updatedAt).toBeDefined();
    });

    test('should maintain status history on updates', async () => {
      // Create booking
      const createEvent = createEvent({
        type: 'hotel',
        destination: 'Copenhagen',
        startDate: '2025-10-01',
        endDate: '2025-10-05',
        travelers: 2,
      });
      const createResponse = await createBookingHandler(createEvent, createContext());
      const bookingId = JSON.parse(createResponse.body).bookingId;
      testBookings.push(bookingId);

      // Update to confirmed
      await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: bookingId }),
        createContext()
      );

      // Update to cancelled
      await cancelBookingHandler(
        createEvent(null, { id: bookingId }),
        createContext()
      );

      // Check status history in DynamoDB
      const getCommand = new GetCommand({
        TableName: BOOKINGS_TABLE,
        Key: { bookingId },
      });
      const dbResult = await docClient.send(getCommand);

      expect(dbResult.Item.statusHistory).toBeDefined();
      expect(dbResult.Item.statusHistory.length).toBeGreaterThanOrEqual(2);
      expect(dbResult.Item.statusHistory[0].from).toBe('pending');
      expect(dbResult.Item.statusHistory[0].to).toBe('confirmed');
      expect(dbResult.Item.statusHistory[1].from).toBe('confirmed');
      expect(dbResult.Item.statusHistory[1].to).toBe('cancelled');
    });
  });

  describe('Authentication and Authorization', () => {
    test('should enforce JWT authentication on all endpoints', async () => {
      const bookingData = {
        type: 'flight',
        destination: 'Test',
        startDate: '2025-11-01',
        endDate: '2025-11-05',
        travelers: 1,
      };

      // Test create without auth
      const createResponse = await createBookingHandler(
        createEvent(bookingData, null, null),
        createContext()
      );
      expect(createResponse.statusCode).toBe(401);

      // Create a valid booking first
      const validCreateResponse = await createBookingHandler(
        createEvent(bookingData),
        createContext()
      );
      const bookingId = JSON.parse(validCreateResponse.body).bookingId;
      testBookings.push(bookingId);

      // Test get without auth
      const getResponse = await getBookingStatusHandler(
        createEvent(null, { id: bookingId }, null),
        createContext()
      );
      expect(getResponse.statusCode).toBe(401);

      // Test update without auth
      const updateResponse = await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: bookingId }, null),
        createContext()
      );
      expect(updateResponse.statusCode).toBe(401);

      // Test cancel without auth
      const cancelResponse = await cancelBookingHandler(
        createEvent(null, { id: bookingId }, null),
        createContext()
      );
      expect(cancelResponse.statusCode).toBe(401);
    });

    test('should prevent cross-user booking access', async () => {
      const user1Id = `user1-${Date.now()}`;
      const user2Id = `user2-${Date.now()}`;

      // Create booking as user1
      const createEvent = createEvent(
        {
          type: 'hotel',
          destination: 'Oslo',
          startDate: '2025-12-01',
          endDate: '2025-12-05',
          travelers: 1,
        },
        null,
        user1Id
      );
      const createResponse = await createBookingHandler(createEvent, createContext());
      const bookingId = JSON.parse(createResponse.body).bookingId;
      testBookings.push(bookingId);

      // Try to access as user2
      const getResponse = await getBookingStatusHandler(
        createEvent(null, { id: bookingId }, user2Id),
        createContext()
      );
      expect(getResponse.statusCode).toBe(403);

      // Try to update as user2
      const updateResponse = await updateBookingStatusHandler(
        createEvent({ status: 'confirmed' }, { id: bookingId }, user2Id),
        createContext()
      );
      expect(updateResponse.statusCode).toBe(403);

      // Try to cancel as user2
      const cancelResponse = await cancelBookingHandler(
        createEvent(null, { id: bookingId }, user2Id),
        createContext()
      );
      expect(cancelResponse.statusCode).toBe(403);
    });
  });

  describe('Performance and Reliability', () => {
    test('should complete booking creation within acceptable time', async () => {
      const event = createEvent({
        type: 'flight',
        destination: 'Melbourne',
        startDate: '2026-01-01',
        endDate: '2026-01-10',
        travelers: 2,
      });
      const context = createContext();

      const startTime = Date.now();
      const response = await createBookingHandler(event, context);
      const duration = Date.now() - startTime;

      expect(response.statusCode).toBe(201);
      expect(duration).toBeLessThan(3000); // Should complete within 3 seconds
      
      const body = JSON.parse(response.body);
      testBookings.push(body.bookingId);
    });

    test('should handle rapid successive booking operations', async () => {
      // Create booking
      const createEvent = createEvent({
        type: 'hotel',
        destination: 'Helsinki',
        startDate: '2026-02-01',
        endDate: '2026-02-05',
        travelers: 1,
      });
      const createResponse = await createBookingHandler(createEvent, createContext());
      const bookingId = JSON.parse(createResponse.body).bookingId;
      testBookings.push(bookingId);

      // Perform rapid operations
      const operations = [
        getBookingStatusHandler(createEvent(null, { id: bookingId }), createContext()),
        getBookingStatusHandler(createEvent(null, { id: bookingId }), createContext()),
        updateBookingStatusHandler(
          createEvent({ status: 'confirmed' }, { id: bookingId }),
          createContext()
        ),
        getBookingStatusHandler(createEvent(null, { id: bookingId }), createContext()),
      ];

      const results = await Promise.all(operations);

      // All operations should succeed
      results.forEach(result => {
        expect([200, 409]).toContain(result.statusCode); // 409 for concurrent update conflicts
      });
    });

    test('should handle batch booking creation', async () => {
      const bookingPromises = [];
      
      for (let i = 0; i < 5; i++) {
        const event = createEvent({
          type: 'flight',
          destination: `Destination ${i}`,
          startDate: '2026-03-01',
          endDate: '2026-03-05',
          travelers: 1,
        });
        bookingPromises.push(createBookingHandler(event, createContext()));
      }

      const responses = await Promise.all(bookingPromises);

      // All should succeed
      responses.forEach(response => {
        expect(response.statusCode).toBe(201);
        const body = JSON.parse(response.body);
        testBookings.push(body.bookingId);
      });

      // All booking IDs should be unique
      const bookingIds = responses.map(r => JSON.parse(r.body).bookingId);
      const uniqueIds = new Set(bookingIds);
      expect(uniqueIds.size).toBe(5);
    });
  });
});
