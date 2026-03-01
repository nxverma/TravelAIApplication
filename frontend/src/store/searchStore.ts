import { create } from 'zustand';
import type { SearchFilters, SearchResult } from '../types';

interface SearchState {
  // State
  query: string;
  filters: SearchFilters;
  results: SearchResult[];
  suggestions: string[];
  isLoading: boolean;
  error: string | null;
  totalResults: number;
  currentPage: number;
  pageSize: number;

  // Actions
  setQuery: (query: string) => void;
  setFilters: (filters: SearchFilters) => void;
  updateFilters: (updates: Partial<SearchFilters>) => void;
  setResults: (results: SearchResult[]) => void;
  setSuggestions: (suggestions: string[]) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  setTotalResults: (total: number) => void;
  setCurrentPage: (page: number) => void;
  clearSearch: () => void;
  clearError: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  // Initial state
  query: '',
  filters: {},
  results: [],
  suggestions: [],
  isLoading: false,
  error: null,
  totalResults: 0,
  currentPage: 1,
  pageSize: 20,

  // Actions
  setQuery: (query) =>
    set({
      query,
    }),

  setFilters: (filters) =>
    set({
      filters,
      currentPage: 1, // Reset to first page when filters change
    }),

  updateFilters: (updates) =>
    set((state) => ({
      filters: { ...state.filters, ...updates },
      currentPage: 1, // Reset to first page when filters change
    })),

  setResults: (results) =>
    set({
      results,
    }),

  setSuggestions: (suggestions) =>
    set({
      suggestions,
    }),

  setLoading: (isLoading) =>
    set({
      isLoading,
    }),

  setError: (error) =>
    set({
      error,
    }),

  setTotalResults: (total) =>
    set({
      totalResults: total,
    }),

  setCurrentPage: (page) =>
    set({
      currentPage: page,
    }),

  clearSearch: () =>
    set({
      query: '',
      filters: {},
      results: [],
      suggestions: [],
      error: null,
      totalResults: 0,
      currentPage: 1,
    }),

  clearError: () =>
    set({
      error: null,
    }),
}));
