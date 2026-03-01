import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PaymentForm, { PaymentInfo } from './PaymentForm';

describe('PaymentForm', () => {
  const mockOnValidationChange = vi.fn();
  const mockOnDataChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders payment form with all fields', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByLabelText(/Cardholder Name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Card Number/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Expiration Date/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/CVV/i)).toBeInTheDocument();
    });

    it('renders security notice', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText(/Secure Payment/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Your payment information is encrypted and secure/i)
      ).toBeInTheDocument();
    });

    it('renders billing address section', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText(/Billing Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Same as primary traveler address/i)).toBeInTheDocument();
    });

    it('renders terms and conditions', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText(/Terms and Conditions/i)).toBeInTheDocument();
      expect(screen.getByText(/Privacy Policy/i)).toBeInTheDocument();
    });
  });

  describe('Form Input', () => {
    it('updates cardholder name field', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const nameInput = screen.getByLabelText(/Cardholder Name/i);
      await user.type(nameInput, 'John Doe');

      expect(nameInput).toHaveValue('John Doe');
    });

    it('formats card number with spaces', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '4111111111111111');

      expect(cardInput).toHaveValue('4111 1111 1111 1111');
    });

    it('formats expiration date with slash', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      await user.type(expInput, '1225');

      expect(expInput).toHaveValue('12/25');
    });

    it('limits CVV to digits only', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cvvInput = screen.getByLabelText(/CVV/i);
      await user.type(cvvInput, 'abc123xyz');

      expect(cvvInput).toHaveValue('123');
    });

    it('calls onDataChange when form data changes', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const nameInput = screen.getByLabelText(/Cardholder Name/i);
      await user.type(nameInput, 'John');

      await waitFor(() => {
        expect(mockOnDataChange).toHaveBeenCalled();
      });
    });
  });

  describe('Card Type Detection', () => {
    it('detects Visa card', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '4111');

      // Card icon should be displayed (Visa)
      const cardIconContainer = cardInput.parentElement?.querySelector('svg');
      expect(cardIconContainer).toBeInTheDocument();
    });

    it('detects Mastercard', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '5555');

      const cardIconContainer = cardInput.parentElement?.querySelector('svg');
      expect(cardIconContainer).toBeInTheDocument();
    });

    it('detects American Express', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '3782');

      const cardIconContainer = cardInput.parentElement?.querySelector('svg');
      expect(cardIconContainer).toBeInTheDocument();
    });

    it('formats Amex card number differently (4-6-5)', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '378282246310005');

      expect(cardInput).toHaveValue('3782 822463 10005');
    });
  });

  describe('Validation - Required Fields', () => {
    it('shows error for empty cardholder name on blur', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const nameInput = screen.getByLabelText(/Cardholder Name/i);
      await user.click(nameInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Cardholder name is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty card number on blur', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.click(cardInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Card number is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty expiration date on blur', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      await user.click(expInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Expiration date is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty CVV on blur', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cvvInput = screen.getByLabelText(/CVV/i);
      await user.click(cvvInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('CVV is required')).toBeInTheDocument();
      });
    });
  });

  describe('Validation - Card Number', () => {
    it('validates card number using Luhn algorithm', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '1234567890123456');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Invalid card number')).toBeInTheDocument();
      });
    });

    it('accepts valid Visa card number', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '4111111111111111');
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Invalid card number')).not.toBeInTheDocument();
      });
    });

    it('accepts valid Mastercard number', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '5555555555554444');
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Invalid card number')).not.toBeInTheDocument();
      });
    });
  });

  describe('Validation - Expiration Date', () => {
    it('shows error for invalid month', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      await user.type(expInput, '1325');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Invalid month')).toBeInTheDocument();
      });
    });

    it('shows error for expired card', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      await user.type(expInput, '0120');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Card has expired')).toBeInTheDocument();
      });
    });

    it('accepts valid future expiration date', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 2);
      const month = String(futureDate.getMonth() + 1).padStart(2, '0');
      const year = String(futureDate.getFullYear() % 100).padStart(2, '0');
      
      await user.type(expInput, `${month}${year}`);
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Card has expired')).not.toBeInTheDocument();
      });
    });
  });

  describe('Validation - CVV', () => {
    it('requires 3 digits for non-Amex cards', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Enter Visa card
      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '4111');

      const cvvInput = screen.getByLabelText(/CVV/i);
      await user.type(cvvInput, '12');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('CVV must be 3 digits')).toBeInTheDocument();
      });
    });

    it('requires 4 digits for Amex cards', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Enter Amex card
      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '3782');

      const cvvInput = screen.getByLabelText(/CVV/i);
      await user.type(cvvInput, '123');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('CVV must be 4 digits')).toBeInTheDocument();
      });
    });

    it('shows correct CVV hint for Amex', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '3782');

      await waitFor(() => {
        expect(screen.getByText('4 digits on front')).toBeInTheDocument();
      });
    });

    it('shows correct CVV hint for non-Amex', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '4111');

      await waitFor(() => {
        expect(screen.getByText('3 digits on back')).toBeInTheDocument();
      });
    });
  });

  describe('Billing Address', () => {
    it('hides billing address fields when same as traveler is checked', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const checkbox = screen.getByLabelText(/Same as primary traveler address/i);
      await user.click(checkbox);

      expect(screen.queryByLabelText(/Street Address/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/City/i)).not.toBeInTheDocument();
    });

    it('shows billing address fields when same as traveler is unchecked', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByLabelText(/Street Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/City/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/State/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/ZIP Code/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Country/i)).toBeInTheDocument();
    });

    it('validates billing address fields when not same as traveler', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const streetInput = screen.getByLabelText(/Street Address/i);
      await user.click(streetInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Street address is required')).toBeInTheDocument();
      });
    });

    it('validates ZIP code format', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const zipInput = screen.getByLabelText(/ZIP Code/i);
      await user.type(zipInput, '123');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Invalid ZIP code')).toBeInTheDocument();
      });
    });

    it('accepts valid ZIP code', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const zipInput = screen.getByLabelText(/ZIP Code/i);
      await user.type(zipInput, '12345');
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Invalid ZIP code')).not.toBeInTheDocument();
      });
    });
  });

  describe('Save Card Checkbox', () => {
    it('renders save card checkbox', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByLabelText(/Save card for future bookings/i)).toBeInTheDocument();
    });

    it('toggles save card option', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const checkbox = screen.getByLabelText(/Save card for future bookings/i);
      expect(checkbox).not.toBeChecked();

      await user.click(checkbox);
      expect(checkbox).toBeChecked();

      await user.click(checkbox);
      expect(checkbox).not.toBeChecked();
    });
  });

  describe('Validation State', () => {
    it('calls onValidationChange with false when form is invalid', async () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(false);
      });
    });

    it('calls onValidationChange with true when form is valid', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Fill all required fields
      await user.type(screen.getByLabelText(/Cardholder Name/i), 'John Doe');
      await user.type(screen.getByLabelText(/Card Number/i), '4111111111111111');
      await user.type(screen.getByLabelText(/Expiration Date/i), '1230');
      await user.type(screen.getByLabelText(/CVV/i), '123');

      // Check same as traveler to skip billing address
      await user.click(screen.getByLabelText(/Same as primary traveler address/i));

      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(true);
      });
    });

    it('clears error when invalid field is corrected', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      
      // Enter invalid card
      await user.type(cardInput, '1234567890123456');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Invalid card number')).toBeInTheDocument();
      });

      // Correct the card number
      await user.clear(cardInput);
      await user.type(cardInput, '4111111111111111');

      await waitFor(() => {
        expect(screen.queryByText('Invalid card number')).not.toBeInTheDocument();
      });
    });
  });

  describe('Initial Data', () => {
    it('populates form with initial data', () => {
      const initialData: Partial<PaymentInfo> = {
        cardholderName: 'John Doe',
        cardNumber: '4111 1111 1111 1111',
        expirationDate: '12/25',
        cvv: '123',
        saveCard: true,
      };

      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
          initialData={initialData}
        />
      );

      expect(screen.getByLabelText(/Cardholder Name/i)).toHaveValue('John Doe');
      expect(screen.getByLabelText(/Card Number/i)).toHaveValue('4111 1111 1111 1111');
      expect(screen.getByLabelText(/Expiration Date/i)).toHaveValue('12/25');
      expect(screen.getByLabelText(/CVV/i)).toHaveValue('123');
      expect(screen.getByLabelText(/Save card for future bookings/i)).toBeChecked();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for form fields', () => {
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByLabelText(/Cardholder Name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Card Number/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Expiration Date/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/CVV/i)).toBeInTheDocument();
    });

    it('sets aria-invalid when field has error', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '1234');
      await user.tab();

      await waitFor(() => {
        expect(cardInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('associates error messages with fields using aria-describedby', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '1234567890123456');
      await user.tab();

      await waitFor(() => {
        expect(cardInput).toHaveAttribute('aria-describedby', 'cardNumber-error');
        const errorElement = screen.getByText('Invalid card number');
        expect(errorElement).toHaveAttribute('role', 'alert');
        expect(errorElement).toHaveAttribute('id', 'cardNumber-error');
      });
    });
  });

  describe('Field Formatting', () => {
    it('limits card number to 16 digits for non-Amex', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '41111111111111111234567890');

      expect(cardInput).toHaveValue('4111 1111 1111 1111');
    });

    it('limits card number to 15 digits for Amex', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cardInput = screen.getByLabelText(/Card Number/i);
      await user.type(cardInput, '378282246310005123456');

      expect(cardInput).toHaveValue('3782 822463 10005');
    });

    it('limits expiration date to 4 digits', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const expInput = screen.getByLabelText(/Expiration Date/i);
      await user.type(expInput, '123456789');

      expect(expInput).toHaveValue('12/34');
    });

    it('limits CVV to 4 digits', async () => {
      const user = userEvent.setup();
      render(
        <PaymentForm
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const cvvInput = screen.getByLabelText(/CVV/i);
      await user.type(cvvInput, '123456789');

      expect(cvvInput).toHaveValue('1234');
    });
  });
});
