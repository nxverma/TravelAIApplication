# Travel AI API - Quick Reference

## Base URLs

- **Dev**: `https://api-dev.travelai.com/v1`
- **Staging**: `https://api-staging.travelai.com/v1`
- **Production**: `https://api.travelai.com/v1`

## Authentication

```http
Authorization: Bearer <access_token>
```

## Endpoints Summary

### Authentication

| Method | Endpoint | Auth Required | Description |
|--------|----------|---------------|-------------|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login user |
| POST | `/auth/refresh` | No | Refresh access token |
| POST | `/auth/password-reset` | No | Request password reset |

### Search

| Method | Endpoint | Auth Required | Description |
|--------|----------|---------------|-------------|
| GET | `/search` | Yes | Search destinations |
| GET | `/search/suggestions` | Yes | Get search suggestions |

### Recommendations

| Method | Endpoint | Auth Required | Description |
|--------|----------|---------------|-------------|
| GET | `/recommendations` | Yes | Get personalized recommendations |
| POST | `/recommendations/generate` | Yes | Generate custom recommendations |

### Bookings

| Method | Endpoint | Auth Required | Description |
|--------|----------|---------------|-------------|
| POST | `/bookings` | Yes | Create booking |
| GET | `/bookings/{id}` | Yes | Get booking status |
| PUT | `/bookings/{id}` | Yes | Update booking status |
| DELETE | `/bookings/{id}` | Yes | Cancel booking |

### Notifications

| Method | Endpoint | Auth Required | Description |
|--------|----------|---------------|-------------|
| POST | `/notifications/send` | Yes | Send notification |
| GET | `/notifications/preferences` | Yes | Get notification preferences |
| PUT | `/notifications/preferences` | Yes | Update notification preferences |


## Common Request Examples

### Register User

```bash
curl -X POST https://api.travelai.com/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass@123",
    "name": "John Doe"
  }'
```

### Login

```bash
curl -X POST https://api.travelai.com/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass@123"
  }'
```

### Search Destinations

```bash
curl -X GET "https://api.travelai.com/v1/search?q=beach+destinations&limit=10" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Get Recommendations

```bash
curl -X GET "https://api.travelai.com/v1/recommendations?limit=5" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Create Booking

```bash
curl -X POST https://api.travelai.com/v1/bookings \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "package",
    "details": {
      "destination": "Paris, France",
      "startDate": "2024-06-01",
      "endDate": "2024-06-10",
      "travelers": 2,
      "totalCost": 2500
    }
  }'
```

### Get Booking Status

```bash
curl -X GET https://api.travelai.com/v1/bookings/booking-123 \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Update Notification Preferences

```bash
curl -X PUT https://api.travelai.com/v1/notifications/preferences \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "emailEnabled": true,
    "smsEnabled": false,
    "pushEnabled": true
  }'
```


## Error Codes Reference

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid authentication token |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `INVALID_REQUEST` | 400 | Invalid request parameters |
| `INVALID_EMAIL` | 400 | Email format is invalid |
| `INVALID_PASSWORD` | 400 | Password doesn't meet requirements |
| `INVALID_CREDENTIALS` | 401 | Invalid email or password |
| `USER_EXISTS` | 409 | User already exists |
| `USER_NOT_FOUND` | 404 | User not found |
| `EMAIL_NOT_VERIFIED` | 403 | Email not verified |
| `INVALID_REFRESH_TOKEN` | 401 | Invalid or expired refresh token |
| `BOOKING_NOT_FOUND` | 404 | Booking not found |
| `INVALID_STATUS_TRANSITION` | 400 | Invalid booking status transition |
| `TOO_MANY_REQUESTS` | 429 | Rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Internal server error |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily unavailable |

## Rate Limits

- **Per User**: 100 requests/minute
- **Per IP**: 200 requests/minute
- **Burst**: 20 requests/second

## Response Headers

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640000000
X-Request-ID: 550e8400-e29b-41d4-a716-446655440000
```

## Token Expiration

- **Access Token**: 1 hour (3600 seconds)
- **Refresh Token**: 30 days
- **ID Token**: 1 hour (3600 seconds)

## Booking Status Values

- `pending` - Booking created, awaiting confirmation
- `confirmed` - Booking confirmed by provider
- `cancelled` - Booking cancelled

## Notification Types

- `booking_confirmation` - Booking confirmation notification
- `travel_update` - Travel update or alert
- `password_reset` - Password reset request
- `welcome` - Welcome email for new users
- `general` - General notification

## Notification Channels

- `email` - Email via Amazon SES
- `sms` - SMS via Amazon SNS
- `push` - Push notification via Amazon Pinpoint

## Budget Levels

- `low` - Budget travel ($0-$1000)
- `medium` - Moderate budget ($1000-$3000)
- `high` - Premium travel ($3000-$5000)
- `luxury` - Luxury travel ($5000+)

## Travel Styles

- `relaxed` - Leisurely pace, comfort-focused
- `adventure` - Active, outdoor activities
- `luxury` - High-end experiences
- `budget` - Cost-conscious travel
- `cultural` - Museums, history, local culture
- `family` - Family-friendly activities

## Pagination Parameters

- `limit` - Number of results per page (default: 20, max: 100)
- `offset` - Number of results to skip (default: 0)

## Date Format

All dates use ISO 8601 format:
```
2024-01-15T10:30:00.000Z
```

## Support

- **Email**: api-support@travelai.com
- **Docs**: https://docs.travelai.com
- **Status**: https://status.travelai.com

