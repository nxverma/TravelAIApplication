import { Amplify, ResourcesConfig } from 'aws-amplify';
import { getEnvConfig } from './env';

/**
 * AWS Amplify Configuration
 *
 * Configures Amplify to connect with AWS Cognito for authentication.
 * Uses the centralized environment configuration module.
 */

/**
 * Amplify configuration object
 */
export function getAmplifyConfig(): ResourcesConfig {
  const env = getEnvConfig();

  return {
    Auth: {
      Cognito: {
        userPoolId: env.USER_POOL_ID,
        userPoolClientId: env.USER_POOL_CLIENT_ID,
        identityPoolId: env.IDENTITY_POOL_ID || '',

        // Sign-up configuration
        signUpVerificationMethod: 'code',

        // Login configuration
        loginWith: {
          email: true,
          username: false,
        },

        // User attributes
        userAttributes: {
          email: {
            required: true,
          },
        },

        // Password settings
        passwordFormat: {
          minLength: 8,
          requireLowercase: true,
          requireUppercase: true,
          requireNumbers: true,
          requireSpecialCharacters: true,
        },

        // MFA configuration
        mfa: {
          status: 'optional',
          totpEnabled: true,
          smsEnabled: true,
        },
      },
    },
  };
}

/**
 * Initialize Amplify with configuration
 * Call this function once at application startup
 */
export function configureAmplify(): void {
  try {
    const config = getAmplifyConfig();
    Amplify.configure(config);

    const env = getEnvConfig();
    if (env.ENABLE_DEBUG_LOGS) {
      console.log('AWS Amplify configured successfully');
    }
  } catch (error) {
    console.error('Failed to configure AWS Amplify:', error);
    throw error;
  }
}
