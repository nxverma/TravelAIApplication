# Travel AI Application - API Documentation

## Table of Contents

1. [Overview](#overview)
2. [Base URL](#base-url)
3. [Authentication](#authentication)
4. [Rate Limiting](#rate-limiting)
5. [Error Handling](#error-handling)
6. [Authentication Endpoints](#authentication-endpoints)
7. [Search Endpoints](#search-endpoints)
8. [Recommendation Endpoints](#recommendation-endpoints)
9. [Booking Endpoints](#booking-endpoints)
10. [Notification Endpoints](#notification-endpoints)
11. [Response Formats](#response-formats)
12. [Status Codes](#status-codes)

---

## Overview

The Travel AI Application provides a RESTful API for managing travel bookings, AI-powered recommendations, and user authentication. All endpoints return JSON responses and require authentication unless otherwise specified.

**API Version**: 1.0  
**Last Updated**: 2024-01-15

## Base URL

### Development
```
https://api-dev.travelai.com/v1
```

### Staging
```
https://api-staging.travelai.com/v1
```

### Production
```
https://api.travelai.com/v1
```

## Authentication

All API endpoints (except registration and login) require authentication using JWT tokens.

### Authorization Header

Include the access token in the `Authorization` header:

```http
Authorization: Bearer <access_token>
```

### Token Types

- **Access Token**: Short-lived token (1 hour) for API authorization
- **ID Token**: Contains user identity claims
- **Refresh Token**: Long-lived token (30 days) for obtaining new access tokens

### Token Refresh

When the access token expires, use the refresh token to obtain a new one via the `/auth/refresh` endpoint.


## Rate Limiting

API requests are rate-limited to ensure fair usage and system stability.

### Limits

- **Per User**: 100 requests per minute
- **Per IP**: 200 requests per minute
- **Burst Limit**: 20 requests per second

### Rate Limit Headers

Response headers include rate limit information:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640000000
```

### Exceeding Rate Limits

When rate limits are exceeded, the API returns:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "success": false,
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "Rate limit exceeded. Please try again later.",
    "retryAfter": 60
  }
}
```

## Error Handling

### Standard Error Response

All errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error description",
    "details": {}
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid authentication token |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `INVALID_REQUEST` | 400 | Invalid request parameters |
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `TOO_MANY_REQUESTS` | 429 | Rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Internal server error |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily unavailable |


---

## Authentication Endpoints

### Register User

Create a new user account.

**Endpoint**: `POST /auth/register`  
**Authentication**: Not required

#### Request Body

```json
{
  "email": "user@example.com",
  "password": "SecurePass@123",
  "name": "John Doe",
  "preferences": {
    "budget": "medium",
    "interests": ["beach", "culture", "adventure"],
    "travelStyle": "relaxed"
  }
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | Valid email address |
| `password` | string | Yes | Password (min 8 chars, must include uppercase, lowercase, number, special char) |
| `name` | string | Yes | User's full name |
| `preferences` | object | No | User travel preferences |
| `preferences.budget` | string | No | Budget level: `low`, `medium`, `high`, `luxury` |
| `preferences.interests` | array | No | Array of interest strings |
| `preferences.travelStyle` | string | No | Travel style: `relaxed`, `adventure`, `luxury`, `budget` |

#### Success Response (201 Created)

```json
{
  "success": true,
  "data": {
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "message": "Registration successful. Please check your email to verify your account."
  }
}
```

#### Error Responses

**400 Bad Request** - Invalid parameters
```json
{
  "success": false,
  "error": {
    "code": "INVALID_EMAIL",
    "message": "Email format is invalid"
  }
}
```

**409 Conflict** - User already exists
```json
{
  "success": false,
  "error": {
    "code": "USER_EXISTS",
    "message": "User with this email already exists"
  }
}
```


### Login

Authenticate a user and receive JWT tokens.

**Endpoint**: `POST /auth/login`  
**Authentication**: Not required

#### Request Body

```json
{
  "email": "user@example.com",
  "password": "SecurePass@123"
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | User's email address |
| `password` | string | Yes | User's password |

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJraWQiOiJ...",
    "refreshToken": "eyJjdHkiOiJ...",
    "idToken": "eyJraWQiOiJ...",
    "expiresIn": 3600,
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "message": "Login successful"
  }
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `accessToken` | string | JWT access token for API authorization (1 hour expiration) |
| `refreshToken` | string | Token for refreshing access token (30 days expiration) |
| `idToken` | string | JWT token containing user identity claims |
| `expiresIn` | number | Token expiration time in seconds |
| `userId` | string | Unique user identifier |

#### Error Responses

**401 Unauthorized** - Invalid credentials
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

**403 Forbidden** - Email not verified
```json
{
  "success": false,
  "error": {
    "code": "EMAIL_NOT_VERIFIED",
    "message": "Please verify your email before logging in"
  }
}
```


### Refresh Token

Obtain a new access token using a refresh token.

**Endpoint**: `POST /auth/refresh`  
**Authentication**: Not required (uses refresh token)

#### Request Body

```json
{
  "refreshToken": "eyJjdHkiOiJ..."
}
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJraWQiOiJ...",
    "idToken": "eyJraWQiOiJ...",
    "expiresIn": 3600,
    "message": "Token refresh successful"
  }
}
```

#### Error Responses

**401 Unauthorized** - Invalid refresh token
```json
{
  "success": false,
  "error": {
    "code": "INVALID_REFRESH_TOKEN",
    "message": "Invalid or expired refresh token"
  }
}
```

### Password Reset

Request a password reset link.

**Endpoint**: `POST /auth/password-reset`  
**Authentication**: Not required

#### Request Body

```json
{
  "email": "user@example.com"
}
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "message": "Password reset instructions sent to your email"
  }
}
```

**Note**: For security reasons, this endpoint always returns success even if the email doesn't exist.


---

## Search Endpoints

### Search Destinations

Search for travel destinations using natural language queries.

**Endpoint**: `GET /search`  
**Authentication**: Required

#### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `q` | string | Yes | Search query (natural language) |
| `filters` | object | No | Search filters (JSON encoded) |
| `limit` | number | No | Number of results (default: 20, max: 100) |
| `offset` | number | No | Pagination offset (default: 0) |

#### Filter Object

```json
{
  "budget": "medium",
  "duration": "7-10",
  "interests": ["beach", "culture"],
  "region": "europe"
}
```

#### Example Request

```http
GET /search?q=romantic beach destinations&limit=10
Authorization: Bearer eyJraWQiOiJ...
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "results": [
      {
        "locationId": "loc-123",
        "name": "Santorini, Greece",
        "category": "destination",
        "description": "Stunning Greek island with white-washed buildings and blue-domed churches",
        "ratings": 4.8,
        "images": [
          "https://cdn.travelai.com/images/santorini-1.jpg"
        ],
        "highlights": [
          "Romantic sunsets in Oia",
          "Beautiful beaches",
          "Traditional Greek cuisine"
        ],
        "estimatedBudget": "$2000-3000",
        "bestTimeToVisit": "April-October",
        "relevanceScore": 0.95
      }
    ],
    "total": 45,
    "limit": 10,
    "offset": 0,
    "processingTimeMs": 245
  }
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `results` | array | Array of search results |
| `total` | number | Total number of matching results |
| `limit` | number | Number of results returned |
| `offset` | number | Pagination offset |
| `processingTimeMs` | number | Query processing time in milliseconds |


### Search Suggestions

Get autocomplete suggestions for search queries.

**Endpoint**: `GET /search/suggestions`  
**Authentication**: Required

#### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `q` | string | Yes | Partial search query |
| `limit` | number | No | Number of suggestions (default: 5, max: 10) |

#### Example Request

```http
GET /search/suggestions?q=paris&limit=5
Authorization: Bearer eyJraWQiOiJ...
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "suggestions": [
      {
        "text": "Paris, France",
        "type": "destination",
        "popularity": 9.5
      },
      {
        "text": "Paris romantic getaway",
        "type": "query",
        "popularity": 8.2
      },
      {
        "text": "Paris museums and culture",
        "type": "query",
        "popularity": 7.8
      }
    ],
    "query": "paris"
  }
}
```

---

## Recommendation Endpoints

### Get Personalized Recommendations

Get AI-powered personalized travel recommendations.

**Endpoint**: `GET /recommendations`  
**Authentication**: Required

#### Query Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `limit` | number | No | Number of recommendations (default: 5, max: 20) |
| `category` | string | No | Filter by category: `destination`, `hotel`, `activity` |
| `refresh` | boolean | No | Force refresh recommendations (default: false) |

#### Example Request

```http
GET /recommendations?limit=10&category=destination
Authorization: Bearer eyJraWQiOiJ...
```


#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "recommendations": [
      {
        "id": "rec-1234567890-0",
        "title": "Swiss Alps Adventure",
        "category": "destination",
        "location": "Interlaken, Switzerland",
        "description": "Experience breathtaking mountain scenery and world-class hiking trails",
        "highlights": [
          "Jungfraujoch - Top of Europe",
          "Paragliding over alpine valleys",
          "Scenic hiking trails"
        ],
        "bestTimeToVisit": "June-September",
        "estimatedBudget": "$2000-3000",
        "duration": "7-10 days",
        "matchReason": "Perfect for adventure lovers who enjoy hiking and mountain activities",
        "generatedAt": "2024-01-15T10:30:00.000Z"
      }
    ],
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "preferences": {
      "budget": "moderate",
      "travelStyle": "adventure",
      "interests": ["hiking", "culture", "food"]
    },
    "processingTimeMs": 1250
  }
}
```

### Generate Custom Recommendations

Generate new recommendations with custom parameters.

**Endpoint**: `POST /recommendations/generate`  
**Authentication**: Required

#### Request Body

```json
{
  "limit": 5,
  "category": "hotel",
  "preferences": {
    "budget": "luxury",
    "travelStyle": "relaxation"
  },
  "context": "Looking for romantic getaway destinations in Europe"
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `limit` | number | No | Number of recommendations (default: 5, max: 20) |
| `category` | string | No | Category filter |
| `preferences` | object | No | Override user preferences |
| `context` | string | No | Additional context for AI |

#### Success Response (200 OK)

Same format as GET `/recommendations`


---

## Booking Endpoints

### Create Booking

Create a new travel booking.

**Endpoint**: `POST /bookings`  
**Authentication**: Required

#### Request Body

```json
{
  "type": "package",
  "details": {
    "destination": "Paris, France",
    "startDate": "2024-06-01",
    "endDate": "2024-06-10",
    "travelers": 2,
    "totalCost": 2500
  },
  "providerInfo": {
    "provider": "booking.com",
    "externalId": "ext-booking-123"
  }
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | Booking type: `flight`, `hotel`, `package` |
| `details` | object | Yes | Booking details |
| `details.destination` | string | Yes | Travel destination |
| `details.startDate` | string | Yes | Start date (ISO 8601 format) |
| `details.endDate` | string | Yes | End date (ISO 8601 format) |
| `details.travelers` | number | Yes | Number of travelers (1-20) |
| `details.totalCost` | number | Yes | Total cost in USD |
| `providerInfo` | object | No | External provider information |

#### Success Response (201 Created)

```json
{
  "success": true,
  "data": {
    "bookingId": "booking-550e8400-e29b-41d4-a716-446655440000",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "type": "package",
    "status": "pending",
    "details": {
      "destination": "Paris, France",
      "startDate": "2024-06-01",
      "endDate": "2024-06-10",
      "travelers": 2,
      "totalCost": 2500
    },
    "providerInfo": {
      "provider": "booking.com",
      "confirmationCode": "ABC123XYZ",
      "externalId": "ext-booking-123"
    },
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z",
    "message": "Booking created successfully"
  }
}
```


### Get Booking Status

Retrieve booking details and status.

**Endpoint**: `GET /bookings/{bookingId}`  
**Authentication**: Required

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `bookingId` | string | Yes | Unique booking identifier |

#### Example Request

```http
GET /bookings/booking-550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer eyJraWQiOiJ...
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "bookingId": "booking-550e8400-e29b-41d4-a716-446655440000",
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "type": "package",
    "status": "confirmed",
    "details": {
      "destination": "Paris, France",
      "startDate": "2024-06-01",
      "endDate": "2024-06-10",
      "travelers": 2,
      "totalCost": 2500
    },
    "providerInfo": {
      "provider": "booking.com",
      "confirmationCode": "ABC123XYZ"
    },
    "statusHistory": [
      {
        "status": "pending",
        "timestamp": "2024-01-15T10:30:00.000Z"
      },
      {
        "status": "confirmed",
        "timestamp": "2024-01-15T10:35:00.000Z"
      }
    ],
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:35:00.000Z"
  }
}
```

#### Error Responses

**404 Not Found** - Booking doesn't exist
```json
{
  "success": false,
  "error": {
    "code": "BOOKING_NOT_FOUND",
    "message": "Booking not found"
  }
}
```


### Update Booking Status

Update the status of an existing booking.

**Endpoint**: `PUT /bookings/{bookingId}`  
**Authentication**: Required

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `bookingId` | string | Yes | Unique booking identifier |

#### Request Body

```json
{
  "status": "confirmed"
}
```

#### Valid Status Transitions

- `pending` → `confirmed`
- `pending` → `cancelled`
- `confirmed` → `cancelled`

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "bookingId": "booking-550e8400-e29b-41d4-a716-446655440000",
    "status": "confirmed",
    "previousStatus": "pending",
    "updatedAt": "2024-01-15T10:35:00.000Z",
    "message": "Booking status updated successfully"
  }
}
```

#### Error Responses

**400 Bad Request** - Invalid status transition
```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "Cannot transition from cancelled to confirmed"
  }
}
```

### Cancel Booking

Cancel an existing booking.

**Endpoint**: `DELETE /bookings/{bookingId}`  
**Authentication**: Required

#### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `bookingId` | string | Yes | Unique booking identifier |

#### Example Request

```http
DELETE /bookings/booking-550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer eyJraWQiOiJ...
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "bookingId": "booking-550e8400-e29b-41d4-a716-446655440000",
    "status": "cancelled",
    "cancellationInfo": {
      "cancelledAt": "2024-01-15T11:00:00.000Z",
      "refundAmount": 2500,
      "refundStatus": "pending"
    },
    "message": "Booking cancelled successfully"
  }
}
```


---

## Notification Endpoints

### Send Notification

Send a notification through one or more channels.

**Endpoint**: `POST /notifications/send`  
**Authentication**: Required

#### Request Body

```json
{
  "type": "booking_confirmation",
  "channels": ["email", "sms"],
  "data": {
    "bookingId": "booking-123",
    "destination": "Paris, France",
    "confirmationCode": "ABC123",
    "startDate": "2024-06-01",
    "endDate": "2024-06-10",
    "travelers": 2,
    "totalAmount": 2500,
    "currency": "USD"
  },
  "priority": "normal"
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | string | Yes | Notification type: `booking_confirmation`, `travel_update`, `password_reset`, `welcome`, `general` |
| `channels` | array | Yes | Delivery channels: `email`, `sms`, `push` |
| `data` | object | Yes | Notification data (varies by type) |
| `priority` | string | No | Priority level: `low`, `normal`, `high` (default: `normal`) |

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "message": "Notification sent successfully",
    "sent": true,
    "channels": ["email", "sms"],
    "failed": []
  }
}
```

#### Partial Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "message": "Notification partially sent",
    "sent": true,
    "channels": ["email"],
    "failed": [
      {
        "channel": "sms",
        "reason": "Invalid phone number"
      }
    ]
  }
}
```


### Get Notification Preferences

Retrieve user notification preferences.

**Endpoint**: `GET /notifications/preferences`  
**Authentication**: Required

#### Example Request

```http
GET /notifications/preferences
Authorization: Bearer eyJraWQiOiJ...
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "preferences": {
      "emailEnabled": true,
      "smsEnabled": true,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": true
    }
  }
}
```

### Update Notification Preferences

Update user notification preferences.

**Endpoint**: `PUT /notifications/preferences`  
**Authentication**: Required

#### Request Body

```json
{
  "emailEnabled": false,
  "smsEnabled": true,
  "pushEnabled": true,
  "bookingConfirmations": true,
  "travelUpdates": true,
  "generalNotifications": false
}
```

#### Request Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `emailEnabled` | boolean | No | Enable/disable email notifications |
| `smsEnabled` | boolean | No | Enable/disable SMS notifications |
| `pushEnabled` | boolean | No | Enable/disable push notifications |
| `bookingConfirmations` | boolean | No | Enable/disable booking confirmations |
| `travelUpdates` | boolean | No | Enable/disable travel updates |
| `generalNotifications` | boolean | No | Enable/disable general notifications |

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "userId": "550e8400-e29b-41d4-a716-446655440000",
    "preferences": {
      "emailEnabled": false,
      "smsEnabled": true,
      "pushEnabled": true,
      "bookingConfirmations": true,
      "travelUpdates": true,
      "generalNotifications": false,
      "updatedAt": "2024-01-15T10:30:00.000Z"
    },
    "message": "Preferences updated successfully"
  }
}
```


---

## Response Formats

### Success Response

All successful responses follow this format:

```json
{
  "success": true,
  "data": {
    // Response data
  }
}
```

### Error Response

All error responses follow this format:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

### Pagination

Endpoints that return lists support pagination:

```json
{
  "success": true,
  "data": {
    "results": [],
    "total": 100,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}
```

---

## Status Codes

### Success Codes

| Code | Description |
|------|-------------|
| `200 OK` | Request successful |
| `201 Created` | Resource created successfully |
| `204 No Content` | Request successful, no content to return |

### Client Error Codes

| Code | Description |
|------|-------------|
| `400 Bad Request` | Invalid request parameters |
| `401 Unauthorized` | Missing or invalid authentication |
| `403 Forbidden` | Insufficient permissions |
| `404 Not Found` | Resource not found |
| `409 Conflict` | Resource conflict (e.g., duplicate) |
| `422 Unprocessable Entity` | Validation error |
| `429 Too Many Requests` | Rate limit exceeded |

### Server Error Codes

| Code | Description |
|------|-------------|
| `500 Internal Server Error` | Server error |
| `502 Bad Gateway` | Upstream service error |
| `503 Service Unavailable` | Service temporarily unavailable |
| `504 Gateway Timeout` | Upstream service timeout |


---

## Additional Information

### CORS

The API supports Cross-Origin Resource Sharing (CORS) for the following origins:

- Development: `http://localhost:5173`, `https://dev.travelai.com`
- Staging: `https://staging.travelai.com`
- Production: `https://travelai.com`

### Content Type

All requests and responses use JSON format:

```http
Content-Type: application/json
```

### Date Format

All dates use ISO 8601 format:

```
2024-01-15T10:30:00.000Z
```

### Currency

All monetary values are in USD unless otherwise specified.

### Versioning

The API version is included in the base URL (`/v1`). Breaking changes will result in a new version.

### Deprecation Policy

- Deprecated endpoints will be supported for at least 6 months
- Deprecation notices will be included in response headers:
  ```http
  X-API-Deprecated: true
  X-API-Sunset: 2024-12-31
  ```

### Support

For API support and questions:
- Email: api-support@travelai.com
- Documentation: https://docs.travelai.com
- Status Page: https://status.travelai.com

### SDKs and Libraries

Official SDKs are available for:
- JavaScript/TypeScript: `npm install @travelai/sdk`
- Python: `pip install travelai-sdk`
- Java: Maven/Gradle packages available

### Webhooks

Webhook support for real-time notifications is coming soon. Subscribe to our developer newsletter for updates.

### Changelog

Track API changes and updates at: https://docs.travelai.com/changelog

---

**Last Updated**: 2024-01-15  
**API Version**: 1.0  
**Documentation Version**: 1.0.0

