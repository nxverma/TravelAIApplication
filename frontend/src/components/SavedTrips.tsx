import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSavedTripsStore } from '../store/savedTripsStore';
import TripCard from './TripCard';

export interface SavedTripsProps {
  maxDisplay?: number;
  showViewAll?: boolean;
  className?: string;
}

export default function SavedTrips({
  maxDisplay = 5,
  showViewAll = true,
  className = '',
}: SavedTripsProps) {
  const navigate = useNavigate();
  const { savedTrips, unsaveTrip } = useSavedTripsStore();
  const [removingId, setRemovingId] = useState<string | null>(null);

  const displayedTrips = savedTrips.slice(0, maxDisplay);
  const hasMore = savedTrips.length > maxDisplay;

  const handleTripClick = (tripId: string) => {
    navigate(`/trip/${tripId}`);
  };

  const handleRemove = (tripId: string) => {
    setRemovingId(tripId);
  };

  const confirmRemove = () => {
    if (removingId) {
      unsaveTrip(removingId);
      setRemovingId(null);
    }
  };

  const cancelRemove = () => {
    setRemovingId(null);
  };

  const handleBookNow = (tripId: string) => {
    navigate(`/trip/${tripId}?action=book`);
  };

  // Empty state
  if (savedTrips.length === 0) {
    return (
      <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Saved Trips</h2>
            <p className="text-sm text-gray-600 mt-1">
              Your wishlist for future adventures
            </p>
          </div>
        </div>

        <div className="text-center py-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-blue-50 rounded-full mb-4">
            <svg
              className="w-10 h-10 text-blue-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No saved trips yet
          </h3>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            Start exploring destinations and save your favorites for later. Click the heart icon on any trip to add it to your wishlist.
          </p>
          <Link
            to="/search"
            className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <svg
              className="w-5 h-5 mr-2"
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
            Browse Trips
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Saved Trips</h2>
          <p className="text-sm text-gray-600 mt-1">
            {savedTrips.length} {savedTrips.length === 1 ? 'trip' : 'trips'} saved for later
          </p>
        </div>
        <span className="bg-blue-100 text-blue-800 text-sm font-semibold px-3 py-1.5 rounded-full">
          {savedTrips.length}
        </span>
      </div>

      {/* Trips Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayedTrips.map((trip) => (
          <div key={trip.id} className="relative">
            <TripCard
              trip={trip}
              onClick={() => handleTripClick(trip.id)}
              onFavorite={() => handleRemove(trip.id)}
              isFavorite={true}
            />
            
            {/* Quick Actions Overlay */}
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => handleTripClick(trip.id)}
                className="flex-1 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                View Details
              </button>
              <button
                onClick={() => handleBookNow(trip.id)}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                Book Now
              </button>
            </div>

            {/* Saved Date */}
            <p className="mt-2 text-xs text-gray-500 text-center">
              Saved {new Date(trip.savedAt).toLocaleDateString()}
            </p>
          </div>
        ))}
      </div>

      {/* View All Link */}
      {showViewAll && hasMore && (
        <div className="mt-6 text-center pt-6 border-t border-gray-200">
          <Link
            to="/dashboard?tab=saved"
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
          >
            View all {savedTrips.length} saved trips
            <svg
              className="ml-2 w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </Link>
        </div>
      )}

      {/* Confirmation Modal */}
      {removingId && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={cancelRemove}
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-dialog-title"
        >
          <div
            className="bg-white rounded-lg p-6 max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="remove-dialog-title"
              className="text-lg font-semibold text-gray-900 mb-2"
            >
              Remove from saved trips?
            </h3>
            <p className="text-gray-600 mb-6">
              This trip will be removed from your saved list. You can always save it again later.
            </p>
            <div className="flex gap-3">
              <button
                onClick={cancelRemove}
                className="flex-1 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmRemove}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
