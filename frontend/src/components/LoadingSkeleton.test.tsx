import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadingSkeleton, TripCardSkeleton, ListItemSkeleton } from './LoadingSkeleton';

describe('LoadingSkeleton', () => {
  it('should render with default props', () => {
    render(<LoadingSkeleton />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByLabelText('Loading content')).toBeInTheDocument();
  });

  it('should render text variant', () => {
    const { container } = render(<LoadingSkeleton variant="text" />);
    const skeleton = container.querySelector('.h-4');
    expect(skeleton).toBeInTheDocument();
  });

  it('should render circular variant', () => {
    const { container } = render(<LoadingSkeleton variant="circular" />);
    const skeleton = container.querySelector('.rounded-full');
    expect(skeleton).toBeInTheDocument();
  });

  it('should render rectangular variant', () => {
    const { container } = render(<LoadingSkeleton variant="rectangular" />);
    const skeleton = container.querySelector('.rounded');
    expect(skeleton).toBeInTheDocument();
  });

  it('should render card variant', () => {
    const { container } = render(<LoadingSkeleton variant="card" />);
    const skeleton = container.querySelector('.rounded-lg');
    expect(skeleton).toBeInTheDocument();
  });

  it('should apply custom width and height', () => {
    const { container } = render(<LoadingSkeleton width="200px" height="100px" />);
    const skeleton = container.querySelector('.animate-pulse');
    expect(skeleton).toHaveStyle({ width: '200px', height: '100px' });
  });

  it('should apply numeric width and height', () => {
    const { container } = render(<LoadingSkeleton width={200} height={100} />);
    const skeleton = container.querySelector('.animate-pulse');
    expect(skeleton).toHaveStyle({ width: '200px', height: '100px' });
  });

  it('should apply custom className', () => {
    const { container } = render(<LoadingSkeleton className="custom-class" />);
    const skeleton = container.querySelector('.custom-class');
    expect(skeleton).toBeInTheDocument();
  });

  it('should render multiple skeletons', () => {
    render(<LoadingSkeleton count={3} />);
    const skeletons = screen.getAllByRole('status');
    expect(skeletons).toHaveLength(3);
  });

  it('should wrap multiple skeletons in container', () => {
    const { container } = render(<LoadingSkeleton count={3} />);
    const wrapper = container.querySelector('.space-y-2');
    expect(wrapper).toBeInTheDocument();
  });

  it('should not wrap single skeleton', () => {
    const { container } = render(<LoadingSkeleton count={1} />);
    const wrapper = container.querySelector('.space-y-2');
    expect(wrapper).not.toBeInTheDocument();
  });
});

describe('TripCardSkeleton', () => {
  it('should render trip card skeleton structure', () => {
    const { container } = render(<TripCardSkeleton />);
    const card = container.querySelector('.rounded-lg.border');
    expect(card).toBeInTheDocument();
  });

  it('should render multiple skeleton elements', () => {
    render(<TripCardSkeleton />);
    const skeletons = screen.getAllByRole('status');
    expect(skeletons.length).toBeGreaterThan(1);
  });
});

describe('ListItemSkeleton', () => {
  it('should render list item skeleton structure', () => {
    const { container } = render(<ListItemSkeleton />);
    const item = container.querySelector('.flex.items-center');
    expect(item).toBeInTheDocument();
  });

  it('should render circular avatar skeleton', () => {
    const { container } = render(<ListItemSkeleton />);
    const avatar = container.querySelector('.rounded-full');
    expect(avatar).toBeInTheDocument();
  });

  it('should render text skeletons', () => {
    render(<ListItemSkeleton />);
    const skeletons = screen.getAllByRole('status');
    expect(skeletons.length).toBeGreaterThan(1);
  });
});
