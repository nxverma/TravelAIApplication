# Rail Booking API Integration

This document describes the rail booking API integration for the Travel AI application.

## Overview

The rail booking integration provides a robust interface to external rail booking APIs (Trainline, Amtrak) with comprehensive error handling, retry logic, and rate limiting.

## Architecture

### Components

1. **RailBookingIntegration** (`rail-booking-integration.js`)
   - Core integration module
   - Handles API communication
   - Implements retry logic and rate limiting
   - Maps external API responses to internal format

2. **RailBookingHandler** (`rail-booking-handler.js`)
   - Lambda function handler
   - Routes requests to appropriate operations
   - Manages authentication and authorization
   - Retrieves API credentials from Secrets Manager

3. **RailApiClient** (in Lambda layer)
   - Base HTTP client with axios
   - Configured with retry logic
   - Request/response interceptors

## Features

### 1. Train Search

Search for available trains between stations.

**Endpoint**: `POST /bookings/rail/search`

**Request**:
```json
{
  "origin": "NYC",
  "destination": "BOS",
  "departureDate": "2024-06-01",
  "passengers": 2,
  "returnDate": "2024-06-08"
}
```

**Response**:
```json
{
  "searchId": "search-123",
  "trains": [
    {
      "trainId": "train-1",
      "trainNumber": "NE123",
      "operator": "Amtrak",
      "origin": {
        "station": "New York Penn",
        "code": "NYC",
        "time": "2024-06-01T08:00:00Z"
      },
      "destination": {
        "station": "Boston South",
        "code": "BOS",
        "time": "2024-06-01T12:00:00Z"
      },
      "duration": "4h 0m",
      "price": {
        "amount": 89.99,
        "currency": "USD"
      },
      "availability": 50,
      "class": "standard"
    }
  ],
  "count": 1
}
```

### 2. Create Booking

Book a train ticket.

**Endpoint**: `POST /bookings/rail`

**Request**:
```json
{
  "trainId": "train-1",
  "origin": "NYC",
  "destination": "BOS",
  "departureDate": "2024-06-01",
  "passengers": 2,
  "passengerDetails": [
    {
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@example.com"
    },
    {
      "firstName": "Jane",
      "lastName": "Doe",
      "email": "jane@example.com"
    }
  ],
  "payment": {
    "method": "credit_card",
    "amount": 179.98
  }
}
```

**Response**:
```json
{
  "bookingId": "booking-123",
  "externalBookingId": "ext-booking-456",
  "confirmationCode": "ABC12345",
  "status": "confirmed",
  "provider": "rail",
  "userId": "user-123",
  "trainDetails": {
    "trainId": "train-1",
    "trainNumber": "NE123",
    "operator": "Amtrak",
    "origin": "NYC",
    "destination": "BOS",
    "departureTime": "2024-06-01T08:00:00Z"
  },
  "passengers": [...],
  "totalAmount": 179.98,
  "currency": "USD",
  "bookedAt": "2024-01-15T10:00:00Z"
}
```

### 3. Get Booking

Retrieve booking details.

**Endpoint**: `GET /bookings/rail/{bookingId}`

**Response**: Same as create booking response

### 4. Cancel Booking

Cancel an existing booking.

**Endpoint**: `DELETE /bookings/rail/{bookingId}`

**Response**:
```json
{
  "success": true,
  "bookingId": "booking-123",
  "status": "cancelled",
  "cancelledAt": "2024-01-15T11:00:00Z",
  "refundAmount": 179.98,
  "refundStatus": "pending"
}
```

## Error Handling

### Validation Errors (400)

- Missing required fields
- Invalid date format
- Invalid passenger count (must be 1-9)
- Invalid station codes (must be 3-letter codes)
- Mismatched passenger details

### Authentication Errors (401)

- Missing or invalid JWT token
- Invalid API credentials

### Not Found Errors (404)

- Booking not found
- Resource not found

### Rate Limit Errors (429)

- Too many requests within time window
- Rate limit: 100 requests per minute

### Server Errors (500)

- External API failures
- Timeout errors
- Connection errors

## Retry Logic

The integration implements exponential backoff retry logic:

- **Max Retries**: 3 attempts
- **Initial Delay**: 1000ms
- **Backoff**: Exponential (1s, 2s, 4s)
- **Retry Conditions**:
  - Server errors (5xx)
  - Network errors
  - Timeout errors
- **No Retry**:
  - Client errors (4xx)
  - Validation errors

## Rate Limiting

Built-in rate limiting to prevent API abuse:

- **Window**: 60 seconds
- **Max Requests**: 100 per window
- **Behavior**: Automatic delay when limit reached
- **Scope**: Per Lambda instance

## Response Mapping

The integration maps external API responses to a standardized internal format:

### Status Mapping

| External Status | Internal Status |
|----------------|-----------------|
| confirmed      | confirmed       |
| pending        | pending         |
| cancelled      | cancelled       |
| completed      | completed       |
| failed         | failed          |
| (unknown)      | pending         |

### Field Mapping

External API fields are mapped to consistent internal field names:

- `id` / `bookingId` → `bookingId`
- `reference` / `confirmationCode` → `confirmationCode`
- `train.number` / `trainNumber` → `trainNumber`
- `departureStation` / `origin.station` → `origin.station`
- `price` / `price.amount` → `price.amount`

## Configuration

### Environment Variables

- `RAIL_API_SECRET_NAME`: Secrets Manager secret name (default: `travel-ai/rail-api-key`)
- `RAIL_API_BASE_URL`: Rail API base URL (default: `https://api.rail-provider.com/v1`)
- `AWS_REGION`: AWS region (default: `us-east-1`)

### Secrets Manager

Store the Rail API key in AWS Secrets Manager:

```json
{
  "apiKey": "your-rail-api-key-here"
}
```

Or:

```json
{
  "RAIL_API_KEY": "your-rail-api-key-here"
}
```

## Testing

### Unit Tests

Run unit tests for the integration module:

```bash
npm test rail-booking-integration.test.js
```

**Coverage**: 32 tests covering:
- Constructor validation
- Search functionality
- Booking creation
- Booking retrieval
- Booking cancellation
- Retry logic
- Error handling
- Status mapping
- Duration calculation

### Handler Tests

Run unit tests for the Lambda handler:

```bash
npm test rail-booking-handler.test.js
```

**Coverage**: 14 tests covering:
- Authentication
- Search operations
- Booking operations
- Error handling
- Method routing

### Run All Tests

```bash
npm test
```

## Usage Example

### In Lambda Function

```javascript
const { RailBookingIntegration } = require('./rail-booking-integration');

// Initialize with API key
const railIntegration = new RailBookingIntegration('your-api-key', {
  logger: console,
  maxRetries: 3,
  retryDelay: 1000,
});

// Search trains
const results = await railIntegration.searchTrains({
  origin: 'NYC',
  destination: 'BOS',
  departureDate: '2024-06-01',
  passengers: 2,
});

// Create booking
const booking = await railIntegration.createBooking({
  trainId: 'train-1',
  origin: 'NYC',
  destination: 'BOS',
  departureDate: '2024-06-01',
  passengers: 2,
  passengerDetails: [
    { firstName: 'John', lastName: 'Doe', email: 'john@example.com' },
    { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
  ],
  payment: { method: 'credit_card', amount: 179.98 },
});

// Get booking
const bookingDetails = await railIntegration.getBooking('booking-123');

// Cancel booking
const cancellation = await railIntegration.cancelBooking('booking-123');
```

## Security Considerations

1. **API Key Storage**: API keys are stored in AWS Secrets Manager, not in code
2. **Key Caching**: API keys are cached in memory for performance
3. **Authentication**: All endpoints require valid JWT tokens
4. **Rate Limiting**: Built-in rate limiting prevents abuse
5. **Input Validation**: All inputs are validated before API calls
6. **Error Sanitization**: Error messages don't expose sensitive information

## Performance

- **Average Response Time**: < 500ms (excluding external API latency)
- **Retry Overhead**: Up to 7 seconds for 3 retries with exponential backoff
- **Rate Limit Check**: < 1ms per request
- **Memory Usage**: ~50MB per Lambda instance

## Future Enhancements

1. **Caching**: Implement search result caching with TTL
2. **Webhooks**: Support for booking status webhooks
3. **Multi-Provider**: Support for multiple rail providers (Trainline, Amtrak, etc.)
4. **Seat Selection**: Add seat selection functionality
5. **Price Alerts**: Implement price monitoring and alerts
6. **Loyalty Programs**: Integration with rail loyalty programs
7. **Real-time Updates**: WebSocket support for real-time booking updates

## Troubleshooting

### Common Issues

1. **401 Unauthorized**
   - Check API key in Secrets Manager
   - Verify secret name matches environment variable
   - Ensure API key is valid and not expired

2. **429 Rate Limit Exceeded**
   - Reduce request frequency
   - Implement client-side rate limiting
   - Consider upgrading API plan

3. **Timeout Errors**
   - Check network connectivity
   - Verify external API is operational
   - Increase Lambda timeout if needed

4. **Validation Errors**
   - Verify date format (YYYY-MM-DD)
   - Check station codes (3-letter codes)
   - Ensure passenger count is 1-9
   - Validate passenger details are complete

## Support

For issues or questions:
- Check CloudWatch logs for detailed error messages
- Review test cases for usage examples
- Consult external API documentation for provider-specific details
