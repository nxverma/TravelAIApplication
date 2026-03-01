// User and Authentication Types
export interface User {
  userId: string;
  email: string;
  name: string;
  preferences: UserPreferences;
  travelHistory: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  budget: string;
  interests: string[];
  travelStyle: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  idToken: string;
  expiresAt: number;
}

// Search Types
export interface SearchFilters {
  budget?: string;
  duration?: string;
  interests?: string[];
  region?: string;
}

export interface SearchResult {
  id: string;
  destination: string;
  description: string;
  images: string[];
  price: number;
  duration: number;
  rating: number;
  relevanceScore: number;
}

// Booking Types
export type BookingType = 'flight' | 'hotel' | 'package' | 'rail' | 'bus';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'failed';

export interface Booking {
  bookingId: string;
  userId: string;
  type: BookingType;
  status: BookingStatus;
  details: BookingDetails;
  providerInfo: ProviderInfo;
  createdAt: string;
  updatedAt: string;
}

export interface BookingDetails {
  destination: string;
  startDate: string;
  endDate: string;
  travelers: number;
  totalCost: number;
}

export interface ProviderInfo {
  provider: string;
  confirmationCode: string;
}

// Notification Types
export interface NotificationPreferences {
  userId?: string;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  bookingConfirmations: boolean;
  travelUpdates: boolean;
  generalNotifications: boolean;
  updatedAt?: string;
  createdAt?: string;
}

// UI Types
export type ThemeMode = 'light' | 'dark' | 'system';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
}

export interface Modal {
  id: string;
  component: string;
  props?: Record<string, any>;
}

// Chat Types
export type MessageType = 'user' | 'ai' | 'system';

export interface ChatMessage {
  id: string;
  type: MessageType;
  content: string;
  timestamp: Date;
  isMarkdown?: boolean;
}

// Recommendation Types
export interface Recommendation {
  id: string;
  title: string;
  category: string;
  location: string;
  description: string;
  highlights: string[];
  bestTimeToVisit: string;
  estimatedBudget: string;
  duration: string;
  matchReason: string;
  generatedAt: string;
}

export interface RecommendationRequest {
  preferences?: Partial<UserPreferences>;
  context?: string;
  limit?: number;
  category?: string;
}

export interface RecommendationResponse {
  recommendations: Recommendation[];
  userId: string;
  preferences: UserPreferences;
  processingTimeMs: number;
  cached: boolean;
  cachedAt?: string;
}

export interface ChatRecommendationRequest {
  message: string;
  conversationHistory?: ChatMessage[];
  preferences?: Partial<UserPreferences>;
}
