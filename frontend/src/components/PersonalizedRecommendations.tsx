import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';

export interface Recommendation {
  id: string;
  destination: string;
  country: string;
  description: string;
  imageUrl: string;
  priceFrom: number;
  tags: string[];
  matchScore: number;
  reason: string;
}

export interface PersonalizedRecommendationsProps {
  className?: string;
  maxRecommendations?: number;
}

// Mock recommendation data
const MOCK_DESTINATIONS: Omit<Recommendation, 'matchScore' | 'reason'>[] = [
  {
    id: 'rec-1',
    destination: 'Kyoto',
    country: 'Japan',
    description: 'Ancient temples, traditional gardens, and rich cultural heritage',
    imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&h=600&fit=crop',
    priceFrom: 1299,
    tags: ['Culture', 'History', 'Food'],
  },
  {
    id: 'rec-2',
    destination: 'Santorini',
    country: 'Greece',
    description: 'Stunning sunsets, white-washed buildings, and crystal-clear waters',
    imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=800&h=600&fit=crop',
    priceFrom: 1599,
    tags: ['Beach', 'Romance', 'Luxury'],
  },
  {
    id: 'rec-3',
    destination: 'Patagonia',
    country: 'Argentina',
    description: 'Breathtaking glaciers, mountains, and pristine wilderness',
    imageUrl: 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&h=600&fit=crop',
    priceFrom: 1899,
    tags: ['Adventure', 'Nature', 'Hiking'],
  },
  {
    id: 'rec-4',
    destination: 'Marrakech',
    country: 'Morocco',
    description: 'Vibrant souks, stunning palaces, and exotic cuisine',
    imageUrl: 'https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?w=800&h=600&fit=crop',
    priceFrom: 899,
    tags: ['Culture', 'Food', 'Shopping'],
  },
  {
    id: 'rec-5',
    destination: 'Bali',
    country: 'Indonesia',
    description: 'Tropical paradise with beaches, temples, and wellness retreats',
    imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=800&h=600&fit=crop',
    priceFrom: 1099,
    tags: ['Beach', 'Wellness', 'Culture'],
  },
  {
    id: 'rec-6',
    destination: 'Reykjavik',
    country: 'Iceland',
    description: 'Northern lights, geothermal pools, and dramatic landscapes',
    imageUrl: 'https://images.unsplash.com/photo-1504893524553-b855bce32c67?w=800&h=600&fit=crop',
    priceFrom: 1499,
    tags: ['Adventure', 'Nature', 'Unique'],
  },
  {
    id: 'rec-7',
    destination: 'Barcelona',
    country: 'Spain',
    description: 'Gaudi architecture, Mediterranean beaches, and vibrant nightlife',
    imageUrl: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&h=600&fit=crop',
    priceFrom: 1199,
    tags: ['Culture', 'Beach', 'Food'],
  },
  {
    id: 'rec-8',
    destination: 'New Zealand',
    country: 'New Zealand',
    description: 'Epic landscapes, adventure sports, and Maori culture',
    imageUrl: 'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=800&h=600&fit=crop',
    priceFrom: 2199,
    tags: ['Adventure', 'Nature', 'Hiking'],
  },
];

export default function PersonalizedRecommendations({
  className = '',
  maxRecommendations = 4,
}: PersonalizedRecommendationsProps) {
  const { user } = useAuthStore();
  const { bookings } = useBookingStore();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  // Generate personalized recommendations based on user preferences and history
  const recommendations = useMemo(() => {
    const userInterests = user?.preferences?.interests || [];
    const userBudget = user?.preferences?.budget || 'medium';
    const travelHistory = bookings.map(b => b.details.destination.toLowerCase());

    // Score each destination
    const scoredDestinations = MOCK_DESTINATIONS.map(dest => {
      let score = 50; // Base score
      let reason = 'Popular destination';

      // Match interests with tags
      const matchingTags = dest.tags.filter(tag =>
        userInterests.some(interest =>
          interest.toLowerCase().includes(tag.toLowerCase()) ||
          tag.toLowerCase().includes(interest.toLowerCase())
        )
      );

      if (matchingTags.length > 0) {
        score += matchingTags.length * 15;
        reason = `Matches your interest in ${matchingTags.join(', ').toLowerCase()}`;
      }

      // Budget matching
      if (userBudget === 'budget' && dest.priceFrom < 1200) {
        score += 10;
        reason = 'Great value for your budget';
      } else if (userBudget === 'luxury' && dest.priceFrom > 1500) {
        score += 10;
        reason = 'Premium experience';
      } else if (userBudget === 'medium') {
        score += 5;
      }

      // Avoid recently visited destinations
      if (travelHistory.some(dest => dest.includes(dest.toLowerCase()))) {
        score -= 20;
      }

      // Seasonal boost (mock - could be based on current month)
      const seasonalDestinations = ['Santorini', 'Bali', 'Barcelona'];
      if (seasonalDestinations.includes(dest.destination)) {
        score += 5;
        if (reason === 'Popular destination') {
          reason = 'Perfect for this season';
        }
      }

      // Cap score at 100
      score = Math.min(100, Math.max(0, score));

      return {
        ...dest,
        matchScore: score,
        reason,
      };
    });

    // Sort by score and filter dismissed
    return scoredDestinations
      .filter(dest => !dismissedIds.has(dest.id))
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, maxRecommendations);
  }, [user, bookings, dismissedIds, maxRecommendations]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    // Simulate API call
    setTimeout(() => {
      setDismissedIds(new Set());
      setIsRefreshing(false);
    }, 500);
  };

  const handleDismiss = (id: string) => {
    setDismissedIds(prev => new Set([...prev, id]));
  };

  // Empty state for new users
  if (!user?.preferences?.interests || user.preferences.interests.length === 0) {
    return (
      <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Personalized Recommendations
        </h2>
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <svg
              className="w-8 h-8 text-blue-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Get Personalized Recommendations
          </h3>
          <p className="text-gray-600 mb-6 max-w-md mx-auto">
            Complete your profile and set your travel preferences to receive AI-powered
            destination recommendations tailored just for you.
          </p>
          <Link
            to="/profile"
            className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Complete Profile
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow ${className}`}>
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Recommended For You
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Based on your preferences and travel history
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors disabled:opacity-50"
            aria-label="Refresh recommendations"
          >
            <svg
              className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Recommendations Grid */}
      <div className="p-6">
        {recommendations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {recommendations.map((rec) => (
              <RecommendationCard
                key={rec.id}
                recommendation={rec}
                onDismiss={handleDismiss}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">
              No more recommendations available. Try refreshing!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// Recommendation Card Sub-component
interface RecommendationCardProps {
  recommendation: Recommendation;
  onDismiss: (id: string) => void;
}

function RecommendationCard({ recommendation, onDismiss }: RecommendationCardProps) {
  const [imageError, setImageError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDismiss(recommendation.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      onDismiss(recommendation.id);
    }
  };

  const imageUrl = !imageError
    ? recommendation.imageUrl
    : 'https://via.placeholder.com/800x600?text=Destination';

  return (
    <Link
      to={`/search?destination=${encodeURIComponent(recommendation.destination)}`}
      className="group block bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-all duration-300"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Image Section */}
      <div className="relative h-48 overflow-hidden bg-gray-200">
        <img
          src={imageUrl}
          alt={recommendation.destination}
          onError={() => setImageError(true)}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            isHovered ? 'scale-110' : 'scale-100'
          }`}
        />

        {/* Match Score Badge */}
        <div className="absolute top-3 left-3 bg-white px-3 py-1.5 rounded-full shadow-md">
          <div className="flex items-center gap-1.5">
            <svg
              className="w-4 h-4 text-green-500"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm font-semibold text-gray-900">
              {recommendation.matchScore}% match
            </span>
          </div>
        </div>

        {/* Dismiss Button */}
        <button
          onClick={handleDismiss}
          onKeyDown={handleKeyDown}
          className="absolute top-3 right-3 bg-white p-2 rounded-full shadow-md hover:bg-gray-50 transition-colors opacity-0 group-hover:opacity-100"
          aria-label="Dismiss recommendation"
          type="button"
        >
          <svg
            className="w-4 h-4 text-gray-600"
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
      </div>

      {/* Content Section */}
      <div className="p-4">
        {/* Destination Header */}
        <div className="mb-2">
          <h3 className="text-lg font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
            {recommendation.destination}
          </h3>
          <p className="text-sm text-gray-600">{recommendation.country}</p>
        </div>

        {/* Description */}
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">
          {recommendation.description}
        </p>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-3">
          {recommendation.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <div>
            <p className="text-xs text-gray-500">From</p>
            <p className="text-lg font-bold text-gray-900">
              ₹{recommendation.priceFrom.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500 mb-1">{recommendation.reason}</p>
            <span className="inline-flex items-center text-sm font-semibold text-blue-600 group-hover:text-blue-700">
              Explore
              <svg
                className="ml-1 w-4 h-4 transition-transform group-hover:translate-x-1"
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
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
