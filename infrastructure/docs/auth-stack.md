# Auth Stack Documentation

## Overview

The Auth Stack provides authentication and authorization infrastructure for the Travel AI application using AWS Cognito. It includes:

- **User Pool**: Manages user registration, login, and profile data
- **User Pool Client**: Enables frontend application to interact with the User Pool
- **Identity Pool**: Provides AWS credentials for authenticated users
- **IAM Roles**: Defines permissions for authenticated and unauthenticated users

## Architecture

```
┌─────────────────┐
│  Frontend App   │
└────────┬────────┘
         │
         ├─── Sign Up/Login
         │
    ┌────▼────────────────┐
    │  Cognito User Pool  │
    │  - Email/Password   │
    │  - MFA (Optional)   │
    │  - Custom Attrs    │
    └────┬────────────────┘
         │
         ├─── JWT Tokens
         │
    ┌────▼──────────────────┐
    │ Cognito Identity Pool │
    │ - AWS Credentials     │
    └────┬──────────────────┘
         │
         ├─── Temporary Credentials
         │
    ┌────▼────────────┐
    │   IAM Roles     │
    │ - Authenticated │
    │ - Unauth (min)  │
    └─────────────────┘
```

## User Pool Configuration

### Sign-In Options
- **Email-based authentication** (username disabled)
- **Self sign-up enabled** for new users
- **Email verification required** before account activation

### Password Policy
- Minimum length: 8 characters
- Requires: lowercase, uppercase, digits, and symbols
- Temporary password validity: 3 days

### Multi-Factor Authentication (MFA)
- **Optional MFA** (users can enable if desired)
- Supported methods:
  - SMS-based MFA
  - TOTP (Time-based One-Time Password) via authenticator apps

### Account Recovery
- Email-only recovery mechanism
- Users receive verification codes via email

### Custom Attributes
- `travelStyle`: User's preferred travel style (e.g., "adventure", "luxury", "budget")
- `budget`: User's typical travel budget range

### Security Features
- **Prevent user existence errors**: Protects against user enumeration attacks
- **Token revocation**: Allows invalidating refresh tokens
- **Deletion protection**: Enabled in production to prevent accidental deletion

## User Pool Client Configuration

### Authentication Flows
- **USER_PASSWORD_AUTH**: Username/password authentication
- **USER_SRP_AUTH**: Secure Remote Password protocol (recommended)
- **REFRESH_TOKEN_AUTH**: Token refresh flow

### OAuth 2.0 Configuration
- **Authorization Code Grant** flow enabled
- **Scopes**: email, openid, profile
- **Callback URLs**: Configured per environment
  - Dev: `http://localhost:5173`, `https://dev.travelai.com`
  - Staging: `https://staging.travelai.com`
  - Prod: `https://travelai.com`

### Token Validity
- **Access Token**: 1 hour
- **ID Token**: 1 hour
- **Refresh Token**: 30 days

## Identity Pool Configuration

### Features
- **Unauthenticated access**: Disabled (all users must authenticate)
- **Federated identities**: Configured with Cognito User Pool
- **Role-based access**: Separate roles for authenticated and unauthenticated users

## IAM Roles

### Authenticated Role
Permissions for logged-in users:
- Execute API Gateway endpoints (will be restricted to specific APIs in ApiStack)
- Access to user-specific DynamoDB items (to be added in DataStack)
- Read/write to user's S3 folders (to be added in DataStack)

### Unauthenticated Role
Minimal permissions (currently no specific permissions granted):
- Future: May allow access to public content or landing page APIs

## Environment-Specific Configuration

### Development
- Deletion protection: **Disabled**
- Removal policy: **Destroy** (resources deleted on stack deletion)
- Callback URLs: Includes `localhost:5173` for local development

### Staging
- Deletion protection: **Disabled**
- Removal policy: **Destroy**
- Callback URLs: Staging domain only

### Production
- Deletion protection: **Enabled**
- Removal policy: **Retain** (resources preserved on stack deletion)
- Callback URLs: Production domain only

## CloudFormation Outputs

The stack exports the following values for use by other stacks:

| Output Name | Description | Export Name |
|-------------|-------------|-------------|
| UserPoolId | Cognito User Pool ID | `TravelAI-UserPoolId-{stage}` |
| UserPoolArn | Cognito User Pool ARN | `TravelAI-UserPoolArn-{stage}` |
| UserPoolClientId | User Pool Client ID | `TravelAI-UserPoolClientId-{stage}` |
| IdentityPoolId | Identity Pool ID | `TravelAI-IdentityPoolId-{stage}` |
| AuthenticatedRoleArn | Authenticated IAM Role ARN | `TravelAI-AuthenticatedRoleArn-{stage}` |

## Usage in Frontend

### Configuration
```typescript
import { Amplify } from 'aws-amplify';

Amplify.configure({
  Auth: {
    region: 'us-east-1',
    userPoolId: 'USER_POOL_ID',
    userPoolWebClientId: 'USER_POOL_CLIENT_ID',
    identityPoolId: 'IDENTITY_POOL_ID',
  },
});
```

### Sign Up
```typescript
import { Auth } from 'aws-amplify';

await Auth.signUp({
  username: email,
  password: password,
  attributes: {
    email: email,
    given_name: firstName,
    family_name: lastName,
    'custom:travelStyle': 'adventure',
    'custom:budget': 'medium',
  },
});
```

### Sign In
```typescript
import { Auth } from 'aws-amplify';

const user = await Auth.signIn(email, password);
```

### Get Current User
```typescript
import { Auth } from 'aws-amplify';

const user = await Auth.currentAuthenticatedUser();
const token = user.signInUserSession.idToken.jwtToken;
```

## API Gateway Integration

The User Pool will be used as an authorizer for API Gateway endpoints:

```typescript
const authorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'Authorizer', {
  cognitoUserPools: [authStack.userPool],
});

api.addMethod('GET', {
  authorizer: authorizer,
  authorizationType: apigateway.AuthorizationType.COGNITO,
});
```

## Security Best Practices

1. **Token Storage**: Store tokens securely in memory or secure storage (not localStorage for sensitive apps)
2. **Token Refresh**: Implement automatic token refresh before expiration
3. **Logout**: Always call `Auth.signOut()` to invalidate tokens
4. **MFA**: Encourage users to enable MFA for enhanced security
5. **Password Reset**: Use Cognito's built-in password reset flow
6. **Rate Limiting**: Cognito provides built-in rate limiting for auth attempts

## Monitoring

Key metrics to monitor:
- User sign-up rate
- Sign-in success/failure rate
- MFA adoption rate
- Token refresh rate
- Account recovery requests

## Cost Considerations

### Cognito Pricing (as of 2024)
- **User Pool**: First 50,000 MAUs free, then $0.0055 per MAU
- **Identity Pool**: Free for Cognito User Pool authentication
- **SMS MFA**: $0.00645 per SMS (US)
- **Advanced Security**: Additional cost if enabled

### Cost Optimization
- Use TOTP instead of SMS for MFA when possible
- Monitor MAU (Monthly Active Users) to predict costs
- Use appropriate token expiration times to reduce refresh calls

## Troubleshooting

### Common Issues

**Issue**: User not confirmed after sign-up
- **Solution**: Check email verification settings and ensure user verified their email

**Issue**: Token expired errors
- **Solution**: Implement token refresh logic in frontend

**Issue**: MFA setup fails
- **Solution**: Verify SMS configuration and phone number format

**Issue**: OAuth callback fails
- **Solution**: Verify callback URLs match exactly (including protocol and port)

## Next Steps

After deploying the Auth Stack:

1. **Test authentication flow** using AWS Console or Amplify CLI
2. **Create test users** for development
3. **Integrate with API Gateway** (Task 2.2)
4. **Implement frontend auth** (Task 9.1-9.3)
5. **Set up monitoring** for auth metrics

## References

- [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/)
- [AWS Amplify Auth](https://docs.amplify.aws/lib/auth/getting-started/q/platform/js/)
- [Cognito User Pool Best Practices](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pool-settings.html)
