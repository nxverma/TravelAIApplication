import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBookingStore } from '../store/bookingStore';
import { useSearchStore } from '../store/searchStore';
import BookingSummary from '../components/BookingSummary';
import TravelerDetailsForm, { TravelerInfo } from '../components/TravelerDetailsForm';
import PaymentForm, { PaymentInfo } from '../components/PaymentForm';
import BookingConfirmation from '../components/BookingConfirmation';

export type BookingStep = 'trip-review' | 'traveler-details' | 'payment' | 'confirmation';

interface StepConfig {
  id: BookingStep;
  title: string;
  description: string;
}

const BOOKING_STEPS: StepConfig[] = [
  { id: 'trip-review', title: 'Review Trip', description: 'Verify your trip details' },
  { id: 'traveler-details', title: 'Traveler Info', description: 'Enter traveler information' },
  { id: 'payment', title: 'Payment', description: 'Complete your booking' },
  { id: 'confirmation', title: 'Confirmation', description: 'Booking confirmed' },
];

// Mock trip data - in production, this would come from an API
const mockTripData: Record<string, any> = {
  '1': {
    id: '1',
    destination: 'Paris, France',
    description: 'Experience the City of Light with its iconic landmarks, world-class museums, and exquisite cuisine.',
    price: 2499,
    duration: 7,
    startDate: '2024-06-15',
    endDate: '2024-06-22',
    amenities: [
      'Round-trip flights',
      '6 nights accommodation',
      'Daily breakfast',
      'Guided city tour',
      'Museum passes',
      'Airport transfers',
    ],
  },
};

export default function BookingPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const { currentBooking, setCurrentBooking, updateCurrentBooking } = useBookingStore();
  const { results } = useSearchStore();
  
  const [currentStep, setCurrentStep] = useState<BookingStep>('trip-review');
  const [travelers, setTravelers] = useState(2);
  const [isLoading, setIsLoading] = useState(false);
  const [travelersData, setTravelersData] = useState<TravelerInfo[]>([]);
  const [isTravelerFormValid, setIsTravelerFormValid] = useState(false);
  const [paymentData, setPaymentData] = useState<PaymentInfo | null>(null);
  const [isPaymentFormValid, setIsPaymentFormValid] = useState(false);
  const [tripData, setTripData] = useState<any>(null);

  // Initialize booking data
  useEffect(() => {
    // First try to find trip in search results
    const searchResult = results.find((r) => r.id === tripId);
    
    let trip = null;
    if (searchResult) {
      trip = {
        id: searchResult.id,
        destination: searchResult.destination,
        description: searchResult.description,
        price: searchResult.price,
        duration: searchResult.duration,
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 1 week from now
        endDate: new Date(Date.now() + (7 + searchResult.duration) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        amenities: [
          'Round-trip flights',
          `${searchResult.duration} nights accommodation`,
          'Daily breakfast',
          'Guided city tour',
          'Local experiences',
          'Airport transfers',
        ],
      };
    } else if (tripId && mockTripData[tripId]) {
      // Fallback to mock data
      trip = mockTripData[tripId];
    }
    
    if (trip) {
      setTripData(trip);
      setCurrentBooking({
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        travelers: travelers,
        totalCost: trip.price * travelers,
      });
    }
  }, [tripId, travelers, setCurrentBooking, results]);

  const getCurrentStepIndex = () => {
    return BOOKING_STEPS.findIndex(step => step.id === currentStep);
  };

  const handleNext = () => {
    const currentIndex = getCurrentStepIndex();
    
    // Validate current step before proceeding
    if (currentStep === 'traveler-details' && !isTravelerFormValid) {
      return;
    }
    
    if (currentStep === 'payment' && !isPaymentFormValid) {
      return;
    }
    
    if (currentIndex < BOOKING_STEPS.length - 1) {
      setCurrentStep(BOOKING_STEPS[currentIndex + 1].id);
    }
  };

  const handleBack = () => {
    const currentIndex = getCurrentStepIndex();
    if (currentIndex > 0) {
      setCurrentStep(BOOKING_STEPS[currentIndex - 1].id);
    } else {
      // Go back to trip details page
      navigate(`/trips/${tripId}`);
    }
  };

  const handleStepClick = (stepId: BookingStep) => {
    const targetIndex = BOOKING_STEPS.findIndex(step => step.id === stepId);
    const currentIndex = getCurrentStepIndex();
    
    // Only allow going back to previous steps, not forward
    if (targetIndex <= currentIndex && currentStep !== 'confirmation') {
      setCurrentStep(stepId);
    }
  };

  const handleTravelersChange = (newTravelers: number) => {
    setTravelers(newTravelers);
    if (tripId && mockTripData[tripId]) {
      const tripData = mockTripData[tripId];
      updateCurrentBooking({
        travelers: newTravelers,
        totalCost: tripData.price * newTravelers,
      });
    }
  };

  const handleTravelerDataChange = (data: TravelerInfo[]) => {
    setTravelersData(data);
    // Store traveler data in booking store
    updateCurrentBooking({
      travelersInfo: data,
    } as any);
  };

  const handleTravelerValidationChange = (isValid: boolean) => {
    setIsTravelerFormValid(isValid);
  };

  const handlePaymentDataChange = (data: PaymentInfo) => {
    setPaymentData(data);
    // Store payment data in booking store
    updateCurrentBooking({
      paymentInfo: data,
    } as any);
  };

  const handlePaymentValidationChange = (isValid: boolean) => {
    setIsPaymentFormValid(isValid);
  };

  const renderStepContent = () => {
    if (!tripData) {
      return (
        <div className="text-center py-12">
          <div className="mb-4">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Trip Not Found</h2>
            <p className="text-gray-600 mb-6">The trip you're trying to book doesn't exist.</p>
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

    switch (currentStep) {
      case 'trip-review':
        return (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Review Your Trip</h2>
            
            {/* Trip Details */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">{tripData.destination}</h3>
              <p className="text-gray-700 mb-4">{tripData.description}</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <div className="text-sm text-gray-600">Duration</div>
                    <div className="font-medium">{tripData.duration} days / {tripData.duration - 1} nights</div>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 text-gray-700">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <div className="text-sm text-gray-600">Price per person</div>
                    <div className="font-medium">₹{tripData.price.toLocaleString('en-IN')}</div>
                  </div>
                </div>
              </div>

              {/* Travelers Selector */}
              <div className="mb-6">
                <label htmlFor="travelers" className="block text-sm font-medium text-gray-700 mb-2">
                  Number of Travelers
                </label>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => handleTravelersChange(Math.max(1, travelers - 1))}
                    disabled={travelers <= 1}
                    className="w-10 h-10 rounded-full border-2 border-gray-300 flex items-center justify-center hover:border-blue-600 hover:text-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Decrease travelers"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                    </svg>
                  </button>
                  <span className="text-2xl font-semibold text-gray-900 w-12 text-center">
                    {travelers}
                  </span>
                  <button
                    onClick={() => handleTravelersChange(Math.min(10, travelers + 1))}
                    disabled={travelers >= 10}
                    className="w-10 h-10 rounded-full border-2 border-gray-300 flex items-center justify-center hover:border-blue-600 hover:text-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Increase travelers"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                  <span className="text-gray-600 ml-2">
                    {travelers === 1 ? 'traveler' : 'travelers'}
                  </span>
                </div>
              </div>
            </div>

            {/* What's Included */}
            <div className="border-t border-gray-200 pt-6">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">What's Included</h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tripData.amenities.map((amenity: string, index: number) => (
                  <li key={index} className="flex items-start gap-2 text-gray-700">
                    <svg
                      className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>{amenity}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );

      case 'traveler-details':
        return (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Traveler Information</h2>
            <p className="text-gray-600 mb-6">
              Please provide details for all travelers. The primary traveler must be 18 years or
              older.
            </p>
            <TravelerDetailsForm
              travelers={travelers}
              onValidationChange={handleTravelerValidationChange}
              onDataChange={handleTravelerDataChange}
              initialData={travelersData}
            />
          </div>
        );

      case 'payment':
        return (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Information</h2>
            <p className="text-gray-600 mb-6">
              Enter your payment details to complete the booking. All transactions are secure and
              encrypted.
            </p>
            <PaymentForm
              onValidationChange={handlePaymentValidationChange}
              onDataChange={handlePaymentDataChange}
              initialData={paymentData || undefined}
            />
          </div>
        );

      case 'confirmation':
        return (
          <BookingConfirmation
            tripData={tripData}
            travelers={travelers}
            travelersData={travelersData}
            paymentData={paymentData || undefined}
          />
        );

      default:
        return null;
    }
  };

  if (!tripData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Trip Not Found</h1>
          <p className="text-gray-600 mb-6">The trip you're trying to book doesn't exist.</p>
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

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(`/trips/${tripId}`)}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Trip Details</span>
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Complete Your Booking</h1>
        </div>

        {/* Progress Indicator */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex items-center justify-between">
            {BOOKING_STEPS.map((step, index) => {
              const currentIndex = getCurrentStepIndex();
              const isActive = step.id === currentStep;
              const isCompleted = index < currentIndex;
              const isClickable = index <= currentIndex && currentStep !== 'confirmation';

              return (
                <div key={step.id} className="flex items-center flex-1">
                  {/* Step Circle */}
                  <button
                    onClick={() => handleStepClick(step.id)}
                    disabled={!isClickable}
                    className={`flex flex-col items-center flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded ${
                      isClickable ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                    aria-label={`${step.title}: ${step.description}`}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                        isCompleted
                          ? 'bg-green-500 text-white'
                          : isActive
                          ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                          : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {isCompleted ? (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>
                    <div className="mt-2 text-center hidden md:block">
                      <div
                        className={`text-sm font-medium ${
                          isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-600'
                        }`}
                      >
                        {step.title}
                      </div>
                      <div className="text-xs text-gray-500">{step.description}</div>
                    </div>
                  </button>

                  {/* Connector Line */}
                  {index < BOOKING_STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-1 mx-2 transition-all ${
                        index < currentIndex ? 'bg-green-500' : 'bg-gray-200'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Mobile Step Title */}
          <div className="md:hidden mt-4 text-center">
            <div className="text-lg font-semibold text-gray-900">
              {BOOKING_STEPS[getCurrentStepIndex()].title}
            </div>
            <div className="text-sm text-gray-600">
              {BOOKING_STEPS[getCurrentStepIndex()].description}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Step Content */}
          <div className="lg:col-span-2">
            {renderStepContent()}

            {/* Navigation Buttons */}
            {currentStep !== 'confirmation' && (
              <div className="flex items-center justify-between mt-6">
                <button
                  onClick={handleBack}
                  className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:border-gray-400 hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  Back
                </button>
                <button
                  onClick={handleNext}
                  disabled={isLoading || (currentStep === 'traveler-details' && !isTravelerFormValid) || (currentStep === 'payment' && !isPaymentFormValid)}
                  className="px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {currentStep === 'payment' ? 'Complete Booking' : 'Continue'}
                </button>
              </div>
            )}
          </div>

          {/* Booking Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-8">
              <BookingSummary
                destination={tripData.destination}
                startDate={tripData.startDate}
                endDate={tripData.endDate}
                travelers={travelers}
                pricePerPerson={tripData.price}
                amenities={tripData.amenities}
                isLoading={isLoading}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
