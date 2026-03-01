import apiClient from './api';
import type {
  SearchRequest,
  SearchResponse,
  SearchSuggestionsRequest,
  SearchSuggestionsResponse,
} from './types';

export const searchService = {
  /**
   * Search for travel destinations
   */
  search: async (params: SearchRequest): Promise<SearchResponse> => {
    const response = await apiClient.get<SearchResponse>('/search', {
      params: {
        q: params.query,
        ...params.filters,
        page: params.page,
        pageSize: params.pageSize,
      },
    });
    // Lambda returns data directly, not wrapped in ApiResponse
    return response.data;
  },

  /**
   * Get search suggestions
   */
  getSuggestions: async (params: SearchSuggestionsRequest): Promise<SearchSuggestionsResponse> => {
    const response = await apiClient.get<SearchSuggestionsResponse>(
      '/search/suggestions',
      {
        params: {
          q: params.query,
          limit: params.limit,
        },
      }
    );
    // Lambda returns data directly, not wrapped in ApiResponse
    return response.data;
  },
};
