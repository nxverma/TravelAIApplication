import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import { useAuthStore } from '../store/authStore';
import * as authService from '../services/authService';

// Mock the auth service
vi.mock('../services/authService', () => ({
  signUpUser: vi.fn(),
}));

// Mock the auth store
vi.mock('../store/authStore', () => ({
  useAuthStore: vi.fn(),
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

describe('RegisterPage', () => {
  const mockSetLoading = vi.fn();
  const mockSetError = vi.fn();

  beforeEach(() => {
    // Reset mocks before each test
    vi.clearAllMocks();

    // Setup default auth store mock
    (useAuthStore as any).mockReturnValue({
      isAuthenticated: false,
      setLoading: mockSetLoading,
      setError: mockSetError,
      error: null,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  const renderRegisterPage = () => {
    return render(
      <BrowserRouter>
        <RegisterPage />
      </BrowserRouter>
    );
  };

  describe('Rendering', () => {
    it('should render registration form with all fields', () => {
      renderRegisterPage();

      expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /terms of service/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    });

    it('should render links to terms and privacy policy', () => {
      renderRegisterPage();

      expect(screen.getByRole('link', { name: /terms of service/i })).toHaveAttribute(
        'href',
        '/terms'
      );
      expect(screen.getByRole('link', { name: /privacy policy/i })).toHaveAttribute(
        'href',
        '/privacy'
      );
    });

    it('should render link to login page', () => {
      renderRegisterPage();

      const loginLink = screen.getByRole('link', { name: /sign in/i });
      expect(loginLink).toBeInTheDocument();
      expect(loginLink).toHaveAttribute('href', '/login');
    });

    it('should redirect to dashboard if already authenticated', () => {
      (useAuthStore as any).mockReturnValue({
        isAuthenticated: true,
        setLoading: mockSetLoading,
        setError: mockSetError,
        error: null,
      });

      renderRegisterPage();

      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  describe('Form Validation', () => {
    it('should show error when name is empty', async () => {
      renderRegisterPage();

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('should show error when name is too short', async () => {
      renderRegisterPage();

      const nameInput = screen.getByLabelText(/full name/i);
      fireEvent.change(nameInput, { target: { value: 'A' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/name must be at least 2 characters/i)).toBeInTheDocument();
      });
    });

    it('should show error when email is empty', async () => {
      renderRegisterPage();

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      });
    });

    it('should show error when email is invalid', async () => {
      renderRegisterPage();

      const emailInput = screen.getByLabelText(/email address/i);
      fireEvent.change(emailInput, { target: { value: 'invalid-email' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });
    });

    it('should show error when password is empty', async () => {
      renderRegisterPage();

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });
    });

    it('should show error when password is too short', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'short' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('should show error when password lacks lowercase letter', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'PASSWORD123' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText(/password must contain at least one lowercase letter/i)
        ).toBeInTheDocument();
      });
    });

    it('should show error when password lacks uppercase letter', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'password123' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText(/password must contain at least one uppercase letter/i)
        ).toBeInTheDocument();
      });
    });

    it('should show error when password lacks number', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'PasswordABC' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(
          screen.getByText(/password must contain at least one number/i)
        ).toBeInTheDocument();
      });
    });

    it('should show error when passwords do not match', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      fireEvent.change(passwordInput, { target: { value: 'Password123' } });
      fireEvent.change(confirmPasswordInput, { target: { value: 'Different123' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
      });
    });

    it('should show error when terms are not accepted', async () => {
      renderRegisterPage();

      const nameInput = screen.getByLabelText(/full name/i);
      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      fireEvent.change(nameInput, { target: { value: 'John Doe' } });
      fireEvent.change(emailInput, { target: { value: 'john@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'Password123' } });
      fireEvent.change(confirmPasswordInput, { target: { value: 'Password123' } });

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/you must accept the terms of service/i)).toBeInTheDocument();
      });
    });

    it('should clear validation error when user corrects input', async () => {
      renderRegisterPage();

      const nameInput = screen.getByLabelText(/full name/i);
      const submitButton = screen.getByRole('button', { name: /create account/i });

      // Trigger validation error
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });

      // Correct the input
      fireEvent.change(nameInput, { target: { value: 'John Doe' } });

      // Error should be cleared
      expect(screen.queryByText(/name is required/i)).not.toBeInTheDocument();
    });
  });

  describe('Password Strength Indicator', () => {
    it('should show weak password strength', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'pass12' } });

      await waitFor(() => {
        expect(screen.getByText(/weak/i)).toBeInTheDocument();
      });
    });

    it('should show medium password strength', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'Password123' } });

      await waitFor(() => {
        expect(screen.getByText(/medium/i)).toBeInTheDocument();
      });
    });

    it('should show strong password strength', async () => {
      renderRegisterPage();

      const passwordInput = screen.getByLabelText(/^password$/i);
      fireEvent.change(passwordInput, { target: { value: 'Password123!@#' } });

      await waitFor(() => {
        expect(screen.getByText(/strong/i)).toBeInTheDocument();
      });
    });

    it('should not show strength indicator when password field is empty', () => {
      renderRegisterPage();

      expect(screen.queryByText(/weak/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/medium/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/strong/i)).not.toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('should successfully register user and redirect to verification page', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockResolvedValue({
        userId: 'user-123',
        isConfirmed: false,
      });

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockSignUpUser).toHaveBeenCalledWith('john@example.com', 'Password123', 'John Doe');
        expect(mockNavigate).toHaveBeenCalledWith('/verify-email', {
          state: { email: 'john@example.com', userId: 'user-123' },
          replace: true,
        });
      });
    });

    it('should redirect to dashboard if auto sign-in is enabled', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockResolvedValue({
        userId: 'user-123',
        isConfirmed: true,
      });

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
      });
    });

    it('should show loading state during submission', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ userId: 'user-123', isConfirmed: false }), 100))
      );

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      // Check loading state
      expect(screen.getByText(/creating account/i)).toBeInTheDocument();
      expect(submitButton).toBeDisabled();
      expect(mockSetLoading).toHaveBeenCalledWith(true);

      await waitFor(() => {
        expect(mockSetLoading).toHaveBeenCalledWith(false);
      });
    });

    it('should disable form fields during submission', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ userId: 'user-123', isConfirmed: false }), 100))
      );

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      // Check that fields are disabled
      expect(screen.getByLabelText(/full name/i)).toBeDisabled();
      expect(screen.getByLabelText(/email address/i)).toBeDisabled();
      expect(screen.getByLabelText(/^password$/i)).toBeDisabled();
      expect(screen.getByLabelText(/confirm password/i)).toBeDisabled();
      expect(screen.getByRole('checkbox', { name: /terms of service/i })).toBeDisabled();

      await waitFor(() => {
        expect(mockSetLoading).toHaveBeenCalledWith(false);
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error when user already exists', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      const error = new Error('User already exists');
      error.name = 'UsernameExistsException';
      mockSignUpUser.mockRejectedValue(error);

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(mockSetError).toHaveBeenCalledWith('An account with this email already exists');
      });
    });

    it('should display error for invalid password', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      const error = new Error('Invalid password');
      error.name = 'InvalidPasswordException';
      mockSignUpUser.mockRejectedValue(error);

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(mockSetError).toHaveBeenCalledWith('Password does not meet requirements');
      });
    });

    it('should display generic error for unknown errors', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockRejectedValue(new Error('Network error'));

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      // Submit the form
      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(mockSetError).toHaveBeenCalledWith('Network error');
      });
    });

    it('should display auth error from store', () => {
      (useAuthStore as any).mockReturnValue({
        isAuthenticated: false,
        setLoading: mockSetLoading,
        setError: mockSetError,
        error: 'Registration failed',
      });

      renderRegisterPage();

      expect(screen.getByRole('alert')).toHaveTextContent('Registration failed');
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      renderRegisterPage();

      expect(screen.getByLabelText(/full name/i)).toHaveAttribute('aria-invalid', 'false');
      expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'false');
      expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('aria-invalid', 'false');
      expect(screen.getByLabelText(/confirm password/i)).toHaveAttribute('aria-invalid', 'false');
    });

    it('should mark invalid fields with aria-invalid', async () => {
      renderRegisterPage();

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByLabelText(/full name/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/email address/i)).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('should associate error messages with inputs', async () => {
      renderRegisterPage();

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByLabelText(/full name/i)).toHaveAttribute(
          'aria-describedby',
          'name-error'
        );
        expect(screen.getByLabelText(/email address/i)).toHaveAttribute(
          'aria-describedby',
          'email-error'
        );
      });
    });

    it('should have proper button aria-busy state', async () => {
      const mockSignUpUser = vi.mocked(authService.signUpUser);
      mockSignUpUser.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ userId: 'user-123', isConfirmed: false }), 100))
      );

      renderRegisterPage();

      // Fill in the form
      fireEvent.change(screen.getByLabelText(/full name/i), {
        target: { value: 'John Doe' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'john@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'Password123' },
      });
      fireEvent.change(screen.getByLabelText(/confirm password/i), {
        target: { value: 'Password123' },
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /terms of service/i }));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      fireEvent.click(submitButton);

      expect(submitButton).toHaveAttribute('aria-busy', 'true');

      await waitFor(() => {
        expect(mockSetLoading).toHaveBeenCalledWith(false);
      });
    });
  });
});
