import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSearchStore } from './searchStore';
import type { SearchFilters, SearchResult } from '../types';

describe('searchStore', () => {
  const mockResults: SearchResult[] = [
    {
      id: '1',
      destination: 'Paris',
      description: 'City of lights',
      images: ['paris.jpg'],
      price: 1500,
      duration: 7,
      rating: 4.8,
      relevanceScore: 0.95,
    },
    {
      id: '2',
      destination: 'Tokyo',
      description: 'Modern metropolis',
      images: ['tokyo.jpg'],
      price: 2000,
      duration: 10,
      rating: 4.9,
      relevanceScore: 0.92,
    },
  ];

  const mockFilters: SearchFilters = {
    budget: 'medium',
    duration: '7-10',
    interests: ['culture', 'food'],
    region: 'europe',
  };

  beforeEach(() => {
    // Reset store to initial state
    useSearchStore.setState({
      query: '',
      filters: {},
      results: [],
      suggestions: [],
      isLoading: false,
      error: null,
      totalResults: 0,
      currentPage: 1,
      pageSize: 20,
    });
  });

  it('should have initial state', () => {
    const { result } = renderHook(() => useSearchStore());

    expect(result.current.query).toBe('');
    expect(result.current.filters).toEqual({});
    expect(result.current.results).toEqual([]);
    expect(result.current.suggestions).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.totalResults).toBe(0);
    expect(result.current.currentPage).toBe(1);
    expect(result.current.pageSize).toBe(20);
  });

  it('should set query', () => {
    const { result } = renderHook(() => useSearchStore());

    act(() => {
      result.current.setQuery('beach vacation');
    });

    expect(result.current.query).toBe('beach vacation');
  });

  it('should set filters', () => {
    const { result } = renderHook(() => useSearchStore());

    act(() => {
      result.current.setFilters(mockFilters);
    });

    expect(result.current.filters).toEqual(mockFilters);
    expect(result.current.currentPage).toBe(1);
  });

  it('should update filters partially', () => {
    const { result } = renderHook(() => useSearchStore());

    // Set initial filters
    act(() => {
      result.current.setFilters(mockFilters);
    });

    // Update partially
    act(() => {
      result.current.updateFilters({ budget: 'high' });
    });

    expect(result.current.filters.budget).toBe('high');
    expect(result.current.filters.duration).toBe('7-10');
    expect(result.current.currentPage).toBe(1);
  });

  it('should set results', () => {
    const { result } = renderHook(() => useSearchStore());

    act(() => {
      result.current.setResults(mockResults);
    });

    expect(result.current.results).toEqual(mockResults);
  });

  it('should set suggestions', () => {
    const { result } = renderHook(() => useSearchStore());
    const suggestions = ['Paris', 'Tokyo', 'London'];

    act(() => {
      result.current.setSuggestions(suggestions);
    });

    expect(result.current.suggestions).toEqual(suggestions);
  });

  it('should set loading state', () => {
    const { result } = renderHook(() => useSearchStore());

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
    const { result } = renderHook(() => useSearchStore());
    const errorMessage = 'Search failed';

    act(() => {
      result.current.setError(errorMessage);
    });

    expect(result.current.error).toBe(errorMessage);
  });

  it('should set total results', () => {
    const { result } = renderHook(() => useSearchStore());

    act(() => {
      result.current.setTotalResults(100);
    });

    expect(result.current.totalResults).toBe(100);
  });

  it('should set current page', () => {
    const { result } = renderHook(() => useSearchStore());

    act(() => {
      result.current.setCurrentPage(3);
    });

    expect(result.current.currentPage).toBe(3);
  });

  it('should clear search', () => {
    const { result } = renderHook(() => useSearchStore());

    // Set some state
    act(() => {
      result.current.setQuery('test query');
      result.current.setFilters(mockFilters);
      result.current.setResults(mockResults);
      result.current.setSuggestions(['test']);
      result.current.setError('error');
      result.current.setTotalResults(50);
      result.current.setCurrentPage(2);
    });

    // Clear search
    act(() => {
      result.current.clearSearch();
    });

    expect(result.current.query).toBe('');
    expect(result.current.filters).toEqual({});
    expect(result.current.results).toEqual([]);
    expect(result.current.suggestions).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.totalResults).toBe(0);
    expect(result.current.currentPage).toBe(1);
  });

  it('should clear error', () => {
    const { result } = renderHook(() => useSearchStore());

    // Set error
    act(() => {
      result.current.setError('Some error');
    });

    expect(result.current.error).toBe('Some error');

    // Clear error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});
