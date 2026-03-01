import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBookingStore } from '../store/bookingStore';
import type { Booking } from '../types';

export interface BookingConfirmationProps {
  tripData: {
    id: string;
    destination: string;
    startDate: string;
    endDate: string;
    duration: number;
    price: number;
    amenities: string[];
  };
  travelers: number;
  travelersData?: Array<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
  }>;
  paymentData?: {
    cardholderName: string;
    cardNumber: string;
    billingAddress: string;
    city: string;
    zipCode: string;
    country: string;
  };
}

export default function BookingConfirmation({
  tripData,
  travelers,
  travelersData = [],
  paymentData,
}: BookingConfirmationProps) {
  const navigate = useNavigate();
  const { addBooking, clearCurrentBooking } = useBookingStore();
  const [confirmationNumber, setConfirmationNumber] = useState<string>('');
  const [showConfetti, setShowConfetti] = useState(true);

  // Generate confirmation number on mount
  useEffect(() => {
    const generateConfirmationNumber = () => {
      const year = new Date().getFullYear();
      const random = Math.random().toString(36).substring(2, 8).toUpperCase();
      return `TRV-${year}-${random}`;
    };

    const confNumber = generateConfirmationNumber();
    setConfirmationNumber(confNumber);

    // Create booking record
    const booking: Booking = {
      bookingId: confNumber,
      userId: 'mock-user-id', // In production, get from auth store
      type: 'package',
      status: 'confirmed',
      details: {
        destination: tripData.destination,
        startDate: tripData.startDate,
        endDate: tripData.endDate,
        travelers: travelers,
        totalCost: tripData.price * travelers,
      },
      providerInfo: {
        provider: 'TravelAI',
        confirmationCode: confNumber,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add to bookings store
    addBooking(booking);

    // Hide confetti after animation
    const timer = setTimeout(() => setShowConfetti(false), 3000);
    return () => clearTimeout(timer);
  }, [tripData, travelers, addBooking]);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleViewBookingDetails = () => {
    navigate('/dashboard');
  };

  const handleDownloadConfirmation = () => {
    // Mock PDF download - in production, generate actual PDF
    alert('PDF download would be triggered here. This is a mock implementation.');
  };

  const handleReturnToDashboard = () => {
    clearCurrentBooking();
    navigate('/dashboard');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="relative">
      {/* Confetti Effect */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
          <div className="confetti-animation">
            {[...Array(50)].map((_, i) => (
              <div
                key={i}
                className="confetti-piece"
                style={{
                  left: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 3}s`,
                  backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'][
                    Math.floor(Math.random() * 5)
                  ],
                }}
              />
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md p-6 print:shadow-none">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-4">
            <svg
              className="w-12 h-12 text-green-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Booking Confirmed!</h1>
          <p className="text-lg text-gray-600">
            Your trip to {tripData.destination} is all set
          </p>
        </div>

        {/* Confirmation Number */}
        <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6 mb-8 text-center">
          <p className="text-sm text-gray-600 mb-2">Confirmation Number</p>
          <p className="text-3xl font-bold text-blue-600 tracking-wider" aria-label={`Confirmation number ${confirmationNumber}`}>
            {confirmationNumber}
          </p>
          <p className="text-sm text-gray-600 mt-3">
            A confirmation email has been sent to{' '}
            {travelersData[0]?.email || 'your email address'}
          </p>
        </div>

        {/* Trip Summary */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Trip Summary</h2>
          <div className="bg-gray-50 rounded-lg p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm text-gray-600">Destination</p>
                <p className="text-lg font-semibold text-gray-900">{tripData.destination}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">Duration</p>
                <p className="text-lg font-semibold text-gray-900">
                  {tripData.duration} days / {tripData.duration - 1} nights
                </p>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Check-in</p>
                  <p className="font-medium text-gray-900">{formatDate(tripData.startDate)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Check-out</p>
                  <p className="font-medium text-gray-900">{formatDate(tripData.endDate)}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <p className="text-sm text-gray-600 mb-1">Travelers</p>
              <p className="font-medium text-gray-900">
                {travelers} {travelers === 1 ? 'person' : 'people'}
              </p>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <div className="flex justify-between items-center">
                <p className="text-lg font-semibold text-gray-900">Total Amount Paid</p>
                <p className="text-2xl font-bold text-green-600">
                  ₹{(tripData.price * travelers).toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Primary Traveler Information */}
        {travelersData.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Primary Traveler</h2>
            <div className="bg-gray-50 rounded-lg p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Name</p>
                  <p className="font-medium text-gray-900">
                    {travelersData[0].firstName} {travelersData[0].lastName}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Email</p>
                  <p className="font-medium text-gray-900">{travelersData[0].email}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Phone</p>
                  <p className="font-medium text-gray-900">{travelersData[0].phone}</p>
                </div>
                {travelers > 1 && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Additional Travelers</p>
                    <p className="font-medium text-gray-900">{travelers - 1} more</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Payment Confirmation */}
        {paymentData && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Payment Confirmation</h2>
            <div className="bg-gray-50 rounded-lg p-6">
              <div className="flex items-center gap-3 mb-4">
                <svg
                  className="w-6 h-6 text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="font-medium text-gray-900">Payment Successful</p>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Cardholder</span>
                  <span className="font-medium text-gray-900">{paymentData.cardholderName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Card</span>
                  <span className="font-medium text-gray-900">
                    •••• {paymentData.cardNumber.slice(-4)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* What's Next Section */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">What Happens Next?</h2>
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">1</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Confirmation Email</p>
                <p className="text-sm text-gray-600">
                  You'll receive a detailed confirmation email within the next few minutes with
                  your booking details and itinerary.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">2</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Pre-Trip Reminders</p>
                <p className="text-sm text-gray-600">
                  We'll send you reminders 7 days and 1 day before your trip with important
                  information and travel tips.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">3</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">Travel Documents</p>
                <p className="text-sm text-gray-600">
                  Your travel documents and vouchers will be available in your dashboard 48 hours
                  before departure.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">4</span>
              </div>
              <div>
                <p className="font-medium text-gray-900">24/7 Support</p>
                <p className="text-sm text-gray-600">
                  Our support team is available anytime if you have questions or need assistance.
                  Contact us at support@travelai.com or call 1-800-TRAVEL-AI.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 print:hidden">
          <button
            onClick={handleViewBookingDetails}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            aria-label="View full booking details"
          >
            View Booking Details
          </button>
          <button
            onClick={handleDownloadConfirmation}
            className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:border-gray-400 hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Download confirmation as PDF"
          >
            Download PDF
          </button>
          <button
            onClick={handlePrint}
            className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:border-gray-400 hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Print confirmation"
          >
            Print Confirmation
          </button>
          <button
            onClick={handleReturnToDashboard}
            className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:border-gray-400 hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Return to dashboard"
          >
            Return to Dashboard
          </button>
        </div>

        {/* Support Information */}
        <div className="border-t border-gray-200 pt-6 text-center">
          <p className="text-sm text-gray-600 mb-2">Need help with your booking?</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-sm">
            <a
              href="mailto:support@travelai.com"
              className="text-blue-600 hover:text-blue-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
            >
              support@travelai.com
            </a>
            <span className="hidden sm:inline text-gray-400">|</span>
            <a
              href="tel:1-800-872-8352"
              className="text-blue-600 hover:text-blue-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
            >
              1-800-TRAVEL-AI
            </a>
          </div>
        </div>
      </div>

      {/* Confetti CSS */}
      <style>{`
        @keyframes confetti-fall {
          0% {
            transform: translateY(-100vh) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }

        .confetti-piece {
          position: absolute;
          width: 10px;
          height: 10px;
          animation: confetti-fall 3s linear forwards;
        }

        @media print {
          .print\\:hidden {
            display: none !important;
          }
          .print\\:shadow-none {
            box-shadow: none !important;
          }
        }
      `}</style>
    </div>
  );
}
