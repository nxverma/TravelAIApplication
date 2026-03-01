/**
 * AWS Amplify Auth Types
 *
 * Type definitions for Amplify authentication responses and inputs
 */

/**
 * Sign up result
 */
export interface SignUpResult {
  userId: string;
  isConfirmed: boolean;
  nextStep?: {
    signUpStep: string;
    codeDeliveryDetails?: {
      destination: string;
      deliveryMedium: string;
      attributeName: string;
    };
  };
}

/**
 * Sign in result
 */
export interface SignInResult {
  isSignedIn: boolean;
  nextStep: {
    signInStep: string;
    additionalInfo?: Record<string, any>;
  };
}

/**
 * Auth session
 */
export interface AuthSession {
  tokens?: {
    accessToken: {
      toString(): string;
      payload: Record<string, any>;
    };
    idToken: {
      toString(): string;
      payload: Record<string, any>;
    };
    refreshToken?: {
      toString(): string;
    };
  };
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
    expiration?: Date;
  };
  identityId?: string;
  userSub?: string;
}

/**
 * Current user
 */
export interface CognitoUser {
  userId: string;
  username: string;
  signInDetails?: {
    loginId?: string;
    authFlowType?: string;
  };
}

/**
 * Password reset result
 */
export interface ResetPasswordResult {
  isPasswordReset: boolean;
  nextStep: {
    resetPasswordStep: string;
    codeDeliveryDetails?: {
      destination: string;
      deliveryMedium: string;
      attributeName: string;
    };
  };
}

/**
 * Confirm sign up result
 */
export interface ConfirmSignUpResult {
  isSignUpComplete: boolean;
  nextStep: {
    signUpStep: string;
  };
}

/**
 * Auth error types
 */
export type AuthErrorType =
  | 'UserNotFoundException'
  | 'NotAuthorizedException'
  | 'UserNotConfirmedException'
  | 'CodeMismatchException'
  | 'ExpiredCodeException'
  | 'InvalidPasswordException'
  | 'LimitExceededException'
  | 'TooManyRequestsException'
  | 'UsernameExistsException'
  | 'InvalidParameterException'
  | 'NetworkError'
  | 'UnknownError';

/**
 * Auth error
 */
export interface AuthError extends Error {
  name: AuthErrorType;
  message: string;
  code?: string;
}

/**
 * User attributes
 */
export interface UserAttributes {
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  phone_number?: string;
  phone_number_verified?: boolean;
  'custom:travelStyle'?: string;
  'custom:budget'?: string;
  [key: string]: string | boolean | undefined;
}

/**
 * MFA type
 */
export type MFAType = 'SMS' | 'TOTP';

/**
 * MFA setup result
 */
export interface MFASetupResult {
  setupUri?: string;
  secretCode?: string;
}

/**
 * Auth challenge name
 */
export type AuthChallengeName =
  | 'SMS_MFA'
  | 'SOFTWARE_TOKEN_MFA'
  | 'NEW_PASSWORD_REQUIRED'
  | 'MFA_SETUP'
  | 'CUSTOM_CHALLENGE';

/**
 * Auth challenge parameters
 */
export interface AuthChallengeParameters {
  challengeName: AuthChallengeName;
  challengeParameters?: Record<string, string>;
}
