# Authentication Lambda Functions

This directory contains Lambda functions for user authentication in the Travel AI application.

## Functions

### register.js
Handles user registration with AWS Cognito and creates user profiles in DynamoDB.

**Endpoint:** `POST /auth/register`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass@123",
  "name": "John Doe",
  "preferences": {
    "budget": "medium",
    "interests": ["beach", "culture"],
    "travelStyle": "relaxed"
  }
}
```

**Response (Success - 201):**
```json
{
  "success": true,
  "data": {
    "userId": "uuid-here",
    "email": "user@example.com",
    "message": "Registration successful. Please check your email to verify your account."
  }
}
```

**Response (Error - 4xx/5xx):**
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

**Error Codes:**
- `INVALID_EMAIL` (400): Email format is invalid
- `INVALID_PASSWORD` (400): Password doesn't meet requirements
- `INVALID_PARAMETERS` (400): Invalid registration parameters
- `USER_EXISTS` (409): User with this email already exists
- `REGISTRATION_FAILED` (500): Generic registration failure

**Password Requirements:**
- Minimum 8 characters
- At least one lowercase letter
- At least one uppercase letter
- At least one number
- At least one special character

### login.js
Handles user authentication with AWS Cognito and returns JWT tokens.

**Endpoint:** `POST /auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass@123"
}
```

**Response (Success - 200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJraWQiOiJ...",
    "refreshToken": "eyJjdHkiOiJ...",
    "idToken": "eyJraWQiOiJ...",
    "expiresIn": 3600,
    "userId": "uuid-here",
    "message": "Login successful"
  }
}
```

**Response (Error - 4xx/5xx):**
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

**Error Codes:**
- `INVALID_EMAIL` (400): Email format is invalid
- `INVALID_CREDENTIALS` (401): Invalid email or password
- `EMAIL_NOT_VERIFIED` (403): Email not verified
- `PASSWORD_RESET_REQUIRED` (403): Password reset required
- `TOO_MANY_REQUESTS` (429): Too many login attempts
- `LOGIN_FAILED` (500): Generic login failure

**Token Information:**
- `accessToken`: Used for API authorization (1 hour expiration)
- `refreshToken`: Used to obtain new access tokens (30 days expiration)
- `idToken`: Contains user identity claims
- `expiresIn`: Token expiration time in seconds

### refresh.js
Handles JWT token refresh using Cognito refresh tokens.

**Endpoint:** `POST /auth/refresh`

**Request Body:**
```json
{
  "refreshToken": "eyJjdHkiOiJ..."
}
```

**Response (Success - 200):**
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

**Response (Error - 4xx/5xx):**
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

**Error Codes:**
- `MISSING_FIELDS` (400): Refresh token is missing
- `INVALID_REFRESH_TOKEN` (401): Invalid or expired refresh token
- `USER_NOT_FOUND` (404): User not found
- `TOO_MANY_REQUESTS` (429): Too many refresh attempts
- `REFRESH_FAILED` (500): Generic refresh failure

**Notes:**
- The refresh token remains valid and is not returned in the response
- Cognito does not issue a new refresh token during the refresh flow
- The original refresh token should be stored securely and reused
- Access and ID tokens are refreshed with new expiration times

### password-reset.js
Handles password reset requests and confirmations.

**Endpoint:** `POST /auth/password-reset`

See password-reset.js for detailed documentation.

## JWT Token Validation Middleware

### jwt-middleware.js
Provides JWT token validation for protecting Lambda function endpoints.

**Features:**
- Validates JWT token signature using Cognito JWKS (JSON Web Key Set)
- Verifies token expiration and validity period
- Validates token issuer and token use
- Extracts and returns user claims
- Caches JWKS for performance (1 hour TTL)
- Supports both access and ID tokens

**Usage Example:**

```javascript
const { authMiddleware } = require('./jwt-middleware');

exports.handler = async (event, context) => {
  // Validate JWT token
  const authResult = await authMiddleware(
    event, 
    context, 
    process.env.USER_POOL_ID, 
    process.env.AWS_REGION
  );

  // Check if authentication failed
  if (!authResult.success) {
    return authResult; // Return error response
  }

  // Extract user information
  const { userId, claims } = authResult;

  // Your business logic here
  return {
    statusCode: 200,
    body: JSON.stringify({ message: 'Success', userId })
  };
};
```

**Middleware Wrapper Pattern:**

```javascript
const { authMiddleware } = require('./jwt-middleware');

function withAuth(handler) {
  return async (event, context) => {
    const authResult = await authMiddleware(
      event, 
      context, 
      process.env.USER_POOL_ID, 
      process.env.AWS_REGION
    );

    if (!authResult.success) {
      return authResult;
    }

    // Add user info to event
    event.user = {
      userId: authResult.userId,
      claims: authResult.claims,
    };

    return handler(event, context);
  };
}

// Use the wrapper
exports.myEndpoint = withAuth(async (event, context) => {
  const { userId } = event.user;
  // Your business logic here
});
```

**Authorization Header Format:**
```
Authorization: Bearer <jwt-token>
```

**Error Responses:**
- `UNAUTHORIZED` (401): Missing Authorization header
- `INVALID_AUTH_HEADER` (401): Invalid header format
- `TOKEN_EXPIRED` (401): Token has expired
- `INVALID_TOKEN_FORMAT` (401): Malformed token
- `INVALID_SIGNATURE` (401): Token signature verification failed
- `INVALID_ISSUER` (401): Token issuer doesn't match Cognito
- `INVALID_TOKEN` (401): Token missing required claims

**Token Claims:**
The validated token claims include:
- `sub`: User ID (subject)
- `email`: User email address
- `username` or `cognito:username`: Username
- `cognito:groups`: User groups/roles (if assigned)
- `token_use`: Token type ('access' or 'id')
- `exp`: Expiration timestamp
- `iat`: Issued at timestamp
- `iss`: Issuer URL

**See jwt-middleware-example.js for more usage patterns including:**
- Role-based access control
- Optional authentication
- Admin-only endpoints

## Environment Variables

- `USER_POOL_ID`: Cognito User Pool ID
- `USER_POOL_CLIENT_ID`: Cognito User Pool Client ID
- `USERS_TABLE`: DynamoDB Users table name
- `AWS_REGION`: AWS region (default: us-east-1)

## Dependencies

- `@aws-sdk/client-cognito-identity-provider`: AWS Cognito SDK
- Lambda layers:
  - `common-utils`: Logger, response builders, validation utilities
  - `aws-sdk-clients`: DynamoDB Document Client

## Testing

### Unit Tests

Run unit tests:
```bash
npm test
# or
npm run test:unit
```

Run tests with coverage:
```bash
npm test -- --coverage
```

Unit tests use mocked AWS services and focus on:
- Business logic validation
- Input validation
- Error handling
- Edge cases
- Fast execution

Coverage target: 80% for branches, functions, lines, and statements.

### Integration Tests

Run integration tests:
```bash
npm run test:integration
```

Run all tests (unit + integration):
```bash
npm run test:all
```

Integration tests verify:
- Real AWS Cognito integration
- DynamoDB operations
- End-to-end authentication flows
- Token generation and validation
- Error handling with actual AWS services

**Prerequisites for integration tests:**
- AWS infrastructure deployed (Cognito User Pool, DynamoDB table)
- Environment variables configured
- AWS credentials configured
- `INTEGRATION_TEST=true` environment variable set

See [INTEGRATION_TESTS.md](./INTEGRATION_TESTS.md) for detailed integration testing documentation.

## Deployment

This function is deployed as part of the Travel AI infrastructure stack. It requires:
- Cognito User Pool and Client
- DynamoDB Users table
- Lambda execution role with appropriate permissions
- Lambda layers for shared dependencies

## Integration

The function integrates with:
1. **AWS Cognito**: User registration and authentication
2. **DynamoDB**: User profile storage
3. **CloudWatch**: Logging and monitoring
4. **X-Ray**: Distributed tracing (if enabled)
