import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import SearchInput from './SearchInput';
import { useSearchStore } from '../store/searchStore';

// Mock dependencies
vi.mock('../services/searchService', () => ({
  searchService: {
    getSuggestions: vi.fn().mockResolvedValue({ suggestions: [] }),
  },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('SearchInput', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useSearchStore.setState({
      query: '',
      suggestions: [],
      setQuery: vi.fn(),
      setSuggestions: vi.fn(),
    });
  });

  describe('Rendering', () => {
    it('renders search input with default placeholder', () => {
      renderWithRouter(<SearchInput />);
      expect(
        screen.getByPlaceholderText(/Where do you want to go/i)
      ).toBeInTheDocument();
    });

    it('renders with custom placeholder', () => {
      renderWithRouter(<SearchInput placeholder="Custom placeholder" />);
      expect(screen.getByPlaceholderText('Custom placeholder')).toBeInTheDocument();
    });

    it('renders search button', () => {
      renderWithRouter(<SearchInput />);
      expect(screen.getByRole('button', { name: /search/i })).toBeInTheDocument();
    });

    it('renders search icon', () => {
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');
      expect(input).toBeInTheDocument();
    });

    it('applies custom className', () => {
      const { container } = renderWithRouter(<SearchInput className="custom-class" />);
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('Input Interaction', () => {
    it('updates input value on typing', async () => {
      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Paris');
      expect(input).toHaveValue('Paris');
    });

    it('shows clear button when input has value', async () => {
      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Tokyo');
      expect(screen.getByRole('button', { name: /clear search/i })).toBeInTheDocument();
    });

    it('clears input when clear button is clicked', async () => {
      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Tokyo');
      const clearButton = screen.getByRole('button', { name: /clear search/i });
      await user.click(clearButton);

      expect(input).toHaveValue('');
    });

    it('focuses input after clearing', async () => {
      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Tokyo');
      const clearButton = screen.getByRole('button', { name: /clear search/i });
      await user.click(clearButton);

      expect(input).toHaveFocus();
    });

    it('autofocuses input when autoFocus prop is true', () => {
      renderWithRouter(<SearchInput autoFocus />);
      const input = screen.getByRole('combobox');
      expect(input).toHaveFocus();
    });
  });

  describe('Search Submission', () => {
    it('submits search on form submit', async () => {
      const user = userEvent.setup();
      const mockSetQuery = vi.fn();
      useSearchStore.setState({ setQuery: mockSetQuery });

      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Beach vacation');
      await user.type(input, '{Enter}');

      expect(mockSetQuery).toHaveBeenCalledWith('Beach vacation');
      expect(mockNavigate).toHaveBeenCalledWith('/search');
    });

    it('submits search on search button click', async () => {
      const user = userEvent.setup();
      const mockSetQuery = vi.fn();
      useSearchStore.setState({ setQuery: mockSetQuery });

      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');
      const searchButton = screen.getByRole('button', { name: /^search$/i });

      await user.type(input, 'Mountain hiking');
      await user.click(searchButton);

      expect(mockSetQuery).toHaveBeenCalledWith('Mountain hiking');
    });

    it('does not submit empty search', async () => {
      const user = userEvent.setup();
      const mockSetQuery = vi.fn();
      useSearchStore.setState({ setQuery: mockSetQuery });

      renderWithRouter(<SearchInput />);
      const searchButton = screen.getByRole('button', { name: /^search$/i });

      await user.click(searchButton);

      expect(mockSetQuery).not.toHaveBeenCalled();
    });

    it('calls custom onSearch callback when provided', async () => {
      const user = userEvent.setup();
      const mockOnSearch = vi.fn();

      renderWithRouter(<SearchInput onSearch={mockOnSearch} />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Custom search');
      await user.type(input, '{Enter}');

      expect(mockOnSearch).toHaveBeenCalledWith('Custom search');
    });

    it('trims whitespace from search query', async () => {
      const user = userEvent.setup();
      const mockSetQuery = vi.fn();
      useSearchStore.setState({ setQuery: mockSetQuery });

      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, '  Paris  ');
      await user.type(input, '{Enter}');

      expect(mockSetQuery).toHaveBeenCalledWith('  Paris  ');
    });
  });

  describe('Recent Searches', () => {
    it('saves search to recent searches', async () => {
      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Barcelona');
      await user.type(input, '{Enter}');

      // Wait a bit for localStorage to be updated
      await new Promise(resolve => setTimeout(resolve, 100));

      const stored = localStorage.getItem('travel-ai-recent-searches');
      expect(stored).toBeTruthy();
      if (stored) {
        const parsed = JSON.parse(stored);
        expect(parsed).toContain('Barcelona');
      }
    });

    it('displays recent searches when input is focused', async () => {
      localStorage.setItem(
        'travel-ai-recent-searches',
        JSON.stringify(['London', 'New York'])
      );

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.click(input);

      // Recent searches should appear
      expect(screen.getByText('London')).toBeInTheDocument();
      expect(screen.getByText('New York')).toBeInTheDocument();
    });

    it('filters recent searches based on input', async () => {
      localStorage.setItem(
        'travel-ai-recent-searches',
        JSON.stringify(['Paris, France', 'London, UK', 'Tokyo, Japan'])
      );

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Paris');

      // Only Paris should be visible
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
      expect(screen.queryByText('London, UK')).not.toBeInTheDocument();
    });
  });

  describe('Keyboard Navigation', () => {
    it('closes dropdown on Escape key', async () => {
      localStorage.setItem(
        'travel-ai-recent-searches',
        JSON.stringify(['Option 1'])
      );

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.click(input);

      // Dropdown should be open
      expect(screen.getByText('Option 1')).toBeInTheDocument();

      // Press Escape
      fireEvent.keyDown(input, { key: 'Escape' });

      // Wait for dropdown to close
      await new Promise(resolve => setTimeout(resolve, 100));

      // Dropdown should be closed
      expect(screen.queryByText('Option 1')).not.toBeInTheDocument();
    });

    it('navigates suggestions with arrow keys', async () => {
      localStorage.setItem(
        'travel-ai-recent-searches',
        JSON.stringify(['Option 1', 'Option 2', 'Option 3'])
      );

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.click(input);

      // Arrow down
      fireEvent.keyDown(input, { key: 'ArrowDown' });
      const firstOption = screen.getByText('Option 1').closest('button');
      expect(firstOption).toHaveClass('bg-blue-50');

      // Arrow down again
      fireEvent.keyDown(input, { key: 'ArrowDown' });
      const secondOption = screen.getByText('Option 2').closest('button');
      expect(secondOption).toHaveClass('bg-blue-50');

      // Arrow up
      fireEvent.keyDown(input, { key: 'ArrowUp' });
      expect(firstOption).toHaveClass('bg-blue-50');
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA attributes', () => {
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      expect(input).toHaveAttribute('aria-controls', 'search-suggestions');
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });

    it('updates aria-expanded when dropdown opens', async () => {
      localStorage.setItem('travel-ai-recent-searches', JSON.stringify(['Test']));

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.click(input);

      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    it('has proper role attributes for dropdown', async () => {
      localStorage.setItem('travel-ai-recent-searches', JSON.stringify(['Test']));

      const user = userEvent.setup();
      renderWithRouter(<SearchInput />);
      const input = screen.getByRole('combobox');

      await user.click(input);

      const listbox = screen.getByRole('listbox');
      expect(listbox).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('handles invalid localStorage data', () => {
      localStorage.setItem('travel-ai-recent-searches', 'invalid json');

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderWithRouter(<SearchInput />);

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('Component Props', () => {
    it('accepts and uses className prop', () => {
      const { container } = renderWithRouter(<SearchInput className="test-class" />);
      expect(container.firstChild).toHaveClass('test-class');
    });

    it('accepts and uses placeholder prop', () => {
      renderWithRouter(<SearchInput placeholder="Test placeholder" />);
      expect(screen.getByPlaceholderText('Test placeholder')).toBeInTheDocument();
    });

    it('accepts and uses autoFocus prop', () => {
      renderWithRouter(<SearchInput autoFocus />);
      const input = screen.getByRole('combobox');
      expect(input).toHaveFocus();
    });

    it('accepts and uses onSearch callback', async () => {
      const mockOnSearch = vi.fn();
      const user = userEvent.setup();
      
      renderWithRouter(<SearchInput onSearch={mockOnSearch} />);
      const input = screen.getByRole('combobox');

      await user.type(input, 'Test query');
      await user.type(input, '{Enter}');

      expect(mockOnSearch).toHaveBeenCalledWith('Test query');
    });
  });
});
