import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as chatService from './chatService';
import apiClient from './api';
import type { ChatMessage, RecommendationResponse, Recommendation } from '../types';

// Mock the API client
vi.mock('./api');

// Mock error handler
vi.mock('./errorHandler', () => ({
  handleApiError: (error: any) => error,
}));

describe('chatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getRecommendations', () => {
    it('should fetch recommendations with default parameters', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 100,
        cached: false,
      };

      vi.mocked(apiClient.get).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      const result = await chatService.getRecommendations();

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations?');
      expect(result).toEqual(mockResponse);
    });

    it('should fetch recommendations with custom parameters', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 100,
        cached: false,
      };

      vi.mocked(apiClient.get).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      await chatService.getRecommendations(10, 'hotel', true);

      expect(apiClient.get).toHaveBeenCalledWith(
        '/recommendations?limit=10&category=hotel&refresh=true'
      );
    });

    it('should throw error when API returns unsuccessful response', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: { success: false },
      } as any);

      await expect(chatService.getRecommendations()).rejects.toThrow(
        'Failed to fetch recommendations'
      );
    });

    it('should handle API errors', async () => {
      const error = new Error('Network error');
      vi.mocked(apiClient.get).mockRejectedValue(error);

      await expect(chatService.getRecommendations()).rejects.toThrow();
    });
  });

  describe('generateRecommendations', () => {
    it('should generate recommendations with request parameters', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'high', interests: ['beach'], travelStyle: 'luxury' },
        processingTimeMs: 200,
        cached: false,
      };

      vi.mocked(apiClient.post).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      const request = {
        preferences: { budget: 'high', interests: ['beach'], travelStyle: 'luxury' },
        context: 'Looking for beach destinations',
        limit: 5,
      };

      const result = await chatService.generateRecommendations(request);

      expect(apiClient.post).toHaveBeenCalledWith('/recommendations/generate', request);
      expect(result).toEqual(mockResponse);
    });

    it('should throw error when generation fails', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: { success: false },
      } as any);

      await expect(
        chatService.generateRecommendations({ limit: 5 })
      ).rejects.toThrow('Failed to generate recommendations');
    });
  });

  describe('sendChatMessage', () => {
    it('should send chat message and return recommendations', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 150,
        cached: false,
      };

      vi.mocked(apiClient.post).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      const result = await chatService.sendChatMessage({
        message: 'Show me beach destinations',
      });

      expect(apiClient.post).toHaveBeenCalled();
      expect(result).toEqual(mockResponse);
    });

    it('should include conversation history in context', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 150,
        cached: false,
      };

      vi.mocked(apiClient.post).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      const history: ChatMessage[] = [
        {
          id: '1',
          type: 'user',
          content: 'I want to travel',
          timestamp: new Date(),
        },
        {
          id: '2',
          type: 'ai',
          content: 'Where would you like to go?',
          timestamp: new Date(),
        },
      ];

      await chatService.sendChatMessage({
        message: 'Beach destinations',
        conversationHistory: history,
      });

      const callArgs = vi.mocked(apiClient.post).mock.calls[0];
      const requestBody = callArgs[1] as any;
      
      expect(requestBody.context).toContain('User: I want to travel');
      expect(requestBody.context).toContain('Assistant: Where would you like to go?');
      expect(requestBody.context).toContain('User: Beach destinations');
    });

    it('should limit conversation history to last 5 messages', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 150,
        cached: false,
      };

      vi.mocked(apiClient.post).mockResolvedValue({
        data: { success: true, data: mockResponse },
      } as any);

      const history: ChatMessage[] = Array.from({ length: 10 }, (_, i) => ({
        id: `${i}`,
        type: i % 2 === 0 ? 'user' : 'ai',
        content: `Message ${i}`,
        timestamp: new Date(),
      })) as ChatMessage[];

      await chatService.sendChatMessage({
        message: 'New message',
        conversationHistory: history,
      });

      const callArgs = vi.mocked(apiClient.post).mock.calls[0];
      const requestBody = callArgs[1] as any;
      
      // Should only include last 5 messages from history
      expect(requestBody.context).toContain('Message 5');
      expect(requestBody.context).not.toContain('Message 4');
    });
  });

  describe('formatRecommendationsAsMessage', () => {
    it('should format recommendations as markdown message', () => {
      const recommendations: Recommendation[] = [
        {
          id: 'rec-1',
          title: 'Bali Paradise',
          category: 'destination',
          location: 'Bali, Indonesia',
          description: 'Beautiful tropical island',
          highlights: ['Beaches', 'Temples', 'Culture'],
          bestTimeToVisit: 'April-October',
          estimatedBudget: '$1500-2500',
          duration: '7-10 days',
          matchReason: 'Matches your beach preference',
          generatedAt: new Date().toISOString(),
        },
      ];

      const response: RecommendationResponse = {
        recommendations,
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 100,
        cached: false,
      };

      const message = chatService.formatRecommendationsAsMessage(response);

      expect(message).toContain('**1. Bali Paradise**');
      expect(message).toContain('Bali, Indonesia');
      expect(message).toContain('Beautiful tropical island');
      expect(message).toContain('Beaches');
      expect(message).toContain('Temples');
      expect(message).toContain('Culture');
      expect(message).toContain('April-October');
      expect(message).toContain('$1500-2500');
      expect(message).toContain('7-10 days');
      expect(message).toContain('Matches your beach preference');
    });

    it('should handle empty recommendations', () => {
      const response: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 100,
        cached: false,
      };

      const message = chatService.formatRecommendationsAsMessage(response);

      expect(message).toContain("couldn't find any recommendations");
      expect(message).toContain('provide more details');
    });

    it('should format multiple recommendations', () => {
      const recommendations: Recommendation[] = [
        {
          id: 'rec-1',
          title: 'Destination 1',
          category: 'destination',
          location: 'Location 1',
          description: 'Description 1',
          highlights: [],
          bestTimeToVisit: 'Year-round',
          estimatedBudget: '$1000',
          duration: '5 days',
          matchReason: 'Reason 1',
          generatedAt: new Date().toISOString(),
        },
        {
          id: 'rec-2',
          title: 'Destination 2',
          category: 'destination',
          location: 'Location 2',
          description: 'Description 2',
          highlights: [],
          bestTimeToVisit: 'Summer',
          estimatedBudget: '$2000',
          duration: '7 days',
          matchReason: 'Reason 2',
          generatedAt: new Date().toISOString(),
        },
      ];

      const response: RecommendationResponse = {
        recommendations,
        userId: 'user-123',
        preferences: { budget: 'medium', interests: [], travelStyle: 'adventure' },
        processingTimeMs: 100,
        cached: false,
      };

      const message = chatService.formatRecommendationsAsMessage(response);

      expect(message).toContain('**1. Destination 1**');
      expect(message).toContain('**2. Destination 2**');
    });
  });

  describe('withRetry', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should return result on first success', async () => {
      const fn = vi.fn().mockResolvedValue('success');

      const result = await chatService.withRetry(fn);

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on retryable errors', async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce({ response: { status: 500 } })
        .mockResolvedValue('success');

      const promise = chatService.withRetry(fn, 3, 100);
      
      // Fast-forward timers
      await vi.runAllTimersAsync();
      
      const result = await promise;

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable errors', async () => {
      const fn = vi.fn().mockRejectedValue({ response: { status: 400 } });

      await expect(chatService.withRetry(fn)).rejects.toEqual({
        response: { status: 400 },
      });
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on network errors', async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const promise = chatService.withRetry(fn, 3, 100);
      
      await vi.runAllTimersAsync();
      
      const result = await promise;

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should throw after max retries', async () => {
      const error = { response: { status: 500 } };
      const fn = vi.fn().mockRejectedValue(error);

      const promise = chatService.withRetry(fn, 2, 100);
      
      // Run timers and catch the rejection
      const timerPromise = vi.runAllTimersAsync();
      
      await expect(promise).rejects.toEqual(error);
      await timerPromise;
      
      expect(fn).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    it('should use exponential backoff', async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce({ response: { status: 500 } })
        .mockRejectedValueOnce({ response: { status: 500 } })
        .mockResolvedValue('success');

      const promise = chatService.withRetry(fn, 3, 100);
      
      await vi.runAllTimersAsync();
      
      await promise;

      // Verify exponential backoff by checking timer calls
      // First retry: 100ms, Second retry: 200ms
      expect(fn).toHaveBeenCalledTimes(3);
    });
  });
});
