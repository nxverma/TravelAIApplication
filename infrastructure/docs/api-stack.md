# API Stack Documentation

## Overview

The API Stack creates and configures the AWS API Gateway REST API for the Travel AI Application. This stack provides the foundation for all backend API endpoints and includes comprehensive logging, monitoring, and CORS configuration.

## Components

### 1. REST API

**Resource**: `AWS::ApiGateway::RestApi`

The main REST API gateway that serves as the entry point for all backend services.

**Configuration**:
- **Name**: `travel-ai-api-{stage}`
- **Description**: Environment-specific API description
- **Stage**: Matches deployment environment (dev/staging/prod)
- **CloudWatch Role**: Enabled for logging

### 2. API Deployment

**Resource**: `AWS::ApiGateway::Deployment`

Manages API deployments and versioning.

**Features**:
- Automatic deployment on stack updates
- Stage-specific configurations
- Rollback capability

### 3. API Stage

**Resource**: `AWS::ApiGateway::Stage`

Represents the deployment stage with environment-specific settings.

**Configuration**:
- **Logging Level**: INFO
- **Data Trace**: Enabled
- **Metrics**: Enabled
- **X-Ray Tracing**: Configurable per environment
- **Access Logs**: Enhanced JSON format with detailed fields
- **Throttling**: Environment-specific rate limits

### 4. CloudWatch Log Group

**Resource**: `AWS::Logs::LogGroup`

Stores API Gateway access logs and execution logs.

**Configuration**:
- **Log Group Name**: `/aws/apigateway/travel-ai-{stage}`
- **Retention**: Environment-specific (7/14/30 days)
- **Removal Policy**: DESTROY (for easy cleanup)

### 5. CORS Configuration

**Default CORS Preflight Options**:

The API Gateway is configured with environment-specific CORS settings to ensure secure cross-origin access:

**Allowed Origins**:
- **Development**: 
  - `https://dev.travelai.com`
  - `https://www.dev.travelai.com`
  - `http://localhost:3000` (React default)
  - `http://localhost:5173` (Vite default)
  - `http://127.0.0.1:3000`
  - `http://127.0.0.1:5173`
- **Staging**: 
  - `https://staging.travelai.com`
  - `https://www.staging.travelai.com`
- **Production**: 
  - `https://travelai.com`
  - `https://www.travelai.com`

**Allowed Methods**: 
- GET, POST, PUT, DELETE, OPTIONS, PATCH

**Allowed Headers**: 
- Content-Type
- X-Amz-Date
- Authorization
- X-Api-Key
- X-Amz-Security-Token
- X-Requested-With

**Other Settings**:
- **Allow Credentials**: Enabled (required for authenticated requests)
- **Max Age**: 1 hour (3600 seconds) - browsers cache preflight responses

**Security Notes**:
- Origins are restricted to specific domains per environment
- Development environment includes localhost for local testing
- Staging and production only allow HTTPS origins
- Credentials are allowed to support JWT token authentication

### 6. Cognito User Pools Authorizer

**Resource**: `AWS::ApiGateway::Authorizer`

Validates JWT tokens issued by Cognito User Pool for authenticated API access.

**Configuration**:
- **Name**: `travel-ai-authorizer-{stage}`
- **Type**: COGNITO_USER_POOLS
- **Identity Source**: `method.request.header.Authorization`
- **Results Cache TTL**: 5 minutes (300 seconds)
- **Provider ARNs**: Cognito User Pool ARN from Auth Stack

**How It Works**:
1. Client includes JWT token in Authorization header
2. API Gateway validates token against Cognito User Pool
3. If valid, request proceeds to backend Lambda
4. If invalid, returns 401 Unauthorized
5. Results are cached for 5 minutes to improve performance

**Usage in API Methods**:
```typescript
const resource = api.root.addResource('protected');
resource.addMethod('GET', integration, {
  authorizer: apiStack.authorizer,
  authorizationType: apigateway.AuthorizationType.COGNITO,
});
```

### 7. Request/Response Models

**Resource**: `AWS::ApiGateway::Model`

API Gateway models define the structure and validation rules for API requests and responses. These models enable request validation at the API Gateway level before reaching Lambda functions, improving security and reducing unnecessary Lambda invocations.

**Available Models**:

#### Authentication Models

1. **RegisterRequest**
   - Purpose: User registration
   - Required fields: email, password (min 8 chars), name
   - Validates email format

2. **LoginRequest**
   - Purpose: User login
   - Required fields: email, password
   - Validates email format

3. **AuthResponse**
   - Purpose: Authentication response
   - Contains: accessToken, refreshToken, expiresIn, user object
   - Returned after successful login/registration

4. **RefreshTokenRequest**
   - Purpose: Token refresh
   - Required fields: refreshToken

#### Search Models

5. **SearchResponse**
   - Purpose: Search results
   - Contains: results array, total count, page number
   - Each result includes: locationId, name, description, category, ratings, images, relevanceScore

#### Recommendation Models

6. **RecommendationResponse**
   - Purpose: AI-powered recommendations
   - Contains: recommendations array, generatedAt timestamp
   - Each recommendation includes: locationId, name, description, reason, confidence score

#### Booking Models

7. **BookingRequest**
   - Purpose: Create booking
   - Required fields: type (flight/hotel/package), destination, startDate, endDate, travelers
   - Validates date format and minimum travelers (1)

8. **BookingResponse**
   - Purpose: Booking details
   - Contains: bookingId, userId, type, status, details, providerInfo, timestamps
   - Status enum: pending, confirmed, cancelled

#### Notification Models

9. **NotificationRequest**
   - Purpose: Send notification
   - Required fields: userId, type (email/sms/push), message
   - Optional: subject (for email), metadata

10. **NotificationPreferencesResponse**
    - Purpose: User notification preferences
    - Contains: userId, preferences (email/sms/push booleans), updatedAt

#### Common Models

11. **ErrorResponse**
    - Purpose: Standard error format
    - Required fields: error message, error code
    - Optional: details object

**Usage Example**:
```typescript
// Add request validation to an endpoint
const resource = api.root.addResource('auth').addResource('register');
resource.addMethod('POST', lambdaIntegration, {
  requestModels: {
    'application/json': apiStack.models.registerRequest,
  },
  requestValidator: new apigateway.RequestValidator(this, 'RegisterValidator', {
    restApi: api,
    validateRequestBody: true,
  }),
  methodResponses: [
    {
      statusCode: '200',
      responseModels: {
        'application/json': apiStack.models.authResponse,
      },
    },
    {
      statusCode: '400',
      responseModels: {
        'application/json': apiStack.models.errorResponse,
      },
    },
  ],
});
```

**Benefits**:
- Request validation at API Gateway level
- Reduced Lambda invocations for invalid requests
- Automatic API documentation generation
- Type safety for API contracts
- Consistent error responses

## Environment-Specific Configuration

### Development
- X-Ray Tracing: Disabled
- Log Retention: 7 days
- Caching: Disabled

### Staging
- X-Ray Tracing: Enabled
- Log Retention: 14 days
- Caching: Enabled (5 minutes)

### Production
- X-Ray Tracing: Enabled
- Log Retention: 30 days
- Caching: Enabled (5 minutes)

## Outputs

The stack exports the following values for use by other stacks:

1. **ApiId**: The REST API identifier
   - Export Name: `TravelAI-ApiId-{stage}`
   - Used by: Lambda integrations, custom domains

2. **ApiUrl**: The base URL of the API
   - Export Name: `TravelAI-ApiUrl-{stage}`
   - Format: `https://{api-id}.execute-api.{region}.amazonaws.com/{stage}/`
   - Used by: Frontend configuration, testing

3. **ApiRootResourceId**: The root resource ID
   - Export Name: `TravelAI-ApiRootResourceId-{stage}`
   - Used by: Creating API resources and methods

4. **ApiAuthorizerId**: The Cognito authorizer ID
   - Export Name: `TravelAI-ApiAuthorizerId-{stage}`
   - Used by: Protecting API endpoints with authentication

## Access Logs Format

Access logs are written in JSON format with comprehensive fields for debugging and monitoring:

```json
{
  "requestId": "$context.requestId",
  "ip": "$context.identity.sourceIp",
  "caller": "$context.identity.caller",
  "user": "$context.identity.user",
  "requestTime": "$context.requestTime",
  "requestTimeEpoch": "$context.requestTimeEpoch",
  "httpMethod": "$context.httpMethod",
  "resourcePath": "$context.resourcePath",
  "path": "$context.path",
  "status": "$context.status",
  "protocol": "$context.protocol",
  "responseLength": "$context.responseLength",
  "responseLatency": "$context.responseLatency",
  "integrationLatency": "$context.integrationLatency",
  "integrationStatus": "$context.integrationStatus",
  "errorMessage": "$context.error.message",
  "errorMessageString": "$context.error.messageString",
  "authorizerError": "$context.authorizer.error",
  "userAgent": "$context.identity.userAgent"
}
```

**Key Fields**:
- **requestId**: Unique identifier for request tracing
- **responseLatency**: Total API Gateway latency (ms)
- **integrationLatency**: Backend Lambda execution time (ms)
- **integrationStatus**: HTTP status from Lambda integration
- **errorMessage**: Detailed error information
- **authorizerError**: Cognito authorization errors
- **userAgent**: Client user agent string

## Throttling Configuration

API Gateway throttling is configured per environment to prevent abuse and ensure fair usage:

**Development/Staging**:
- **Burst Limit**: 2,000 requests
- **Rate Limit**: 5,000 requests per second

**Production**:
- **Burst Limit**: 5,000 requests
- **Rate Limit**: 10,000 requests per second

**How Throttling Works**:
1. Token bucket algorithm controls request rate
2. Burst limit allows temporary spikes
3. Rate limit defines sustained throughput
4. Exceeded limits return 429 Too Many Requests
5. Throttling applies per API stage

**Customizing Throttling**:
```typescript
// Per-method throttling (override stage defaults)
resource.addMethod('POST', integration, {
  throttling: {
    burstLimit: 100,
    rateLimit: 50,
  },
});
```

## Integration with Other Stacks

### Current Integrations

1. **Auth Stack**: Cognito User Pool provides JWT tokens for API authorization

### Future Integrations

The API Stack will be integrated with:

1. **Lambda Functions**: Backend service handlers
2. **Monitoring Stack**: CloudWatch alarms for API metrics
3. **WAF Stack**: Web Application Firewall rules (production)

## Usage Example

```typescript
import { ApiStack } from './api-stack';
import { AuthStack } from './auth-stack';

// Create Auth Stack first
const authStack = new AuthStack(this, 'AuthStack', { config });

// Create API Stack with User Pool reference
const apiStack = new ApiStack(this, 'ApiStack', {
  config: {
    stage: 'dev',
    logRetentionDays: 7,
    enableXRay: false,
    // ... other config
  },
  userPool: authStack.userPool,
});

// Access the API and authorizer
const api = apiStack.api;
const authorizer = apiStack.authorizer;

// Create a protected resource
const authResource = api.root.addResource('auth');
authResource.addMethod('GET', lambdaIntegration, {
  authorizer: authorizer,
  authorizationType: apigateway.AuthorizationType.COGNITO,
});

// Create a public resource (no authorizer)
const healthResource = api.root.addResource('health');
healthResource.addMethod('GET', healthLambdaIntegration);
```

## Security Considerations

1. **CORS Configuration**: 
   - Environment-specific origins are configured automatically
   - Development allows localhost for local testing
   - Staging and production restrict to specific HTTPS domains only
   - To add additional origins, update the `getAllowedOrigins()` method in `api-stack.ts`
   - Example for custom domain:
   ```typescript
   private getAllowedOrigins(config: EnvironmentConfig): string[] {
     const origins = [
       `https://${config.domainName}`,
       `https://www.${config.domainName}`,
       'https://custom-domain.com', // Add custom origins here
     ];
     // ... rest of logic
   }
   ```

2. **Cognito Authorizer**: 
   - JWT tokens are validated automatically
   - Tokens expire after 1 hour (configured in Auth Stack)
   - Results are cached for 5 minutes to reduce latency
   - Invalid tokens return 401 Unauthorized

3. **Rate Limiting**: Configure throttling settings per environment
4. **API Keys**: Implement API key requirements for public endpoints
5. **WAF Integration**: Add WAF rules for production environment

## Monitoring and Alerts

### X-Ray Tracing

AWS X-Ray provides distributed tracing for API Gateway and Lambda functions, enabling end-to-end request tracking and performance analysis.

**Configuration**:
- **Development**: Disabled (to reduce costs)
- **Staging**: Enabled
- **Production**: Enabled

**What X-Ray Tracks**:
1. API Gateway request/response
2. Lambda function execution
3. DynamoDB operations
4. External API calls
5. Service dependencies
6. Error traces

**Viewing X-Ray Traces**:
```bash
# View service map
aws xray get-service-graph --start-time $(date -u -d '1 hour ago' +%s) --end-time $(date -u +%s)

# Get trace summaries
aws xray get-trace-summaries --start-time $(date -u -d '1 hour ago' +%s) --end-time $(date -u +%s)
```

**X-Ray Console**: Navigate to AWS X-Ray → Service Map to visualize request flows

**Benefits**:
- Identify performance bottlenecks
- Debug distributed system issues
- Analyze service dependencies
- Track error propagation
- Monitor latency across services

### Key Metrics to Monitor

1. **API Latency**: p50, p95, p99 response times
2. **Error Rate**: 4xx and 5xx responses
3. **Request Count**: Total requests per minute
4. **Integration Latency**: Backend processing time

### Recommended Alarms

1. **High Error Rate**: > 5% of requests
2. **High Latency**: p99 > 2 seconds
3. **Throttling**: Any throttled requests
4. **Integration Failures**: Backend errors

## Cost Optimization

1. **Caching**: Enabled in staging/production to reduce backend calls
2. **Log Retention**: Environment-specific to balance cost and compliance
3. **Request Validation**: Reduces invalid requests reaching Lambda

## Troubleshooting

### Common Issues

1. **CORS Errors**
   - Check allowOrigins configuration
   - Verify OPTIONS method is deployed
   - Check response headers in browser

2. **403 Forbidden**
   - Verify API key or authorizer configuration
   - Check IAM permissions
   - Review CloudWatch logs

3. **401 Unauthorized**
   - Verify JWT token is included in Authorization header
   - Check token format: `Bearer <token>`
   - Ensure token hasn't expired (1 hour validity)
   - Verify token is from correct Cognito User Pool

4. **High Latency**
   - Enable X-Ray tracing
   - Check integration latency
   - Review Lambda cold starts
   - Check authorizer cache hit rate

### Useful Commands

```bash
# View API logs
aws logs tail /aws/apigateway/travel-ai-dev --follow

# Get API details
aws apigateway get-rest-api --rest-api-id {api-id}

# Get authorizer details
aws apigateway get-authorizer --rest-api-id {api-id} --authorizer-id {authorizer-id}

# Test endpoint without auth
curl -X GET https://{api-id}.execute-api.{region}.amazonaws.com/dev/health

# Test endpoint with auth
curl -X GET https://{api-id}.execute-api.{region}.amazonaws.com/dev/protected \
  -H "Authorization: Bearer {jwt-token}"
```

## Next Steps

After deploying the API Stack:

1. ✅ Configure Cognito authorizer (Task 2.2) - COMPLETED
2. ✅ Set up API Gateway request/response models (Task 2.6) - COMPLETED
3. Create Lambda execution roles (Task 2.3)
4. Add Lambda integrations for endpoints
5. Set up custom domain name (optional)
6. Configure WAF rules for production

## References

- [AWS API Gateway Documentation](https://docs.aws.amazon.com/apigateway/)
- [API Gateway REST API Reference](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-rest-api.html)
- [API Gateway Logging](https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-logging.html)
