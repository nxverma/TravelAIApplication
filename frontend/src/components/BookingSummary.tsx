import { useMemo } from 'react';

export interface BookingSummaryProps {
  destination: string;
  startDate: string;
  endDate: string;
  travelers: number;
  pricePerPerson: number;
  amenities?: string[];
  onProceedToPayment?: () => void;
  isLoading?: boolean;
  className?: string;
}

export default function BookingSummary({
  destination,
  startDate,
  endDate,
  travelers,
  pricePerPerson,
  amenities = [],
  onProceedToPayment,
  isLoading = false,
  className = '',
}: BookingSummaryProps) {
  // Calculate duration in days
  const duration = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }, [startDate, endDate]);

  // Calculate total cost
  const totalCost = useMemo(() => {
    return pricePerPerson * travelers;
  }, [pricePerPerson, travelers]);

  // Format date for display
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      {/* Header */}
      <h2 className="text-xl font-bold text-gray-900 mb-4">Booking Summary</h2>

      {/* Destination */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{destination}</h3>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <svg
            className="w-4 h-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <span>
            {duration} {duration === 1 ? 'day' : 'days'} / {duration - 1}{' '}
            {duration - 1 === 1 ? 'night' : 'nights'}
          </span>
        </div>
      </div>

      {/* Dates */}
      <div className="mb-6 space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">Check-in</span>
          <span className="text-sm font-medium text-gray-900">{formatDate(startDate)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">Check-out</span>
          <span className="text-sm font-medium text-gray-900">{formatDate(endDate)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-sm text-gray-600">Travelers</span>
          <span className="text-sm font-medium text-gray-900">
            {travelers} {travelers === 1 ? 'person' : 'people'}
          </span>
        </div>
      </div>

      {/* Price Breakdown */}
      <div className="border-t border-gray-200 pt-4 mb-6">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">Price Details</h4>
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">
              ₹{pricePerPerson.toLocaleString('en-IN')} × {travelers}{' '}
              {travelers === 1 ? 'traveler' : 'travelers'}
            </span>
            <span className="text-sm font-medium text-gray-900">
              ₹{(pricePerPerson * travelers).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between items-center pt-3 border-t border-gray-200">
            <span className="text-base font-semibold text-gray-900">Total</span>
            <span className="text-xl font-bold text-blue-600">
              ${totalCost.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Amenities */}
      {amenities.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">What's Included</h4>
          <ul className="space-y-2">
            {amenities.map((amenity, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-gray-700">
                <svg
                  className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5"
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
                <span>{amenity}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* CTA Button */}
      {onProceedToPayment && (
        <button
          onClick={onProceedToPayment}
          disabled={isLoading}
          className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-gray-400 disabled:cursor-not-allowed"
          aria-label="Proceed to payment"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Processing...
            </span>
          ) : (
            'Proceed to Payment'
          )}
        </button>
      )}

      {/* Additional Info */}
      <p className="text-xs text-gray-500 text-center mt-4">
        Free cancellation up to 24 hours before departure
      </p>
    </div>
  );
}
