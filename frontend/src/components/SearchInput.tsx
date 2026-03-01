import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSearchStore } from '../store/searchStore';
import { searchService } from '../services/searchService';

interface SearchInputProps {
  placeholder?: string;
  autoFocus?: boolean;
  onSearch?: (query: string) => void;
  className?: string;
}

const RECENT_SEARCHES_KEY = 'travel-ai-recent-searches';
const MAX_RECENT_SEARCHES = 5;
const DEBOUNCE_DELAY = 300;

export default function SearchInput({
  placeholder = "Where do you want to go? (e.g., 'Beach vacation in Goa under ₹20,000')",
  autoFocus = false,
  onSearch,
  className = '',
}: SearchInputProps) {
  const navigate = useNavigate();
  const { query, setQuery, suggestions, setSuggestions } = useSearchStore();
  
  const [inputValue, setInputValue] = useState(query);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout>();

  // Load recent searches from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse recent searches:', e);
      }
    }
  }, []);

  // Save recent search
  const saveRecentSearch = useCallback((searchQuery: string) => {
    if (!searchQuery.trim()) return;
    
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s !== searchQuery);
      const updated = [searchQuery, ...filtered].slice(0, MAX_RECENT_SEARCHES);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Fetch suggestions with debounce
  const fetchSuggestions = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const response = await searchService.getSuggestions({
        query: searchQuery,
        limit: 5,
      });
      setSuggestions(response.suggestions);
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [setSuggestions]);

  // Debounced input change handler
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (inputValue.trim()) {
      debounceTimerRef.current = setTimeout(() => {
        fetchSuggestions(inputValue);
      }, DEBOUNCE_DELAY);
    } else {
      setSuggestions([]);
      setIsLoading(false);
    }

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [inputValue, fetchSuggestions, setSuggestions]);

  // Handle search submission
  const handleSearch = useCallback((searchQuery: string) => {
    if (!searchQuery.trim()) return;

    setQuery(searchQuery);
    saveRecentSearch(searchQuery);
    setIsOpen(false);
    setSelectedIndex(-1);

    if (onSearch) {
      onSearch(searchQuery);
    } else {
      // Navigate to search page with query parameter
      navigate(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  }, [setQuery, saveRecentSearch, onSearch, navigate]);

  // Handle form submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(inputValue);
  };

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setIsOpen(true);
    setSelectedIndex(-1);
  };

  // Handle input focus
  const handleFocus = () => {
    setIsOpen(true);
  };

  // Handle input blur
  const handleBlur = () => {
    // Delay to allow click events on dropdown items
    setTimeout(() => {
      setIsOpen(false);
      setSelectedIndex(-1);
    }, 200);
  };

  // Handle clear button
  const handleClear = () => {
    setInputValue('');
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion: string) => {
    setInputValue(suggestion);
    handleSearch(suggestion);
  };

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const allItems = [
      ...recentSearches.filter((s) => !inputValue || s.toLowerCase().includes(inputValue.toLowerCase())),
      ...suggestions,
    ];

    if (!isOpen || allItems.length === 0) {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSelectedIndex(-1);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev < allItems.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && allItems[selectedIndex]) {
          handleSuggestionClick(allItems[selectedIndex]);
        } else {
          handleSearch(inputValue);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsOpen(false);
        setSelectedIndex(-1);
        break;
    }
  };

  // Get filtered recent searches
  const filteredRecentSearches = recentSearches.filter(
    (s) => !inputValue || s.toLowerCase().includes(inputValue.toLowerCase())
  );

  // Show dropdown if there are suggestions or recent searches
  const showDropdown = isOpen && (filteredRecentSearches.length > 0 || suggestions.length > 0 || isLoading);

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative">
        <div className="flex items-center bg-white rounded-lg shadow-lg overflow-hidden">
          {/* Search Icon */}
          <div className="pl-4 pr-2 text-gray-400">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>

          {/* Input Field */}
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            autoFocus={autoFocus}
            className="flex-1 px-2 py-3 text-gray-900 focus:outline-none"
            aria-label="Search destinations"
            aria-autocomplete="list"
            aria-controls="search-suggestions"
            aria-expanded={showDropdown}
            role="combobox"
          />

          {/* Clear Button */}
          {inputValue && (
            <button
              type="button"
              onClick={handleClear}
              className="px-2 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Clear search"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}

          {/* Loading Spinner */}
          {isLoading && (
            <div className="px-3 text-gray-400" aria-live="polite" aria-label="Loading suggestions">
              <svg
                className="animate-spin h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
          )}

          {/* Search Button */}
          <button
            type="submit"
            className="bg-blue-600 text-white px-6 py-3 hover:bg-blue-700 transition-colors font-semibold"
            aria-label="Search"
          >
            Search
          </button>
        </div>
      </form>

      {/* Suggestions Dropdown */}
      {showDropdown && (
        <div
          ref={dropdownRef}
          id="search-suggestions"
          className="absolute z-50 w-full mt-2 bg-white rounded-lg shadow-xl border border-gray-200 max-h-96 overflow-y-auto"
          role="listbox"
        >
          {/* Recent Searches */}
          {filteredRecentSearches.length > 0 && (
            <div className="py-2">
              <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Recent Searches
              </div>
              {filteredRecentSearches.map((search, index) => {
                const globalIndex = index;
                const isSelected = selectedIndex === globalIndex;
                return (
                  <button
                    key={`recent-${index}`}
                    type="button"
                    onClick={() => handleSuggestionClick(search)}
                    className={`w-full text-left px-4 py-2 hover:bg-blue-50 transition-colors flex items-center gap-3 ${
                      isSelected ? 'bg-blue-50' : ''
                    }`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <svg
                      className="w-4 h-4 text-gray-400 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span className="text-gray-700">{search}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="py-2 border-t border-gray-100">
              <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Suggestions
              </div>
              {suggestions.map((suggestion, index) => {
                const globalIndex = filteredRecentSearches.length + index;
                const isSelected = selectedIndex === globalIndex;
                
                // Highlight matching text
                const highlightText = (text: string) => {
                  if (!inputValue.trim()) return text;
                  
                  const regex = new RegExp(`(${inputValue})`, 'gi');
                  const parts = text.split(regex);
                  
                  return parts.map((part, i) =>
                    regex.test(part) ? (
                      <mark key={i} className="bg-yellow-200 font-semibold">
                        {part}
                      </mark>
                    ) : (
                      part
                    )
                  );
                };

                return (
                  <button
                    key={`suggestion-${index}`}
                    type="button"
                    onClick={() => handleSuggestionClick(suggestion)}
                    className={`w-full text-left px-4 py-2 hover:bg-blue-50 transition-colors flex items-center gap-3 ${
                      isSelected ? 'bg-blue-50' : ''
                    }`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <svg
                      className="w-4 h-4 text-gray-400 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                    <span className="text-gray-700">{highlightText(suggestion)}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Loading State */}
          {isLoading && suggestions.length === 0 && (
            <div className="py-8 text-center text-gray-500">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              <p className="mt-2 text-sm">Loading suggestions...</p>
            </div>
          )}

          {/* No Results */}
          {!isLoading && inputValue && suggestions.length === 0 && filteredRecentSearches.length === 0 && (
            <div className="py-8 text-center text-gray-500">
              <svg
                className="w-12 h-12 mx-auto text-gray-300 mb-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <p className="text-sm">No suggestions found</p>
              <p className="text-xs mt-1">Press Enter to search anyway</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
