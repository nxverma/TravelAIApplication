import * as fs from 'fs';
import * as path from 'path';

/**
 * Environment configuration interface
 */
export interface EnvironmentConfig {
  environment: string;
  stage: string; // Alias for environment (for backward compatibility)
  awsAccount: string;
  awsRegion: string;
  resourcePrefix: string;
  resourceSuffix: string;
  domainName: string;
  apiDomainName: string;
  
  lambda: {
    defaultMemory: number;
    defaultTimeout: number;
    architecture: string;
    runtime: string;
    reservedConcurrency: number | null;
    provisionedConcurrency: number;
  };
  
  dynamodb: {
    billingMode: string;
    pointInTimeRecovery: boolean;
    deletionProtection: boolean;
    streamEnabled: boolean;
  };
  
  apiGateway: {
    throttling: {
      rateLimit: number;
      burstLimit: number;
    };
    caching: {
      enabled: boolean;
      ttl: number;
      cacheSize?: string;
    };
    logging: {
      level: string;
      dataTrace: boolean;
      metricsEnabled: boolean;
    };
  };
  
  monitoring: {
    enableDetailedMetrics: boolean;
    enableXRayTracing: boolean;
    logRetentionDays: number;
    alarmActions: string[];
    dashboardEnabled: boolean;
  };
  
  security: {
    enableWAF: boolean;
    enableGuardDuty: boolean;
    enableCloudTrail: boolean;
    corsAllowedOrigins: string[];
    corsAllowedMethods: string[];
    corsAllowedHeaders: string[];
  };
  
  cognito: {
    passwordPolicy: {
      minLength: number;
      requireLowercase: boolean;
      requireUppercase: boolean;
      requireNumbers: boolean;
      requireSymbols: boolean;
    };
    mfaConfiguration: string;
    emailVerificationRequired: boolean;
    selfSignUpEnabled: boolean;
  };
  
  s3: {
    versioning: boolean;
    lifecycleRules: Array<{
      id: string;
      prefix: string;
      expirationDays?: number;
      transitionDays?: number;
      transitionStorageClass?: string;
    }>;
  };
  
  costOptimization: {
    enableAutoScaling: boolean;
    enableScheduledScaling: boolean;
    enableSpotInstances: boolean;
  };
  
  backup?: {
    enabled: boolean;
    retentionDays: number;
    schedule: string;
  };
  
  tags: Record<string, string>;
  
  // Backward compatibility properties (derived from new structure)
  logRetentionDays: number; // Maps to monitoring.logRetentionDays
  enableBackup: boolean; // Maps to dynamodb.pointInTimeRecovery
  dynamoDbBillingMode: string; // Maps to dynamodb.billingMode
  enableXRay: boolean; // Maps to monitoring.enableXRayTracing
  alertEmail?: string; // Optional email for alerts
}

/**
 * Load environment configuration from JSON file
 * @param environment - Environment name (dev, staging, production)
 * @returns Environment configuration object
 */
export function loadEnvironmentConfig(environment: string): EnvironmentConfig {
  // Validate environment
  const validEnvironments = ['dev', 'staging', 'production'];
  if (!validEnvironments.includes(environment)) {
    throw new Error(
      `Invalid environment: ${environment}. Must be one of: ${validEnvironments.join(', ')}`
    );
  }

  // Construct config file path
  // When running from compiled JS in dist/, go up to project root then into config/
  // When running from TS source, go up from lib/ to project root then into config/
  // When running tests, __dirname might be in a different location
  let configPath = path.join(__dirname, '..', '..', 'config', `${environment}.json`);
  
  // If config not found, try alternative path (for tests)
  if (!fs.existsSync(configPath)) {
    configPath = path.join(__dirname, '..', 'config', `${environment}.json`);
  }

  // Check if config file exists
  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  // Read and parse config file
  try {
    const configContent = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(configContent) as EnvironmentConfig;

    // Add backward compatibility properties
    config.stage = config.environment; // Alias for environment
    config.logRetentionDays = config.monitoring.logRetentionDays;
    config.enableBackup = config.dynamodb.pointInTimeRecovery;
    config.dynamoDbBillingMode = config.dynamodb.billingMode;
    config.enableXRay = config.monitoring.enableXRayTracing;

    // Validate required fields
    validateConfig(config, environment);

    return config;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in configuration file: ${configPath}`);
    }
    throw error;
  }
}

/**
 * Validate environment configuration
 * @param config - Configuration object to validate
 * @param environment - Environment name for error messages
 */
function validateConfig(config: EnvironmentConfig, environment: string): void {
  const errors: string[] = [];

  // Validate environment matches
  if (config.environment !== environment) {
    errors.push(
      `Environment mismatch: config has '${config.environment}' but expected '${environment}'`
    );
  }

  // Validate AWS region
  const validRegions = [
    'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2',
    'eu-west-1', 'eu-west-2', 'eu-central-1',
    'ap-southeast-1', 'ap-southeast-2', 'ap-northeast-1'
  ];
  if (!validRegions.includes(config.awsRegion)) {
    errors.push(`Invalid AWS region: ${config.awsRegion}`);
  }

  // Validate Lambda configuration
  if (config.lambda.defaultMemory < 128 || config.lambda.defaultMemory > 10240) {
    errors.push(`Lambda memory must be between 128 and 10240 MB`);
  }
  if (config.lambda.defaultTimeout < 1 || config.lambda.defaultTimeout > 900) {
    errors.push(`Lambda timeout must be between 1 and 900 seconds`);
  }

  // Validate DynamoDB billing mode
  const validBillingModes = ['PAY_PER_REQUEST', 'PROVISIONED'];
  if (!validBillingModes.includes(config.dynamodb.billingMode)) {
    errors.push(`Invalid DynamoDB billing mode: ${config.dynamodb.billingMode}`);
  }

  // Validate API Gateway throttling
  if (config.apiGateway.throttling.rateLimit < 1) {
    errors.push(`API Gateway rate limit must be at least 1`);
  }
  if (config.apiGateway.throttling.burstLimit < config.apiGateway.throttling.rateLimit) {
    errors.push(`API Gateway burst limit must be >= rate limit`);
  }

  // Validate log retention
  const validRetentionDays = [1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1827, 3653];
  if (!validRetentionDays.includes(config.monitoring.logRetentionDays)) {
    errors.push(
      `Invalid log retention days: ${config.monitoring.logRetentionDays}. Must be one of: ${validRetentionDays.join(', ')}`
    );
  }

  // Validate Cognito password policy
  if (config.cognito.passwordPolicy.minLength < 6 || config.cognito.passwordPolicy.minLength > 99) {
    errors.push(`Cognito password min length must be between 6 and 99`);
  }

  // Validate MFA configuration
  const validMfaConfigs = ['OFF', 'OPTIONAL', 'REQUIRED'];
  if (!validMfaConfigs.includes(config.cognito.mfaConfiguration)) {
    errors.push(`Invalid MFA configuration: ${config.cognito.mfaConfiguration}`);
  }

  // Validate CORS origins
  if (config.security.corsAllowedOrigins.length === 0) {
    errors.push(`At least one CORS allowed origin must be specified`);
  }

  // Validate resource prefix
  if (!/^[a-z0-9-]+$/.test(config.resourcePrefix)) {
    errors.push(`Resource prefix must contain only lowercase letters, numbers, and hyphens`);
  }

  // Production-specific validations
  if (environment === 'production') {
    if (!config.dynamodb.pointInTimeRecovery) {
      errors.push(`Point-in-time recovery must be enabled for production`);
    }
    if (!config.dynamodb.deletionProtection) {
      errors.push(`Deletion protection must be enabled for production`);
    }
    if (!config.security.enableWAF) {
      errors.push(`WAF must be enabled for production`);
    }
    if (!config.security.enableCloudTrail) {
      errors.push(`CloudTrail must be enabled for production`);
    }
    if (config.s3.versioning === false) {
      errors.push(`S3 versioning must be enabled for production`);
    }
  }

  // Throw error if any validations failed
  if (errors.length > 0) {
    throw new Error(
      `Configuration validation failed for ${environment}:\n${errors.map(e => `  - ${e}`).join('\n')}`
    );
  }
}

/**
 * Get environment from CDK context or environment variable
 * @param app - CDK App instance
 * @returns Environment name
 */
export function getEnvironment(app: any): string {
  // Try CDK context first
  const contextEnv = app.node.tryGetContext('environment') || app.node.tryGetContext('stage');
  if (contextEnv) {
    return contextEnv;
  }

  // Try environment variable
  const envVar = process.env.ENVIRONMENT || process.env.STAGE || process.env.CDK_ENVIRONMENT;
  if (envVar) {
    return envVar;
  }

  // Default to dev
  console.warn('No environment specified, defaulting to "dev"');
  return 'dev';
}

/**
 * Resolve AWS account ID
 * @param config - Environment configuration
 * @returns AWS account ID or undefined for auto-detection
 */
export function resolveAwsAccount(config: EnvironmentConfig): string | undefined {
  if (config.awsAccount === 'auto') {
    return undefined; // Let CDK auto-detect
  }
  return config.awsAccount;
}

/**
 * Generate resource name with environment prefix
 * @param config - Environment configuration
 * @param resourceName - Base resource name
 * @returns Prefixed resource name
 */
export function getResourceName(config: EnvironmentConfig, resourceName: string): string {
  const parts = [config.resourcePrefix, resourceName];
  if (config.resourceSuffix) {
    parts.push(config.resourceSuffix);
  }
  return parts.join('-');
}

/**
 * Get all tags including environment-specific tags
 * @param config - Environment configuration
 * @param additionalTags - Additional tags to merge
 * @returns Combined tags object
 */
export function getTags(
  config: EnvironmentConfig,
  additionalTags: Record<string, string> = {}
): Record<string, string> {
  return {
    ...config.tags,
    ...additionalTags,
  };
}

/**
 * Legacy function for backward compatibility
 * @param stage - Environment/stage name
 * @returns Environment configuration
 * @deprecated Use loadEnvironmentConfig instead
 */
export function getConfig(stage: string): EnvironmentConfig {
  return loadEnvironmentConfig(stage);
}
