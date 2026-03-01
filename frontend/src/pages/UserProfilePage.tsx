import { useState, FormEvent, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { changePassword } from '../services/authService';

interface ProfileFormData {
  name: string;
  budget: string;
  interests: string[];
  travelStyle: string;
}

interface PasswordFormData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function UserProfilePage() {
  const navigate = useNavigate();
  const { user, updateUser, isAuthenticated } = useAuthStore();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState<ProfileFormData>({
    name: '',
    budget: '',
    interests: [],
    travelStyle: '',
  });

  const [passwordForm, setPasswordForm] = useState<PasswordFormData>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [validationErrors, setValidationErrors] = useState<{
    name?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  const [interestInput, setInterestInput] = useState('');

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name,
        budget: user.preferences.budget,
        interests: user.preferences.interests,
        travelStyle: user.preferences.travelStyle,
      });
    }
  }, [user]);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (successMessage || errorMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
        setErrorMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, errorMessage]);

  const validateProfileForm = (): boolean => {
    const errors: { name?: string } = {};

    if (!profileForm.name.trim()) {
      errors.name = 'Name is required';
    } else if (profileForm.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validatePasswordForm = (): boolean => {
    const errors: { newPassword?: string; confirmPassword?: string } = {};

    if (!passwordForm.newPassword) {
      errors.newPassword = 'New password is required';
    } else if (passwordForm.newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(passwordForm.newPassword)) {
      errors.newPassword = 'Password must contain uppercase, lowercase, and number';
    }

    if (!passwordForm.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProfileSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSuccessMessage(null);
    setErrorMessage(null);

    if (!validateProfileForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Update user in store
      updateUser({
        name: profileForm.name,
        preferences: {
          budget: profileForm.budget,
          interests: profileForm.interests,
          travelStyle: profileForm.travelStyle,
        },
        updatedAt: new Date().toISOString(),
      });

      setSuccessMessage('Profile updated successfully');
      setIsEditingProfile(false);
    } catch (err: any) {
      console.error('Profile update error:', err);
      setErrorMessage(err.message || 'Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSuccessMessage(null);
    setErrorMessage(null);

    if (!validatePasswordForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      await changePassword(passwordForm.currentPassword, passwordForm.newPassword);

      setSuccessMessage('Password changed successfully');
      setIsEditingPassword(false);
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err: any) {
      console.error('Password change error:', err);

      let errorMsg = 'Failed to change password';
      if (err.name === 'NotAuthorizedException') {
        errorMsg = 'Current password is incorrect';
      } else if (err.message) {
        errorMsg = err.message;
      }

      setErrorMessage(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddInterest = () => {
    const trimmedInterest = interestInput.trim();
    if (trimmedInterest && !profileForm.interests.includes(trimmedInterest)) {
      setProfileForm((prev) => ({
        ...prev,
        interests: [...prev.interests, trimmedInterest],
      }));
      setInterestInput('');
    }
  };

  const handleRemoveInterest = (interest: string) => {
    setProfileForm((prev) => ({
      ...prev,
      interests: prev.interests.filter((i) => i !== interest),
    }));
  };

  const handleCancelEdit = () => {
    if (user) {
      setProfileForm({
        name: user.name,
        budget: user.preferences.budget,
        interests: user.preferences.interests,
        travelStyle: user.preferences.travelStyle,
      });
    }
    setIsEditingProfile(false);
    setValidationErrors({});
  };

  const handleCancelPasswordEdit = () => {
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    setIsEditingPassword(false);
    setValidationErrors({});
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">My Profile</h1>
          <p className="text-neutral-600">Manage your account settings and preferences</p>
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
          <div
            className="mb-6 p-4 bg-success-light border border-success rounded-lg"
            role="alert"
            aria-live="polite"
          >
            <p className="text-sm text-success-dark">{successMessage}</p>
          </div>
        )}

        {errorMessage && (
          <div
            className="mb-6 p-4 bg-error-light border border-error rounded-lg"
            role="alert"
            aria-live="polite"
          >
            <p className="text-sm text-error-dark">{errorMessage}</p>
          </div>
        )}

        {/* Profile Information Card */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-neutral-900">Profile Information</h2>
            {!isEditingProfile && (
              <button
                onClick={() => setIsEditingProfile(true)}
                className="px-4 py-2 text-sm font-medium text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                aria-label="Edit profile"
              >
                Edit
              </button>
            )}
          </div>

          {!isEditingProfile ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">Name</label>
                <p className="text-neutral-900">{user.name}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">Email</label>
                <p className="text-neutral-900">{user.email}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">Budget</label>
                <p className="text-neutral-900">{user.preferences.budget || 'Not set'}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">
                  Travel Style
                </label>
                <p className="text-neutral-900">{user.preferences.travelStyle || 'Not set'}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">
                  Interests
                </label>
                {user.preferences.interests.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {user.preferences.interests.map((interest) => (
                      <span
                        key={interest}
                        className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-neutral-900">No interests added</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-500 mb-1">
                  Member Since
                </label>
                <p className="text-neutral-900">
                  {new Date(user.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleProfileSubmit} className="space-y-5">
              {/* Name Field */}
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Name
                </label>
                <input
                  type="text"
                  id="name"
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                    validationErrors.name ? 'border-error focus:ring-error' : 'border-neutral-300'
                  }`}
                  aria-invalid={!!validationErrors.name}
                  aria-describedby={validationErrors.name ? 'name-error' : undefined}
                />
                {validationErrors.name && (
                  <p id="name-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.name}
                  </p>
                )}
              </div>

              {/* Email Field (Read-only) */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Email</label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg bg-neutral-50 text-neutral-500 cursor-not-allowed"
                  aria-label="Email address (cannot be changed)"
                />
                <p className="mt-1.5 text-xs text-neutral-500">Email cannot be changed</p>
              </div>

              {/* Budget Field */}
              <div>
                <label
                  htmlFor="budget"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Budget
                </label>
                <select
                  id="budget"
                  value={profileForm.budget}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, budget: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed"
                >
                  <option value="">Select budget</option>
                  <option value="budget">Budget ($)</option>
                  <option value="moderate">Moderate ($$)</option>
                  <option value="luxury">Luxury ($$$)</option>
                </select>
              </div>

              {/* Travel Style Field */}
              <div>
                <label
                  htmlFor="travelStyle"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Travel Style
                </label>
                <select
                  id="travelStyle"
                  value={profileForm.travelStyle}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, travelStyle: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed"
                >
                  <option value="">Select travel style</option>
                  <option value="adventure">Adventure</option>
                  <option value="relaxation">Relaxation</option>
                  <option value="cultural">Cultural</option>
                  <option value="family">Family</option>
                  <option value="business">Business</option>
                </select>
              </div>

              {/* Interests Field */}
              <div>
                <label
                  htmlFor="interests"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Interests
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    id="interests"
                    value={interestInput}
                    onChange={(e) => setInterestInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddInterest();
                      }
                    }}
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-2.5 border border-neutral-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed"
                    placeholder="Add an interest"
                  />
                  <button
                    type="button"
                    onClick={handleAddInterest}
                    disabled={isSubmitting || !interestInput.trim()}
                    className="px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed"
                  >
                    Add
                  </button>
                </div>
                {profileForm.interests.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {profileForm.interests.map((interest) => (
                      <span
                        key={interest}
                        className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm flex items-center gap-2"
                      >
                        {interest}
                        <button
                          type="button"
                          onClick={() => handleRemoveInterest(interest)}
                          disabled={isSubmitting}
                          className="hover:text-primary-900 focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full disabled:cursor-not-allowed"
                          aria-label={`Remove ${interest}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-primary-600 text-white py-2.5 rounded-lg font-medium hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed"
                  aria-busy={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSubmitting}
                  className="flex-1 bg-neutral-200 text-neutral-700 py-2.5 rounded-lg font-medium hover:bg-neutral-300 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2 transition-colors disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Password Change Card */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-neutral-900">Change Password</h2>
            {!isEditingPassword && (
              <button
                onClick={() => setIsEditingPassword(true)}
                className="px-4 py-2 text-sm font-medium text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                aria-label="Change password"
              >
                Change
              </button>
            )}
          </div>

          {!isEditingPassword ? (
            <p className="text-neutral-600">
              Keep your account secure by using a strong password
            </p>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-5">
              {/* Current Password */}
              <div>
                <label
                  htmlFor="currentPassword"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Current Password
                </label>
                <input
                  type="password"
                  id="currentPassword"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed"
                  autoComplete="current-password"
                />
              </div>

              {/* New Password */}
              <div>
                <label
                  htmlFor="newPassword"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  New Password
                </label>
                <input
                  type="password"
                  id="newPassword"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                    validationErrors.newPassword
                      ? 'border-error focus:ring-error'
                      : 'border-neutral-300'
                  }`}
                  autoComplete="new-password"
                  aria-invalid={!!validationErrors.newPassword}
                  aria-describedby={validationErrors.newPassword ? 'newPassword-error' : undefined}
                />
                {validationErrors.newPassword && (
                  <p id="newPassword-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.newPassword}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-neutral-700 mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  }
                  disabled={isSubmitting}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:cursor-not-allowed ${
                    validationErrors.confirmPassword
                      ? 'border-error focus:ring-error'
                      : 'border-neutral-300'
                  }`}
                  autoComplete="new-password"
                  aria-invalid={!!validationErrors.confirmPassword}
                  aria-describedby={
                    validationErrors.confirmPassword ? 'confirmPassword-error' : undefined
                  }
                />
                {validationErrors.confirmPassword && (
                  <p id="confirmPassword-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.confirmPassword}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-primary-600 text-white py-2.5 rounded-lg font-medium hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:bg-neutral-400 disabled:cursor-not-allowed"
                  aria-busy={isSubmitting}
                >
                  {isSubmitting ? 'Changing...' : 'Change Password'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelPasswordEdit}
                  disabled={isSubmitting}
                  className="flex-1 bg-neutral-200 text-neutral-700 py-2.5 rounded-lg font-medium hover:bg-neutral-300 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2 transition-colors disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
