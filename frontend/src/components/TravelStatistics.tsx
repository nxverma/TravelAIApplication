import { useMemo } from 'react';
import type { Booking } from '../types';

interface TravelStatisticsProps {
  bookings: Booking[];
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtitle?: string;
  colorClass?: string;
}

function StatCard({ icon, label, value, subtitle, colorClass = 'text-blue-600' }: StatCardProps) {
  return (
    <div className="bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className={`inline-flex items-center justify-center w-12 h-12 rounded-lg bg-opacity-10 mb-4 ${colorClass} bg-current`}>
            {icon}
          </div>
          <p className="text-sm font-medium text-gray-600 mb-1">{label}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

export default function TravelStatistics({ bookings }: TravelStatisticsProps) {
  const stats = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    
    // Filter confirmed bookings only
    const confirmedBookings = bookings.filter(b => b.status === 'confirmed');
    
    // Total trips
    const totalTrips = confirmedBookings.length;
    
    // Unique destinations (countries/cities)
    const destinations = confirmedBookings.map(b => b.details.destination);
    const uniqueDestinations = new Set(destinations);
    const destinationsCount = uniqueDestinations.size;
    
    // Total travelers
    const totalTravelers = confirmedBookings.reduce((sum, b) => sum + b.details.travelers, 0);
    
    // Total amount spent
    const totalSpent = confirmedBookings.reduce((sum, b) => sum + b.details.totalCost, 0);
    
    // Favorite destination (most visited)
    const destinationCounts = destinations.reduce((acc, dest) => {
      acc[dest] = (acc[dest] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const favoriteDestination = Object.entries(destinationCounts)
      .sort(([, a], [, b]) => b - a)[0]?.[0] || 'None';
    
    const favoriteCount = destinationCounts[favoriteDestination] || 0;
    
    // Average trip duration (in days)
    const totalDuration = confirmedBookings.reduce((sum, b) => {
      const start = new Date(b.details.startDate);
      const end = new Date(b.details.endDate);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return sum + days;
    }, 0);
    
    const avgDuration = totalTrips > 0 ? Math.round(totalDuration / totalTrips) : 0;
    
    // Upcoming trips
    const upcomingTrips = confirmedBookings.filter(
      b => new Date(b.details.startDate) > now
    ).length;
    
    // This year's trips
    const thisYearTrips = confirmedBookings.filter(b => {
      const startDate = new Date(b.details.startDate);
      return startDate.getFullYear() === currentYear;
    }).length;
    
    return {
      totalTrips,
      destinationsCount,
      totalTravelers,
      totalSpent,
      favoriteDestination,
      favoriteCount,
      avgDuration,
      upcomingTrips,
      thisYearTrips,
    };
  }, [bookings]);
  
  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };
  
  // Empty state
  if (stats.totalTrips === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-8">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Travel Statistics Yet</h3>
          <p className="text-gray-600 mb-6">
            Start your travel journey to see your statistics and insights here!
          </p>
          <p className="text-sm text-gray-500">
            Your travel metrics will appear once you book your first trip.
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Travel Statistics</h2>
          <p className="text-sm text-gray-600 mt-1">Your travel journey at a glance</p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Trips */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          label="Total Trips"
          value={stats.totalTrips}
          subtitle={`${stats.thisYearTrips} this year`}
          colorClass="text-blue-600"
        />
        
        {/* Destinations Visited */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
            </svg>
          }
          label="Destinations"
          value={stats.destinationsCount}
          subtitle={stats.destinationsCount === 1 ? 'place visited' : 'places visited'}
          colorClass="text-green-600"
        />
        
        {/* Total Travelers */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
            </svg>
          }
          label="Total Travelers"
          value={stats.totalTravelers}
          subtitle={`Avg ${(stats.totalTravelers / stats.totalTrips).toFixed(1)} per trip`}
          colorClass="text-purple-600"
        />
        
        {/* Total Spent */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
            </svg>
          }
          label="Total Spent"
          value={formatCurrency(stats.totalSpent)}
          subtitle={`Avg ${formatCurrency(stats.totalSpent / stats.totalTrips)} per trip`}
          colorClass="text-orange-600"
        />
        
        {/* Favorite Destination */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          }
          label="Favorite Destination"
          value={stats.favoriteDestination}
          subtitle={stats.favoriteCount > 1 ? `Visited ${stats.favoriteCount} times` : ''}
          colorClass="text-yellow-600"
        />
        
        {/* Average Duration */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
          }
          label="Avg Trip Duration"
          value={`${stats.avgDuration} days`}
          colorClass="text-indigo-600"
        />
        
        {/* Upcoming Trips */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
            </svg>
          }
          label="Upcoming Trips"
          value={stats.upcomingTrips}
          subtitle={stats.upcomingTrips === 0 ? 'Plan your next adventure!' : 'Ready to explore'}
          colorClass="text-teal-600"
        />
        
        {/* This Year's Trips */}
        <StatCard
          icon={
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 6a.75.75 0 00-1.5 0v6c0 .414.336.75.75.75h4.5a.75.75 0 000-1.5h-3.75V6z" clipRule="evenodd" />
            </svg>
          }
          label="This Year"
          value={stats.thisYearTrips}
          subtitle={`${stats.totalTrips - stats.thisYearTrips} previous years`}
          colorClass="text-pink-600"
        />
      </div>
    </div>
  );
}
