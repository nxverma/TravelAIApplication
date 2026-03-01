# Booking Service Lambda Functions

This directory contains Lambda functions for the Travel AI booking service.

## Functions

### create-booking.js

Handles creating new bookings in DynamoDB.

**Endpoint**: `POST /bookings`

**Authentication**: Required (JWT token)

**Request Body**:
```json
{
  "type": "flight|hotel|package",
  "destination": "Paris, France",
  "startDate": "2024-06-01",
  "endDate": "2024-06-08",
  "travelers": 2,
  "details": {
    "flightNumber": "AA123",
    "airline": "American Airlines",
    "destinationMultiplier": 1.5,
    "additionalCosts": 100
  }
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "data": {
    "bookingId": "uuid-v4",
    "status": "pending",
    "type": "flight",
    "destination": "Paris, France",
    "startDate": "2024-06-01",
    "endDate": "2024-06-08",
    "travelers": 2,
    "totalCost": 400.00,
    "confirmationCode": "ABC12345",
    "createdAt": "2024-01-15T10:00:00.000Z",
    "message": "Booking created successfully"
  }
}
```

### rail-booking-handler.js

Handles rail booking operations through external API integration.

**Endpoints**:
- `POST /bookings/rail/search` - Search for available trains
- `POST /bookings/rail` - Create a rail booking
- `GET /bookings/rail/{id}` - Get rail booking details
- `DELETE /bookings/rail/{id}` - Cancel a rail booking

**Features**:
- Integration with external rail APIs (Trainline, Amtrak)
- Automatic retry logic with exponential backoff
- Rate limiting (100 requests per minute)
- Comprehensive error handling
- Response mapping to internal format

See [RAIL_BOOKING_INTEGRATION.md](./RAIL_BOOKING_INTEGRATION.md) for detailed documentation.

## Features

### Booking Validation
- Validates booking type (flight, hotel, package)
- Validates date format (YYYY-MM-DD)
- Ensures start date is not in the past
- Ensures end date is after start date
- Validates booking duration (max 365 days)
- Validates travelers count (1-20)
- Verifies user exists before creating booking

### Cost Calculation
- **Flight**: Base rate × travelers
- **Hotel**: Base rate × duration (days) × travelers
- **Package**: Base rate × duration (days) × travelers
- Supports destination multiplier for premium locations
- Supports additional costs (taxes, fees, etc.)

### Booking Data
- Generates unique booking ID (UUID v4)
- Generates 8-character confirmation code
- Sets initial status to "pending"
- Records creation and update timestamps
- Stores booking details and provider information

## Environment Variables

- `BOOKINGS_TABLE`: DynamoDB table name for bookings
- `USERS_TABLE`: DynamoDB table name for users
- `AWS_REGION`: AWS region (default: us-east-1)

## Testing

The booking service has comprehensive unit test coverage exceeding 93% across all modules.

### Quick Start

Run all tests with coverage:
```bash
npm run test:coverage
```

Or use the test runner script:
```bash
./run-tests.sh
```

### Test Commands

Run all tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

Run specific test file:
```bash
npm test -- create-booking.test.js
```

Run with verbose output:
```bash
npm test -- --verbose
```

### Test Coverage

**Overall Coverage: 93.86%**
- Statements: 93.86%
- Branches: 87.48%
- Functions: 97.05%
- Lines: 93.80%

### Test Files

- `create-booking.test.js` (22 tests) - Booking creation and validation
- `get-booking-status.test.js` (15 tests) - Booking retrieval
- `update-booking-status.test.js` (26 tests) - Status management
- `cancel-booking.test.js` (18 tests) - Cancellation logic
- `rail-booking-integration.test.js` (34 tests) - Rail API integration
- `bus-booking-integration.test.js` (44 tests) - Bus API integration
- `hotel-booking-integration.test.js` (49 tests) - Hotel API integration
- `rail-booking-handler.test.js` (14 tests) - Rail Lambda handler
- `payment-processor.test.js` (34 tests) - Payment processing
- `payment-webhook-handler.test.js` (17 tests) - Webhook handling

**Total: 271 tests**

For detailed test documentation, see [TEST_DOCUMENTATION.md](./TEST_DOCUMENTATION.md).

## Error Codes

- `UNAUTHORIZED`: Missing or invalid authentication
- `MISSING_FIELDS`: Required fields missing from request
- `INVALID_TYPE`: Invalid booking type
- `INVALID_DATES`: Invalid date format or date range
- `INVALID_TRAVELERS`: Invalid travelers count
- `USER_NOT_FOUND`: User does not exist
- `INVALID_JSON`: Malformed request body
- `BOOKING_FAILED`: Generic booking creation failure

## Dependencies

- `@aws-sdk/client-dynamodb`: DynamoDB client
- `@aws-sdk/lib-dynamodb`: DynamoDB document client
- `uuid`: UUID generation for booking IDs
- Lambda layers:
  - `/opt/nodejs/index` (AWS SDK clients)
  - `/opt/nodejs/index` (Common utilities)

## Future Enhancements

- ~~Integration with external booking APIs (rail, bus, hotel)~~ ✅ Rail booking integration completed
- Payment processing integration
- Email confirmation notifications
- Booking modification and cancellation
- Real-time availability checking
- Price optimization algorithms
- Bus booking API integration
- Hotel booking API integration
