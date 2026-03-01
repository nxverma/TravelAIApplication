import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { EnvironmentConfig } from './config';
import * as path from 'path';

export interface LambdaFunctionsStackProps {
  config: EnvironmentConfig;
  api: apigateway.RestApi;
  authorizer: apigateway.CognitoUserPoolsAuthorizer;
  usersTable: dynamodb.Table;
  bookingsTable: dynamodb.Table;
  travelDataTable: dynamodb.Table;
  notificationPreferencesTable: dynamodb.Table;
  commonUtilsLayer: lambda.LayerVersion;
  awsSdkClientsLayer: lambda.LayerVersion;
  externalApiClientsLayer: lambda.LayerVersion;
  lambdaRoles: {
    authHandlerRole: iam.Role;
    searchOrchestratorRole: iam.Role;
    recommendationEngineRole: iam.Role;
    bookingProcessorRole: iam.Role;
    notificationManagerRole: iam.Role;
  };
  kendraIndexId: string;
  userPoolId: string;
  userPoolClientId: string;
}

/**
 * Lambda Functions Stack - Deploys all Lambda functions and API Gateway integrations
 * Updated: 2026-02-27
 */
export class LambdaFunctionsStack extends Construct {
  public readonly authFunctions: { [key: string]: lambda.Function };
  public readonly searchFunctions: { [key: string]: lambda.Function };
  public readonly recommendationsFunctions: { [key: string]: lambda.Function };
  public readonly bookingFunctions: { [key: string]: lambda.Function };
  public readonly notificationsFunctions: { [key: string]: lambda.Function };

  constructor(scope: Construct, id: string, props: LambdaFunctionsStackProps) {
    super(scope, id);

    const { config, api, authorizer, lambdaRoles } = props;

    // Common Lambda configuration
    const commonLambdaProps = {
      runtime: lambda.Runtime.NODEJS_18_X,
      timeout: cdk.Duration.seconds(config.lambda.defaultTimeout),
      memorySize: config.lambda.defaultMemory,
      architecture: config.lambda.architecture === 'arm64' 
        ? lambda.Architecture.ARM_64 
        : lambda.Architecture.X86_64,
      layers: [
        props.commonUtilsLayer,
        props.awsSdkClientsLayer,
        props.externalApiClientsLayer,
      ],
      tracing: config.enableXRay ? lambda.Tracing.ACTIVE : lambda.Tracing.DISABLED,
      logRetention: config.logRetentionDays as logs.RetentionDays,
      environment: {
        STAGE: config.stage,
        USERS_TABLE: props.usersTable.tableName,
        BOOKINGS_TABLE: props.bookingsTable.tableName,
        TRAVEL_DATA_TABLE: props.travelDataTable.tableName,
        NOTIFICATION_PREFERENCES_TABLE: props.notificationPreferencesTable.tableName,
        KENDRA_INDEX_ID: props.kendraIndexId,
        USER_POOL_ID: props.userPoolId,
        USER_POOL_CLIENT_ID: props.userPoolClientId,
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
      },
    };

    // Deploy Auth Functions
    this.authFunctions = this.deployAuthFunctions(api, authorizer, lambdaRoles.authHandlerRole, commonLambdaProps);

    // Deploy Search Functions
    this.searchFunctions = this.deploySearchFunctions(api, authorizer, lambdaRoles.searchOrchestratorRole, commonLambdaProps);

    // Deploy Recommendations Functions
    this.recommendationsFunctions = this.deployRecommendationsFunctions(api, authorizer, lambdaRoles.recommendationEngineRole, commonLambdaProps);

    // Deploy Booking Functions
    this.bookingFunctions = this.deployBookingFunctions(api, authorizer, lambdaRoles.bookingProcessorRole, commonLambdaProps);

    // Deploy Notifications Functions
    this.notificationsFunctions = this.deployNotificationsFunctions(api, authorizer, lambdaRoles.notificationManagerRole, commonLambdaProps);
  }

  /**
   * Deploy Authentication Lambda Functions
   */
  private deployAuthFunctions(
    api: apigateway.RestApi,
    authorizer: apigateway.CognitoUserPoolsAuthorizer,
    role: iam.Role,
    commonProps: any
  ): { [key: string]: lambda.Function } {
    const functions: { [key: string]: lambda.Function } = {};

    // Register Function
    functions.register = new lambda.Function(this, 'RegisterFunction', {
      ...commonProps,
      functionName: `travel-ai-auth-register-${commonProps.environment.STAGE}`,
      handler: 'register.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/auth')),
      role,
      description: 'User registration handler',
    });

    // Login Function
    functions.login = new lambda.Function(this, 'LoginFunction', {
      ...commonProps,
      functionName: `travel-ai-auth-login-${commonProps.environment.STAGE}`,
      handler: 'login.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/auth')),
      role,
      description: 'User login handler',
    });

    // Refresh Token Function
    functions.refresh = new lambda.Function(this, 'RefreshFunction', {
      ...commonProps,
      functionName: `travel-ai-auth-refresh-${commonProps.environment.STAGE}`,
      handler: 'refresh.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/auth')),
      role,
      description: 'Token refresh handler',
    });

    // Password Reset Function
    functions.passwordReset = new lambda.Function(this, 'PasswordResetFunction', {
      ...commonProps,
      functionName: `travel-ai-auth-password-reset-${commonProps.environment.STAGE}`,
      handler: 'password-reset.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/auth')),
      role,
      description: 'Password reset handler',
    });

    // Create API Gateway resources and methods
    const auth = api.root.addResource('auth');
    
    // POST /auth/register
    const register = auth.addResource('register');
    register.addMethod('POST', new apigateway.LambdaIntegration(functions.register));

    // POST /auth/login
    const login = auth.addResource('login');
    login.addMethod('POST', new apigateway.LambdaIntegration(functions.login));

    // POST /auth/refresh
    const refresh = auth.addResource('refresh');
    refresh.addMethod('POST', new apigateway.LambdaIntegration(functions.refresh));

    // POST /auth/password-reset
    const passwordReset = auth.addResource('password-reset');
    passwordReset.addMethod('POST', new apigateway.LambdaIntegration(functions.passwordReset));

    return functions;
  }

  /**
   * Deploy Search Lambda Functions
   */
  private deploySearchFunctions(
    api: apigateway.RestApi,
    authorizer: apigateway.CognitoUserPoolsAuthorizer,
    role: iam.Role,
    commonProps: any
  ): { [key: string]: lambda.Function } {
    const functions: { [key: string]: lambda.Function } = {};

    // Search Orchestrator Function
    functions.searchOrchestrator = new lambda.Function(this, 'SearchOrchestratorFunction', {
      ...commonProps,
      functionName: `travel-ai-search-orchestrator-${commonProps.environment.STAGE}`,
      handler: 'search-orchestrator.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/search')),
      role,
      description: 'Main search orchestrator',
      timeout: cdk.Duration.seconds(60),
    });

    // Search Suggestions Function
    functions.searchSuggestions = new lambda.Function(this, 'SearchSuggestionsFunction', {
      ...commonProps,
      functionName: `travel-ai-search-suggestions-${commonProps.environment.STAGE}`,
      handler: 'search-suggestions.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/search')),
      role,
      description: 'Search suggestions handler',
    });

    // Generate Embedding Function
    functions.generateEmbedding = new lambda.Function(this, 'GenerateEmbeddingFunction', {
      ...commonProps,
      functionName: `travel-ai-generate-embedding-${commonProps.environment.STAGE}`,
      handler: 'generate-embedding.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/search')),
      role,
      description: 'Generate embeddings for search',
    });

    // Create API Gateway resources and methods
    const search = api.root.addResource('search');
    
    // GET /search (main search) - PUBLIC ACCESS (no authentication required)
    // Search should be available to all users to browse destinations before signing up
    search.addMethod('GET', new apigateway.LambdaIntegration(functions.searchOrchestrator), {
      authorizationType: apigateway.AuthorizationType.NONE,
    });

    // GET /search/suggestions - PUBLIC ACCESS (no authentication required)
    const suggestions = search.addResource('suggestions');
    suggestions.addMethod('GET', new apigateway.LambdaIntegration(functions.searchSuggestions), {
      authorizationType: apigateway.AuthorizationType.NONE,
    });

    return functions;
  }

  /**
   * Deploy Recommendations Lambda Functions
   */
  private deployRecommendationsFunctions(
    api: apigateway.RestApi,
    authorizer: apigateway.CognitoUserPoolsAuthorizer,
    role: iam.Role,
    commonProps: any
  ): { [key: string]: lambda.Function } {
    const functions: { [key: string]: lambda.Function } = {};

    // Recommendation Engine Function
    functions.recommendationEngine = new lambda.Function(this, 'RecommendationEngineFunction', {
      ...commonProps,
      functionName: `travel-ai-recommendation-engine-${commonProps.environment.STAGE}`,
      handler: 'recommendation-engine.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/recommendations')),
      role,
      description: 'AI-powered recommendation engine',
      timeout: cdk.Duration.seconds(60),
    });

    // User Preference Analyzer Function
    functions.userPreferenceAnalyzer = new lambda.Function(this, 'UserPreferenceAnalyzerFunction', {
      ...commonProps,
      functionName: `travel-ai-user-preference-analyzer-${commonProps.environment.STAGE}`,
      handler: 'user-preference-analyzer.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/recommendations')),
      role,
      description: 'Analyze user preferences',
    });

    // Personalization Engine Function
    functions.personalizationEngine = new lambda.Function(this, 'PersonalizationEngineFunction', {
      ...commonProps,
      functionName: `travel-ai-personalization-engine-${commonProps.environment.STAGE}`,
      handler: 'personalization-engine.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/recommendations')),
      role,
      description: 'Personalization engine',
    });

    // Create API Gateway resources and methods
    const recommendations = api.root.addResource('recommendations');
    
    // POST /recommendations/generate (no auth required for chat recommendations)
    const generate = recommendations.addResource('generate');
    generate.addMethod('POST', new apigateway.LambdaIntegration(functions.recommendationEngine), {
      authorizationType: apigateway.AuthorizationType.NONE,
    });
    
    // GET /recommendations
    recommendations.addMethod('GET', new apigateway.LambdaIntegration(functions.recommendationEngine), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // GET /recommendations/preferences
    const preferences = recommendations.addResource('preferences');
    preferences.addMethod('GET', new apigateway.LambdaIntegration(functions.userPreferenceAnalyzer), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    return functions;
  }

  /**
   * Deploy Booking Lambda Functions
   */
  private deployBookingFunctions(
    api: apigateway.RestApi,
    authorizer: apigateway.CognitoUserPoolsAuthorizer,
    role: iam.Role,
    commonProps: any
  ): { [key: string]: lambda.Function } {
    const functions: { [key: string]: lambda.Function } = {};

    // Rail Booking Handler Function
    functions.railBookingHandler = new lambda.Function(this, 'RailBookingHandlerFunction', {
      ...commonProps,
      functionName: `travel-ai-rail-booking-handler-${commonProps.environment.STAGE}`,
      handler: 'rail-booking-handler.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/booking')),
      role,
      description: 'Rail booking handler',
    });

    // Get Booking Status Function
    functions.getBookingStatus = new lambda.Function(this, 'GetBookingStatusFunction', {
      ...commonProps,
      functionName: `travel-ai-get-booking-status-${commonProps.environment.STAGE}`,
      handler: 'get-booking-status.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/booking')),
      role,
      description: 'Get booking status',
    });

    // Update Booking Status Function
    functions.updateBookingStatus = new lambda.Function(this, 'UpdateBookingStatusFunction', {
      ...commonProps,
      functionName: `travel-ai-update-booking-status-${commonProps.environment.STAGE}`,
      handler: 'update-booking-status.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/booking')),
      role,
      description: 'Update booking status',
    });

    // Cancel Booking Function
    functions.cancelBooking = new lambda.Function(this, 'CancelBookingFunction', {
      ...commonProps,
      functionName: `travel-ai-cancel-booking-${commonProps.environment.STAGE}`,
      handler: 'cancel-booking.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/booking')),
      role,
      description: 'Cancel booking',
    });

    // Payment Processor Function
    functions.paymentProcessor = new lambda.Function(this, 'PaymentProcessorFunction', {
      ...commonProps,
      functionName: `travel-ai-payment-processor-${commonProps.environment.STAGE}`,
      handler: 'payment-processor.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/booking')),
      role,
      description: 'Process payments',
    });

    // Create API Gateway resources and methods
    const bookings = api.root.addResource('bookings');
    
    // POST /bookings
    bookings.addMethod('POST', new apigateway.LambdaIntegration(functions.railBookingHandler), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // GET /bookings/{bookingId}
    const bookingId = bookings.addResource('{bookingId}');
    bookingId.addMethod('GET', new apigateway.LambdaIntegration(functions.getBookingStatus), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // PUT /bookings/{bookingId}
    bookingId.addMethod('PUT', new apigateway.LambdaIntegration(functions.updateBookingStatus), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // DELETE /bookings/{bookingId}
    bookingId.addMethod('DELETE', new apigateway.LambdaIntegration(functions.cancelBooking), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // POST /bookings/payment
    const payment = bookings.addResource('payment');
    payment.addMethod('POST', new apigateway.LambdaIntegration(functions.paymentProcessor), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    return functions;
  }

  /**
   * Deploy Notifications Lambda Functions
   */
  private deployNotificationsFunctions(
    api: apigateway.RestApi,
    authorizer: apigateway.CognitoUserPoolsAuthorizer,
    role: iam.Role,
    commonProps: any
  ): { [key: string]: lambda.Function } {
    const functions: { [key: string]: lambda.Function } = {};

    // Notification Manager Function
    functions.notificationManager = new lambda.Function(this, 'NotificationManagerFunction', {
      ...commonProps,
      functionName: `travel-ai-notification-manager-${commonProps.environment.STAGE}`,
      handler: 'notification-manager.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/notifications')),
      role,
      description: 'Notification manager',
    });

    // SMS Handler Function
    functions.smsHandler = new lambda.Function(this, 'SmsHandlerFunction', {
      ...commonProps,
      functionName: `travel-ai-sms-handler-${commonProps.environment.STAGE}`,
      handler: 'sms-handler.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambda/functions/notifications')),
      role,
      description: 'SMS notification handler',
    });

    // Create API Gateway resources and methods
    const notifications = api.root.addResource('notifications');
    
    // POST /notifications
    notifications.addMethod('POST', new apigateway.LambdaIntegration(functions.notificationManager), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // GET /notifications/preferences
    const preferences = notifications.addResource('preferences');
    preferences.addMethod('GET', new apigateway.LambdaIntegration(functions.notificationManager), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    // PUT /notifications/preferences
    preferences.addMethod('PUT', new apigateway.LambdaIntegration(functions.notificationManager), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.COGNITO,
    });

    return functions;
  }
}
