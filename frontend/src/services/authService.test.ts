import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  signUpUser,
  confirmSignUpUser,
  signInUser,
  signOutUser,
  getCurrentAuthUser,
  refreshAuthTokens,
  initiatePasswordReset,
  confirmPasswordReset,
  changePassword,
  isAuthenticated,
  getAccessToken,
  initializeAuthState,
} from './authService';
import * as amplifyAuth from 'aws-amplify/auth';
import { useAuthStore } from '../store/authStore';

// Mock AWS Amplify Auth
vi.mock('aws-amplify/auth', () => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  confirmSignUp: vi.fn(),
  resendSignUpCode: vi.fn(),
  resetPassword: vi.fn(),
  confirmResetPassword: vi.fn(),
  getCurrentUser: vi.fn(),
  fetchAuthSession: vi.fn(),
  updatePassword: vi.fn(),
}));

// Mock auth store
vi.mock('../store/authStore', () => ({
  useAuthStore: {
    getState: vi.fn(),
  },
}));

describe('authService', () => {
  const mockEmail = 'test@example.com';
  const mockPassword = 'Password123!';
  const mockName = 'Test User';
  const mockUserId = 'user-123';
  const mockCode = '123456';

  const mockTokens = {
    accessToken: 'mock-access-token',
    idToken: 'mock-id-token',
    refreshToken: 'mock-refresh-token',
    expiresAt: Date.now() + 3600000,
  };

  const mockSession = {
    tokens: {
      accessToken: { toString: () => 'mock-access-token' },
      idToken: { toString: () => 'mock-id-token' },
      refreshToken: { toString: () => 'mock-refresh-token' },
    },
  };

  const mockUser = {
    userId: mockUserId,
    username: mockEmail,
    signInDetails: {
      loginId: mockEmail,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup default auth store mock
    (useAuthStore.getState as any).mockReturnValue({
      login: vi.fn(),
      logout: vi.fn(),
      setTokens: vi.fn(),
      user: null,
      tokens: null,
      isAuthenticated: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('signUpUser', () => {
    it('should sign up a new user successfully', async () => {
      const mockSignUpResult = {
        userId: mockUserId,
        isSignUpComplete: false,
        nextStep: { signUpStep: 'CONFIRM_SIGN_UP' },
      };

      (amplifyAuth.signUp as any).mockResolvedValue(mockSignUpResult);

      const result = await signUpUser(mockEmail, mockPassword, mockName);

      expect(amplifyAuth.signUp).toHaveBeenCalledWith({
        username: mockEmail,
        password: mockPassword,
        options: {
          userAttributes: {
            email: mockEmail,
            name: mockName,
          },
          autoSignIn: true,
        },
      });

      expect(result).toEqual({
        userId: mockUserId,
        isConfirmed: false,
      });
    });

    it('should sign up without name', async () => {
      const mockSignUpResult = {
        userId: mockUserId,
        isSignUpComplete: false,
        nextStep: { signUpStep: 'CONFIRM_SIGN_UP' },
      };

      (amplifyAuth.signUp as any).mockResolvedValue(mockSignUpResult);

      await signUpUser(mockEmail, mockPassword);

      expect(amplifyAuth.signUp).toHaveBeenCalledWith({
        username: mockEmail,
        password: mockPassword,
        options: {
          userAttributes: {
            email: mockEmail,
          },
          autoSignIn: true,
        },
      });
    });

    it('should handle sign up errors', async () => {
      const mockError = new Error('UsernameExistsException');
      (amplifyAuth.signUp as any).mockRejectedValue(mockError);

      await expect(signUpUser(mockEmail, mockPassword)).rejects.toThrow('UsernameExistsException');
    });
  });

  describe('confirmSignUpUser', () => {
    it('should confirm sign up successfully', async () => {
      (amplifyAuth.confirmSignUp as any).mockResolvedValue({
        isSignUpComplete: true,
      });

      await confirmSignUpUser(mockEmail, mockCode);

      expect(amplifyAuth.confirmSignUp).toHaveBeenCalledWith({
        username: mockEmail,
        confirmationCode: mockCode,
      });
    });

    it('should handle confirmation errors', async () => {
      const mockError = new Error('CodeMismatchException');
      (amplifyAuth.confirmSignUp as any).mockRejectedValue(mockError);

      await expect(confirmSignUpUser(mockEmail, mockCode)).rejects.toThrow('CodeMismatchException');
    });
  });

  describe('signInUser', () => {
    it('should sign in user successfully', async () => {
      const mockSignInResult = {
        isSignedIn: true,
        nextStep: { signInStep: 'DONE' },
      };

      (amplifyAuth.signIn as any).mockResolvedValue(mockSignInResult);
      (amplifyAuth.getCurrentUser as any).mockResolvedValue(mockUser);
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const mockLogin = vi.fn();
      (useAuthStore.getState as any).mockReturnValue({
        login: mockLogin,
      });

      const result = await signInUser(mockEmail, mockPassword);

      expect(amplifyAuth.signIn).toHaveBeenCalledWith({
        username: mockEmail,
        password: mockPassword,
      });

      expect(result.user).toBeDefined();
      expect(result.user.userId).toBe(mockUserId);
      expect(result.tokens).toBeDefined();
      expect(mockLogin).toHaveBeenCalled();
    });

    it('should handle incomplete sign in', async () => {
      const mockSignInResult = {
        isSignedIn: false,
        nextStep: { signInStep: 'CONFIRM_SIGN_UP' },
      };

      (amplifyAuth.signIn as any).mockResolvedValue(mockSignInResult);

      await expect(signInUser(mockEmail, mockPassword)).rejects.toThrow('Sign in incomplete');
    });

    it('should handle sign in errors', async () => {
      const mockError = new Error('NotAuthorizedException');
      (amplifyAuth.signIn as any).mockRejectedValue(mockError);

      await expect(signInUser(mockEmail, mockPassword)).rejects.toThrow('NotAuthorizedException');
    });
  });

  describe('signOutUser', () => {
    it('should sign out user successfully', async () => {
      (amplifyAuth.signOut as any).mockResolvedValue(undefined);

      const mockLogout = vi.fn();
      (useAuthStore.getState as any).mockReturnValue({
        logout: mockLogout,
      });

      await signOutUser();

      expect(amplifyAuth.signOut).toHaveBeenCalled();
      expect(mockLogout).toHaveBeenCalled();
    });

    it('should handle sign out errors', async () => {
      const mockError = new Error('Sign out failed');
      (amplifyAuth.signOut as any).mockRejectedValue(mockError);

      await expect(signOutUser()).rejects.toThrow('Sign out failed');
    });
  });

  describe('getCurrentAuthUser', () => {
    it('should get current authenticated user', async () => {
      (amplifyAuth.getCurrentUser as any).mockResolvedValue(mockUser);
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const user = await getCurrentAuthUser();

      expect(user).toBeDefined();
      expect(user?.userId).toBe(mockUserId);
      expect(user?.email).toBe(mockEmail);
    });

    it('should return null if no user authenticated', async () => {
      (amplifyAuth.getCurrentUser as any).mockRejectedValue(new Error('No user'));

      const user = await getCurrentAuthUser();

      expect(user).toBeNull();
    });

    it('should return null if no tokens', async () => {
      (amplifyAuth.getCurrentUser as any).mockResolvedValue(mockUser);
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue({ tokens: null });

      const user = await getCurrentAuthUser();

      expect(user).toBeNull();
    });
  });

  describe('refreshAuthTokens', () => {
    it('should refresh tokens successfully', async () => {
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const mockSetTokens = vi.fn();
      (useAuthStore.getState as any).mockReturnValue({
        setTokens: mockSetTokens,
      });

      const tokens = await refreshAuthTokens();

      expect(amplifyAuth.fetchAuthSession).toHaveBeenCalledWith({
        forceRefresh: true,
      });
      expect(tokens).toBeDefined();
      expect(tokens.accessToken).toBe('mock-access-token');
      expect(mockSetTokens).toHaveBeenCalled();
    });

    it('should handle refresh errors', async () => {
      const mockError = new Error('Refresh failed');
      (amplifyAuth.fetchAuthSession as any).mockRejectedValue(mockError);

      await expect(refreshAuthTokens()).rejects.toThrow('Refresh failed');
    });
  });

  describe('initiatePasswordReset', () => {
    it('should initiate password reset successfully', async () => {
      (amplifyAuth.resetPassword as any).mockResolvedValue({
        isPasswordReset: false,
        nextStep: { resetPasswordStep: 'CONFIRM_RESET_PASSWORD_WITH_CODE' },
      });

      await initiatePasswordReset(mockEmail);

      expect(amplifyAuth.resetPassword).toHaveBeenCalledWith({
        username: mockEmail,
      });
    });

    it('should handle password reset errors', async () => {
      const mockError = new Error('UserNotFoundException');
      (amplifyAuth.resetPassword as any).mockRejectedValue(mockError);

      await expect(initiatePasswordReset(mockEmail)).rejects.toThrow('UserNotFoundException');
    });
  });

  describe('confirmPasswordReset', () => {
    it('should confirm password reset successfully', async () => {
      (amplifyAuth.confirmResetPassword as any).mockResolvedValue(undefined);

      await confirmPasswordReset(mockEmail, mockCode, 'NewPassword123!');

      expect(amplifyAuth.confirmResetPassword).toHaveBeenCalledWith({
        username: mockEmail,
        confirmationCode: mockCode,
        newPassword: 'NewPassword123!',
      });
    });

    it('should handle confirmation errors', async () => {
      const mockError = new Error('CodeMismatchException');
      (amplifyAuth.confirmResetPassword as any).mockRejectedValue(mockError);

      await expect(confirmPasswordReset(mockEmail, mockCode, 'NewPassword123!')).rejects.toThrow(
        'CodeMismatchException'
      );
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      (amplifyAuth.updatePassword as any).mockResolvedValue(undefined);

      await changePassword('OldPassword123!', 'NewPassword123!');

      expect(amplifyAuth.updatePassword).toHaveBeenCalledWith({
        oldPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!',
      });
    });

    it('should handle change password errors', async () => {
      const mockError = new Error('NotAuthorizedException');
      (amplifyAuth.updatePassword as any).mockRejectedValue(mockError);

      await expect(changePassword('OldPassword123!', 'NewPassword123!')).rejects.toThrow(
        'NotAuthorizedException'
      );
    });
  });

  describe('isAuthenticated', () => {
    it('should return true if user is authenticated', async () => {
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const result = await isAuthenticated();

      expect(result).toBe(true);
    });

    it('should return false if no tokens', async () => {
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue({ tokens: null });

      const result = await isAuthenticated();

      expect(result).toBe(false);
    });

    it('should return false on error', async () => {
      (amplifyAuth.fetchAuthSession as any).mockRejectedValue(new Error('No session'));

      const result = await isAuthenticated();

      expect(result).toBe(false);
    });
  });

  describe('getAccessToken', () => {
    it('should get access token successfully', async () => {
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const token = await getAccessToken();

      expect(token).toBe('mock-access-token');
    });

    it('should return null if no tokens', async () => {
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue({ tokens: null });

      const token = await getAccessToken();

      expect(token).toBeNull();
    });

    it('should return null on error', async () => {
      (amplifyAuth.fetchAuthSession as any).mockRejectedValue(new Error('No session'));

      const token = await getAccessToken();

      expect(token).toBeNull();
    });
  });

  describe('initializeAuthState', () => {
    it('should initialize auth state successfully', async () => {
      (amplifyAuth.getCurrentUser as any).mockResolvedValue(mockUser);
      (amplifyAuth.fetchAuthSession as any).mockResolvedValue(mockSession);

      const mockLogin = vi.fn();
      (useAuthStore.getState as any).mockReturnValue({
        login: mockLogin,
        logout: vi.fn(),
      });

      await initializeAuthState();

      expect(mockLogin).toHaveBeenCalled();
    });

    it('should do nothing if no user found', async () => {
      // getCurrentAuthUser returns null when no user (catches errors internally)
      (amplifyAuth.getCurrentUser as any).mockRejectedValue(new Error('No user'));

      const mockLogin = vi.fn();
      const mockLogout = vi.fn();
      (useAuthStore.getState as any).mockReturnValue({
        login: mockLogin,
        logout: mockLogout,
      });

      await initializeAuthState();

      // When no user, nothing happens (getCurrentAuthUser catches errors and returns null)
      expect(mockLogin).not.toHaveBeenCalled();
      // Note: logout is not called because getCurrentAuthUser returns null, not throws
    });
  });
});
