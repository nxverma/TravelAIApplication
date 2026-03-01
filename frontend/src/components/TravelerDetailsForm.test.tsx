import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TravelerDetailsForm, { TravelerInfo } from './TravelerDetailsForm';

describe('TravelerDetailsForm', () => {
  const mockOnValidationChange = vi.fn();
  const mockOnDataChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders form for single traveler', () => {
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText('Primary Traveler')).toBeInTheDocument();
    });

    it('renders forms for multiple travelers', () => {
      render(
        <TravelerDetailsForm
          travelers={3}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText('Primary Traveler')).toBeInTheDocument();
      expect(screen.getByText('Traveler 2')).toBeInTheDocument();
      expect(screen.getByText('Traveler 3')).toBeInTheDocument();
    });

    it('expands primary traveler section by default', () => {
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Primary traveler form should be visible
      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' })).toBeInTheDocument();
    });

    it('collapses non-primary traveler sections by default', () => {
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Second traveler form should not be visible
      expect(screen.queryByLabelText(/First Name/i, { selector: '#firstName-1' })).not.toBeInTheDocument();
    });
  });

  describe('Section Expansion/Collapse', () => {
    it('expands section when header is clicked', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const traveler2Button = screen.getByRole('button', { name: /Traveler 2/i });
      await user.click(traveler2Button);

      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-1' })).toBeInTheDocument();
    });

    it('collapses section when header is clicked again', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const primaryTravelerButton = screen.getByRole('button', { name: /Primary Traveler/i });
      
      // Collapse
      await user.click(primaryTravelerButton);
      expect(screen.queryByLabelText(/First Name/i, { selector: '#firstName-0' })).not.toBeInTheDocument();

      // Expand again
      await user.click(primaryTravelerButton);
      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' })).toBeInTheDocument();
    });
  });

  describe('Form Input', () => {
    it('updates first name field', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const firstNameInput = screen.getByLabelText(/First Name/i, { selector: '#firstName-0' });
      await user.type(firstNameInput, 'John');

      expect(firstNameInput).toHaveValue('John');
    });

    it('updates all form fields', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      await user.type(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' }), 'John');
      await user.type(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' }), 'Doe');
      await user.type(screen.getByLabelText(/Email Address/i, { selector: '#email-0' }), 'john@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' }), '+1234567890');
      
      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      fireEvent.change(dobInput, { target: { value: '1990-01-01' } });

      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' })).toHaveValue('John');
      expect(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' })).toHaveValue('Doe');
      expect(screen.getByLabelText(/Email Address/i, { selector: '#email-0' })).toHaveValue('john@example.com');
      expect(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' })).toHaveValue('+1234567890');
      expect(dobInput).toHaveValue('1990-01-01');
    });

    it('calls onDataChange when form data changes', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const firstNameInput = screen.getByLabelText(/First Name/i, { selector: '#firstName-0' });
      await user.type(firstNameInput, 'John');

      await waitFor(() => {
        expect(mockOnDataChange).toHaveBeenCalled();
      });
    });
  });

  describe('Validation - Required Fields', () => {
    it('shows error for empty first name on blur', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const firstNameInput = screen.getByLabelText(/First Name/i, { selector: '#firstName-0' });
      await user.click(firstNameInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('First name is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty last name on blur', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const lastNameInput = screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' });
      await user.click(lastNameInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Last name is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty email on blur', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      await user.click(emailInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Email is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty phone on blur', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const phoneInput = screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' });
      await user.click(phoneInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Phone number is required')).toBeInTheDocument();
      });
    });

    it('shows error for empty date of birth on blur', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      await user.click(dobInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Date of birth is required')).toBeInTheDocument();
      });
    });
  });

  describe('Validation - Field Format', () => {
    it('shows error for invalid email format', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      await user.type(emailInput, 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid email')).toBeInTheDocument();
      });
    });

    it('shows error for invalid phone format', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const phoneInput = screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' });
      await user.type(phoneInput, '123');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid phone number')).toBeInTheDocument();
      });
    });

    it('shows error for short first name', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const firstNameInput = screen.getByLabelText(/First Name/i, { selector: '#firstName-0' });
      await user.type(firstNameInput, 'J');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('First name must be at least 2 characters')).toBeInTheDocument();
      });
    });

    it('shows error for short last name', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const lastNameInput = screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' });
      await user.type(lastNameInput, 'D');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Last name must be at least 2 characters')).toBeInTheDocument();
      });
    });
  });

  describe('Validation - Age Requirements', () => {
    it('shows error when primary traveler is under 18', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      const recentDate = new Date();
      recentDate.setFullYear(recentDate.getFullYear() - 17);
      const dateString = recentDate.toISOString().split('T')[0];
      
      fireEvent.change(dobInput, { target: { value: dateString } });
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Primary traveler must be at least 18 years old')).toBeInTheDocument();
      });
    });

    it('allows primary traveler who is exactly 18', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      const date18YearsAgo = new Date();
      date18YearsAgo.setFullYear(date18YearsAgo.getFullYear() - 18);
      const dateString = date18YearsAgo.toISOString().split('T')[0];
      
      fireEvent.change(dobInput, { target: { value: dateString } });
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Primary traveler must be at least 18 years old')).not.toBeInTheDocument();
      });
    });

    it('allows non-primary traveler under 18', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Expand second traveler
      const traveler2Button = screen.getByRole('button', { name: /Traveler 2/i });
      await user.click(traveler2Button);

      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-1' });
      const recentDate = new Date();
      recentDate.setFullYear(recentDate.getFullYear() - 10);
      const dateString = recentDate.toISOString().split('T')[0];
      
      fireEvent.change(dobInput, { target: { value: dateString } });
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText('Primary traveler must be at least 18 years old')).not.toBeInTheDocument();
      });
    });
  });

  describe('Validation State', () => {
    it('calls onValidationChange with false when form is invalid', async () => {
      render(
        <TravelerDetailsForm
          travelers={1}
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
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Fill all required fields
      await user.type(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' }), 'John');
      await user.type(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' }), 'Doe');
      await user.type(screen.getByLabelText(/Email Address/i, { selector: '#email-0' }), 'john@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' }), '+1234567890');
      
      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      fireEvent.change(dobInput, { target: { value: '1990-01-01' } });

      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(true);
      });
    });

    it('clears error when invalid field is corrected', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      
      // Enter invalid email
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid email')).toBeInTheDocument();
      });

      // Correct the email
      await user.clear(emailInput);
      await user.type(emailInput, 'valid@example.com');

      await waitFor(() => {
        expect(screen.queryByText('Please enter a valid email')).not.toBeInTheDocument();
      });
    });
  });

  describe('Optional Fields', () => {
    it('does not require passport number', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Fill only required fields
      await user.type(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' }), 'John');
      await user.type(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' }), 'Doe');
      await user.type(screen.getByLabelText(/Email Address/i, { selector: '#email-0' }), 'john@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' }), '+1234567890');
      
      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      fireEvent.change(dobInput, { target: { value: '1990-01-01' } });

      // Leave passport number empty
      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(true);
      });
    });

    it('does not require special requirements', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Fill only required fields
      await user.type(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' }), 'John');
      await user.type(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' }), 'Doe');
      await user.type(screen.getByLabelText(/Email Address/i, { selector: '#email-0' }), 'john@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' }), '+1234567890');
      
      const dobInput = screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' });
      fireEvent.change(dobInput, { target: { value: '1990-01-01' } });

      // Leave special requirements empty
      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(true);
      });
    });

    it('accepts passport number when provided', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const passportInput = screen.getByLabelText(/Passport Number/i, { selector: '#passportNumber-0' });
      await user.type(passportInput, 'A12345678');

      expect(passportInput).toHaveValue('A12345678');
    });

    it('accepts special requirements when provided', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const specialReqInput = screen.getByLabelText(/Special Requirements/i, { selector: '#specialRequirements-0' });
      await user.type(specialReqInput, 'Vegetarian meals');

      expect(specialReqInput).toHaveValue('Vegetarian meals');
    });
  });

  describe('Initial Data', () => {
    it('populates form with initial data', () => {
      const initialData: TravelerInfo[] = [
        {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          phone: '+1234567890',
          dateOfBirth: '1990-01-01',
          passportNumber: 'A12345678',
          specialRequirements: 'Vegetarian',
        },
      ];

      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
          initialData={initialData}
        />
      );

      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' })).toHaveValue('John');
      expect(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' })).toHaveValue('Doe');
      expect(screen.getByLabelText(/Email Address/i, { selector: '#email-0' })).toHaveValue('john@example.com');
      expect(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' })).toHaveValue('+1234567890');
      expect(screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' })).toHaveValue('1990-01-01');
      expect(screen.getByLabelText(/Passport Number/i, { selector: '#passportNumber-0' })).toHaveValue('A12345678');
      expect(screen.getByLabelText(/Special Requirements/i, { selector: '#specialRequirements-0' })).toHaveValue('Vegetarian');
    });

    it('displays traveler name in collapsed header when data exists', () => {
      const initialData: TravelerInfo[] = [
        {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          phone: '+1234567890',
          dateOfBirth: '1990-01-01',
        },
      ];

      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
          initialData={initialData}
        />
      );

      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
  });

  describe('Multiple Travelers', () => {
    it('validates all travelers independently', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      // Fill first traveler completely
      await user.type(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' }), 'John');
      await user.type(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' }), 'Doe');
      await user.type(screen.getByLabelText(/Email Address/i, { selector: '#email-0' }), 'john@example.com');
      await user.type(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' }), '+1234567890');
      fireEvent.change(screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' }), {
        target: { value: '1990-01-01' },
      });

      // Expand second traveler
      await user.click(screen.getByRole('button', { name: /Traveler 2/i }));

      // Leave second traveler empty - form should be invalid
      await waitFor(() => {
        expect(mockOnValidationChange).toHaveBeenCalledWith(false);
      });
    });

    it('updates traveler count dynamically', async () => {
      const { rerender } = render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText('Primary Traveler')).toBeInTheDocument();
      expect(screen.queryByText('Traveler 2')).not.toBeInTheDocument();

      rerender(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByText('Primary Traveler')).toBeInTheDocument();
      expect(screen.getByText('Traveler 2')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for form fields', () => {
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      expect(screen.getByLabelText(/First Name/i, { selector: '#firstName-0' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Last Name/i, { selector: '#lastName-0' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address/i, { selector: '#email-0' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Phone Number/i, { selector: '#phone-0' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Date of Birth/i, { selector: '#dateOfBirth-0' })).toBeInTheDocument();
    });

    it('sets aria-invalid when field has error', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      });
    });

    it('associates error messages with fields using aria-describedby', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        expect(emailInput).toHaveAttribute('aria-describedby', 'email-0-error');
        const errorElement = screen.getByText('Please enter a valid email');
        expect(errorElement).toHaveAttribute('role', 'alert');
        expect(errorElement).toHaveAttribute('id', 'email-0-error');
      });
    });

    it('has proper aria-expanded on collapsible sections', () => {
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const primaryButton = screen.getByRole('button', { name: /Primary Traveler/i });
      const traveler2Button = screen.getByRole('button', { name: /Traveler 2/i });

      expect(primaryButton).toHaveAttribute('aria-expanded', 'true');
      expect(traveler2Button).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Visual Indicators', () => {
    it('highlights section with errors in red', async () => {
      const user = userEvent.setup();
      render(
        <TravelerDetailsForm
          travelers={1}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const emailInput = screen.getByLabelText(/Email Address/i, { selector: '#email-0' });
      await user.type(emailInput, 'invalid');
      await user.tab();

      await waitFor(() => {
        const section = screen.getByRole('button', { name: /Primary Traveler/i }).closest('div');
        expect(section).toHaveClass('border-error');
      });
    });

    it('shows primary traveler with blue badge', () => {
      render(
        <TravelerDetailsForm
          travelers={2}
          onValidationChange={mockOnValidationChange}
          onDataChange={mockOnDataChange}
        />
      );

      const primarySection = screen.getByText('Primary Traveler').closest('button');
      const badge = primarySection?.querySelector('.bg-blue-600');
      expect(badge).toBeInTheDocument();
    });
  });
});
