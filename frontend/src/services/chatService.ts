import apiClient from './api';
import { getErrorMessage, logError } from './errorHandler';
import type {
  ChatMessage,
  ChatRecommendationRequest,
  RecommendationRequest,
  RecommendationResponse,
} from '../types';

/**
 * Chat Service
 *
 * Handles communication with the recommendation API for AI-powered chat interactions.
 * Supports both direct recommendation requests and conversational chat.
 */

const RECOMMENDATION_ENDPOINT = '/recommendations';
const GENERATE_ENDPOINT = '/recommendations/generate';

/**
 * Get personalized recommendations
 */
export async function getRecommendations(
  limit?: number,
  category?: string,
  refresh?: boolean
): Promise<RecommendationResponse> {
  try {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    if (category) params.append('category', category);
    if (refresh) params.append('refresh', 'true');

    const response = await apiClient.get<{ success: boolean; data: RecommendationResponse }>(
      `${RECOMMENDATION_ENDPOINT}?${params.toString()}`
    );

    if (!response.data.success) {
      throw new Error('Failed to fetch recommendations');
    }

    return response.data.data;
  } catch (error) {
    logError(error, 'getRecommendations');
    throw new Error(getErrorMessage(error));
  }
}

/**
 * Generate new recommendations with custom parameters
 */
export async function generateRecommendations(
  request: RecommendationRequest
): Promise<RecommendationResponse> {
  try {
    const response = await apiClient.post<{ success: boolean; data: RecommendationResponse }>(
      GENERATE_ENDPOINT,
      request
    );

    if (!response.data.success) {
      throw new Error('Failed to generate recommendations');
    }

    return response.data.data;
  } catch (error) {
    logError(error, 'generateRecommendations');
    throw new Error(getErrorMessage(error));
  }
}

/**
 * Send a chat message and get AI response
 * This converts the chat message into a recommendation request
 */
export async function sendChatMessage(
  request: ChatRecommendationRequest
): Promise<RecommendationResponse> {
  try {
    // Build context from conversation history
    const context = buildContextFromHistory(request.message, request.conversationHistory);

    // Generate recommendations based on the chat message
    const recommendationRequest: RecommendationRequest = {
      preferences: request.preferences,
      context,
      limit: 5, // Default to 5 recommendations for chat
    };

    return await generateRecommendations(recommendationRequest);
  } catch (error) {
    logError(error, 'sendChatMessage');
    throw new Error(getErrorMessage(error));
  }
}

/**
 * Build context string from conversation history
 */
function buildContextFromHistory(
  currentMessage: string,
  history?: ChatMessage[]
): string {
  if (!history || history.length === 0) {
    return currentMessage;
  }

  // Include last 5 messages for context (to avoid token limits)
  const recentHistory = history.slice(-5);
  
  const contextParts = recentHistory.map((msg) => {
    const role = msg.type === 'user' ? 'User' : 'Assistant';
    return `${role}: ${msg.content}`;
  });

  contextParts.push(`User: ${currentMessage}`);

  return contextParts.join('\n\n');
}

/**
 * Format recommendations as a chat message
 */
export function formatRecommendationsAsMessage(
  response: RecommendationResponse
): string {
  const { recommendations } = response;

  if (recommendations.length === 0) {
    return "I couldn't find any recommendations matching your preferences. Could you provide more details about what you're looking for?";
  }

  let message = "Here are some personalized recommendations for you:\n\n";

  recommendations.forEach((rec, index) => {
    message += `**${index + 1}. ${rec.title}** (${rec.location})\n`;
    message += `${rec.description}\n\n`;
    
    if (rec.highlights.length > 0) {
      message += `Highlights:\n`;
      rec.highlights.forEach((highlight) => {
        message += `- ${highlight}\n`;
      });
      message += '\n';
    }

    message += `**Best time to visit:** ${rec.bestTimeToVisit}\n`;
    message += `**Duration:** ${rec.duration}\n`;
    message += `**Budget:** ${rec.estimatedBudget}\n`;
    message += `**Why this matches:** ${rec.matchReason}\n\n`;
    message += '---\n\n';
  });

  message += "Would you like more information about any of these destinations?";

  return message;
}

/**
 * Retry configuration for failed requests
 */
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

/**
 * Retry wrapper for API calls
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = MAX_RETRIES,
  delay = RETRY_DELAY
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && isRetryableError(error)) {
      console.log(`Retrying request... (${MAX_RETRIES - retries + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      return withRetry(fn, retries - 1, delay * 2); // Exponential backoff
    }
    throw error;
  }
}

/**
 * Check if error is retryable
 */
function isRetryableError(error: any): boolean {
  // Retry on network errors or 5xx server errors
  if (!error.response) {
    return true; // Network error
  }

  const status = error.response.status;
  return status >= 500 && status < 600;
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
