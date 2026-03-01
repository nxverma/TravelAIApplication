/**
 * Environment Configuration Module
 *
 * This module loads, validates, and provides type-safe access to environment variables.
 * All environment variables are validated at startup to catch configuration errors early.
 */

/**
 * Environment variable schema with validation rules
 */
interface EnvSchema {
  // AWS Cognito
  AWS_REGION: string;
  USER_POOL_ID: string;
  USER_POOL_CLIENT_ID: string;
  IDENTITY_POOL_ID?: string;

  // API Configuration
  API_BASE_URL: string;
  API_TIMEOUT: number;
  API_MAX_RETRIES: number;
  API_RETRY_DELAY: number;

  // Application
  APP_NAME: string;
  APP_VERSION: string;
  APP_ENV: 'development' | 'staging' | 'production' | 'test';

  // Feature Flags
  FEATURE_AI_CHAT: boolean;
  FEATURE_VOICE_SEARCH: boolean;
  FEATURE_SOCIAL_SHARING: boolean;
  FEATURE_OFFLINE_MODE: boolean;
  FEATURE_PUSH_NOTIFICATIONS: boolean;

  // Analytics & Monitoring
  GA_MEASUREMENT_ID?: string;
  PINPOINT_APP_ID?: string;
  SENTRY_DSN?: string;
  ENABLE_DEBUG_LOGS: boolean;

  // External Services
  MAPBOX_API_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;

  // Performance
  ENABLE_SERVICE_WORKER: boolean;
  CACHE_DURATION: number;
  MAX_SEARCH_RESULTS: number;

  // Security
  CSP_NONCE?: string;
  FORCE_HTTPS: boolean;

  // Development Tools
  ENABLE_REACT_DEVTOOLS: boolean;
  ENABLE_REDUX_DEVTOOLS: boolean;
  MOCK_API: boolean;
}

/**
 * Validation error class
 */
export class EnvValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvValidationError';
  }
}

/**
 * Get environment variable with fallback
 */
function getEnvVar(key: string, defaultValue?: string): string {
  const value = import.meta.env[`VITE_${key}`];
  if (value === undefined || value === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new EnvValidationError(`Missing required environment variable: VITE_${key}`);
  }
  return value;
}

/**
 * Get optional environment variable
 */
function getOptionalEnvVar(key: string, defaultValue?: string): string | undefined {
  const value = import.meta.env[`VITE_${key}`];
  return value || defaultValue;
}

/**
 * Parse boolean environment variable
 */
function parseBooleanEnv(key: string, defaultValue: boolean): boolean {
  const value = import.meta.env[`VITE_${key}`];
  if (value === undefined || value === '') {
    return defaultValue;
  }
  return value === 'true' || value === '1';
}

/**
 * Parse number environment variable
 */
function parseNumberEnv(key: string, defaultValue: number): number {
  const value = import.meta.env[`VITE_${key}`];
  if (value === undefined || value === '') {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new EnvValidationError(`Invalid number for VITE_${key}: ${value}`);
  }
  return parsed;
}

/**
 * Validate URL format
 */
function validateUrl(url: string, key: string): void {
  try {
    new URL(url);
  } catch {
    throw new EnvValidationError(`Invalid URL for VITE_${key}: ${url}`);
  }
}

/**
 * Validate environment configuration
 */
function validateEnv(env: EnvSchema): void {
  const errors: string[] = [];

  // Validate AWS Region
  if (!env.AWS_REGION || !/^[a-z]{2}-[a-z]+-\d+$/.test(env.AWS_REGION)) {
    errors.push('AWS_REGION must be a valid AWS region (e.g., us-east-1)');
  }

  // Validate User Pool ID format
  if (!env.USER_POOL_ID || !/^[a-z]{2}-[a-z]+-\d+_[A-Za-z0-9]+$/.test(env.USER_POOL_ID)) {
    errors.push('USER_POOL_ID must be a valid Cognito User Pool ID');
  }

  // Validate User Pool Client ID
  if (!env.USER_POOL_CLIENT_ID || env.USER_POOL_CLIENT_ID.length < 20) {
    errors.push('USER_POOL_CLIENT_ID must be a valid Cognito Client ID');
  }

  // Validate API Base URL
  try {
    validateUrl(env.API_BASE_URL, 'API_BASE_URL');
  } catch (error) {
    errors.push((error as Error).message);
  }

  // Validate API timeout
  if (env.API_TIMEOUT < 1000 || env.API_TIMEOUT > 60000) {
    errors.push('API_TIMEOUT must be between 1000 and 60000 milliseconds');
  }

  // Validate environment
  const validEnvs = ['development', 'staging', 'production', 'test'];
  if (!validEnvs.includes(env.APP_ENV)) {
    errors.push(`APP_ENV must be one of: ${validEnvs.join(', ')}`);
  }

  // Production-specific validations
  if (env.APP_ENV === 'production') {
    if (!env.API_BASE_URL.startsWith('https://')) {
      errors.push('API_BASE_URL must use HTTPS in production');
    }
    if (env.ENABLE_DEBUG_LOGS) {
      console.warn('Warning: Debug logs are enabled in production');
    }
    if (env.MOCK_API) {
      errors.push('MOCK_API must be disabled in production');
    }
  }

  if (errors.length > 0) {
    throw new EnvValidationError(
      `Environment validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`
    );
  }
}

/**
 * Load and validate environment configuration
 */
function loadEnv(): EnvSchema {
  const env: EnvSchema = {
    // AWS Cognito
    AWS_REGION: getEnvVar('AWS_REGION', 'us-east-1'),
    USER_POOL_ID: getEnvVar('USER_POOL_ID'),
    USER_POOL_CLIENT_ID: getEnvVar('USER_POOL_CLIENT_ID'),
    IDENTITY_POOL_ID: getOptionalEnvVar('IDENTITY_POOL_ID'),

    // API Configuration
    API_BASE_URL: getEnvVar('API_BASE_URL'),
    API_TIMEOUT: parseNumberEnv('API_TIMEOUT', 30000),
    API_MAX_RETRIES: parseNumberEnv('API_MAX_RETRIES', 3),
    API_RETRY_DELAY: parseNumberEnv('API_RETRY_DELAY', 1000),

    // Application
    APP_NAME: getEnvVar('APP_NAME', 'Travel AI'),
    APP_VERSION: getEnvVar('APP_VERSION', '1.0.0'),
    APP_ENV: getEnvVar('APP_ENV', 'development') as EnvSchema['APP_ENV'],

    // Feature Flags
    FEATURE_AI_CHAT: parseBooleanEnv('FEATURE_AI_CHAT', true),
    FEATURE_VOICE_SEARCH: parseBooleanEnv('FEATURE_VOICE_SEARCH', false),
    FEATURE_SOCIAL_SHARING: parseBooleanEnv('FEATURE_SOCIAL_SHARING', false),
    FEATURE_OFFLINE_MODE: parseBooleanEnv('FEATURE_OFFLINE_MODE', false),
    FEATURE_PUSH_NOTIFICATIONS: parseBooleanEnv('FEATURE_PUSH_NOTIFICATIONS', false),

    // Analytics & Monitoring
    GA_MEASUREMENT_ID: getOptionalEnvVar('GA_MEASUREMENT_ID'),
    PINPOINT_APP_ID: getOptionalEnvVar('PINPOINT_APP_ID'),
    SENTRY_DSN: getOptionalEnvVar('SENTRY_DSN'),
    ENABLE_DEBUG_LOGS: parseBooleanEnv('ENABLE_DEBUG_LOGS', false),

    // External Services
    MAPBOX_API_KEY: getOptionalEnvVar('MAPBOX_API_KEY'),
    STRIPE_PUBLISHABLE_KEY: getOptionalEnvVar('STRIPE_PUBLISHABLE_KEY'),

    // Performance
    ENABLE_SERVICE_WORKER: parseBooleanEnv('ENABLE_SERVICE_WORKER', false),
    CACHE_DURATION: parseNumberEnv('CACHE_DURATION', 300),
    MAX_SEARCH_RESULTS: parseNumberEnv('MAX_SEARCH_RESULTS', 20),

    // Security
    CSP_NONCE: getOptionalEnvVar('CSP_NONCE'),
    FORCE_HTTPS: parseBooleanEnv('FORCE_HTTPS', false),

    // Development Tools
    ENABLE_REACT_DEVTOOLS: parseBooleanEnv('ENABLE_REACT_DEVTOOLS', true),
    ENABLE_REDUX_DEVTOOLS: parseBooleanEnv('ENABLE_REDUX_DEVTOOLS', true),
    MOCK_API: parseBooleanEnv('MOCK_API', false),
  };

  // Validate configuration
  validateEnv(env);

  return env;
}

/**
 * Singleton environment configuration
 */
let envConfig: EnvSchema | null = null;

/**
 * Get environment configuration
 * Loads and validates on first call, returns cached instance on subsequent calls
 */
export function getEnvConfig(): EnvSchema {
  if (!envConfig) {
    try {
      envConfig = loadEnv();

      // Log configuration in development
      if (envConfig.ENABLE_DEBUG_LOGS) {
        console.log('Environment configuration loaded:', {
          APP_ENV: envConfig.APP_ENV,
          APP_VERSION: envConfig.APP_VERSION,
          API_BASE_URL: envConfig.API_BASE_URL,
          AWS_REGION: envConfig.AWS_REGION,
          features: {
            AI_CHAT: envConfig.FEATURE_AI_CHAT,
            VOICE_SEARCH: envConfig.FEATURE_VOICE_SEARCH,
            SOCIAL_SHARING: envConfig.FEATURE_SOCIAL_SHARING,
            OFFLINE_MODE: envConfig.FEATURE_OFFLINE_MODE,
            PUSH_NOTIFICATIONS: envConfig.FEATURE_PUSH_NOTIFICATIONS,
          },
        });
      }
    } catch (error) {
      console.error('Failed to load environment configuration:', error);
      throw error;
    }
  }
  return envConfig;
}

/**
 * Check if a feature is enabled
 */
export function isFeatureEnabled(
  feature: keyof Pick<
    EnvSchema,
    | 'FEATURE_AI_CHAT'
    | 'FEATURE_VOICE_SEARCH'
    | 'FEATURE_SOCIAL_SHARING'
    | 'FEATURE_OFFLINE_MODE'
    | 'FEATURE_PUSH_NOTIFICATIONS'
  >
): boolean {
  const config = getEnvConfig();
  return config[feature];
}

/**
 * Check if running in production
 */
export function isProduction(): boolean {
  return getEnvConfig().APP_ENV === 'production';
}

/**
 * Check if running in development
 */
export function isDevelopment(): boolean {
  return getEnvConfig().APP_ENV === 'development';
}

/**
 * Check if running in test
 */
export function isTest(): boolean {
  return getEnvConfig().APP_ENV === 'test';
}

/**
 * Export environment configuration as default
 */
export default getEnvConfig();
