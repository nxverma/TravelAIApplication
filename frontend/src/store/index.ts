// Export all stores
export { useAuthStore } from './authStore';
export { useSearchStore } from './searchStore';
export { useBookingStore } from './bookingStore';
export { useUIStore } from './uiStore';

// Re-export types for convenience
export type {
  User,
  AuthTokens,
  UserPreferences,
  SearchFilters,
  SearchResult,
  Booking,
  BookingDetails,
  BookingType,
  BookingStatus,
  ProviderInfo,
  ThemeMode,
  Toast,
  Modal,
} from '../types';
