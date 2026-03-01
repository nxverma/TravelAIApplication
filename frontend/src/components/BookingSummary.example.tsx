/**
 * BookingSummary Component Usage Example
 * 
 * This file demonstrates how to use the BookingSummary component
 * in a booking flow or trip details page.
 */

import { useNavigate } from 'react-router-dom';
import BookingSummary from './BookingSummary';
import { useBookingStore } from '../store/bookingStore';

// Example 1: Basic usage with all props
export function BasicBookingSummaryExample() {
  const navigate = useNavigate();

  const handleProceedToPayment = () => {
    navigate('/payment');
  };

  return (
    <BookingSummary
      destination="Paris, France"
      startDate="2024-06-01"
      endDate="2024-06-08"
      travelers={2}
      pricePerPerson={2499}
      amenities={[
        'Accommodation included',
        'Guided tours',
        'Airport transfers',
        'Breakfast daily',
        'Travel insurance',
      ]}
      onProceedToPayment={handleProceedToPayment}
    />
  );
}

// Example 2: Sticky sidebar on desktop (for booking flow)
export function StickyBookingSummaryExample() {
  const navigate = useNavigate();

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main content area */}
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-bold mb-6">Complete Your Booking</h1>
          {/* Booking form would go here */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <p>Traveler details form...</p>
          </div>
        </div>

        {/* Sticky sidebar */}
        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-6">
            <BookingSummary
              destination="Paris, France"
              startDate="2024-06-01"
              endDate="2024-06-08"
              travelers={2}
              pricePerPerson={2499}
              amenities={[
                'Accommodation included',
                'Guided tours',
                'Airport transfers',
                'Breakfast daily',
              ]}
              onProceedToPayment={() => navigate('/payment')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// Example 3: Using with Zustand booking store
export function BookingSummaryWithStoreExample() {
  const navigate = useNavigate();
  const { currentBooking, setLoading } = useBookingStore();

  const handleProceedToPayment = async () => {
    setLoading(true);
    try {
      // Process booking logic here
      navigate('/payment');
    } catch (error) {
      console.error('Error proceeding to payment:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!currentBooking) {
    return <div>No booking in progress</div>;
  }

  return (
    <BookingSummary
      destination={currentBooking.destination || ''}
      startDate={currentBooking.startDate || ''}
      endDate={currentBooking.endDate || ''}
      travelers={currentBooking.travelers || 1}
      pricePerPerson={currentBooking.totalCost ? currentBooking.totalCost / (currentBooking.travelers || 1) : 0}
      amenities={[
        'Accommodation included',
        'Guided tours',
        'Airport transfers',
        'Breakfast daily',
      ]}
      onProceedToPayment={handleProceedToPayment}
      isLoading={useBookingStore.getState().isLoading}
    />
  );
}

// Example 4: Without payment button (for display only)
export function DisplayOnlyBookingSummaryExample() {
  return (
    <BookingSummary
      destination="Tokyo, Japan"
      startDate="2024-09-15"
      endDate="2024-09-22"
      travelers={4}
      pricePerPerson={3299}
      amenities={[
        'Accommodation included',
        'Guided tours',
        'Airport transfers',
        'Breakfast daily',
        'JR Pass included',
      ]}
      // No onProceedToPayment prop - button won't render
    />
  );
}

// Example 5: Mobile-first responsive layout
export function ResponsiveBookingSummaryExample() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile: Full width */}
      {/* Desktop: Sidebar layout */}
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main content */}
          <div className="flex-1">
            <h1 className="text-2xl font-bold mb-4">Booking Details</h1>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p>Form content here...</p>
            </div>
          </div>

          {/* Summary - full width on mobile, sidebar on desktop */}
          <div className="w-full lg:w-96">
            <BookingSummary
              destination="Barcelona, Spain"
              startDate="2024-07-10"
              endDate="2024-07-17"
              travelers={2}
              pricePerPerson={1899}
              amenities={[
                'Accommodation included',
                'Guided tours',
                'Airport transfers',
                'Breakfast daily',
              ]}
              onProceedToPayment={() => navigate('/payment')}
              className="lg:sticky lg:top-6"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
