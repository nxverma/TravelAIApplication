export interface ItineraryDay {
  day: number;
  title: string;
  activities: string[];
}

export interface ItineraryDisplayProps {
  itinerary: ItineraryDay[];
  className?: string;
}

export default function ItineraryDisplay({ itinerary, className = '' }: ItineraryDisplayProps) {
  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Day-by-Day Itinerary</h2>
      
      <div className="space-y-6">
        {itinerary.map((day) => (
          <div key={day.day} className="border-l-4 border-blue-600 pl-6 pb-6 last:pb-0">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                {day.day}
              </div>
              <h3 className="text-xl font-semibold text-gray-900">
                {day.title}
              </h3>
            </div>
            
            <ul className="space-y-2 ml-13">
              {day.activities.map((activity, index) => (
                <li key={index} className="flex items-start gap-2 text-gray-700">
                  <svg
                    className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5"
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
                  <span>{activity}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
