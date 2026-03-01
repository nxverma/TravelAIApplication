import {
  signUp,
  signIn,
  signOut,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  confirmResetPassword,
  getCurrentUser,
  fetchAuthSession,
  updatePassword,
  type SignUpInput,
  type SignInInput,
  type ConfirmSignUpInput,
  type ResetPasswordInput,
  type ConfirmResetPasswordInput,
} from 'aws-amplify/auth';
import { useAuthStore } from '../store/authStore';
import type { User, AuthTokens } from '../types';

/**
 * Authentication Service
 *
 * Provides authentication utilities that bridge AWS Amplify Auth
 * with the application's authStore. All authentication operations
 * should go through this service.
 */

/**
 * Sign up a new user with Cognito
 */
export async function signUpUser(
  email: string,
  password: string,
  name?: string
): Promise<{ userId: string; isConfirmed: boolean }> {
  try {
    const signUpInput: SignUpInput = {
      username: email,
      password,
      options: {
        userAttributes: {
          email,
          ...(name && { given_name: name }), // Use given_name instead of name
        },
        autoSignIn: true,
      },
    };

    console.log('Attempting sign up with:', { email, hasPassword: !!password, hasName: !!name });

    const { userId, isSignUpComplete } = await signUp(signUpInput);

    console.log('Sign up successful:', { userId, isSignUpComplete });

    return {
      userId: userId || email,
      isConfirmed: isSignUpComplete,
    };
  } catch (error: any) {
    console.error('Sign up error details:', {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.$metadata?.httpStatusCode,
      requestId: error.$metadata?.requestId,
      error: error,
    });
    throw error;
  }
}

/**
 * Confirm user sign up with verification code
 */
export async function confirmSignUpUser(email: string, code: string): Promise<void> {
  try {
    const confirmInput: ConfirmSignUpInput = {
      username: email,
      confirmationCode: code,
    };

    await confirmSignUp(confirmInput);
  } catch (error) {
    console.error('Confirm sign up error:', error);
    throw error;
  }
}

/**
 * Resend verification code
 */
export async function resendVerificationCode(email: string): Promise<void> {
  try {
    await resendSignUpCode({ username: email });
  } catch (error) {
    console.error('Resend verification code error:', error);
    throw error;
  }
}

/**
 * Sign in user with Cognito
 */
export async function signInUser(
  email: string,
  password: string
): Promise<{ user: User; tokens: AuthTokens }> {
  try {
    const signInInput: SignInInput = {
      username: email,
      password,
    };

    const { isSignedIn } = await signIn(signInInput);

    if (!isSignedIn) {
      throw new Error('Sign in incomplete');
    }

    // Get user details and tokens
    const [currentUser, session] = await Promise.all([getCurrentUser(), fetchAuthSession()]);

    // Extract tokens
    const tokens = extractTokens(session);

    // Build user object
    const user: User = {
      userId: currentUser.userId,
      email: email,
      name: currentUser.username,
      preferences: {
        budget: '',
        interests: [],
        travelStyle: '',
      },
      travelHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Update auth store
    const { login } = useAuthStore.getState();
    login(user, tokens);

    return { user, tokens };
  } catch (error) {
    console.error('Sign in error:', error);
    throw error;
  }
}

/**
 * Sign out current user
 */
export async function signOutUser(): Promise<void> {
  try {
    await signOut();

    // Clear auth store
    const { logout } = useAuthStore.getState();
    logout();
  } catch (error) {
    console.error('Sign out error:', error);
    throw error;
  }
}

/**
 * Get current authenticated user
 */
export async function getCurrentAuthUser(): Promise<User | null> {
  try {
    // Check session first to avoid token decode errors
    const session = await fetchAuthSession();
    
    // Check if session and tokens exist and are valid
    if (!session || !session.tokens || !session.tokens.accessToken) {
      return null;
    }

    // Verify the token has a payload before calling getCurrentUser
    const token = session.tokens.accessToken;
    if (!token || typeof token.payload === 'undefined') {
      return null;
    }

    const currentUser = await getCurrentUser();

    // Build user object from Cognito user
    const user: User = {
      userId: currentUser.userId,
      email: currentUser.signInDetails?.loginId || '',
      name: currentUser.username,
      preferences: {
        budget: '',
        interests: [],
        travelStyle: '',
      },
      travelHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return user;
  } catch (error) {
    // User is not authenticated - this is normal, not an error
    if (import.meta.env.DEV) {
      console.debug('No authenticated user:', error);
    }
    return null;
  }
}

/**
 * Refresh authentication tokens
 */
export async function refreshAuthTokens(): Promise<AuthTokens> {
  try {
    const session = await fetchAuthSession({ forceRefresh: true });
    const tokens = extractTokens(session);

    // Update tokens in store
    const { setTokens } = useAuthStore.getState();
    setTokens(tokens);

    return tokens;
  } catch (error) {
    console.error('Refresh tokens error:', error);
    throw error;
  }
}

/**
 * Initiate password reset flow
 */
export async function initiatePasswordReset(email: string): Promise<void> {
  try {
    const resetInput: ResetPasswordInput = {
      username: email,
    };

    await resetPassword(resetInput);
  } catch (error) {
    console.error('Initiate password reset error:', error);
    throw error;
  }
}

/**
 * Confirm password reset with code
 */
export async function confirmPasswordReset(
  email: string,
  code: string,
  newPassword: string
): Promise<void> {
  try {
    const confirmInput: ConfirmResetPasswordInput = {
      username: email,
      confirmationCode: code,
      newPassword,
    };

    await confirmResetPassword(confirmInput);
  } catch (error) {
    console.error('Confirm password reset error:', error);
    throw error;
  }
}

/**
 * Change password for authenticated user
 */
export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  try {
    await updatePassword({
      oldPassword,
      newPassword,
    });
  } catch (error) {
    console.error('Change password error:', error);
    throw error;
  }
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  try {
    const session = await fetchAuthSession();
    return !!session.tokens;
  } catch (error) {
    return false;
  }
}

/**
 * Get access token for API requests
 */
export async function getAccessToken(): Promise<string | null> {
  try {
    const session = await fetchAuthSession();
    return session.tokens?.accessToken?.toString() || null;
  } catch (error) {
    console.error('Get access token error:', error);
    return null;
  }
}

/**
 * Extract tokens from auth session
 */
function extractTokens(session: any): AuthTokens {
  const accessToken = session.tokens?.accessToken?.toString() || '';
  const idToken = session.tokens?.idToken?.toString() || '';
  const refreshToken = session.tokens?.refreshToken?.toString() || '';

  // Calculate expiration time (tokens typically expire in 1 hour)
  const expiresAt = Date.now() + 3600 * 1000;

  return {
    accessToken,
    idToken,
    refreshToken,
    expiresAt,
  };
}

/**
 * Initialize auth state from stored session
 * Call this on app startup to restore authentication state
 */
export async function initializeAuthState(): Promise<void> {
  try {
    // Check if there's a valid session first
    // Wrap in try-catch to handle token decode errors
    let session;
    try {
      session = await fetchAuthSession();
    } catch (sessionError: any) {
      // If we get a token decode error, clear the corrupted session
      if (sessionError.message && sessionError.message.includes('payload')) {
        console.warn('Detected corrupted auth session, clearing storage');
        // Clear localStorage items that Amplify uses
        try {
          const amplifyKeys = Object.keys(localStorage).filter(key => 
            key.startsWith('CognitoIdentityServiceProvider') || 
            key.startsWith('amplify-')
          );
          amplifyKeys.forEach(key => localStorage.removeItem(key));
        } catch (e) {
          console.error('Failed to clear corrupted session:', e);
        }
      }
      throw sessionError;
    }
    
    // If no tokens or tokens are invalid, user is not authenticated
    if (!session || !session.tokens || !session.tokens.accessToken) {
      // Clear any stale auth state
      const { logout } = useAuthStore.getState();
      logout();
      return;
    }

    // Verify the token has a payload before calling getCurrentUser
    const token = session.tokens.accessToken;
    if (!token || typeof token.payload === 'undefined') {
      // Clear any stale auth state
      const { logout } = useAuthStore.getState();
      logout();
      return;
    }

    // Get user details
    const currentUser = await getCurrentUser();
    const tokens = extractTokens(session);

    // Build user object from Cognito user
    const user: User = {
      userId: currentUser.userId,
      email: currentUser.signInDetails?.loginId || '',
      name: currentUser.username,
      preferences: {
        budget: '',
        interests: [],
        travelStyle: '',
      },
      travelHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Update auth store
    const { login } = useAuthStore.getState();
    login(user, tokens);
  } catch (error) {
    // Silently handle auth errors - user is simply not logged in
    // Only log in development mode
    if (import.meta.env.DEV) {
      console.debug('No authenticated session found:', error);
    }
    // Clear any stale auth state
    const { logout } = useAuthStore.getState();
    logout();
  }
}
