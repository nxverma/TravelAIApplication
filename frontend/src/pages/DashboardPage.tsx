import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import { useSavedTripsStore } from '../store/savedTripsStore';
import { SectionErrorBoundary } from '../components/SectionErrorBoundary';
import UpcomingTripCard from '../components/UpcomingTripCard';
import TravelStatistics from '../components/TravelStatistics';
import PersonalizedRecommendations from '../components/PersonalizedRecommendations';
import SavedTrips from '../components/SavedTrips';
import NotificationPreferences from '../components/NotificationPreferences';

type DashboardTab = 'overview' | 'trips' | 'saved' | 'settings';

export default function DashboardPage() {
  const { user, isLoading: authLoading } = useAuthStore();
  const { bookings, isLoading: bookingsLoading } = useBookingStore();
  const { savedTrips } = useSavedTripsStore();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  const isLoading = authLoading || bookingsLoading;

  // Filter bookings
  const upcomingBookings = bookings.filter(
    (booking) =>
      booking.status === 'confirmed' &&
      new Date(booking.details.startDate) > new Date()
  );

  const pastBookings = bookings.filter(
    (booking) =>
      booking.status === 'confirmed' &&
      new Date(booking.details.endDate) < new Date()
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div
            className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"
            role="status"
            aria-label="Loading dashboard"
          >
            <span className="sr-only">Loading...</span>
          </div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  // Empty state for new users
  const isNewUser = bookings.length === 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Welcome back, {user?.name || 'Traveler'}!
          </h1>
          <p className="text-gray-600">
            {isNewUser
              ? 'Start planning your next adventure'
              : 'Here\'s an overview of your travel activity'}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="mb-8 flex flex-wrap gap-4">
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
            Search Trips
          </Link>
          <Link
            to="/dashboard?tab=trips"
            className="inline-flex items-center px-6 py-3 bg-white text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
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
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            View All Bookings
          </Link>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8" aria-label="Dashboard tabs">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'overview'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              aria-current={activeTab === 'overview' ? 'page' : undefined}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('trips')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'trips'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              aria-current={activeTab === 'trips' ? 'page' : undefined}
            >
              My Trips
            </button>
            <button
              onClick={() => setActiveTab('saved')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'saved'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              aria-current={activeTab === 'saved' ? 'page' : undefined}
            >
              Saved
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'settings'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
            >
              Settings
            </button>
          </nav>
        </div>

        {/* Main Content Area */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Upcoming Trips Section - Enhanced */}
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-semibold text-gray-900">Upcoming Trips</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Your next adventures await
                  </p>
                </div>
                <span className="bg-blue-100 text-blue-800 text-sm font-semibold px-3 py-1.5 rounded-full">
                  {upcomingBookings.length} {upcomingBookings.length === 1 ? 'trip' : 'trips'}
                </span>
              </div>
              
              {upcomingBookings.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {upcomingBookings
                      .sort((a, b) => new Date(a.details.startDate).getTime() - new Date(b.details.startDate).getTime())
                      .slice(0, 5)
                      .map((booking) => (
                        <UpcomingTripCard key={booking.bookingId} booking={booking} />
                      ))}
                  </div>
                  
                  {upcomingBookings.length > 5 && (
                    <div className="mt-6 text-center">
                      <button
                        onClick={() => setActiveTab('trips')}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                      >
                        View all {upcomingBookings.length} trips
                        <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-12">
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No upcoming trips</h3>
                  <p className="text-gray-500 mb-6">Start planning your next adventure today!</p>
                  <Link
                    to="/search"
                    className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    Search for Trips
                  </Link>
                </div>
              )}
            </div>

            {/* Statistics and Other Sections */}
            <div className="space-y-6">
              {/* Travel Statistics Section */}
              <SectionErrorBoundary sectionName="Travel Statistics">
                <TravelStatistics bookings={bookings} />
              </SectionErrorBoundary>

              {/* Personalized Recommendations Section */}
              <SectionErrorBoundary sectionName="Recommendations">
                <PersonalizedRecommendations maxRecommendations={4} />
              </SectionErrorBoundary>

              {/* Saved Trips Section */}
              <SectionErrorBoundary sectionName="Saved Trips">
                <SavedTrips maxDisplay={3} showViewAll={true} />
              </SectionErrorBoundary>

              {/* Recent Activity Section - Placeholder for task 12.6 */}
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Activity</h2>
                {pastBookings.length > 0 ? (
                  <div className="space-y-3">
                    {pastBookings.slice(0, 5).map((booking) => (
                      <div
                        key={booking.bookingId}
                        className="flex items-center justify-between p-3 border border-gray-200 rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-gray-900">{booking.details.destination}</p>
                          <p className="text-sm text-gray-600">
                            {new Date(booking.details.startDate).toLocaleDateString()} -{' '}
                            {new Date(booking.details.endDate).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-sm text-gray-500">{booking.type}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">No past trips yet</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'trips' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-6">My Trips</h2>
            {bookings.length > 0 ? (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <div
                    key={booking.bookingId}
                    className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900">{booking.details.destination}</h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {new Date(booking.details.startDate).toLocaleDateString()} -{' '}
                          {new Date(booking.details.endDate).toLocaleDateString()}
                        </p>
                        <p className="text-sm text-gray-600">
                          {booking.details.travelers} traveler(s) • ${booking.details.totalCost}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          booking.status === 'confirmed'
                            ? 'bg-green-100 text-green-800'
                            : booking.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">You haven't booked any trips yet</p>
                <Link
                  to="/search"
                  className="inline-flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Start Searching
                </Link>
              </div>
            )}
          </div>
        )}

        {activeTab === 'saved' && (
          <SavedTrips maxDisplay={20} showViewAll={false} />
        )}

        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* Profile Information Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">Settings</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Profile Information</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Manage your account details and preferences
                  </p>
                  <Link
                    to="/profile"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  >
                    Edit Profile
                  </Link>
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Travel Preferences</h3>
                  <p className="text-sm text-gray-600">
                    Budget: {user?.preferences?.budget || 'Not set'}
                  </p>
                  <p className="text-sm text-gray-600">
                    Travel Style: {user?.preferences?.travelStyle || 'Not set'}
                  </p>
                  <p className="text-sm text-gray-600">
                    Interests: {user?.preferences?.interests?.join(', ') || 'Not set'}
                  </p>
                </div>
              </div>
            </div>

            {/* Notification Preferences Section */}
            <NotificationPreferences />
          </div>
        )}
      </div>
    </div>
  );
}
