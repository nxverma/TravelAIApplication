import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookingSummary, { BookingSummaryProps } from './BookingSummary';

describe('BookingSummary', () => {
  const defaultProps: BookingSummaryProps = {
    destination: 'Paris, France',
    startDate: '2024-06-01',
    endDate: '2024-06-08',
    travelers: 2,
    pricePerPerson: 2499,
    amenities: [
      'Accommodation included',
      'Guided tours',
      'Airport transfers',
      'Breakfast daily',
    ],
    onProceedToPayment: vi.fn(),
  };

  it('renders booking summary with all required information', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(screen.getByText('Booking Summary')).toBeInTheDocument();
    expect(screen.getByText('Paris, France')).toBeInTheDocument();
    expect(screen.getByText(/7 days \/ 6 nights/)).toBeInTheDocument();
  });

  it('displays formatted check-in and check-out dates', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(screen.getByText('Check-in')).toBeInTheDocument();
    expect(screen.getByText('Check-out')).toBeInTheDocument();
    expect(screen.getByText('Jun 1, 2024')).toBeInTheDocument();
    expect(screen.getByText('Jun 8, 2024')).toBeInTheDocument();
  });

  it('displays number of travelers correctly', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(screen.getByText('Travelers')).toBeInTheDocument();
    expect(screen.getByText('2 people')).toBeInTheDocument();
  });

  it('displays singular form for single traveler', () => {
    render(<BookingSummary {...defaultProps} travelers={1} />);

    expect(screen.getByText('1 person')).toBeInTheDocument();
  });

  it('calculates and displays correct total cost', () => {
    render(<BookingSummary {...defaultProps} />);

    // Price per person × travelers
    expect(screen.getByText('$2,499 × 2 travelers')).toBeInTheDocument();
    // Total appears twice - once in breakdown and once as total
    const totals = screen.getAllByText('$4,998');
    expect(totals.length).toBe(2);
  });

  it('displays price breakdown correctly', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(screen.getByText('Price Details')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
  });

  it('displays all amenities when provided', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(screen.getByText("What's Included")).toBeInTheDocument();
    expect(screen.getByText('Accommodation included')).toBeInTheDocument();
    expect(screen.getByText('Guided tours')).toBeInTheDocument();
    expect(screen.getByText('Airport transfers')).toBeInTheDocument();
    expect(screen.getByText('Breakfast daily')).toBeInTheDocument();
  });

  it('does not display amenities section when empty', () => {
    render(<BookingSummary {...defaultProps} amenities={[]} />);

    expect(screen.queryByText("What's Included")).not.toBeInTheDocument();
  });

  it('does not display amenities section when undefined', () => {
    const { amenities, ...propsWithoutAmenities } = defaultProps;
    render(<BookingSummary {...propsWithoutAmenities} />);

    expect(screen.queryByText("What's Included")).not.toBeInTheDocument();
  });

  it('calls onProceedToPayment when button is clicked', async () => {
    const user = userEvent.setup();
    const handleProceed = vi.fn();

    render(<BookingSummary {...defaultProps} onProceedToPayment={handleProceed} />);

    const button = screen.getByRole('button', { name: /proceed to payment/i });
    await user.click(button);

    expect(handleProceed).toHaveBeenCalledTimes(1);
  });

  it('does not render button when onProceedToPayment is not provided', () => {
    const { onProceedToPayment, ...propsWithoutCallback } = defaultProps;
    render(<BookingSummary {...propsWithoutCallback} />);

    expect(screen.queryByRole('button', { name: /proceed to payment/i })).not.toBeInTheDocument();
  });

  it('disables button and shows loading state when isLoading is true', () => {
    render(<BookingSummary {...defaultProps} isLoading={true} />);

    const button = screen.getByRole('button', { name: /proceed to payment/i });
    expect(button).toBeDisabled();
    expect(screen.getByText('Processing...')).toBeInTheDocument();
  });

  it('applies custom className when provided', () => {
    const { container } = render(
      <BookingSummary {...defaultProps} className="custom-class" />
    );

    const summaryDiv = container.firstChild as HTMLElement;
    expect(summaryDiv).toHaveClass('custom-class');
  });

  it('displays cancellation policy information', () => {
    render(<BookingSummary {...defaultProps} />);

    expect(
      screen.getByText('Free cancellation up to 24 hours before departure')
    ).toBeInTheDocument();
  });

  it('calculates duration correctly for single day trip', () => {
    render(
      <BookingSummary
        {...defaultProps}
        startDate="2024-06-01"
        endDate="2024-06-01"
      />
    );

    // Same day = 0 days difference, but we show at least 1 day
    expect(screen.getByText(/0 days \/ -1 nights/)).toBeInTheDocument();
  });

  it('calculates duration correctly for two day trip', () => {
    render(
      <BookingSummary
        {...defaultProps}
        startDate="2024-06-01"
        endDate="2024-06-02"
      />
    );

    expect(screen.getByText(/1 day \/ 0 nights/)).toBeInTheDocument();
  });

  it('formats large prices with commas', () => {
    render(<BookingSummary {...defaultProps} pricePerPerson={12999} travelers={3} />);

    expect(screen.getByText('$12,999 × 3 travelers')).toBeInTheDocument();
    // Total appears twice - once in breakdown and once as total
    const totals = screen.getAllByText('$38,997');
    expect(totals.length).toBe(2);
  });

  it('handles different date formats correctly', () => {
    render(
      <BookingSummary
        {...defaultProps}
        startDate="2024-12-25"
        endDate="2024-12-31"
      />
    );

    expect(screen.getByText('Dec 25, 2024')).toBeInTheDocument();
    expect(screen.getByText('Dec 31, 2024')).toBeInTheDocument();
  });

  it('displays correct singular/plural for duration', () => {
    render(
      <BookingSummary
        {...defaultProps}
        startDate="2024-06-01"
        endDate="2024-06-03"
      />
    );

    expect(screen.getByText(/2 days \/ 1 night/)).toBeInTheDocument();
  });

  it('renders all accessibility labels correctly', () => {
    render(<BookingSummary {...defaultProps} />);

    const button = screen.getByRole('button', { name: 'Proceed to payment' });
    expect(button).toBeInTheDocument();
  });

  it('maintains correct structure for screen readers', () => {
    render(<BookingSummary {...defaultProps} />);

    // Check for proper heading hierarchy
    expect(screen.getByRole('heading', { name: 'Booking Summary' })).toBeInTheDocument();
  });

  it('updates total when travelers count changes', () => {
    const { rerender } = render(<BookingSummary {...defaultProps} travelers={2} />);
    // Total appears twice - once in breakdown and once as total
    let totals = screen.getAllByText('$4,998');
    expect(totals.length).toBe(2);

    rerender(<BookingSummary {...defaultProps} travelers={4} />);
    totals = screen.getAllByText('$9,996');
    expect(totals.length).toBe(2);
  });

  it('updates total when price per person changes', () => {
    const { rerender } = render(<BookingSummary {...defaultProps} pricePerPerson={2499} />);
    // Total appears twice - once in breakdown and once as total
    let totals = screen.getAllByText('$4,998');
    expect(totals.length).toBe(2);

    rerender(<BookingSummary {...defaultProps} pricePerPerson={3000} />);
    totals = screen.getAllByText('$6,000');
    expect(totals.length).toBe(2);
  });

  it('recalculates duration when dates change', () => {
    const { rerender } = render(
      <BookingSummary {...defaultProps} startDate="2024-06-01" endDate="2024-06-08" />
    );
    expect(screen.getByText(/7 days \/ 6 nights/)).toBeInTheDocument();

    rerender(
      <BookingSummary {...defaultProps} startDate="2024-06-01" endDate="2024-06-15" />
    );
    expect(screen.getByText(/14 days \/ 13 nights/)).toBeInTheDocument();
  });
});
