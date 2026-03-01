import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { SearchResult } from '../types';
import { useSavedTripsStore } from '../store/savedTripsStore';
import { useSearchStore } from '../store/searchStore';
import ItineraryDisplay, { ItineraryDay } from '../components/ItineraryDisplay';

// Mock data for demonstration - in production, this would come from an API
const mockTrips: Record<string, SearchResult & { itinerary: ItineraryDay[] }> = {
  '1': {
    id: '1',
    destination: 'Paris, France',
    description: 'Experience the City of Light with its iconic landmarks, world-class museums, and exquisite cuisine. Explore the Eiffel Tower, Louvre Museum, and charming Montmartre district.',
    images: [
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800',
      'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=800',
      'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800',
    ],
    price: 2499,
    duration: 7,
    rating: 4.8,
    relevanceScore: 0.95,
    itinerary: [
      {
        day: 1,
        title: 'Arrival & Eiffel Tower',
        activities: [
          'Airport transfer to hotel',
          'Check-in and welcome briefing',
          'Evening visit to Eiffel Tower',
          'Seine River cruise',
        ],
      },
      {
        day: 2,
        title: 'Louvre & Historic Paris',
        activities: [
          'Guided tour of the Louvre Museum',
          'Lunch at a traditional bistro',
          'Walk through Tuileries Garden',
          'Visit Notre-Dame Cathedral',
        ],
      },
      {
        day: 3,
        title: 'Versailles Palace',
        activities: [
          'Day trip to Palace of Versailles',
          'Explore the Hall of Mirrors',
          'Stroll through the gardens',
          'Return to Paris for dinner',
        ],
      },
    ],
  },
};

export default function TripDetailsPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const { saveTrip, unsaveTrip, isTripSaved } = useSavedTripsStore();
  const { results } = useSearchStore();
  const [trip, setTrip] = useState<(SearchResult & { itinerary: ItineraryDay[] }) | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Get display images with placeholder fallback
  const getDisplayImages = (images: string[] | undefined): string[] => {
    if (!images || images.length === 0) {
      return ['https://placehold.co/800x600/e2e8f0/64748b?text=No+Image+Available'];
    }
    return images;
  };

  useEffect(() => {
    // Simulate API call
    const fetchTrip = async () => {
      setIsLoading(true);
      // In production, this would be an API call
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // First check if we have this trip in search results
      const searchResult = results.find((r: SearchResult) => r.id === tripId);
      if (searchResult) {
        // Use search result data with mock itinerary
        setTrip({
          ...searchResult,
          itinerary: [
            {
              day: 1,
              title: 'Arrival & Exploration',
              activities: [
                'Airport transfer to hotel',
                'Check-in and welcome briefing',
                'Evening local area exploration',
                'Welcome dinner',
              ],
            },
            {
              day: 2,
              title: 'Main Attractions',
              activities: [
                'Guided tour of major landmarks',
                'Lunch at a local restaurant',
                'Visit cultural sites',
                'Free time for shopping',
              ],
            },
            {
              day: 3,
              title: 'Local Experience',
              activities: [
                'Morning market visit',
                'Traditional cooking class',
                'Afternoon cultural performance',
                'Farewell dinner',
              ],
            },
          ],
        });
      } else if (tripId && mockTrips[tripId]) {
        // Fallback to mock data
        setTrip(mockTrips[tripId]);
      }
      setIsLoading(false);
    };

    fetchTrip();
  }, [tripId, results]);

  const handlePreviousImage = () => {
    if (trip) {
      const displayImages = getDisplayImages(trip.images);
      setCurrentImageIndex((prev) => 
        prev === 0 ? displayImages.length - 1 : prev - 1
      );
    }
  };

  const handleNextImage = () => {
    if (trip) {
      const displayImages = getDisplayImages(trip.images);
      setCurrentImageIndex((prev) => 
        prev === displayImages.length - 1 ? 0 : prev + 1
      );
    }
  };

  const handleThumbnailClick = (index: number) => {
    setCurrentImageIndex(index);
  };

  const handleFavoriteToggle = () => {
    if (!trip) return;
    
    if (isTripSaved(trip.id)) {
      unsaveTrip(trip.id);
    } else {
      saveTrip(trip);
    }
  };

  const handleBookNow = () => {
    if (tripId) {
      navigate(`/trips/${tripId}/book`);
    }
  };

  const renderStars = (rating: number) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;

    for (let i = 0; i < 5; i++) {
      if (i < fullStars) {
        stars.push(
          <svg
            key={i}
            className="w-5 h-5 text-yellow-400 fill-current"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        );
      } else if (i === fullStars && hasHalfStar) {
        stars.push(
          <svg
            key={i}
            className="w-5 h-5 text-yellow-400"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="half-star">
                <stop offset="50%" stopColor="currentColor" />
                <stop offset="50%" stopColor="transparent" />
              </linearGradient>
            </defs>
            <path
              fill="url(#half-star)"
              d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"
            />
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"
            />
          </svg>
        );
      } else {
        stars.push(
          <svg
            key={i}
            className="w-5 h-5 text-gray-300"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"
            />
          </svg>
        );
      }
    }

    return stars;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading trip details...</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Trip Not Found</h1>
          <p className="text-gray-600 mb-6">The trip you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate('/search')}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const displayImages = getDisplayImages(trip.images);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Image Gallery */}
      <div className="bg-white">
        <div className="container mx-auto px-4 py-6">
          {/* Main Image */}
          <div className="relative h-96 md:h-[500px] rounded-lg overflow-hidden bg-gray-200 mb-4">
            <img
              src={displayImages[currentImageIndex]}
              alt={`${trip.destination} - Image ${currentImageIndex + 1}`}
              className="w-full h-full object-cover"
            />
            
            {/* Navigation Arrows */}
            {displayImages.length > 1 && (
              <>
                <button
                  onClick={handlePreviousImage}
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-3 rounded-full shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Previous image"
                >
                  <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={handleNextImage}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-3 rounded-full shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Next image"
                >
                  <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </>
            )}

            {/* Image Counter */}
            <div className="absolute bottom-4 right-4 bg-black/60 text-white px-3 py-1 rounded-full text-sm">
              {currentImageIndex + 1} / {displayImages.length}
            </div>
          </div>

          {/* Thumbnail Gallery */}
          {displayImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {displayImages.map((image, index) => (
                <button
                  key={index}
                  onClick={() => handleThumbnailClick(index)}
                  className={`flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    index === currentImageIndex ? 'border-blue-600' : 'border-transparent'
                  }`}
                  aria-label={`View image ${index + 1}`}
                >
                  <img
                    src={image}
                    alt={`${trip.destination} thumbnail ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Header */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
                    {trip.destination}
                  </h1>
                  <div className="flex items-center gap-2">
                    <div className="flex" role="img" aria-label={`Rating: ${trip.rating} out of 5 stars`}>
                      {renderStars(trip.rating)}
                    </div>
                    <span className="text-lg font-semibold text-gray-700">
                      {trip.rating.toFixed(1)}
                    </span>
                    <span className="text-gray-500">•</span>
                    <span className="text-gray-600">
                      {trip.duration} {trip.duration === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                </div>
                
                {/* Favorite Button */}
                <button
                  onClick={handleFavoriteToggle}
                  className="flex-shrink-0 p-3 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label={trip && isTripSaved(trip.id) ? 'Remove from favorites' : 'Add to favorites'}
                  aria-pressed={trip ? isTripSaved(trip.id) : false}
                >
                  <svg
                    className={`w-7 h-7 ${trip && isTripSaved(trip.id) ? 'text-red-500 fill-current' : 'text-gray-400'}`}
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>

              <p className="text-gray-700 leading-relaxed">
                {trip.description}
              </p>
            </div>

            {/* Itinerary */}
            <ItineraryDisplay itinerary={trip.itinerary} />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-6">
              <div className="mb-6">
                <div className="text-sm text-gray-600 mb-1">Price per person</div>
                <div className="text-4xl font-bold text-blue-600">
                  ₹{trip.price.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="space-y-4 mb-6">
                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>{trip.duration} days / {trip.duration - 1} nights</span>
                </div>
                
                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <span>All group sizes</span>
                </div>

                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                  <span>Accommodation included</span>
                </div>

                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Flexible cancellation</span>
                </div>
              </div>

              <button
                onClick={handleBookNow}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Book Now
              </button>

              <p className="text-xs text-gray-500 text-center mt-4">
                Free cancellation up to 24 hours before departure
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
