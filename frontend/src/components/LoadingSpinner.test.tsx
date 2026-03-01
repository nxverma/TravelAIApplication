import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  LoadingSpinner,
  LoadingDots,
  LoadingBar,
  LoadingOverlay,
} from './LoadingSpinner';

describe('LoadingSpinner', () => {
  it('should render with default props', () => {
    render(<LoadingSpinner />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('should render with custom label', () => {
    render(<LoadingSpinner label="Please wait..." />);
    expect(screen.getByText('Please wait...')).toBeInTheDocument();
  });

  it('should apply size classes', () => {
    const { rerender } = render(<LoadingSpinner size="sm" />);
    let spinner = screen.getByRole('status').querySelector('div');
    expect(spinner).toHaveClass('w-4', 'h-4');

    rerender(<LoadingSpinner size="lg" />);
    spinner = screen.getByRole('status').querySelector('div');
    expect(spinner).toHaveClass('w-12', 'h-12');
  });

  it('should apply color classes', () => {
    const { rerender } = render(<LoadingSpinner color="primary" />);
    let spinner = screen.getByRole('status').querySelector('div');
    expect(spinner).toHaveClass('border-primary-600');

    rerender(<LoadingSpinner color="white" />);
    spinner = screen.getByRole('status').querySelector('div');
    expect(spinner).toHaveClass('border-white');
  });

  it('should apply custom className', () => {
    render(<LoadingSpinner className="custom-class" />);
    const spinner = screen.getByRole('status').querySelector('div');
    expect(spinner).toHaveClass('custom-class');
  });
});

describe('LoadingDots', () => {
  it('should render three dots', () => {
    const { container } = render(<LoadingDots />);
    const dots = container.querySelectorAll('.animate-bounce');
    expect(dots).toHaveLength(3);
  });

  it('should have status role', () => {
    render(<LoadingDots />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(<LoadingDots className="custom-class" />);
    const wrapper = container.querySelector('.custom-class');
    expect(wrapper).toBeInTheDocument();
  });
});

describe('LoadingBar', () => {
  it('should render indeterminate progress bar', () => {
    render(<LoadingBar />);
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).not.toHaveAttribute('aria-valuenow');
  });

  it('should render determinate progress bar', () => {
    render(<LoadingBar progress={50} />);
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '50');
  });

  it('should clamp progress to 0-100 range', () => {
    const { rerender, container } = render(<LoadingBar progress={150} />);
    let bar = container.querySelector('.bg-primary-600');
    expect(bar).toHaveStyle({ width: '100%' });

    rerender(<LoadingBar progress={-10} />);
    bar = container.querySelector('.bg-primary-600');
    expect(bar).toHaveStyle({ width: '0%' });
  });

  it('should apply custom className', () => {
    const { container } = render(<LoadingBar className="custom-class" />);
    const wrapper = container.querySelector('.custom-class');
    expect(wrapper).toBeInTheDocument();
  });
});

describe('LoadingOverlay', () => {
  it('should render overlay with spinner', () => {
    render(<LoadingOverlay />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
  });

  it('should display message when provided', () => {
    render(<LoadingOverlay message="Processing payment..." />);
    expect(screen.getByText('Processing payment...')).toBeInTheDocument();
  });

  it('should display progress bar when progress is provided', () => {
    render(<LoadingOverlay progress={75} />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('should not display progress bar when progress is undefined', () => {
    render(<LoadingOverlay />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(<LoadingOverlay className="custom-class" />);
    const overlay = container.querySelector('.custom-class');
    expect(overlay).toBeInTheDocument();
  });

  it('should have modal attributes', () => {
    render(<LoadingOverlay />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-label', 'Loading');
  });
});
