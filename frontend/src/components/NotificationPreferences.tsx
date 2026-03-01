import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import type { NotificationPreferences as NotificationPreferencesType } from '../types';

const DEFAULT_PREFERENCES: NotificationPreferencesType = {
  emailEnabled: true,
  smsEnabled: true,
  pushEnabled: true,
  bookingConfirmations: true,
  travelUpdates: true,
  generalNotifications: true,
};

export default function NotificationPreferences() {
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  const [preferences, setPreferences] = useState<NotificationPreferencesType>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    setIsLoading(true);
    try {
      // TODO: Replace with actual API call when backend is ready
      // const response = await axios.get('/notifications/preferences');
      // setPreferences(response.data.data.preferences);
      
      // For now, use default preferences
      setPreferences(DEFAULT_PREFERENCES);
    } catch (error) {
      console.error('Failed to load notification preferences:', error);
      addToast({
        type: 'error',
        message: 'Failed to load notification preferences',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = (key: keyof NotificationPreferencesType) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // TODO: Replace with actual API call when backend is ready
      // await axios.put('/notifications/preferences', preferences);
      
      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 500));
      
      addToast({
        type: 'success',
        message: 'Notification preferences saved successfully',
      });
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save notification preferences:', error);
      addToast({
        type: 'error',
        message: 'Failed to save notification preferences',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setPreferences(DEFAULT_PREFERENCES);
    setHasChanges(true);
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center py-12">
          <div
            className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"
            role="status"
            aria-label="Loading notification preferences"
          >
            <span className="sr-only">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-2xl font-semibold text-gray-900">Notification Preferences</h2>
        <p className="mt-1 text-sm text-gray-600">
          Manage how and when you receive notifications from us
        </p>
      </div>

      <div className="p-6 space-y-8">
        {/* Notification Channels Section */}
        <section>
          <h3 className="text-lg font-medium text-gray-900 mb-4">Notification Channels</h3>
          <p className="text-sm text-gray-600 mb-4">
            Choose which channels you want to receive notifications through
          </p>
          
          <div className="space-y-4">
            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="email-enabled"
                  type="checkbox"
                  checked={preferences.emailEnabled}
                  onChange={() => handleToggle('emailEnabled')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="email-enabled-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="email-enabled" className="font-medium text-gray-900 cursor-pointer">
                  Email Notifications
                </label>
                <p id="email-enabled-description" className="text-sm text-gray-600">
                  Receive notifications via email at {user?.email || 'your registered email'}
                </p>
              </div>
            </div>

            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="sms-enabled"
                  type="checkbox"
                  checked={preferences.smsEnabled}
                  onChange={() => handleToggle('smsEnabled')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="sms-enabled-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="sms-enabled" className="font-medium text-gray-900 cursor-pointer">
                  SMS Notifications
                </label>
                <p id="sms-enabled-description" className="text-sm text-gray-600">
                  Receive text messages for important updates (requires phone number)
                </p>
              </div>
            </div>

            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="push-enabled"
                  type="checkbox"
                  checked={preferences.pushEnabled}
                  onChange={() => handleToggle('pushEnabled')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="push-enabled-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="push-enabled" className="font-medium text-gray-900 cursor-pointer">
                  Push Notifications
                </label>
                <p id="push-enabled-description" className="text-sm text-gray-600">
                  Receive push notifications in your browser or mobile app
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Notification Types Section */}
        <section>
          <h3 className="text-lg font-medium text-gray-900 mb-4">Notification Types</h3>
          <p className="text-sm text-gray-600 mb-4">
            Control which types of notifications you want to receive
          </p>
          
          <div className="space-y-4">
            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="booking-confirmations"
                  type="checkbox"
                  checked={preferences.bookingConfirmations}
                  onChange={() => handleToggle('bookingConfirmations')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="booking-confirmations-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="booking-confirmations" className="font-medium text-gray-900 cursor-pointer">
                  Booking Confirmations
                </label>
                <p id="booking-confirmations-description" className="text-sm text-gray-600">
                  Confirmations for your bookings, reservations, and payment receipts
                </p>
              </div>
            </div>

            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="travel-updates"
                  type="checkbox"
                  checked={preferences.travelUpdates}
                  onChange={() => handleToggle('travelUpdates')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="travel-updates-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="travel-updates" className="font-medium text-gray-900 cursor-pointer">
                  Travel Updates & Alerts
                </label>
                <p id="travel-updates-description" className="text-sm text-gray-600">
                  Trip reminders, price alerts, and important travel information
                </p>
              </div>
            </div>

            <div className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  id="general-notifications"
                  type="checkbox"
                  checked={preferences.generalNotifications}
                  onChange={() => handleToggle('generalNotifications')}
                  disabled={isSaving}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  aria-describedby="general-notifications-description"
                />
              </div>
              <div className="ml-3">
                <label htmlFor="general-notifications" className="font-medium text-gray-900 cursor-pointer">
                  General Notifications
                </label>
                <p id="general-notifications-description" className="text-sm text-gray-600">
                  Promotional offers, travel tips, recommendations, and account updates
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-6 border-t border-gray-200">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Reset to Defaults
          </button>
          
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !hasChanges}
            className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSaving ? (
              <span className="flex items-center">
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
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
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Saving...
              </span>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>

        {/* Info Message */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-blue-400"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-blue-700">
                Your notification preferences will take effect immediately. You can update them at any time.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
