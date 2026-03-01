import { useState, useEffect } from 'react';
import { useSearchStore } from '../store/searchStore';
import type { SearchFilters } from '../types';

interface FilterSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const BUDGET_OPTIONS = [
  { value: 'budget', label: 'Budget (₹5,000 - ₹15,000)' },
  { value: 'moderate', label: 'Moderate (₹15,000 - ₹40,000)' },
  { value: 'luxury', label: 'Luxury (₹40,000+)' },
];

const DURATION_OPTIONS = [
  { value: '1-3', label: '1-3 days' },
  { value: '4-7', label: '4-7 days' },
  { value: '8-14', label: '8-14 days' },
  { value: '15+', label: '15+ days' },
];

const INTEREST_OPTIONS = [
  { value: 'adventure', label: 'Adventure' },
  { value: 'culture', label: 'Culture' },
  { value: 'relaxation', label: 'Relaxation' },
  { value: 'food', label: 'Food & Dining' },
  { value: 'nature', label: 'Nature' },
  { value: 'history', label: 'History' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'nightlife', label: 'Nightlife' },
];

const REGION_OPTIONS = [
  { value: 'north-india', label: 'North India' },
  { value: 'south-india', label: 'South India' },
  { value: 'east-india', label: 'East India' },
  { value: 'west-india', label: 'West India' },
  { value: 'central-india', label: 'Central India' },
  { value: 'northeast-india', label: 'Northeast India' },
];

export default function FilterSidebar({ isOpen = true, onClose }: FilterSidebarProps) {
  const { filters, updateFilters, setFilters } = useSearchStore();
  
  // Local state for filter changes before applying
  const [localFilters, setLocalFilters] = useState<SearchFilters>(filters);

  // Sync local filters with store when filters change externally
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleBudgetChange = (budget: string) => {
    setLocalFilters((prev) => ({
      ...prev,
      budget: prev.budget === budget ? undefined : budget,
    }));
  };

  const handleDurationChange = (duration: string) => {
    setLocalFilters((prev) => ({
      ...prev,
      duration: prev.duration === duration ? undefined : duration,
    }));
  };

  const handleInterestToggle = (interest: string) => {
    setLocalFilters((prev) => {
      const currentInterests = prev.interests || [];
      const newInterests = currentInterests.includes(interest)
        ? currentInterests.filter((i) => i !== interest)
        : [...currentInterests, interest];
      
      return {
        ...prev,
        interests: newInterests.length > 0 ? newInterests : undefined,
      };
    });
  };

  const handleRegionChange = (region: string) => {
    setLocalFilters((prev) => ({
      ...prev,
      region: prev.region === region ? undefined : region,
    }));
  };

  const handleApplyFilters = () => {
    setFilters(localFilters);
    if (onClose) {
      onClose();
    }
  };

  const handleClearFilters = () => {
    const emptyFilters: SearchFilters = {};
    setLocalFilters(emptyFilters);
    setFilters(emptyFilters);
  };

  const hasActiveFilters = 
    localFilters.budget || 
    localFilters.duration || 
    (localFilters.interests && localFilters.interests.length > 0) || 
    localFilters.region;

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && onClose && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-0 left-0 h-screen lg:h-auto
          w-80 bg-white shadow-lg lg:shadow-none
          transform transition-transform duration-300 ease-in-out
          z-50 lg:z-0
          overflow-y-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
        aria-label="Search filters"
      >
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Filters</h2>
            {onClose && (
              <button
                onClick={onClose}
                className="lg:hidden p-2 text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                aria-label="Close filters"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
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
          </div>

          {/* Budget Filter */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Budget</h3>
            <div className="space-y-2">
              {BUDGET_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center cursor-pointer group"
                >
                  <input
                    type="radio"
                    name="budget"
                    value={option.value}
                    checked={localFilters.budget === option.value}
                    onChange={() => handleBudgetChange(option.value)}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 group-hover:text-gray-900">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Duration Filter */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Duration</h3>
            <div className="space-y-2">
              {DURATION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center cursor-pointer group"
                >
                  <input
                    type="radio"
                    name="duration"
                    value={option.value}
                    checked={localFilters.duration === option.value}
                    onChange={() => handleDurationChange(option.value)}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 group-hover:text-gray-900">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Interests Filter */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Interests</h3>
            <div className="space-y-2">
              {INTEREST_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center cursor-pointer group"
                >
                  <input
                    type="checkbox"
                    value={option.value}
                    checked={localFilters.interests?.includes(option.value) || false}
                    onChange={() => handleInterestToggle(option.value)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 group-hover:text-gray-900">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Region Filter */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Region</h3>
            <div className="space-y-2">
              {REGION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex items-center cursor-pointer group"
                >
                  <input
                    type="radio"
                    name="region"
                    value={option.value}
                    checked={localFilters.region === option.value}
                    onChange={() => handleRegionChange(option.value)}
                    className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="ml-3 text-sm text-gray-700 group-hover:text-gray-900">
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3 pt-4 border-t border-gray-200">
            <button
              onClick={handleApplyFilters}
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Apply Filters
            </button>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="w-full bg-white text-gray-700 py-3 px-4 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors font-semibold focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
