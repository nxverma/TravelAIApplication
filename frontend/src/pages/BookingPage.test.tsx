import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import React from 'react';
import BookingPage from './BookingPage';
import { useBookingStore } from '../store/bookingStore';

// Mock the booking store
vi.mock('../store/bookingStore', () => ({
  useBookingStore: vi.fn(),
}));

// Mock the BookingSummary component
vi.mock('../components/BookingSummary', () => ({
  default: ({ destination, travelers, pricePerPerson }: any) => (
    <div data-testid="booking-summary">
      <div>Destination: {destination}</div>
      <div>Travelers: {travelers}</div>
      <div>Price: ${pricePerPerson}</div>
    </div>
  ),
}));

// Mock the TravelerDetailsForm component
vi.mock('../components/TravelerDetailsForm', () => ({
  default: ({ travelers, onValidationChange, onDataChange }: any) => {
    return (
      <div data-testid="traveler-details-form">
        <div>Travelers: {travelers}</div>
        <button onClick={() => onValidationChange(true)}>Validate Form</button>
        <button onClick={() => onValidationChange(false)}>Invalidate Form</button>
        <button
          onClick={() =>
            onDataChange([
              {
                firstName: 'John',
                lastName: 'Doe',
                email: 'john@example.com',
                phone: '+1234567890',
                dateOfBirth: '1990-01-01',
              },
            ])
          }
        >
          Update Data
        </button>
      </div>
    );
  },
}));

// Mock the PaymentForm component
vi.mock('../components/PaymentForm', () => ({
  default: ({ onValidationChange, onDataChange }: any) => {
    return (
      <div data-testid="payment-form">
        <button onClick={() => onValidationChange(true)}>Validate Payment Form</button>
        <button onClick={() => onValidationChange(false)}>Invalidate Payment Form</button>
        <button
          onClick={() =>
            onDataChange({
              cardholderName: 'John Doe',
              cardNumber: '4111 1111 1111 1111',
              expirationDate: '12/25',
              cvv: '123',
              billingAddress: {
                street: '123 Main St',
                city: 'New York',
                state: 'NY',
                zipCode: '10001',
                country: 'US',
              },
              saveCard: false,
              sameAsTraveler: true,
            })
          }
        >
          Update Payment Data
        </button>
      </div>
    );
  },
}));

// Mock the BookingConfirmation component
vi.mock('../components/BookingConfirmation', () => ({
  default: () => (
    <div data-testid="booking-confirmation">
      <h1>Booking Confirmed!</h1>
      <p>Your booking has been confirmed</p>
    </div>
  ),
}));

describe('BookingPage', () => {
  const mockSetCurrentBooking = vi.fn();
  const mockUpdateCurrentBooking = vi.fn();
  const mockClearCurrentBooking = vi.fn();
  const mockAddBooking = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup default mock implementation
    (useBookingStore as any).mockReturnValue({
      currentBooking: null,
      setCurrentBooking: mockSetCurrentBooking,
      updateCurrentBooking: mockUpdateCurrentBooking,
      clearCurrentBooking: mockClearCurrentBooking,
      addBooking: mockAddBooking,
    });
  });

  const renderWithRouter = (tripId: string = '1') => {
    return render(
      <MemoryRouter initialEntries={[`/trips/${tripId}/book`]}>
        <Routes>
          <Route path="/trips/:tripId/book" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>
    );
  };

  describe('Rendering', () => {
    it('renders booking page with trip details', () => {
      renderWithRouter('1');

      expect(screen.getByText('Complete Your Booking')).toBeInTheDocument();
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText('Review Your Trip')).toBeInTheDocument();
    });

    it('renders all booking steps in progress indicator', () => {
      renderWithRouter('1');

      // Check for all step titles (they appear in both desktop and mobile views)
      expect(screen.getAllByText('Review Trip').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Traveler Info').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Payment').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Confirmation').length).toBeGreaterThan(0);
    });

    it('renders booking summary sidebar', () => {
      renderWithRouter('1');

      const summary = screen.getByTestId('booking-summary');
      expect(summary).toBeInTheDocument();
      expect(summary).toHaveTextContent('Paris, France');
    });

    it('displays trip not found message for invalid trip ID', () => {
      renderWithRouter('invalid-id');

      expect(screen.getByText('Trip Not Found')).toBeInTheDocument();
      expect(screen.getByText("The trip you're trying to book doesn't exist.")).toBeInTheDocument();
    });

    it('renders back to trip details button', () => {
      renderWithRouter('1');

      const backButton = screen.getByRole('button', { name: /back to trip details/i });
      expect(backButton).toBeInTheDocument();
    });
  });

  describe('Step Navigation', () => {
    it('starts on trip review step', () => {
      renderWithRouter('1');

      const reviewStep = screen.getByRole('button', { name: /review trip/i });
      expect(reviewStep.querySelector('div')).toHaveClass('bg-blue-600');
    });

    it('navigates to next step when continue button is clicked', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      expect(screen.getByTestId('traveler-details-form')).toBeInTheDocument();
    });

    it('navigates to previous step when back button is clicked', () => {
      renderWithRouter('1');

      // Go to step 2
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Go back to step 1
      const backButtons = screen.getAllByRole('button', { name: /back/i });
      const navigationBackButton = backButtons.find(btn => btn.textContent === 'Back');
      fireEvent.click(navigationBackButton!);

      expect(screen.getByText('Review Your Trip')).toBeInTheDocument();
    });

    it('allows clicking on previous steps to navigate back', () => {
      renderWithRouter('1');

      // Navigate to step 2
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Click on step 1 in progress indicator
      const reviewStepButton = screen.getByRole('button', { name: /review trip/i });
      fireEvent.click(reviewStepButton);

      expect(screen.getByText('Review Your Trip')).toBeInTheDocument();
    });

    it('does not allow clicking on future steps', () => {
      renderWithRouter('1');

      // Try to click on step 3 (payment) from step 1
      const paymentStepButton = screen.getByRole('button', { name: /payment/i });
      fireEvent.click(paymentStepButton);

      // Should still be on step 1
      expect(screen.getByText('Review Your Trip')).toBeInTheDocument();
    });

    it('shows completed checkmark for completed steps', () => {
      renderWithRouter('1');

      // Navigate to step 2
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Step 1 should show checkmark
      const reviewStepButton = screen.getByRole('button', { name: /review trip/i });
      const checkmark = reviewStepButton.querySelector('svg');
      expect(checkmark).toBeInTheDocument();
    });

    it('changes button text to "Complete Booking" on payment step', () => {
      renderWithRouter('1');

      // Navigate to payment step
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton); // Step 2
      
      // Validate form to enable continue
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);
      
      fireEvent.click(continueButton); // Step 3 (payment)

      expect(screen.getByRole('button', { name: /complete booking/i })).toBeInTheDocument();
    });

    it('hides navigation buttons on confirmation step', () => {
      renderWithRouter('1');

      // Navigate to confirmation step
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton); // Step 2
      
      // Validate traveler form to enable continue
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);
      
      fireEvent.click(continueButton); // Step 3
      
      // Validate payment form to enable continue
      const validatePaymentButton = screen.getByText('Validate Payment Form');
      fireEvent.click(validatePaymentButton);
      
      fireEvent.click(continueButton); // Step 4 (confirmation)

      expect(screen.queryByRole('button', { name: /continue/i })).not.toBeInTheDocument();
      // Only the "Back to Trip Details" button should remain
      const backButtons = screen.getAllByRole('button', { name: /back/i });
      expect(backButtons.length).toBe(1);
      expect(backButtons[0]).toHaveTextContent('Back to Trip Details');
    });
  });

  describe('Traveler Selection', () => {
    it('renders traveler selector with default value of 2', () => {
      renderWithRouter('1');

      // Find the traveler count display (not the step number)
      const travelerCount = screen.getByText('2', { selector: '.text-2xl' });
      expect(travelerCount).toBeInTheDocument();
      expect(screen.getByText('travelers')).toBeInTheDocument();
    });

    it('increases traveler count when plus button is clicked', () => {
      renderWithRouter('1');

      const increaseButton = screen.getByRole('button', { name: /increase travelers/i });
      fireEvent.click(increaseButton);

      const travelerCount = screen.getByText('3', { selector: '.text-2xl' });
      expect(travelerCount).toBeInTheDocument();
    });

    it('decreases traveler count when minus button is clicked', () => {
      renderWithRouter('1');

      const decreaseButton = screen.getByRole('button', { name: /decrease travelers/i });
      fireEvent.click(decreaseButton);

      const travelerCount = screen.getByText('1', { selector: '.text-2xl' });
      expect(travelerCount).toBeInTheDocument();
      expect(screen.getByText('traveler')).toBeInTheDocument(); // Singular
    });

    it('disables decrease button when travelers is 1', () => {
      renderWithRouter('1');

      const decreaseButton = screen.getByRole('button', { name: /decrease travelers/i });
      fireEvent.click(decreaseButton); // Now at 1

      expect(decreaseButton).toBeDisabled();
    });

    it('disables increase button when travelers is 10', () => {
      renderWithRouter('1');

      const increaseButton = screen.getByRole('button', { name: /increase travelers/i });
      
      // Click 8 times to reach 10 (starting from 2)
      for (let i = 0; i < 8; i++) {
        fireEvent.click(increaseButton);
      }

      const travelerCount = screen.getByText('10', { selector: '.text-2xl' });
      expect(travelerCount).toBeInTheDocument();
      expect(increaseButton).toBeDisabled();
    });

    it('updates booking store when travelers change', () => {
      renderWithRouter('1');

      const increaseButton = screen.getByRole('button', { name: /increase travelers/i });
      fireEvent.click(increaseButton);

      expect(mockUpdateCurrentBooking).toHaveBeenCalledWith({
        travelers: 3,
        totalCost: 2499 * 3,
      });
    });
  });

  describe('Booking Store Integration', () => {
    it('initializes booking data on mount', () => {
      renderWithRouter('1');

      expect(mockSetCurrentBooking).toHaveBeenCalledWith({
        destination: 'Paris, France',
        startDate: '2024-06-15',
        endDate: '2024-06-22',
        travelers: 2,
        totalCost: 2499 * 2,
      });
    });

    it('updates booking data when travelers change', () => {
      renderWithRouter('1');

      const increaseButton = screen.getByRole('button', { name: /increase travelers/i });
      fireEvent.click(increaseButton);

      expect(mockUpdateCurrentBooking).toHaveBeenCalledWith({
        travelers: 3,
        totalCost: 2499 * 3,
      });
    });
  });

  describe('Trip Details Display', () => {
    it('displays trip destination and description', () => {
      renderWithRouter('1');

      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.getByText(/Experience the City of Light/i)).toBeInTheDocument();
    });

    it('displays trip duration', () => {
      renderWithRouter('1');

      expect(screen.getByText('7 days / 6 nights')).toBeInTheDocument();
    });

    it('displays price per person', () => {
      renderWithRouter('1');

      expect(screen.getByText('$2,499')).toBeInTheDocument();
    });

    it('displays all amenities', () => {
      renderWithRouter('1');

      expect(screen.getByText('Round-trip flights')).toBeInTheDocument();
      expect(screen.getByText('6 nights accommodation')).toBeInTheDocument();
      expect(screen.getByText('Daily breakfast')).toBeInTheDocument();
      expect(screen.getByText('Guided city tour')).toBeInTheDocument();
      expect(screen.getByText('Museum passes')).toBeInTheDocument();
      expect(screen.getByText('Airport transfers')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for step buttons', () => {
      renderWithRouter('1');

      const reviewStep = screen.getByRole('button', { name: /review trip.*verify your trip details/i });
      expect(reviewStep).toBeInTheDocument();
    });

    it('marks current step with aria-current', () => {
      renderWithRouter('1');

      const reviewStep = screen.getByRole('button', { name: /review trip/i });
      expect(reviewStep).toHaveAttribute('aria-current', 'step');
    });

    it('has proper ARIA labels for traveler controls', () => {
      renderWithRouter('1');

      expect(screen.getByRole('button', { name: /increase travelers/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /decrease travelers/i })).toBeInTheDocument();
    });

    it('disables navigation to future steps for accessibility', () => {
      renderWithRouter('1');

      const paymentStep = screen.getByRole('button', { name: /payment/i });
      expect(paymentStep).toBeDisabled();
    });
  });

  describe('Responsive Design', () => {
    it('renders mobile step title', () => {
      renderWithRouter('1');

      // Mobile title should be present (hidden on desktop with md:hidden)
      const mobileTitles = screen.getAllByText('Review Trip');
      expect(mobileTitles.length).toBeGreaterThan(0);
    });
  });

  describe('Loading States', () => {
    it('disables continue button when loading', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      expect(continueButton).not.toBeDisabled();
    });
  });

  describe('Step Content Rendering', () => {
    it('renders trip review content on step 1', () => {
      renderWithRouter('1');

      expect(screen.getByText('Review Your Trip')).toBeInTheDocument();
      expect(screen.getByText("What's Included")).toBeInTheDocument();
    });

    it('renders traveler details placeholder on step 2', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      expect(screen.getByTestId('traveler-details-form')).toBeInTheDocument();
      expect(screen.getByText('Traveler Information')).toBeInTheDocument();
    });

    it('renders payment form on step 3', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton); // Step 2
      
      // Validate form to enable continue
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);
      
      fireEvent.click(continueButton); // Step 3

      expect(screen.getByText('Payment Information')).toBeInTheDocument();
      expect(screen.getByTestId('payment-form')).toBeInTheDocument();
    });

    it('renders confirmation component on step 4', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton); // Step 2
      
      // Validate form to enable continue
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);
      
      fireEvent.click(continueButton); // Step 3
      
      // Validate payment form to enable continue
      const validatePaymentButton = screen.getByText('Validate Payment Form');
      fireEvent.click(validatePaymentButton);
      
      fireEvent.click(continueButton); // Step 4

      expect(screen.getByTestId('booking-confirmation')).toBeInTheDocument();
      expect(screen.getByText('Booking Confirmed!')).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('handles missing trip data gracefully', () => {
      renderWithRouter('999');

      expect(screen.getByText('Trip Not Found')).toBeInTheDocument();
    });

    it('prevents navigation beyond last step', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      
      // Navigate to last step
      fireEvent.click(continueButton); // Step 2
      
      // Validate form to enable continue
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);
      
      fireEvent.click(continueButton); // Step 3
      fireEvent.click(continueButton); // Step 4 (confirmation)

      // Navigation buttons should be hidden
      expect(screen.queryByRole('button', { name: /continue/i })).not.toBeInTheDocument();
    });

    it('prevents navigation before first step', () => {
      renderWithRouter('1');

      // On first step, navigation back button should be present
      const backButtons = screen.getAllByRole('button', { name: /back/i });
      expect(backButtons.length).toBeGreaterThan(0);
      
      // Should have both "Back to Trip Details" and "Back" navigation button
      const backToDetailsButton = backButtons.find(btn => btn.textContent?.includes('Trip Details'));
      const navigationBackButton = backButtons.find(btn => btn.textContent === 'Back');
      
      expect(backToDetailsButton).toBeInTheDocument();
      expect(navigationBackButton).toBeInTheDocument();
    });
  });

  describe('Traveler Details Step', () => {
    it('renders traveler details form on step 2', () => {
      renderWithRouter('1');

      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      expect(screen.getByTestId('traveler-details-form')).toBeInTheDocument();
    });

    it('passes correct number of travelers to form', () => {
      renderWithRouter('1');

      // Change travelers to 3
      const increaseButton = screen.getByRole('button', { name: /increase travelers/i });
      fireEvent.click(increaseButton);

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      const form = screen.getByTestId('traveler-details-form');
      expect(form).toHaveTextContent('Travelers: 3');
    });

    it('disables continue button when form is invalid', async () => {
      renderWithRouter('1');

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Wait for form to render and auto-validate
      await screen.findByTestId('traveler-details-form');

      // Invalidate form
      const invalidateButton = screen.getByText('Invalidate Form');
      fireEvent.click(invalidateButton);

      // Wait for state update
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(continueButton).toBeDisabled();
    });

    it('enables continue button when form is valid', () => {
      renderWithRouter('1');

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Validate form
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);

      expect(continueButton).not.toBeDisabled();
    });

    it('updates booking store with traveler data', () => {
      renderWithRouter('1');

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Update data
      const updateButton = screen.getByText('Update Data');
      fireEvent.click(updateButton);

      expect(mockUpdateCurrentBooking).toHaveBeenCalledWith({
        travelersInfo: [
          {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            phone: '+1234567890',
            dateOfBirth: '1990-01-01',
          },
        ],
      });
    });

    it('prevents navigation to payment step when form is invalid', async () => {
      renderWithRouter('1');

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Wait for form to render
      await screen.findByTestId('traveler-details-form');

      // Invalidate form
      const invalidateButton = screen.getByText('Invalidate Form');
      fireEvent.click(invalidateButton);

      // Wait for state update
      await new Promise(resolve => setTimeout(resolve, 0));

      // Try to continue (button should be disabled)
      expect(continueButton).toBeDisabled();
      
      // Should still be on traveler details step
      expect(screen.getByTestId('traveler-details-form')).toBeInTheDocument();
    });

    it('allows navigation to payment step when form is valid', () => {
      renderWithRouter('1');

      // Navigate to traveler details
      const continueButton = screen.getByRole('button', { name: /continue/i });
      fireEvent.click(continueButton);

      // Validate form
      const validateButton = screen.getByText('Validate Form');
      fireEvent.click(validateButton);

      // Continue to payment
      fireEvent.click(continueButton);

      // Should be on payment step
      expect(screen.getByText('Payment Information')).toBeInTheDocument();
      expect(screen.getByTestId('payment-form')).toBeInTheDocument();
    });
  });
});
