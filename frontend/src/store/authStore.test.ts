import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAuthStore } from './authStore';
import type { User, AuthTokens } from '../types';

describe('authStore', () => {
  const mockUser: User = {
    userId: '123',
    email: 'test@example.com',
    name: 'Test User',
    preferences: {
      budget: 'medium',
      interests: ['adventure', 'culture'],
      travelStyle: 'explorer',
    },
    travelHistory: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  const mockTokens: AuthTokens = {
    accessToken: 'access-token-123',
    refreshToken: 'refresh-token-123',
    idToken: 'id-token-123',
    expiresAt: Date.now() + 3600000,
  };

  beforeEach(() => {
    // Reset store to initial state
    useAuthStore.setState({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  });

  it('should have initial state', () => {
    const { result } = renderHook(() => useAuthStore());

    expect(result.current.user).toBeNull();
    expect(result.current.tokens).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should login user', () => {
    const { result } = renderHook(() => useAuthStore());

    act(() => {
      result.current.login(mockUser, mockTokens);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.tokens).toEqual(mockTokens);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('should logout user', () => {
    const { result } = renderHook(() => useAuthStore());

    // First login
    act(() => {
      result.current.login(mockUser, mockTokens);
    });

    expect(result.current.isAuthenticated).toBe(true);

    // Then logout
    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.tokens).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('should set user', () => {
    const { result } = renderHook(() => useAuthStore());

    act(() => {
      result.current.setUser(mockUser);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('should set user to null', () => {
    const { result } = renderHook(() => useAuthStore());

    // First set user
    act(() => {
      result.current.setUser(mockUser);
    });

    // Then set to null
    act(() => {
      result.current.setUser(null);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('should update user', () => {
    const { result } = renderHook(() => useAuthStore());

    // First set user
    act(() => {
      result.current.setUser(mockUser);
    });

    // Then update
    act(() => {
      result.current.updateUser({ name: 'Updated Name' });
    });

    expect(result.current.user?.name).toBe('Updated Name');
    expect(result.current.user?.email).toBe(mockUser.email);
  });

  it('should not update user if user is null', () => {
    const { result } = renderHook(() => useAuthStore());

    act(() => {
      result.current.updateUser({ name: 'Updated Name' });
    });

    expect(result.current.user).toBeNull();
  });

  it('should set tokens', () => {
    const { result } = renderHook(() => useAuthStore());

    act(() => {
      result.current.setTokens(mockTokens);
    });

    expect(result.current.tokens).toEqual(mockTokens);
  });

  it('should set loading state', () => {
    const { result } = renderHook(() => useAuthStore());

    act(() => {
      result.current.setLoading(true);
    });

    expect(result.current.isLoading).toBe(true);

    act(() => {
      result.current.setLoading(false);
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should set error', () => {
    const { result } = renderHook(() => useAuthStore());
    const errorMessage = 'Authentication failed';

    act(() => {
      result.current.setError(errorMessage);
    });

    expect(result.current.error).toBe(errorMessage);
  });

  it('should clear error', () => {
    const { result } = renderHook(() => useAuthStore());

    // First set error
    act(() => {
      result.current.setError('Some error');
    });

    expect(result.current.error).toBe('Some error');

    // Then clear
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});
