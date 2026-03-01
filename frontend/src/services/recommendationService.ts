import apiClient from './api';
import type {
  GetRecommendationsRequest,
  GetRecommendationsResponse,
  GenerateRecommendationsRequest,
  ApiResponse,
} from './types';

export const recommendationService = {
  /**
   * Get personalized recommendations
   */
  getRecommendations: async (
    params?: GetRecommendationsRequest
  ): Promise<GetRecommendationsResponse> => {
    const response = await apiClient.get<ApiResponse<GetRecommendationsResponse>>(
      '/recommendations',
      {
        params,
      }
    );
    return response.data.data;
  },

  /**
   * Generate new recommendations based on prompt
   */
  generateRecommendations: async (
    data: GenerateRecommendationsRequest
  ): Promise<GetRecommendationsResponse> => {
    const response = await apiClient.post<ApiResponse<GetRecommendationsResponse>>(
      '/recommendations/generate',
      data
    );
    return response.data.data;
  },
};
