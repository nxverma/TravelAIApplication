import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Pagination from './Pagination';

describe('Pagination', () => {
  describe('Rendering', () => {
    it('should not render when totalPages is 1', () => {
      const { container } = render(
        <Pagination currentPage={1} totalPages={1} onPageChange={vi.fn()} />
      );
      expect(container.firstChild).toBeNull();
    });

    it('should not render when totalPages is 0', () => {
      const { container } = render(
        <Pagination currentPage={1} totalPages={0} onPageChange={vi.fn()} />
      );
      expect(container.firstChild).toBeNull();
    });

    it('should render Previous and Next buttons', () => {
      render(<Pagination currentPage={2} totalPages={5} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: /previous/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
    });

    it('should render all page numbers when totalPages <= 7', () => {
      render(<Pagination currentPage={3} totalPages={5} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 3' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 4' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 5' })).toBeInTheDocument();
    });

    it('should render ellipsis when totalPages > 7', () => {
      render(<Pagination currentPage={5} totalPages={10} onPageChange={vi.fn()} />);
      
      const ellipsis = screen.getAllByText('...');
      expect(ellipsis.length).toBeGreaterThan(0);
    });

    it('should highlight current page', () => {
      render(<Pagination currentPage={3} totalPages={5} onPageChange={vi.fn()} />);
      
      const currentPageButton = screen.getByRole('button', { name: 'Go to page 3' });
      expect(currentPageButton).toHaveClass('bg-blue-600', 'text-white');
      expect(currentPageButton).toHaveAttribute('aria-current', 'page');
    });

    it('should show mobile page indicator on small screens', () => {
      render(<Pagination currentPage={3} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByText('Page 3 of 10')).toBeInTheDocument();
    });

    it('should apply custom className', () => {
      const { container } = render(
        <Pagination
          currentPage={1}
          totalPages={5}
          onPageChange={vi.fn()}
          className="custom-class"
        />
      );
      
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('Navigation', () => {
    it('should call onPageChange when clicking a page number', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={1} totalPages={5} onPageChange={onPageChange} />);
      
      await user.click(screen.getByRole('button', { name: 'Go to page 3' }));
      
      expect(onPageChange).toHaveBeenCalledWith(3);
    });

    it('should call onPageChange when clicking Next button', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={2} totalPages={5} onPageChange={onPageChange} />);
      
      await user.click(screen.getByRole('button', { name: /next/i }));
      
      expect(onPageChange).toHaveBeenCalledWith(3);
    });

    it('should call onPageChange when clicking Previous button', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={3} totalPages={5} onPageChange={onPageChange} />);
      
      await user.click(screen.getByRole('button', { name: /previous/i }));
      
      expect(onPageChange).toHaveBeenCalledWith(2);
    });

    it('should not call onPageChange when clicking ellipsis', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={5} totalPages={10} onPageChange={onPageChange} />);
      
      const ellipsis = screen.getAllByText('...')[0];
      await user.click(ellipsis);
      
      expect(onPageChange).not.toHaveBeenCalled();
    });
  });

  describe('Button States', () => {
    it('should disable Previous button on first page', () => {
      render(<Pagination currentPage={1} totalPages={5} onPageChange={vi.fn()} />);
      
      const previousButton = screen.getByRole('button', { name: /previous/i });
      expect(previousButton).toBeDisabled();
    });

    it('should enable Previous button when not on first page', () => {
      render(<Pagination currentPage={2} totalPages={5} onPageChange={vi.fn()} />);
      
      const previousButton = screen.getByRole('button', { name: /previous/i });
      expect(previousButton).not.toBeDisabled();
    });

    it('should disable Next button on last page', () => {
      render(<Pagination currentPage={5} totalPages={5} onPageChange={vi.fn()} />);
      
      const nextButton = screen.getByRole('button', { name: /next/i });
      expect(nextButton).toBeDisabled();
    });

    it('should enable Next button when not on last page', () => {
      render(<Pagination currentPage={4} totalPages={5} onPageChange={vi.fn()} />);
      
      const nextButton = screen.getByRole('button', { name: /next/i });
      expect(nextButton).not.toBeDisabled();
    });

    it('should not call onPageChange when clicking disabled Previous button', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={1} totalPages={5} onPageChange={onPageChange} />);
      
      const previousButton = screen.getByRole('button', { name: /previous/i });
      await user.click(previousButton);
      
      expect(onPageChange).not.toHaveBeenCalled();
    });

    it('should not call onPageChange when clicking disabled Next button', async () => {
      const user = userEvent.setup();
      const onPageChange = vi.fn();
      
      render(<Pagination currentPage={5} totalPages={5} onPageChange={onPageChange} />);
      
      const nextButton = screen.getByRole('button', { name: /next/i });
      await user.click(nextButton);
      
      expect(onPageChange).not.toHaveBeenCalled();
    });
  });

  describe('Page Number Display Logic', () => {
    it('should show pages 1-4 and last page when on page 1 of many', () => {
      render(<Pagination currentPage={1} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 3' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 4' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 10' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Go to page 5' })).not.toBeInTheDocument();
    });

    it('should show first page and last 4 pages when on last page of many', () => {
      render(<Pagination currentPage={10} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 7' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 8' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 9' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 10' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Go to page 5' })).not.toBeInTheDocument();
    });

    it('should show first, last, and surrounding pages when in middle', () => {
      render(<Pagination currentPage={5} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 4' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 5' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 6' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 10' })).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<Pagination currentPage={2} totalPages={5} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('navigation', { name: /pagination/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /previous/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument();
    });

    it('should mark current page with aria-current', () => {
      render(<Pagination currentPage={3} totalPages={5} onPageChange={vi.fn()} />);
      
      const currentPageButton = screen.getByRole('button', { name: 'Go to page 3' });
      expect(currentPageButton).toHaveAttribute('aria-current', 'page');
    });

    it('should mark ellipsis as aria-hidden', () => {
      const { container } = render(
        <Pagination currentPage={5} totalPages={10} onPageChange={vi.fn()} />
      );
      
      const ellipsis = container.querySelectorAll('[aria-hidden="true"]');
      expect(ellipsis.length).toBeGreaterThan(0);
    });

    it('should have focus styles on buttons', () => {
      render(<Pagination currentPage={2} totalPages={5} onPageChange={vi.fn()} />);
      
      const pageButton = screen.getByRole('button', { name: 'Go to page 3' });
      expect(pageButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
    });
  });

  describe('Edge Cases', () => {
    it('should handle totalPages = 2', () => {
      render(<Pagination currentPage={1} totalPages={2} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 2' })).toBeInTheDocument();
      expect(screen.queryByText('...')).not.toBeInTheDocument();
    });

    it('should handle totalPages = 7 (boundary)', () => {
      render(<Pagination currentPage={4} totalPages={7} onPageChange={vi.fn()} />);
      
      // Should show all pages without ellipsis
      for (let i = 1; i <= 7; i++) {
        expect(screen.getByRole('button', { name: `Go to page ${i}` })).toBeInTheDocument();
      }
      expect(screen.queryByText('...')).not.toBeInTheDocument();
    });

    it('should handle totalPages = 8 (just over boundary)', () => {
      render(<Pagination currentPage={4} totalPages={8} onPageChange={vi.fn()} />);
      
      // Should show ellipsis (there will be 2 of them in this case)
      const ellipsis = screen.getAllByText('...');
      expect(ellipsis.length).toBeGreaterThan(0);
    });

    it('should handle currentPage at boundary (page 3)', () => {
      render(<Pagination currentPage={3} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 3' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 4' })).toBeInTheDocument();
    });

    it('should handle currentPage at boundary (page totalPages - 2)', () => {
      render(<Pagination currentPage={8} totalPages={10} onPageChange={vi.fn()} />);
      
      expect(screen.getByRole('button', { name: 'Go to page 7' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 8' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 9' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Go to page 10' })).toBeInTheDocument();
    });
  });
});
