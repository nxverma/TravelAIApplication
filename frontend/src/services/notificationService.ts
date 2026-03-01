import apiClient from './api';
import type {
  NotificationPreferences,
  UpdateNotificationPreferencesRequest,
  GetNotificationPreferencesResponse,
  ApiResponse,
} from './types';

export const notificationService = {
  /**
   * Get notification preferences
   */
  getPreferences: async (): Promise<NotificationPreferences> => {
    const response = await apiClient.get<ApiResponse<GetNotificationPreferencesResponse>>(
      '/notifications/preferences'
    );
    return response.data.data.preferences;
  },

  /**
   * Update notification preferences
   */
  updatePreferences: async (
    data: UpdateNotificationPreferencesRequest
  ): Promise<NotificationPreferences> => {
    const response = await apiClient.put<ApiResponse<GetNotificationPreferencesResponse>>(
      '/notifications/preferences',
      data
    );
    return response.data.data.preferences;
  },
};
