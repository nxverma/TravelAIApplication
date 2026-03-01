import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import BookingConfirmation from './BookingConfirmation';
import { useBookingStore } from '../store/bookingStore';

// Mock the booking store
vi.mock('../store/bookingStore', () => ({
  useBookingStore: vi.fn(),
}));

// Mock window.print
const mockPrint = vi.fn();
Object.defineProperty(window, 'print', {
  writable: true,
  value: mockPrint,
});

// Mock window.alert
const mockAlert = vi.fn();
Object.defineProperty(window, 'alert', {
  writable: true,
  value: mockAlert,
});

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('BookingConfirmation', () => {
  const mockAddBooking = vi.fn();
  const mockClearCurrentBooking = vi.fn();

  const mockTripData = {
    id: '1',
    destination: 'Paris, France',
    startDate: '2024-06-15',
    endDate: '2024-06-22',
    duration: 7,
    price: 2499,
    amenities: ['Round-trip flights', '6 nights accommodation', 'Daily breakfast'],
  };

  const mockTravelersData = [
    {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '+1 (555) 123-4567',
      dateOfBirth: '1990-01-15',
    },
    {
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      phone: '+1 (555) 987-6543',
      dateOfBirth: '1992-03-20',
    },
  ];

  const mockPaymentData = {
    cardholderName: 'John Doe',
    cardNumber: '4111111111111111',
    expiryDate: '12/25',
    cvv: '123',
    billingAddress: '123 Main St',
    city: 'New York',
    zipCode: '10001',
    country: 'United States',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    (useBookingStore as any).mockReturnValue({
      addBooking: mockAddBooking,
      clearCurrentBooking: mockClearCurrentBooking,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  const renderComponent = (props = {}) => {
    const defaultProps = {
      tripData: mockTripData,
      travelers: 2,
      travelersData: mockTravelersData,
      paymentData: mockPaymentData,
    };

    return render(
      <BrowserRouter>
        <BookingConfirmation {...defaultProps} {...props} />
      </BrowserRouter>
    );
  };

  describe('Rendering', () => {
    it('should render success message', () => {
      renderComponent();
      expect(screen.getByText('Booking Confirmed!')).toBeInTheDocument();
      expect(
        screen.getByText(/Your trip to Paris, France is all set/i)
      ).toBeInTheDocument();
    });

    it('should display success checkmark icon', () => {
      renderComponent();
      const checkmark = screen.getByRole('heading', { name: /booking confirmed/i })
        .parentElement;
      expect(checkmark).toBeInTheDocument();
    });

    it('should generate and display confirmation number', () => {
      renderComponent();
      const confNumber = screen.getByLabelText(/confirmation number TRV-/i);
      expect(confNumber).toBeInTheDocument();
      expect(confNumber.textContent).toMatch(/TRV-\d{4}-[A-Z0-9]{6}/);
    });

    it('should display confirmation email notice', () => {
      renderComponent();
      expect(
        screen.getByText(/A confirmation email has been sent to/i)
      ).toBeInTheDocument();
      const emailElements = screen.getAllByText(/john.doe@example.com/i);
      expect(emailElements.length).toBeGreaterThan(0);
    });
  });

  describe('Trip Summary', () => {
    it('should display trip destination', () => {
      renderComponent();
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    it('should display trip duration', () => {
      renderComponent();
      expect(screen.getByText('7 days / 6 nights')).toBeInTheDocument();
    });

    it('should display check-in and check-out dates', () => {
      renderComponent();
      expect(screen.getByText(/June 15, 2024/i)).toBeInTheDocument();
      expect(screen.getByText(/June 22, 2024/i)).toBeInTheDocument();
    });

    it('should display number of travelers', () => {
      renderComponent();
      expect(screen.getByText('2 people')).toBeInTheDocument();
    });

    it('should display singular traveler text for 1 person', () => {
      renderComponent({ travelers: 1 });
      expect(screen.getByText('1 person')).toBeInTheDocument();
    });

    it('should display total amount paid', () => {
      renderComponent();
      expect(screen.getByText('$4,998')).toBeInTheDocument();
    });

    it('should calculate total cost correctly', () => {
      renderComponent({ travelers: 3 });
      expect(screen.getByText('$7,497')).toBeInTheDocument();
    });
  });

  describe('Traveler Information', () => {
    it('should display primary traveler name', () => {
      renderComponent();
      const nameElements = screen.getAllByText('John Doe');
      expect(nameElements.length).toBeGreaterThan(0);
    });

    it('should display primary traveler email', () => {
      renderComponent();
      expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
    });

    it('should display primary traveler phone', () => {
      renderComponent();
      expect(screen.getByText('+1 (555) 123-4567')).toBeInTheDocument();
    });

    it('should show additional travelers count when more than 1', () => {
      renderComponent();
      expect(screen.getByText('1 more')).toBeInTheDocument();
    });

    it('should not show additional travelers section for single traveler', () => {
      renderComponent({ travelers: 1, travelersData: [mockTravelersData[0]] });
      expect(screen.queryByText(/more/i)).not.toBeInTheDocument();
    });

    it('should handle missing traveler data gracefully', () => {
      renderComponent({ travelersData: [] });
      expect(screen.queryByText('Primary Traveler')).not.toBeInTheDocument();
    });
  });

  describe('Payment Confirmation', () => {
    it('should display payment success message', () => {
      renderComponent();
      expect(screen.getByText('Payment Successful')).toBeInTheDocument();
    });

    it('should display cardholder name', () => {
      renderComponent();
      const nameElements = screen.getAllByText('John Doe');
      expect(nameElements.length).toBeGreaterThan(0);
    });

    it('should display masked card number', () => {
      renderComponent();
      expect(screen.getByText('•••• 1111')).toBeInTheDocument();
    });

    it('should handle missing payment data gracefully', () => {
      renderComponent({ paymentData: undefined });
      expect(screen.queryByText('Payment Confirmation')).not.toBeInTheDocument();
    });
  });

  describe('What Happens Next Section', () => {
    it('should display all 4 steps', () => {
      renderComponent();
      expect(screen.getByText('Confirmation Email')).toBeInTheDocument();
      expect(screen.getByText('Pre-Trip Reminders')).toBeInTheDocument();
      expect(screen.getByText('Travel Documents')).toBeInTheDocument();
      expect(screen.getByText('24/7 Support')).toBeInTheDocument();
    });

    it('should display step numbers', () => {
      renderComponent();
      const stepNumbers = ['1', '2', '3', '4'];
      stepNumbers.forEach((num) => {
        expect(screen.getByText(num)).toBeInTheDocument();
      });
    });

    it('should display support contact information', () => {
      renderComponent();
      const emailElements = screen.getAllByText(/support@travelai.com/i);
      const phoneElements = screen.getAllByText(/1-800-TRAVEL-AI/i);
      expect(emailElements.length).toBeGreaterThan(0);
      expect(phoneElements.length).toBeGreaterThan(0);
    });
  });

  describe('Action Buttons', () => {
    it('should render all action buttons', () => {
      renderComponent();
      expect(
        screen.getByRole('button', { name: /view full booking details/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /download confirmation as pdf/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /print confirmation/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /return to dashboard/i })
      ).toBeInTheDocument();
    });

    it('should navigate to dashboard when View Booking Details is clicked', () => {
      renderComponent();

      const viewButton = screen.getByRole('button', {
        name: /view full booking details/i,
      });
      viewButton.click();

      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    it('should trigger download when Download PDF is clicked', () => {
      renderComponent();

      const downloadButton = screen.getByRole('button', {
        name: /download confirmation as pdf/i,
      });
      downloadButton.click();

      expect(mockAlert).toHaveBeenCalledWith(
        'PDF download would be triggered here. This is a mock implementation.'
      );
    });

    it('should trigger print when Print Confirmation is clicked', () => {
      renderComponent();

      const printButton = screen.getByRole('button', { name: /print confirmation/i });
      printButton.click();

      expect(mockPrint).toHaveBeenCalled();
    });

    it('should clear booking and navigate when Return to Dashboard is clicked', () => {
      renderComponent();

      const returnButton = screen.getByRole('button', { name: /return to dashboard/i });
      returnButton.click();

      expect(mockClearCurrentBooking).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  describe('Support Information', () => {
    it('should display support email link', () => {
      renderComponent();
      const emailLink = screen.getByRole('link', { name: /support@travelai.com/i });
      expect(emailLink).toBeInTheDocument();
      expect(emailLink).toHaveAttribute('href', 'mailto:support@travelai.com');
    });

    it('should display support phone link', () => {
      renderComponent();
      const phoneLink = screen.getByRole('link', { name: /1-800-TRAVEL-AI/i });
      expect(phoneLink).toBeInTheDocument();
      expect(phoneLink).toHaveAttribute('href', 'tel:1-800-872-8352');
    });
  });

  describe('Booking Store Integration', () => {
    it('should add booking to store on mount', () => {
      renderComponent();

      expect(mockAddBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          bookingId: expect.stringMatching(/TRV-\d{4}-[A-Z0-9]{6}/),
          userId: 'mock-user-id',
          type: 'package',
          status: 'confirmed',
          details: {
            destination: 'Paris, France',
            startDate: '2024-06-15',
            endDate: '2024-06-22',
            travelers: 2,
            totalCost: 4998,
          },
          providerInfo: {
            provider: 'TravelAI',
            confirmationCode: expect.stringMatching(/TRV-\d{4}-[A-Z0-9]{6}/),
          },
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        })
      );
    });

    it('should generate unique confirmation numbers', () => {
      const { unmount } = renderComponent();
      expect(mockAddBooking).toHaveBeenCalled();
      const firstCall = mockAddBooking.mock.calls[0][0];

      unmount();
      mockAddBooking.mockClear();

      renderComponent();
      expect(mockAddBooking).toHaveBeenCalled();
      const secondCall = mockAddBooking.mock.calls[0][0];

      // Confirmation numbers should be different (very high probability)
      expect(firstCall.bookingId).not.toBe(secondCall.bookingId);
    });
  });

  describe('Confetti Animation', () => {
    it('should show confetti on initial render', () => {
      const { container } = renderComponent();
      const confetti = container.querySelector('.confetti-animation');
      expect(confetti).toBeInTheDocument();
    });

    it('should hide confetti after 3 seconds', () => {
      const { container, rerender } = renderComponent();

      // Initially visible
      expect(container.querySelector('.confetti-animation')).toBeInTheDocument();

      // Fast-forward time and trigger re-render
      vi.runAllTimers();

      // Re-render to reflect state change
      rerender(
        <BrowserRouter>
          <BookingConfirmation
            tripData={mockTripData}
            travelers={2}
            travelersData={mockTravelersData}
            paymentData={mockPaymentData}
          />
        </BrowserRouter>
      );

      // Should be hidden after timer completes
      expect(container.querySelector('.confetti-animation')).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for confirmation number', () => {
      renderComponent();
      const confNumber = screen.getByLabelText(/confirmation number TRV-/i);
      expect(confNumber).toBeInTheDocument();
    });

    it('should have proper ARIA labels for action buttons', () => {
      renderComponent();
      expect(
        screen.getByRole('button', { name: /view full booking details/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /download confirmation as pdf/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /print confirmation/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /return to dashboard/i })
      ).toBeInTheDocument();
    });

    it('should have accessible links with proper href attributes', () => {
      renderComponent();
      const emailLink = screen.getByRole('link', { name: /support@travelai.com/i });
      const phoneLink = screen.getByRole('link', { name: /1-800-TRAVEL-AI/i });

      expect(emailLink).toHaveAttribute('href', 'mailto:support@travelai.com');
      expect(phoneLink).toHaveAttribute('href', 'tel:1-800-872-8352');
    });

    it('should hide decorative elements from screen readers', () => {
      const { container } = renderComponent();
      const decorativeIcons = container.querySelectorAll('[aria-hidden="true"]');
      expect(decorativeIcons.length).toBeGreaterThan(0);
    });
  });

  describe('Responsive Design', () => {
    it('should render grid layout for action buttons', () => {
      const { container } = renderComponent();
      const buttonGrid = container.querySelector('.grid.grid-cols-1.md\\:grid-cols-2');
      expect(buttonGrid).toBeInTheDocument();
    });

    it('should render responsive grid for trip details', () => {
      const { container } = renderComponent();
      const detailsGrid = container.querySelector('.grid.grid-cols-1.md\\:grid-cols-2');
      expect(detailsGrid).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty amenities array', () => {
      const tripDataWithoutAmenities = { ...mockTripData, amenities: [] };
      renderComponent({ tripData: tripDataWithoutAmenities });
      expect(screen.getByText('Booking Confirmed!')).toBeInTheDocument();
    });

    it('should handle missing optional props', () => {
      renderComponent({
        travelersData: undefined,
        paymentData: undefined,
      });
      expect(screen.getByText('Booking Confirmed!')).toBeInTheDocument();
      expect(screen.queryByText('Primary Traveler')).not.toBeInTheDocument();
      expect(screen.queryByText('Payment Confirmation')).not.toBeInTheDocument();
    });

    it('should format dates correctly for different locales', () => {
      renderComponent();
      // Check that dates are formatted in a readable way
      const dateElements = screen.getAllByText(/June \d+, 2024/i);
      expect(dateElements.length).toBeGreaterThan(0);
    });

    it('should handle large traveler counts', () => {
      renderComponent({ travelers: 10 });
      expect(screen.getByText('10 people')).toBeInTheDocument();
      expect(screen.getByText('9 more')).toBeInTheDocument();
    });

    it('should format large prices correctly', () => {
      const expensiveTrip = { ...mockTripData, price: 15000 };
      renderComponent({ tripData: expensiveTrip, travelers: 4 });
      expect(screen.getByText('$60,000')).toBeInTheDocument();
    });
  });
});
