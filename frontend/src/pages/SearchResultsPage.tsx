import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SectionErrorBoundary } from '../components/SectionErrorBoundary';
import SearchInput from '../components/SearchInput';
import TripCard from '../components/TripCard';
import FilterSidebar from '../components/FilterSidebar';
import Pagination from '../components/Pagination';
import { useSearchStore } from '../store/searchStore';
import { useSavedTripsStore } from '../store/savedTripsStore';
import { searchService } from '../services/searchService';
import type { SearchResult } from '../types';

export default function SearchResultsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { 
    query, 
    results, 
    isLoading, 
    error, 
    totalResults, 
    currentPage, 
    pageSize, 
    filters,
    setQuery,
    setResults,
    setLoading,
    setError,
    setTotalResults,
    setCurrentPage 
  } = useSearchStore();
  const { saveTrip, unsaveTrip, isTripSaved } = useSavedTripsStore();
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Execute search when query or filters change
  useEffect(() => {
    const executeSearch = async () => {
      // Get query from URL params
      const urlQuery = searchParams.get('q') || searchParams.get('query') || '';
      
      if (!urlQuery.trim()) {
        setQuery('');
        setResults([]);
        setTotalResults(0);
        return;
      }

      // Update query in store if different
      if (urlQuery !== query) {
        setQuery(urlQuery);
      }

      try {
        setLoading(true);
        setError(null);

        const response = await searchService.search({
          query: urlQuery,
          filters,
          page: currentPage,
          pageSize,
        });

        // Map the API response to the expected format
        const mappedResults = (response.results || []).map((result: any) => {
          // Extract a clean ID from the document ID (remove s3:// prefix and path)
          let cleanId = result.documentId || result.id || '';
          if (cleanId.startsWith('s3://')) {
            // Extract filename without extension from S3 URI
            // e.g., s3://bucket/path/jaipur-rajasthan.json -> jaipur-rajasthan
            const parts = cleanId.split('/');
            const filename = parts[parts.length - 1];
            cleanId = filename.replace(/\.[^/.]+$/, ''); // Remove extension
          }
          
          return {
            id: cleanId,
            destination: result.title || result.name || '',
            description: result.excerpt || result.description || '',
            images: result.attributes?._source_uri ? [result.attributes._source_uri] : [],
            price: result.attributes?.price || 0,
            duration: result.attributes?.duration || 7,
            rating: result.attributes?.rating || 0,
            relevanceScore: result.score || 0,
          };
        });

        setResults(mappedResults);
        setTotalResults(response.total || mappedResults.length);
      } catch (err: any) {
        console.error('Search error:', err);
        setError(err.message || 'Failed to search. Please try again.');
        setResults([]);
        setTotalResults(0);
      } finally {
        setLoading(false);
      }
    };

    executeSearch();
  }, [searchParams, currentPage, filters, pageSize]);

  // Calculate total pages
  const totalPages = Math.ceil(totalResults / pageSize);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    // Scroll to top of results when page changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTripClick = (trip: SearchResult) => {
    // Navigate to trip details page
    navigate(`/trips/${trip.id}`);
  };

  const handleFavoriteToggle = (tripId: string) => {
    const trip = results.find((r) => r.id === tripId);
    if (!trip) return;

    if (isTripSaved(tripId)) {
      unsaveTrip(tripId);
    } else {
      saveTrip(trip);
    }
  };

  const handleBackToHome = () => {
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Search Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="container mx-auto px-4 py-6">
          <SearchInput />
        </div>
      </div>

      {/* Search Results Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="flex gap-8">
          {/* Filter Sidebar */}
          <SectionErrorBoundary sectionName="Filters">
            <FilterSidebar 
              isOpen={isFilterOpen} 
              onClose={() => setIsFilterOpen(false)} 
            />
          </SectionErrorBoundary>

          {/* Main Content */}
          <div className="flex-1">
            {/* Mobile Filter Toggle */}
            <div className="lg:hidden mb-4">
              <button
                onClick={() => setIsFilterOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <svg
                  className="w-5 h-5 text-gray-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                  />
                </svg>
                <span className="font-semibold text-gray-700">Filters</span>
              </button>
            </div>

            {query && (
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900">
                  Search results for "{query}"
                </h1>
                {totalResults > 0 && (
                  <p className="text-gray-600 mt-2">
                    Found {totalResults} {totalResults === 1 ? 'result' : 'results'}
                  </p>
                )}
              </div>
            )}

        {/* Loading State */}
        {isLoading && (
          <div className="flex justify-center items-center py-12">
            <div className="text-center">
              <div
                className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"
                role="status"
                aria-label="Loading search results"
              />
              <p className="text-gray-600">Searching for your perfect destination...</p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <svg
              className="w-12 h-12 text-red-400 mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <h3 className="text-lg font-semibold text-red-900 mb-2">Search Error</h3>
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* No Results */}
        {!isLoading && !error && query && results.length === 0 && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <svg
              className="w-16 h-16 text-gray-300 mx-auto mb-4"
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
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No results found</h3>
            <p className="text-gray-600 mb-6">
              We couldn't find any destinations matching "{query}". Try adjusting your search or
              browse our featured destinations.
            </p>
            <button
              onClick={handleBackToHome}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Browse Featured Destinations
            </button>
          </div>
        )}

        {/* Results Grid */}
        {!isLoading && !error && results.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {results.map((result) => (
                <TripCard
                  key={result.id}
                  trip={result}
                  onClick={handleTripClick}
                  onFavorite={handleFavoriteToggle}
                  isFavorite={isTripSaved(result.id)}
                />
              ))}
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              className="mt-8"
            />
          </>
        )}

        {/* Empty State - No Search Yet */}
        {!query && !isLoading && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <svg
              className="w-16 h-16 text-gray-300 mx-auto mb-4"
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
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Start Your Search</h3>
            <p className="text-gray-600">
              Enter a destination or describe your dream vacation to get started
            </p>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
}
