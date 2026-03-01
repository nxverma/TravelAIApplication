# AWS Amplify Authentication Configuration

This document describes the AWS Amplify authentication setup for the Travel AI frontend application.

## Overview

The application uses AWS Amplify to integrate with AWS Cognito for user authentication. Amplify provides a seamless interface for:

- User registration and sign-up
- User sign-in and sign-out
- Token management and refresh
- Password reset flows
- Multi-factor authentication (MFA)

## Architecture

```
┌─────────────────┐
│  React App      │
│  (Frontend)     │
└────────┬────────┘
         │
         │ Uses
         ▼
┌─────────────────┐
│  authService    │
│  (Bridge Layer) │
└────────┬────────┘
         │
         │ Calls
         ▼
┌─────────────────┐
│  AWS Amplify    │
│  Auth SDK       │
└────────┬────────┘
         │
         │ Connects to
         ▼
┌─────────────────┐
│  AWS Cognito    │
│  User Pool      │
└─────────────────┘
```

## Configuration Files

### 1. Amplify Configuration (`src/config/amplify.ts`)

Configures Amplify with Cognito User Pool settings:

```typescript
import { configureAmplify } from './config/amplify';

// Call once at app startup
configureAmplify();
```

**Environment Variables Required:**
- `VITE_AWS_REGION`: AWS region (e.g., us-east-1)
- `VITE_USER_POOL_ID`: Cognito User Pool ID
- `VITE_USER_POOL_CLIENT_ID`: Cognito User Pool Client ID
- `VITE_IDENTITY_POOL_ID`: Cognito Identity Pool ID (optional)

### 2. Authentication Service (`src/services/authService.ts`)

Provides authentication utilities that bridge Amplify with the application's state management:

**Key Functions:**
- `signUpUser()`: Register new user
- `confirmSignUpUser()`: Confirm email with verification code
- `signInUser()`: Sign in existing user
- `signOutUser()`: Sign out current user
- `getCurrentAuthUser()`: Get current authenticated user
- `refreshAuthTokens()`: Refresh authentication tokens
- `initiatePasswordReset()`: Start password reset flow
- `confirmPasswordReset()`: Complete password reset
- `changePassword()`: Change password for authenticated user
- `isAuthenticated()`: Check authentication status
- `getAccessToken()`: Get access token for API requests
- `initializeAuthState()`: Restore auth state on app startup

### 3. API Client Integration (`src/services/api.ts`)

The Axios API client is integrated with Amplify authentication:

**Request Interceptor:**
- Automatically adds access token to Authorization header
- Fetches token from Amplify (always fresh)

**Response Interceptor:**
- Handles 401 Unauthorized errors
- Automatically refreshes tokens using Amplify
- Retries failed requests with new token
- Signs out user if refresh fails

## Usage Examples

### User Registration

```typescript
import { signUpUser, confirmSignUpUser } from './services/authService';

// Step 1: Sign up
const { userId, isConfirmed } = await signUpUser(
  'user@example.com',
  'SecurePassword123!',
  'John Doe'
);

// Step 2: Confirm with verification code
await confirmSignUpUser('user@example.com', '123456');
```

### User Sign In

```typescript
import { signInUser } from './services/authService';

const { user, tokens } = await signInUser(
  'user@example.com',
  'SecurePassword123!'
);

// User and tokens are automatically stored in authStore
```

### User Sign Out

```typescript
import { signOutUser } from './services/authService';

await signOutUser();
// Auth state is automatically cleared
```

### Password Reset

```typescript
import { initiatePasswordReset, confirmPasswordReset } from './services/authService';

// Step 1: Request reset code
await initiatePasswordReset('user@example.com');

// Step 2: Confirm with code and new password
await confirmPasswordReset(
  'user@example.com',
  '123456',
  'NewSecurePassword123!'
);
```

### Check Authentication Status

```typescript
import { isAuthenticated, getCurrentAuthUser } from './services/authService';

// Check if user is authenticated
const authenticated = await isAuthenticated();

// Get current user details
const user = await getCurrentAuthUser();
```

### Making Authenticated API Requests

```typescript
import apiClient from './services/api';

// Token is automatically added to request
const response = await apiClient.get('/bookings');

// If token expires, it's automatically refreshed
```

## State Management Integration

The authentication service integrates with Zustand's `authStore`:

```typescript
import { useAuthStore } from './store/authStore';

function MyComponent() {
  const { user, isAuthenticated, logout } = useAuthStore();

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div>
      <p>Welcome, {user?.name}</p>
      <button onClick={logout}>Sign Out</button>
    </div>
  );
}
```

## Token Management

### Token Storage

- Tokens are managed by AWS Amplify (stored securely in browser)
- Auth state is persisted in Zustand store (localStorage)
- Access tokens expire after 1 hour
- Refresh tokens expire after 30 days

### Token Refresh Flow

1. API request receives 401 Unauthorized
2. Axios interceptor catches the error
3. Calls `refreshAuthTokens()` from authService
4. Amplify fetches new tokens from Cognito
5. New tokens stored in authStore
6. Original request retried with new token

### Token Revocation

When user signs out:
1. `signOutUser()` calls Amplify's `signOut()`
2. Amplify revokes tokens with Cognito
3. Auth state cleared from authStore
4. User redirected to login page

## Error Handling

### Common Auth Errors

```typescript
try {
  await signInUser(email, password);
} catch (error) {
  if (error.name === 'UserNotFoundException') {
    // User doesn't exist
  } else if (error.name === 'NotAuthorizedException') {
    // Invalid credentials
  } else if (error.name === 'UserNotConfirmedException') {
    // Email not verified
  }
}
```

### Error Types

- `UserNotFoundException`: User doesn't exist
- `NotAuthorizedException`: Invalid credentials or user disabled
- `UserNotConfirmedException`: Email verification pending
- `CodeMismatchException`: Invalid verification code
- `ExpiredCodeException`: Verification code expired
- `InvalidPasswordException`: Password doesn't meet requirements
- `LimitExceededException`: Too many attempts
- `UsernameExistsException`: Email already registered

## Security Best Practices

### 1. Token Security

- Access tokens are short-lived (1 hour)
- Tokens stored securely by Amplify
- Tokens transmitted over HTTPS only
- Tokens automatically refreshed

### 2. Password Requirements

Enforced by Cognito User Pool:
- Minimum 8 characters
- At least 1 lowercase letter
- At least 1 uppercase letter
- At least 1 number
- At least 1 special character

### 3. MFA Support

Optional MFA is configured:
- SMS-based MFA
- TOTP-based MFA (authenticator apps)

### 4. Session Management

- Sessions expire after inactivity
- Refresh tokens expire after 30 days
- User must re-authenticate after token expiration

## Testing

### Unit Tests

Tests are provided for:
- Authentication service functions
- API client interceptors
- Auth store state management

Run tests:
```bash
npm test
```

### Integration Testing

Test authentication flows:
```typescript
import { signUpUser, signInUser, signOutUser } from './services/authService';

describe('Authentication Flow', () => {
  it('should complete full auth flow', async () => {
    // Sign up
    await signUpUser('test@example.com', 'Password123!');
    
    // Confirm (mock verification)
    await confirmSignUpUser('test@example.com', '123456');
    
    // Sign in
    const { user } = await signInUser('test@example.com', 'Password123!');
    expect(user).toBeDefined();
    
    // Sign out
    await signOutUser();
  });
});
```

## Troubleshooting

### Issue: "Missing required environment variables"

**Solution:** Ensure all required environment variables are set in `.env.development` or `.env.production`:
```
VITE_AWS_REGION=us-east-1
VITE_USER_POOL_ID=us-east-1_XXXXXXXXX
VITE_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Issue: "User pool client does not exist"

**Solution:** Verify the User Pool Client ID is correct and the client exists in AWS Cognito console.

### Issue: "Token refresh fails"

**Solution:** 
1. Check that refresh tokens are enabled in Cognito User Pool Client settings
2. Verify token validity periods are configured correctly
3. Ensure user hasn't been disabled or deleted

### Issue: "CORS errors when calling Cognito"

**Solution:** Cognito endpoints should allow CORS by default. If issues persist:
1. Check browser console for specific CORS error
2. Verify callback URLs are configured in User Pool Client
3. Ensure requests are made over HTTPS in production

## Deployment

### Development

1. Copy `.env.example` to `.env.development`
2. Fill in Cognito credentials from AWS Console
3. Run `npm run dev`

### Production

1. Set environment variables in hosting platform (AWS Amplify, Vercel, etc.)
2. Ensure HTTPS is enabled
3. Configure callback URLs in Cognito User Pool Client
4. Deploy application

### Environment Variables in AWS Amplify Hosting

If deploying to AWS Amplify Hosting:
1. Go to App Settings > Environment Variables
2. Add all `VITE_*` variables
3. Redeploy application

## Additional Resources

- [AWS Amplify Documentation](https://docs.amplify.aws/)
- [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/)
- [Amplify Auth API Reference](https://docs.amplify.aws/lib/auth/getting-started/)
- [Cognito User Pool Best Practices](https://docs.aws.amazon.com/cognito/latest/developerguide/best-practices.html)

## Support

For issues or questions:
1. Check this documentation
2. Review AWS Amplify documentation
3. Check application logs in browser console
4. Review CloudWatch logs for Cognito User Pool
