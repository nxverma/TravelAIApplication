import apiClient from './api';
import type {
  CreateBookingRequest,
  CreateBookingResponse,
  UpdateBookingRequest,
  GetBookingsRequest,
  ApiResponse,
  PaginatedResponse,
} from './types';
import type { Booking } from '../types';

export const bookingService = {
  /**
   * Create a new booking
   */
  createBooking: async (data: CreateBookingRequest): Promise<CreateBookingResponse> => {
    const response = await apiClient.post<ApiResponse<CreateBookingResponse>>('/bookings', data);
    return response.data.data;
  },

  /**
   * Get booking by ID
   */
  getBooking: async (bookingId: string): Promise<Booking> => {
    const response = await apiClient.get<ApiResponse<Booking>>(`/bookings/${bookingId}`);
    return response.data.data;
  },

  /**
   * Get all bookings for current user
   */
  getBookings: async (params?: GetBookingsRequest): Promise<PaginatedResponse<Booking>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResponse<Booking>>>('/bookings', {
      params,
    });
    return response.data.data;
  },

  /**
   * Update booking
   */
  updateBooking: async (bookingId: string, data: UpdateBookingRequest): Promise<Booking> => {
    const response = await apiClient.put<ApiResponse<Booking>>(`/bookings/${bookingId}`, data);
    return response.data.data;
  },

  /**
   * Cancel booking
   */
  cancelBooking: async (bookingId: string): Promise<Booking> => {
    const response = await apiClient.delete<ApiResponse<Booking>>(`/bookings/${bookingId}`);
    return response.data.data;
  },
};
