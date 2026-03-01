# Travel AI API - Postman Collection Guide

## Overview

This guide helps you set up and use the Travel AI API with Postman for testing and development.

## Import Collection

### Option 1: Import from JSON

Download the Postman collection JSON file and import it into Postman:

1. Open Postman
2. Click "Import" button
3. Select the `TravelAI-API.postman_collection.json` file
4. Click "Import"

### Option 2: Manual Setup

Follow the steps below to manually create the collection.

## Environment Variables

Create a new environment in Postman with these variables:

| Variable | Initial Value | Current Value |
|----------|---------------|---------------|
| `base_url` | `https://api-dev.travelai.com/v1` | (same) |
| `access_token` | | (set after login) |
| `refresh_token` | | (set after login) |
| `user_id` | | (set after login) |
| `booking_id` | | (set after creating booking) |

## Collection Structure

```
Travel AI API
├── Authentication
│   ├── Register User
│   ├── Login
│   ├── Refresh Token
│   └── Password Reset
├── Search
│   ├── Search Destinations
│   └── Search Suggestions
├── Recommendations
│   ├── Get Recommendations
│   └── Generate Custom Recommendations
├── Bookings
│   ├── Create Booking
│   ├── Get Booking Status
│   ├── Update Booking Status
│   └── Cancel Booking
└── Notifications
    ├── Send Notification
    ├── Get Preferences
    └── Update Preferences
```

## Pre-request Scripts

### Global Pre-request Script

Add this to the collection's pre-request script to automatically include the access token:

```javascript
// Check if access token exists and is not expired
const accessToken = pm.environment.get("access_token");
if (accessToken) {
    pm.request.headers.add({
        key: "Authorization",
        value: `Bearer ${accessToken}`
    });
}
```

### Login Post-response Script

Add this to the Login request's test script to save tokens:

```javascript
if (pm.response.code === 200) {
    const response = pm.response.json();
    if (response.success && response.data) {
        pm.environment.set("access_token", response.data.accessToken);
        pm.environment.set("refresh_token", response.data.refreshToken);
        pm.environment.set("user_id", response.data.userId);
        console.log("Tokens saved to environment");
    }
}
```


## Request Examples

### 1. Register User

**Method**: POST  
**URL**: `{{base_url}}/auth/register`  
**Headers**:
```
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "email": "test@example.com",
  "password": "SecurePass@123",
  "name": "Test User",
  "preferences": {
    "budget": "medium",
    "interests": ["beach", "culture"],
    "travelStyle": "relaxed"
  }
}
```

### 2. Login

**Method**: POST  
**URL**: `{{base_url}}/auth/login`  
**Headers**:
```
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "email": "test@example.com",
  "password": "SecurePass@123"
}
```

**Tests** (save tokens):
```javascript
if (pm.response.code === 200) {
    const response = pm.response.json();
    pm.environment.set("access_token", response.data.accessToken);
    pm.environment.set("refresh_token", response.data.refreshToken);
    pm.environment.set("user_id", response.data.userId);
}
```

### 3. Search Destinations

**Method**: GET  
**URL**: `{{base_url}}/search?q=beach destinations&limit=10`  
**Headers**:
```
Authorization: Bearer {{access_token}}
```

### 4. Get Recommendations

**Method**: GET  
**URL**: `{{base_url}}/recommendations?limit=5&category=destination`  
**Headers**:
```
Authorization: Bearer {{access_token}}
```

### 5. Create Booking

**Method**: POST  
**URL**: `{{base_url}}/bookings`  
**Headers**:
```
Authorization: Bearer {{access_token}}
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "type": "package",
  "details": {
    "destination": "Paris, France",
    "startDate": "2024-06-01",
    "endDate": "2024-06-10",
    "travelers": 2,
    "totalCost": 2500
  }
}
```

**Tests** (save booking ID):
```javascript
if (pm.response.code === 201) {
    const response = pm.response.json();
    pm.environment.set("booking_id", response.data.bookingId);
}
```

### 6. Get Booking Status

**Method**: GET  
**URL**: `{{base_url}}/bookings/{{booking_id}}`  
**Headers**:
```
Authorization: Bearer {{access_token}}
```

### 7. Update Notification Preferences

**Method**: PUT  
**URL**: `{{base_url}}/notifications/preferences`  
**Headers**:
```
Authorization: Bearer {{access_token}}
Content-Type: application/json
```

**Body** (raw JSON):
```json
{
  "emailEnabled": true,
  "smsEnabled": false,
  "pushEnabled": true,
  "bookingConfirmations": true,
  "travelUpdates": true,
  "generalNotifications": false
}
```


## Testing Workflows

### Complete Booking Flow

1. **Register User** → Save user credentials
2. **Login** → Save access token
3. **Search Destinations** → Find travel options
4. **Get Recommendations** → Get personalized suggestions
5. **Create Booking** → Save booking ID
6. **Get Booking Status** → Verify booking created
7. **Update Booking Status** → Confirm booking
8. **Get Booking Status** → Verify status updated

### Token Refresh Flow

1. **Login** → Save tokens
2. Wait for access token to expire (1 hour)
3. **Refresh Token** → Get new access token
4. **Search Destinations** → Test new token works

### Notification Flow

1. **Login** → Authenticate
2. **Get Preferences** → View current settings
3. **Update Preferences** → Change settings
4. **Get Preferences** → Verify changes
5. **Create Booking** → Trigger notification
6. **Send Notification** → Manual notification test

## Common Test Scripts

### Check Response Status

```javascript
pm.test("Status code is 200", function () {
    pm.response.to.have.status(200);
});
```

### Validate Response Structure

```javascript
pm.test("Response has success field", function () {
    const response = pm.response.json();
    pm.expect(response).to.have.property("success");
    pm.expect(response.success).to.be.true;
});

pm.test("Response has data field", function () {
    const response = pm.response.json();
    pm.expect(response).to.have.property("data");
});
```

### Check Response Time

```javascript
pm.test("Response time is less than 2000ms", function () {
    pm.expect(pm.response.responseTime).to.be.below(2000);
});
```

### Validate Token Format

```javascript
pm.test("Access token is valid JWT", function () {
    const response = pm.response.json();
    const token = response.data.accessToken;
    pm.expect(token).to.match(/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/);
});
```

## Environment Setup for Different Stages

### Development Environment

```json
{
  "name": "Travel AI - Development",
  "values": [
    {
      "key": "base_url",
      "value": "https://api-dev.travelai.com/v1",
      "enabled": true
    }
  ]
}
```

### Staging Environment

```json
{
  "name": "Travel AI - Staging",
  "values": [
    {
      "key": "base_url",
      "value": "https://api-staging.travelai.com/v1",
      "enabled": true
    }
  ]
}
```

### Production Environment

```json
{
  "name": "Travel AI - Production",
  "values": [
    {
      "key": "base_url",
      "value": "https://api.travelai.com/v1",
      "enabled": true
    }
  ]
}
```

## Tips and Best Practices

1. **Use Environment Variables**: Store tokens and IDs in environment variables for reusability
2. **Add Tests**: Include test scripts to validate responses automatically
3. **Organize Folders**: Group related requests in folders
4. **Save Examples**: Save response examples for documentation
5. **Use Pre-request Scripts**: Automate token refresh and header setup
6. **Monitor Performance**: Track response times across requests
7. **Version Control**: Export and commit collection JSON to version control
8. **Share Collections**: Share with team members for consistent testing

## Troubleshooting

### Token Expired Error

If you receive a 401 error with "TOKEN_EXPIRED":
1. Use the Refresh Token request
2. Update the `access_token` environment variable
3. Retry the failed request

### Rate Limit Exceeded

If you receive a 429 error:
1. Wait for the time specified in `retryAfter`
2. Reduce request frequency
3. Check `X-RateLimit-Reset` header

### Invalid Request Format

If you receive a 400 error:
1. Verify JSON syntax in request body
2. Check required fields are present
3. Validate data types match API specification
4. Review error message in response

## Additional Resources

- Full API Documentation: `docs/API_DOCUMENTATION.md`
- Quick Reference: `docs/API_QUICK_REFERENCE.md`
- Support: api-support@travelai.com

