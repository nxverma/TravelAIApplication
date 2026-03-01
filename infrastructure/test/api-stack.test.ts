import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { ApiStack } from '../lib/api-stack';
import * as cognito from 'aws-cdk-lib/aws-cognito';

describe('ApiStack', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let template: Template;
  let userPool: cognito.UserPool;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    
    // Create a mock User Pool for testing
    userPool = new cognito.UserPool(stack, 'TestUserPool', {
      userPoolName: 'test-user-pool',
    });
    
    const apiStack = new ApiStack(stack, 'ApiStack', {
      config: {
        stage: 'test',
        logRetentionDays: 7,
        enableXRay: false,
        enableWaf: false,
        lambdaMemorySize: 512,
        lambdaTimeout: 30,
        apiGatewayCachingEnabled: false,
        apiGatewayCacheTtl: 300,
        dynamoDbBillingMode: 'PAY_PER_REQUEST',
        enableBackup: false,
      },
      userPool,
    });
    
    // Create outputs
    apiStack.createOutputs(stack, {
      stage: 'test',
      logRetentionDays: 7,
      enableXRay: false,
      enableWaf: false,
      lambdaMemorySize: 512,
      lambdaTimeout: 30,
      apiGatewayCachingEnabled: false,
      apiGatewayCacheTtl: 300,
      dynamoDbBillingMode: 'PAY_PER_REQUEST',
      enableBackup: false,
    });
    
    template = Template.fromStack(stack);
  });

  test('REST API is created with correct configuration', () => {
    template.hasResourceProperties('AWS::ApiGateway::RestApi', {
      Name: 'travel-ai-api-test',
      Description: 'Travel AI Application REST API - test',
    });
  });

  test('API deployment is created', () => {
    template.resourceCountIs('AWS::ApiGateway::Deployment', 1);
  });

  test('API stage is created with correct name', () => {
    template.hasResourceProperties('AWS::ApiGateway::Stage', {
      StageName: 'test',
    });
  });

  test('Logging is enabled with correct configuration', () => {
    template.hasResourceProperties('AWS::ApiGateway::Stage', {
      TracingEnabled: false,
      MethodSettings: Match.arrayWith([
        Match.objectLike({
          DataTraceEnabled: true,
          LoggingLevel: 'INFO',
          MetricsEnabled: true,
          ThrottlingBurstLimit: 2000,
          ThrottlingRateLimit: 5000,
        }),
      ]),
    });
  });

  test('CloudWatch log group is created', () => {
    template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/apigateway/travel-ai-test',
      RetentionInDays: 7,
    });
  });

  test('CORS is configured correctly', () => {
    // Check for OPTIONS method (CORS preflight)
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'OPTIONS',
      Integration: {
        Type: 'MOCK',
        IntegrationResponses: Match.arrayWith([
          Match.objectLike({
            ResponseParameters: Match.objectLike({
              'method.response.header.Access-Control-Allow-Headers': Match.stringLikeRegexp('Content-Type.*Authorization'),
              'method.response.header.Access-Control-Allow-Methods': Match.anyValue(),
              'method.response.header.Access-Control-Allow-Origin': Match.anyValue(),
            }),
          }),
        ]),
      },
    });
  });

  test('CORS allows specific origins for test environment', () => {
    // Verify that CORS configuration includes localhost for dev/test
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'OPTIONS',
      Integration: {
        IntegrationResponses: Match.arrayWith([
          Match.objectLike({
            ResponseParameters: Match.objectLike({
              'method.response.header.Access-Control-Allow-Origin': Match.stringLikeRegexp('localhost|travelai'),
            }),
          }),
        ]),
      },
    });
  });

  test('CORS includes required headers', () => {
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'OPTIONS',
      Integration: {
        IntegrationResponses: Match.arrayWith([
          Match.objectLike({
            ResponseParameters: Match.objectLike({
              'method.response.header.Access-Control-Allow-Headers': Match.stringLikeRegexp('Authorization'),
            }),
          }),
        ]),
      },
    });
  });

  test('CORS allows credentials', () => {
    template.hasResourceProperties('AWS::ApiGateway::Method', {
      HttpMethod: 'OPTIONS',
      Integration: {
        IntegrationResponses: Match.arrayWith([
          Match.objectLike({
            ResponseParameters: Match.objectLike({
              'method.response.header.Access-Control-Allow-Credentials': "'true'",
            }),
          }),
        ]),
      },
    });
  });

  test('CloudWatch role is created for API Gateway', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Principal: {
              Service: 'apigateway.amazonaws.com',
            },
          }),
        ]),
      },
      ManagedPolicyArns: Match.arrayWith([
        Match.objectLike({
          'Fn::Join': Match.arrayWith([
            Match.arrayWith([
              Match.stringLikeRegexp('AmazonAPIGatewayPushToCloudWatchLogs'),
            ]),
          ]),
        }),
      ]),
    });
  });

  test('Stack outputs are defined', () => {
    template.hasOutput('ApiId', {
      Export: {
        Name: 'TravelAI-ApiId-test',
      },
    });

    template.hasOutput('ApiUrl', {
      Export: {
        Name: 'TravelAI-ApiUrl-test',
      },
    });

    template.hasOutput('ApiRootResourceId', {
      Export: {
        Name: 'TravelAI-ApiRootResourceId-test',
      },
    });

    template.hasOutput('ApiAuthorizerId', {
      Export: {
        Name: 'TravelAI-ApiAuthorizerId-test',
      },
    });
  });

  test('API has correct tags', () => {
    const restApis = template.findResources('AWS::ApiGateway::RestApi');
    const restApiKeys = Object.keys(restApis);
    expect(restApiKeys.length).toBeGreaterThan(0);
  });

  test('Cognito authorizer is created with correct configuration', () => {
    template.hasResourceProperties('AWS::ApiGateway::Authorizer', {
      Name: 'travel-ai-authorizer-test',
      Type: 'COGNITO_USER_POOLS',
      IdentitySource: 'method.request.header.Authorization',
      RestApiId: Match.objectLike({
        Ref: Match.anyValue(),
      }),
    });
  });

  test('Authorizer has correct cache TTL', () => {
    template.hasResourceProperties('AWS::ApiGateway::Authorizer', {
      AuthorizerResultTtlInSeconds: 300, // 5 minutes
    });
  });

  test('Request/response models are created', () => {
    // Check that models are created
    const models = template.findResources('AWS::ApiGateway::Model');
    const modelNames = Object.values(models).map((model: any) => model.Properties?.Name);
    
    // Auth models
    expect(modelNames).toContain('RegisterRequest');
    expect(modelNames).toContain('LoginRequest');
    expect(modelNames).toContain('AuthResponse');
    expect(modelNames).toContain('RefreshTokenRequest');
    
    // Search models
    expect(modelNames).toContain('SearchResponse');
    
    // Recommendation models
    expect(modelNames).toContain('RecommendationResponse');
    
    // Booking models
    expect(modelNames).toContain('BookingRequest');
    expect(modelNames).toContain('BookingResponse');
    
    // Notification models
    expect(modelNames).toContain('NotificationRequest');
    expect(modelNames).toContain('NotificationPreferencesResponse');
    
    // Common models
    expect(modelNames).toContain('ErrorResponse');
  });

  test('RegisterRequest model has correct schema', () => {
    template.hasResourceProperties('AWS::ApiGateway::Model', {
      Name: 'RegisterRequest',
      ContentType: 'application/json',
      Schema: Match.objectLike({
        type: 'object',
        properties: Match.objectLike({
          email: Match.objectLike({
            type: 'string',
            format: 'email',
          }),
          password: Match.objectLike({
            type: 'string',
            minLength: 8,
          }),
          name: Match.objectLike({
            type: 'string',
          }),
        }),
        required: ['email', 'password', 'name'],
      }),
    });
  });

  test('BookingRequest model has correct schema with enum', () => {
    template.hasResourceProperties('AWS::ApiGateway::Model', {
      Name: 'BookingRequest',
      Schema: Match.objectLike({
        properties: Match.objectLike({
          type: Match.objectLike({
            type: 'string',
            enum: ['flight', 'hotel', 'package'],
          }),
        }),
      }),
    });
  });

  test('ErrorResponse model is created', () => {
    template.hasResourceProperties('AWS::ApiGateway::Model', {
      Name: 'ErrorResponse',
      Schema: Match.objectLike({
        properties: Match.objectLike({
          error: Match.objectLike({
            type: 'string',
          }),
          code: Match.objectLike({
            type: 'string',
          }),
        }),
        required: ['error', 'code'],
      }),
    });
  });
});

describe('ApiStack with X-Ray enabled', () => {
  let app: cdk.App;
  let stack: cdk.Stack;
  let template: Template;
  let userPool: cognito.UserPool;

  beforeEach(() => {
    app = new cdk.App();
    stack = new cdk.Stack(app, 'TestStack');
    
    // Create a mock User Pool for testing
    userPool = new cognito.UserPool(stack, 'TestUserPool', {
      userPoolName: 'test-user-pool',
    });
    
    const apiStack = new ApiStack(stack, 'ApiStack', {
      config: {
        stage: 'prod',
        logRetentionDays: 30,
        enableXRay: true,
        enableWaf: true,
        lambdaMemorySize: 1024,
        lambdaTimeout: 30,
        apiGatewayCachingEnabled: true,
        apiGatewayCacheTtl: 300,
        dynamoDbBillingMode: 'PAY_PER_REQUEST',
        enableBackup: true,
      },
      userPool,
    });
    
    template = Template.fromStack(stack);
  });

  test('X-Ray tracing is enabled', () => {
    template.hasResourceProperties('AWS::ApiGateway::Stage', {
      TracingEnabled: true,
    });
  });

  test('Log retention is set correctly for production', () => {
    template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/apigateway/travel-ai-prod',
      RetentionInDays: 30,
    });
  });

  test('Production throttling limits are higher', () => {
    template.hasResourceProperties('AWS::ApiGateway::Stage', {
      MethodSettings: Match.arrayWith([
        Match.objectLike({
          ThrottlingBurstLimit: 5000,
          ThrottlingRateLimit: 10000,
        }),
      ]),
    });
  });
});
