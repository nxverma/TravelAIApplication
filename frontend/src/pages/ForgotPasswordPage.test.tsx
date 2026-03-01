import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import ForgotPasswordPage from './ForgotPasswordPage';
import * as authService from '../services/authService';
import { useAuthStore } from '../store/authStore';

// Mock the auth service
vi.mock('../services/authService', () => ({
  initiatePasswordReset: vi.fn(),
  confirmPasswordReset: vi.fn(),
}));

// Mock react-router-dom navigation
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Helper to render component with router
const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers(); // Ensure we start with real timers
    useAuthStore.setState({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers(); // Restore real timers after each test
  });

  describe('Step 1: Request Reset Code', () => {
    it('renders the request reset form initially', () => {
      renderWithRouter(<ForgotPasswordPage />);

      expect(screen.getByRole('heading', { name: /reset password/i })).toBeInTheDocument();
      expect(
        screen.getByText(/enter your email to receive a reset code/i)
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /send reset code/i })).toBeInTheDocument();
    });

    it('validates email field is required', async () => {
      const user = userEvent.setup();
      renderWithRouter(<ForgotPasswordPage />);

      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      await user.click(submitButton);

      expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
      expect(authService.initiatePasswordReset).not.toHaveBeenCalled();
    });

    it('validates email format', async () => {
      const user = userEvent.setup();
      renderWithRouter(<ForgotPasswordPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'invalid-email');

      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      await user.click(submitButton);

      expect(
        await screen.findByText(/please enter a valid email address/i)
      ).toBeInTheDocument();
      expect(authService.initiatePasswordReset).not.toHaveBeenCalled();
    });

    it('successfully sends reset code and moves to confirmation step', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.initiatePasswordReset).mockResolvedValue(undefined);

      renderWithRouter(<ForgotPasswordPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'test@example.com');

      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(authService.initiatePasswordReset).toHaveBeenCalledWith('test@example.com');
      });

      // Should move to confirmation step
      expect(
        await screen.findByRole('heading', { name: /create new password/i })
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument();
    });

    it('handles UserNotFoundException error', async () => {
      const user = userEvent.setup();
      const error = new Error('User not found');
      error.name = 'UserNotFoundException';
      vi.mocked(authService.initiatePasswordReset).mockRejectedValue(error);

      renderWithRouter(<ForgotPasswordPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'nonexistent@example.com');

      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      await user.click(submitButton);

      expect(
        await screen.findByText(/no account found with this email address/i)
      ).toBeInTheDocument();
    });
  });

  describe('Step 2: Confirm Reset with Code', () => {
    it('validates all required fields', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.initiatePasswordReset).mockResolvedValue(undefined);

      renderWithRouter(<ForgotPasswordPage />);

      // Move to confirmation step
      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'test@example.com');
      await user.click(screen.getByRole('button', { name: /send reset code/i }));
      
      await waitFor(() => {
        expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
      });

      // Try to submit without filling fields
      const submitButton = screen.getByRole('button', { name: /^reset password$/i });
      await user.click(submitButton);

      expect(await screen.findByText(/verification code is required/i)).toBeInTheDocument();
      expect(screen.getByText(/new password is required/i)).toBeInTheDocument();
      expect(screen.getByText(/please confirm your password/i)).toBeInTheDocument();
    });

    it('successfully resets password and shows success message', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.initiatePasswordReset).mockResolvedValue(undefined);
      vi.mocked(authService.confirmPasswordReset).mockResolvedValue(undefined);

      renderWithRouter(<ForgotPasswordPage />);

      // Move to confirmation step
      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'test@example.com');
      await user.click(screen.getByRole('button', { name: /send reset code/i }));
      
      await waitFor(() => {
        expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
      });

      // Fill in reset form
      const codeInput = screen.getByLabelText(/verification code/i);
      await user.type(codeInput, '123456');

      const passwordInput = screen.getByLabelText(/^new password$/i);
      await user.type(passwordInput, 'NewPassword123');

      const confirmInput = screen.getByLabelText(/confirm new password/i);
      await user.type(confirmInput, 'NewPassword123');

      const submitButton = screen.getByRole('button', { name: /^reset password$/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(authService.confirmPasswordReset).toHaveBeenCalledWith(
          'test@example.com',
          '123456',
          'NewPassword123'
        );
      });

      // Should show success message
      await waitFor(() => {
        expect(
          screen.getByText(/password reset successful! redirecting to login\.\.\./i)
        ).toBeInTheDocument();
      });

      // Note: We don't test the actual redirect timing here as it uses setTimeout
      // The redirect functionality is tested in integration tests
    });

    it('handles CodeMismatchException error', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.initiatePasswordReset).mockResolvedValue(undefined);
      const error = new Error('Invalid code');
      error.name = 'CodeMismatchException';
      vi.mocked(authService.confirmPasswordReset).mockRejectedValue(error);

      renderWithRouter(<ForgotPasswordPage />);

      // Move to confirmation step
      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'test@example.com');
      await user.click(screen.getByRole('button', { name: /send reset code/i }));
      
      await waitFor(() => {
        expect(screen.getByLabelText(/verification code/i)).toBeInTheDocument();
      });

      // Fill in reset form with invalid code
      const codeInput = screen.getByLabelText(/verification code/i);
      await user.type(codeInput, '999999');

      const passwordInput = screen.getByLabelText(/^new password$/i);
      await user.type(passwordInput, 'NewPassword123');

      const confirmInput = screen.getByLabelText(/confirm new password/i);
      await user.type(confirmInput, 'NewPassword123');

      const submitButton = screen.getByRole('button', { name: /^reset password$/i });
      await user.click(submitButton);

      expect(await screen.findByText(/invalid verification code/i)).toBeInTheDocument();
    }, 10000);
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels on form fields', () => {
      renderWithRouter(<ForgotPasswordPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      expect(emailInput).toHaveAttribute('aria-invalid', 'false');
    });

    it('sets aria-invalid when validation fails', async () => {
      const user = userEvent.setup();
      renderWithRouter(<ForgotPasswordPage />);

      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      await user.click(submitButton);

      await waitFor(() => {
        const emailInput = screen.getByLabelText(/email address/i);
        expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('has keyboard navigation support', () => {
      renderWithRouter(<ForgotPasswordPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      const submitButton = screen.getByRole('button', { name: /send reset code/i });
      const loginLink = screen.getByRole('link', { name: /sign in/i });

      // Check tab index
      expect(emailInput).not.toHaveAttribute('tabIndex', '-1');
      expect(submitButton).not.toHaveAttribute('tabIndex', '-1');
      expect(loginLink).toHaveAttribute('tabIndex', '0');
    });
  });

  describe('Navigation', () => {
    it('has link to login page', () => {
      renderWithRouter(<ForgotPasswordPage />);

      const loginLink = screen.getByRole('link', { name: /sign in/i });
      expect(loginLink).toHaveAttribute('href', '/login');
    });
  });
});
