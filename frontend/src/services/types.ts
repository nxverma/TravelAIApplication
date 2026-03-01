import type {
  User,
  AuthTokens,
  SearchResult,
  SearchFilters,
  Booking,
  BookingDetails,
} from '../types';

// Common API Response Types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface ApiError {
  message: string;
  code?: string;
  details?: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// Authentication API Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface RegisterResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  tokens: AuthTokens;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  newPassword: string;
}

// Search API Types
export interface SearchRequest {
  query: string;
  filters?: SearchFilters;
  page?: number;
  pageSize?: number;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SearchSuggestionsRequest {
  query: string;
  limit?: number;
}

export interface SearchSuggestionsResponse {
  suggestions: string[];
}

// Booking API Types
export interface CreateBookingRequest {
  type: 'flight' | 'hotel' | 'package' | 'rail' | 'bus';
  details: BookingDetails;
  paymentMethod: string;
}

export interface CreateBookingResponse {
  booking: Booking;
  paymentUrl?: string;
}

export interface UpdateBookingRequest {
  details?: Partial<BookingDetails>;
  status?: 'pending' | 'confirmed' | 'cancelled';
}

export interface GetBookingsRequest {
  status?: string;
  page?: number;
  pageSize?: number;
}

// Recommendation API Types
export interface GetRecommendationsRequest {
  userId?: string;
  preferences?: Record<string, unknown>;
  limit?: number;
}

export interface Recommendation {
  id: string;
  destination: string;
  description: string;
  reason: string;
  images: string[];
  estimatedCost: number;
  duration: number;
  score: number;
}

export interface GetRecommendationsResponse {
  recommendations: Recommendation[];
}

export interface GenerateRecommendationsRequest {
  prompt: string;
  preferences?: Record<string, unknown>;
}

// Notification API Types
export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  bookingConfirmations: boolean;
  travelUpdates: boolean;
  promotions: boolean;
}

export interface UpdateNotificationPreferencesRequest {
  preferences: Partial<NotificationPreferences>;
}

export interface GetNotificationPreferencesResponse {
  preferences: NotificationPreferences;
}
