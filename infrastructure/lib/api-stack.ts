import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';

export interface ApiStackProps {
  config: EnvironmentConfig;
  userPool: cognito.UserPool;
}

/**
 * API Stack - Creates API Gateway REST API with logging and monitoring
 */
export class ApiStack extends Construct {
  public readonly api: apigateway.RestApi;
  public readonly logGroup: logs.LogGroup;
  public readonly authorizer: apigateway.CognitoUserPoolsAuthorizer;
  public readonly models: {
    // Auth models
    registerRequest: apigateway.Model;
    loginRequest: apigateway.Model;
    authResponse: apigateway.Model;
    refreshTokenRequest: apigateway.Model;
    // Search models
    searchResponse: apigateway.Model;
    // Recommendation models
    recommendationResponse: apigateway.Model;
    // Booking models
    bookingRequest: apigateway.Model;
    bookingResponse: apigateway.Model;
    // Notification models
    notificationRequest: apigateway.Model;
    notificationPreferencesResponse: apigateway.Model;
    // Common models
    errorResponse: apigateway.Model;
  };

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id);

    const { config, userPool } = props;

    // Create CloudWatch Log Group for API Gateway
    this.logGroup = new logs.LogGroup(this, 'ApiLogGroup', {
      logGroupName: `/aws/apigateway/travel-ai-${config.stage}`,
      retention: config.logRetentionDays,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Determine allowed origins based on environment
    const allowedOrigins = this.getAllowedOrigins(config);

    // Create custom access log format with enhanced fields
    const accessLogFormat = apigateway.AccessLogFormat.custom(
      JSON.stringify({
        requestId: apigateway.AccessLogField.contextRequestId(),
        ip: apigateway.AccessLogField.contextIdentitySourceIp(),
        caller: apigateway.AccessLogField.contextIdentityCaller(),
        user: apigateway.AccessLogField.contextIdentityUser(),
        requestTime: apigateway.AccessLogField.contextRequestTime(),
        requestTimeEpoch: apigateway.AccessLogField.contextRequestTimeEpoch(),
        httpMethod: apigateway.AccessLogField.contextHttpMethod(),
        resourcePath: apigateway.AccessLogField.contextResourcePath(),
        path: apigateway.AccessLogField.contextPath(),
        status: apigateway.AccessLogField.contextStatus(),
        protocol: apigateway.AccessLogField.contextProtocol(),
        responseLength: apigateway.AccessLogField.contextResponseLength(),
        responseLatency: apigateway.AccessLogField.contextResponseLatency(),
        integrationLatency: apigateway.AccessLogField.contextIntegrationLatency(),
        integrationStatus: apigateway.AccessLogField.contextIntegrationStatus(),
        errorMessage: apigateway.AccessLogField.contextErrorMessage(),
        errorMessageString: apigateway.AccessLogField.contextErrorMessageString(),
        authorizerError: apigateway.AccessLogField.contextAuthorizerError(),
        userAgent: apigateway.AccessLogField.contextIdentityUserAgent(),
      })
    );

    // Create REST API
    this.api = new apigateway.RestApi(this, 'TravelAiApi', {
      restApiName: `travel-ai-api-${config.stage}`,
      description: `Travel AI Application REST API - ${config.stage}`,
      deployOptions: {
        stageName: config.stage,
        loggingLevel: apigateway.MethodLoggingLevel.INFO,
        dataTraceEnabled: true,
        tracingEnabled: config.enableXRay,
        metricsEnabled: true,
        accessLogDestination: new apigateway.LogGroupLogDestination(this.logGroup),
        accessLogFormat: accessLogFormat,
        throttlingBurstLimit: config.stage === 'prod' ? 5000 : 2000,
        throttlingRateLimit: config.stage === 'prod' ? 10000 : 5000,
      },
      defaultCorsPreflightOptions: {
        allowOrigins: config.security.corsAllowedOrigins.length > 0 
          ? config.security.corsAllowedOrigins 
          : allowedOrigins,
        allowMethods: config.security.corsAllowedMethods as any[],
        allowHeaders: ['*'],
        allowCredentials: true,
        maxAge: cdk.Duration.hours(1),
      },
      cloudWatchRole: true,
    });

    // Create Cognito User Pools Authorizer
    this.authorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'CognitoAuthorizer', {
      authorizerName: `travel-ai-authorizer-${config.stage}`,
      cognitoUserPools: [userPool],
      identitySource: 'method.request.header.Authorization',
      resultsCacheTtl: cdk.Duration.minutes(5),
    });

    // Attach authorizer to the API
    this.authorizer._attachToApi(this.api);

    // Create request/response models
    this.models = this.createModels();

    // Add tags
    cdk.Tags.of(this.api).add('Project', 'TravelAI');
    cdk.Tags.of(this.api).add('Environment', config.stage);
    cdk.Tags.of(this.api).add('ManagedBy', 'CDK');
  }

  /**
   * Determine allowed origins based on environment configuration
   * Development: Allow localhost and dev domain
   * Staging/Production: Restrict to specific domains only
   */
  private getAllowedOrigins(config: EnvironmentConfig): string[] {
    const origins: string[] = [];

    // Add environment-specific domain
    if (config.domainName) {
      origins.push(`https://${config.domainName}`);
      origins.push(`https://www.${config.domainName}`);
    }

    // For development and test environments, also allow localhost for local testing
    if (config.stage === 'dev' || config.stage === 'test') {
      origins.push('http://localhost:3000');
      origins.push('http://localhost:5173'); // Vite default port
      origins.push('http://127.0.0.1:3000');
      origins.push('http://127.0.0.1:5173');
    }

    // Fallback: if no origins configured, allow localhost (for test environments)
    if (origins.length === 0) {
      origins.push('http://localhost:3000');
    }

    return origins;
  }

  /**
   * Create API Gateway request/response models
   * These models define the structure of API requests and responses
   */
  private createModels() {
    // Common error response model
    const errorResponse = new apigateway.Model(this, 'ErrorResponseModel', {
      restApi: this.api,
      modelName: 'ErrorResponse',
      contentType: 'application/json',
      description: 'Standard error response',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          error: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Error message',
          },
          code: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Error code',
          },
          details: {
            type: apigateway.JsonSchemaType.OBJECT,
            description: 'Additional error details',
          },
        },
        required: ['error', 'code'],
      },
    });

    // Auth: Register request
    const registerRequest = new apigateway.Model(this, 'RegisterRequestModel', {
      restApi: this.api,
      modelName: 'RegisterRequest',
      contentType: 'application/json',
      description: 'User registration request',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          email: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'email',
            description: 'User email address',
          },
          password: {
            type: apigateway.JsonSchemaType.STRING,
            minLength: 8,
            description: 'User password (min 8 characters)',
          },
          name: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'User full name',
          },
        },
        required: ['email', 'password', 'name'],
      },
    });

    // Auth: Login request
    const loginRequest = new apigateway.Model(this, 'LoginRequestModel', {
      restApi: this.api,
      modelName: 'LoginRequest',
      contentType: 'application/json',
      description: 'User login request',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          email: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'email',
            description: 'User email address',
          },
          password: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'User password',
          },
        },
        required: ['email', 'password'],
      },
    });

    // Auth: Response
    const authResponse = new apigateway.Model(this, 'AuthResponseModel', {
      restApi: this.api,
      modelName: 'AuthResponse',
      contentType: 'application/json',
      description: 'Authentication response with tokens',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          accessToken: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'JWT access token',
          },
          refreshToken: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'JWT refresh token',
          },
          expiresIn: {
            type: apigateway.JsonSchemaType.INTEGER,
            description: 'Token expiration time in seconds',
          },
          user: {
            type: apigateway.JsonSchemaType.OBJECT,
            properties: {
              userId: { type: apigateway.JsonSchemaType.STRING },
              email: { type: apigateway.JsonSchemaType.STRING },
              name: { type: apigateway.JsonSchemaType.STRING },
            },
          },
        },
        required: ['accessToken', 'refreshToken', 'expiresIn', 'user'],
      },
    });

    // Auth: Refresh token request
    const refreshTokenRequest = new apigateway.Model(this, 'RefreshTokenRequestModel', {
      restApi: this.api,
      modelName: 'RefreshTokenRequest',
      contentType: 'application/json',
      description: 'Token refresh request',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          refreshToken: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'JWT refresh token',
          },
        },
        required: ['refreshToken'],
      },
    });

    // Search: Response
    const searchResponse = new apigateway.Model(this, 'SearchResponseModel', {
      restApi: this.api,
      modelName: 'SearchResponse',
      contentType: 'application/json',
      description: 'Search results response',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          results: {
            type: apigateway.JsonSchemaType.ARRAY,
            items: {
              type: apigateway.JsonSchemaType.OBJECT,
              properties: {
                locationId: { type: apigateway.JsonSchemaType.STRING },
                name: { type: apigateway.JsonSchemaType.STRING },
                description: { type: apigateway.JsonSchemaType.STRING },
                category: { type: apigateway.JsonSchemaType.STRING },
                ratings: { type: apigateway.JsonSchemaType.NUMBER },
                images: {
                  type: apigateway.JsonSchemaType.ARRAY,
                  items: { type: apigateway.JsonSchemaType.STRING },
                },
                relevanceScore: { type: apigateway.JsonSchemaType.NUMBER },
              },
            },
          },
          total: {
            type: apigateway.JsonSchemaType.INTEGER,
            description: 'Total number of results',
          },
          page: {
            type: apigateway.JsonSchemaType.INTEGER,
            description: 'Current page number',
          },
        },
        required: ['results', 'total', 'page'],
      },
    });

    // Recommendation: Response
    const recommendationResponse = new apigateway.Model(this, 'RecommendationResponseModel', {
      restApi: this.api,
      modelName: 'RecommendationResponse',
      contentType: 'application/json',
      description: 'AI-powered recommendations response',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          recommendations: {
            type: apigateway.JsonSchemaType.ARRAY,
            items: {
              type: apigateway.JsonSchemaType.OBJECT,
              properties: {
                locationId: { type: apigateway.JsonSchemaType.STRING },
                name: { type: apigateway.JsonSchemaType.STRING },
                description: { type: apigateway.JsonSchemaType.STRING },
                reason: { type: apigateway.JsonSchemaType.STRING },
                confidence: { type: apigateway.JsonSchemaType.NUMBER },
              },
            },
          },
          generatedAt: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date-time',
            description: 'Timestamp when recommendations were generated',
          },
        },
        required: ['recommendations', 'generatedAt'],
      },
    });

    // Booking: Request
    const bookingRequest = new apigateway.Model(this, 'BookingRequestModel', {
      restApi: this.api,
      modelName: 'BookingRequest',
      contentType: 'application/json',
      description: 'Booking creation request',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          type: {
            type: apigateway.JsonSchemaType.STRING,
            enum: ['flight', 'hotel', 'package'],
            description: 'Booking type',
          },
          destination: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Destination location',
          },
          startDate: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date',
            description: 'Trip start date',
          },
          endDate: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date',
            description: 'Trip end date',
          },
          travelers: {
            type: apigateway.JsonSchemaType.INTEGER,
            minimum: 1,
            description: 'Number of travelers',
          },
          details: {
            type: apigateway.JsonSchemaType.OBJECT,
            description: 'Additional booking details',
          },
        },
        required: ['type', 'destination', 'startDate', 'endDate', 'travelers'],
      },
    });

    // Booking: Response
    const bookingResponse = new apigateway.Model(this, 'BookingResponseModel', {
      restApi: this.api,
      modelName: 'BookingResponse',
      contentType: 'application/json',
      description: 'Booking response',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          bookingId: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Unique booking identifier',
          },
          userId: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'User identifier',
          },
          type: {
            type: apigateway.JsonSchemaType.STRING,
            enum: ['flight', 'hotel', 'package'],
          },
          status: {
            type: apigateway.JsonSchemaType.STRING,
            enum: ['pending', 'confirmed', 'cancelled'],
          },
          details: {
            type: apigateway.JsonSchemaType.OBJECT,
            properties: {
              destination: { type: apigateway.JsonSchemaType.STRING },
              startDate: { type: apigateway.JsonSchemaType.STRING },
              endDate: { type: apigateway.JsonSchemaType.STRING },
              travelers: { type: apigateway.JsonSchemaType.INTEGER },
              totalCost: { type: apigateway.JsonSchemaType.NUMBER },
            },
          },
          providerInfo: {
            type: apigateway.JsonSchemaType.OBJECT,
            properties: {
              provider: { type: apigateway.JsonSchemaType.STRING },
              confirmationCode: { type: apigateway.JsonSchemaType.STRING },
            },
          },
          createdAt: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date-time',
          },
          updatedAt: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date-time',
          },
        },
        required: ['bookingId', 'userId', 'type', 'status', 'details', 'createdAt'],
      },
    });

    // Notification: Request
    const notificationRequest = new apigateway.Model(this, 'NotificationRequestModel', {
      restApi: this.api,
      modelName: 'NotificationRequest',
      contentType: 'application/json',
      description: 'Notification send request',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          userId: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Target user identifier',
          },
          type: {
            type: apigateway.JsonSchemaType.STRING,
            enum: ['email', 'sms', 'push'],
            description: 'Notification type',
          },
          subject: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Notification subject (for email)',
          },
          message: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'Notification message',
          },
          metadata: {
            type: apigateway.JsonSchemaType.OBJECT,
            description: 'Additional notification metadata',
          },
        },
        required: ['userId', 'type', 'message'],
      },
    });

    // Notification: Preferences response
    const notificationPreferencesResponse = new apigateway.Model(this, 'NotificationPreferencesResponseModel', {
      restApi: this.api,
      modelName: 'NotificationPreferencesResponse',
      contentType: 'application/json',
      description: 'User notification preferences',
      schema: {
        type: apigateway.JsonSchemaType.OBJECT,
        properties: {
          userId: {
            type: apigateway.JsonSchemaType.STRING,
            description: 'User identifier',
          },
          preferences: {
            type: apigateway.JsonSchemaType.OBJECT,
            properties: {
              email: { type: apigateway.JsonSchemaType.BOOLEAN },
              sms: { type: apigateway.JsonSchemaType.BOOLEAN },
              push: { type: apigateway.JsonSchemaType.BOOLEAN },
            },
          },
          updatedAt: {
            type: apigateway.JsonSchemaType.STRING,
            format: 'date-time',
          },
        },
        required: ['userId', 'preferences'],
      },
    });

    return {
      registerRequest,
      loginRequest,
      authResponse,
      refreshTokenRequest,
      searchResponse,
      recommendationResponse,
      bookingRequest,
      bookingResponse,
      notificationRequest,
      notificationPreferencesResponse,
      errorResponse,
    };
  }

  /**
   * Create stack outputs for the API
   * This method should be called from the parent stack
   */
  public createOutputs(stack: cdk.Stack, config: EnvironmentConfig): void {
    new cdk.CfnOutput(stack, 'ApiId', {
      value: this.api.restApiId,
      description: 'API Gateway REST API ID',
      exportName: `TravelAI-ApiId-${config.stage}`,
    });

    new cdk.CfnOutput(stack, 'ApiUrl', {
      value: this.api.url,
      description: 'API Gateway REST API URL',
      exportName: `TravelAI-ApiUrl-${config.stage}`,
    });

    new cdk.CfnOutput(stack, 'ApiRootResourceId', {
      value: this.api.root.resourceId,
      description: 'API Gateway Root Resource ID',
      exportName: `TravelAI-ApiRootResourceId-${config.stage}`,
    });

    new cdk.CfnOutput(stack, 'ApiAuthorizerId', {
      value: this.authorizer.authorizerId,
      description: 'API Gateway Cognito Authorizer ID',
      exportName: `TravelAI-ApiAuthorizerId-${config.stage}`,
    });
  }
}
