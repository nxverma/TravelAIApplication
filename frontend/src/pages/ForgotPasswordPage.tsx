import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { initiatePasswordReset, confirmPasswordReset } from '../services/authService';

type ResetStep = 'request' | 'confirm';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { setLoading, setError, error: authError } = useAuthStore();

  const [step, setStep] = useState<ResetStep>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{
    email?: string;
    code?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  const validateRequestForm = (): boolean => {
    const errors: { email?: string } = {};

    // Email validation
    if (!email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateConfirmForm = (): boolean => {
    const errors: {
      code?: string;
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    // Code validation
    if (!code.trim()) {
      errors.code = 'Verification code is required';
    } else if (code.trim().length < 6) {
      errors.code = 'Verification code must be at least 6 characters';
    }

    // Password validation
    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one lowercase letter';
    } else if (!/(?=.*[A-Z])/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one uppercase letter';
    } else if (!/(?=.*\d)/.test(newPassword)) {
      errors.newPassword = 'Password must contain at least one number';
    }

    // Confirm password validation
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRequestSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Clear previous errors
    setError(null);
    setValidationErrors({});

    // Validate form
    if (!validateRequestForm()) {
      return;
    }

    setIsSubmitting(true);
    setLoading(true);

    try {
      await initiatePasswordReset(email);

      // Move to confirmation step
      setStep('confirm');
    } catch (err: any) {
      console.error('Password reset request error:', err);

      // Handle specific error types
      let errorMessage = 'Failed to send reset code. Please try again.';

      if (err.name === 'UserNotFoundException') {
        errorMessage = 'No account found with this email address';
      } else if (err.name === 'LimitExceededException') {
        errorMessage = 'Too many attempts. Please try again later';
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
      setLoading(false);
    }
  };

  const handleConfirmSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Clear previous errors
    setError(null);
    setValidationErrors({});

    // Validate form
    if (!validateConfirmForm()) {
      return;
    }

    setIsSubmitting(true);
    setLoading(true);

    try {
      await confirmPasswordReset(email, code, newPassword);

      // Show success message
      setShowSuccess(true);

      // Redirect to login after 2 seconds
      setTimeout(() => {
        navigate('/login', {
          state: { message: 'Password reset successful. Please sign in.' },
        });
      }, 2000);
    } catch (err: any) {
      console.error('Password reset confirmation error:', err);

      // Handle specific error types
      let errorMessage = 'Failed to reset password. Please try again.';

      if (err.name === 'CodeMismatchException') {
        errorMessage = 'Invalid verification code';
      } else if (err.name === 'ExpiredCodeException') {
        errorMessage = 'Verification code has expired. Please request a new one';
      } else if (err.name === 'InvalidPasswordException') {
        errorMessage = 'Password does not meet requirements';
      } else if (err.name === 'LimitExceededException') {
        errorMessage = 'Too many attempts. Please try again later';
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
      setLoading(false);
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (validationErrors.email) {
      setValidationErrors((prev) => ({ ...prev, email: undefined }));
    }
  };

  const handleCodeChange = (value: string) => {
    setCode(value);
    if (validationErrors.code) {
      setValidationErrors((prev) => ({ ...prev, code: undefined }));
    }
  };

  const handleNewPasswordChange = (value: string) => {
    setNewPassword(value);
    if (validationErrors.newPassword) {
      setValidationErrors((prev) => ({ ...prev, newPassword: undefined }));
    }
  };

  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);
    if (validationErrors.confirmPassword) {
      setValidationErrors((prev) => ({ ...prev, confirmPassword: undefined }));
    }
  };

  const handleBackToRequest = () => {
    setStep('request');
    setCode('');
    setNewPassword('');
    setConfirmPassword('');
    setValidationErrors({});
    setError(null);
  };

  // Calculate password strength
  const getPasswordStrength = (): { strength: number; label: string; color: string } => {
    if (!newPassword) return { strength: 0, label: '', color: '' };

    let strength = 0;
    if (newPassword.length >= 8) strength++;
    if (newPassword.length >= 12) strength++;
    if (/(?=.*[a-z])/.test(newPassword)) strength++;
    if (/(?=.*[A-Z])/.test(newPassword)) strength++;
    if (/(?=.*\d)/.test(newPassword)) strength++;
    if (/(?=.*[@$!%*?&])/.test(newPassword)) strength++;

    if (strength <= 2) return { strength: 33, label: 'Weak', color: 'bg-error' };
    if (strength <= 4) return { strength: 66, label: 'Medium', color: 'bg-warning' };
    return { strength: 100, label: 'Strong', color: 'bg-success' };
  };

  const passwordStrength = getPasswordStrength();

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-50 flex items-center justify-center px-4 py-12">
      <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">
            {step === 'request' ? 'Reset Password' : 'Create New Password'}
          </h1>
          <p className="text-neutral-600">
            {step === 'request'
              ? 'Enter your email to receive a reset code'
              : 'Enter the code sent to your email'}
          </p>
        </div>

        {/* Success Message */}
        {showSuccess && (
          <div
            className="mb-6 p-4 bg-success-light border border-success rounded-lg"
            role="alert"
            aria-live="polite"
          >
            <p className="text-sm text-success-dark">
              Password reset successful! Redirecting to login...
            </p>
          </div>
        )}

        {/* Error Alert */}
        {authError && !showSuccess && (
          <div
            className="mb-6 p-4 bg-error-light border border-error rounded-lg"
            role="alert"
            aria-live="polite"
          >
            <p className="text-sm text-error-dark">{authError}</p>
          </div>
        )}

        {/* Step 1: Request Reset Code */}
        {step === 'request' && (
          <form onSubmit={handleRequestSubmit} noValidate className="space-y-5">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                disabled={isSubmitting}
                className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                  validationErrors.email
                    ? 'border-error focus:ring-error'
                    : 'border-neutral-300'
                }`}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                aria-invalid={!!validationErrors.email}
                aria-describedby={validationErrors.email ? 'email-error' : undefined}
              />
              {validationErrors.email && (
                <p id="email-error" className="mt-1.5 text-sm text-error" role="alert">
                  {validationErrors.email}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-primary-600 text-white py-2.5 rounded-lg font-medium hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed flex items-center justify-center"
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Sending code...
                </>
              ) : (
                'Send Reset Code'
              )}
            </button>
          </form>
        )}

        {/* Step 2: Confirm Reset with Code */}
        {step === 'confirm' && !showSuccess && (
          <form onSubmit={handleConfirmSubmit} noValidate className="space-y-5">
            {/* Info Message */}
            <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
              <p className="text-sm text-primary-800">
                A verification code has been sent to <strong>{email}</strong>
              </p>
            </div>

            {/* Verification Code Field */}
            <div>
              <label
                htmlFor="code"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                Verification Code
              </label>
              <input
                type="text"
                id="code"
                name="code"
                value={code}
                onChange={(e) => handleCodeChange(e.target.value)}
                disabled={isSubmitting}
                className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                  validationErrors.code
                    ? 'border-error focus:ring-error'
                    : 'border-neutral-300'
                }`}
                placeholder="Enter 6-digit code"
                autoComplete="off"
                autoFocus
                aria-invalid={!!validationErrors.code}
                aria-describedby={validationErrors.code ? 'code-error' : undefined}
              />
              {validationErrors.code && (
                <p id="code-error" className="mt-1.5 text-sm text-error" role="alert">
                  {validationErrors.code}
                </p>
              )}
            </div>

            {/* New Password Field */}
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                New Password
              </label>
              <input
                type="password"
                id="new-password"
                name="new-password"
                value={newPassword}
                onChange={(e) => handleNewPasswordChange(e.target.value)}
                disabled={isSubmitting}
                className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                  validationErrors.newPassword
                    ? 'border-error focus:ring-error'
                    : 'border-neutral-300'
                }`}
                placeholder="••••••••"
                autoComplete="new-password"
                aria-invalid={!!validationErrors.newPassword}
                aria-describedby={
                  validationErrors.newPassword
                    ? 'new-password-error'
                    : newPassword
                    ? 'password-strength'
                    : undefined
                }
              />
              {validationErrors.newPassword && (
                <p id="new-password-error" className="mt-1.5 text-sm text-error" role="alert">
                  {validationErrors.newPassword}
                </p>
              )}
              {/* Password Strength Indicator */}
              {newPassword && !validationErrors.newPassword && (
                <div className="mt-2" id="password-strength" aria-live="polite">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-neutral-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                        style={{ width: `${passwordStrength.strength}%` }}
                        role="progressbar"
                        aria-valuenow={passwordStrength.strength}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Password strength"
                      />
                    </div>
                    <span className="text-xs text-neutral-600 min-w-[60px]">
                      {passwordStrength.label}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password Field */}
            <div>
              <label
                htmlFor="confirm-password"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                type="password"
                id="confirm-password"
                name="confirm-password"
                value={confirmPassword}
                onChange={(e) => handleConfirmPasswordChange(e.target.value)}
                disabled={isSubmitting}
                className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                  validationErrors.confirmPassword
                    ? 'border-error focus:ring-error'
                    : 'border-neutral-300'
                }`}
                placeholder="••••••••"
                autoComplete="new-password"
                aria-invalid={!!validationErrors.confirmPassword}
                aria-describedby={
                  validationErrors.confirmPassword ? 'confirm-password-error' : undefined
                }
              />
              {validationErrors.confirmPassword && (
                <p
                  id="confirm-password-error"
                  className="mt-1.5 text-sm text-error"
                  role="alert"
                >
                  {validationErrors.confirmPassword}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-primary-600 text-white py-2.5 rounded-lg font-medium hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed flex items-center justify-center"
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Resetting password...
                </>
              ) : (
                'Reset Password'
              )}
            </button>

            {/* Back Button */}
            <button
              type="button"
              onClick={handleBackToRequest}
              disabled={isSubmitting}
              className="w-full text-neutral-600 py-2.5 rounded-lg font-medium hover:text-neutral-800 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2 transition-colors disabled:cursor-not-allowed"
            >
              Back to email entry
            </button>
          </form>
        )}

        {/* Back to Login Link */}
        <div className="mt-6 text-center">
          <p className="text-sm text-neutral-600">
            Remember your password?{' '}
            <Link
              to="/login"
              className="text-primary-600 font-medium hover:text-primary-700 hover:underline focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 rounded"
              tabIndex={isSubmitting ? -1 : 0}
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
