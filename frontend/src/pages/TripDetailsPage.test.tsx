import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TripDetailsPage from './TripDetailsPage';

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('TripDetailsPage', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  const renderWithRouter = (tripId: string = '1') => {
    return render(
      <MemoryRouter initialEntries={[`/trips/${tripId}`]}>
        <Routes>
          <Route path="/trips/:tripId" element={<TripDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('should render loading state initially', () => {
    renderWithRouter();
    expect(screen.getByText(/loading trip details/i)).toBeInTheDocument();
  });

  it('should render trip details after loading', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    expect(screen.getByText(/experience the city of light/i)).toBeInTheDocument();
    expect(screen.getByText('$2,499')).toBeInTheDocument();
    expect(screen.getByText('7 days / 6 nights')).toBeInTheDocument();
  });

  it('should display rating with stars', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const ratingElement = screen.getByText('4.8');
    expect(ratingElement).toBeInTheDocument();
    
    const starContainer = screen.getByLabelText(/rating: 4\.8 out of 5 stars/i);
    expect(starContainer).toBeInTheDocument();
  });

  it('should render image gallery with navigation', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const mainImage = screen.getByAltText(/paris, france - image 1/i);
    expect(mainImage).toBeInTheDocument();

    const prevButton = screen.getByLabelText(/previous image/i);
    const nextButton = screen.getByLabelText(/next image/i);
    expect(prevButton).toBeInTheDocument();
    expect(nextButton).toBeInTheDocument();

    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('should navigate through images using next button', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const nextButton = screen.getByLabelText(/next image/i);
    
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    
    await user.click(nextButton);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    
    await user.click(nextButton);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    
    // Should wrap around to first image
    await user.click(nextButton);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('should navigate through images using previous button', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const prevButton = screen.getByLabelText(/previous image/i);
    
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    
    // Should wrap around to last image
    await user.click(prevButton);
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    
    await user.click(prevButton);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  it('should navigate to specific image when clicking thumbnail', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const thumbnail3 = screen.getByLabelText(/view image 3/i);
    await user.click(thumbnail3);
    
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('should toggle favorite status', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const favoriteButton = screen.getByLabelText(/add to favorites/i);
    expect(favoriteButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(favoriteButton);
    
    const updatedButton = screen.getByLabelText(/remove from favorites/i);
    expect(updatedButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(updatedButton);
    
    const finalButton = screen.getByLabelText(/add to favorites/i);
    expect(finalButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('should display itinerary with all days', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    expect(screen.getByText('Day-by-Day Itinerary')).toBeInTheDocument();
    
    expect(screen.getByText('Arrival & Eiffel Tower')).toBeInTheDocument();
    expect(screen.getByText('Louvre & Historic Paris')).toBeInTheDocument();
    expect(screen.getByText('Versailles Palace')).toBeInTheDocument();

    expect(screen.getByText('Airport transfer to hotel')).toBeInTheDocument();
    expect(screen.getByText('Guided tour of the Louvre Museum')).toBeInTheDocument();
    expect(screen.getByText('Day trip to Palace of Versailles')).toBeInTheDocument();
  });

  it('should display pricing and trip details in sidebar', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    expect(screen.getByText('Price per person')).toBeInTheDocument();
    expect(screen.getByText('$2,499')).toBeInTheDocument();
    expect(screen.getByText('7 days / 6 nights')).toBeInTheDocument();
    expect(screen.getByText('All group sizes')).toBeInTheDocument();
    expect(screen.getByText('Accommodation included')).toBeInTheDocument();
    expect(screen.getByText('Flexible cancellation')).toBeInTheDocument();
  });

  it('should navigate to booking page when clicking Book Now', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const bookButton = screen.getByRole('button', { name: /book now/i });
    await user.click(bookButton);

    expect(mockNavigate).toHaveBeenCalledWith('/trips/1/book');
  });

  it('should show not found message for invalid trip ID', async () => {
    renderWithRouter('999');

    await waitFor(() => {
      expect(screen.getByText('Trip Not Found')).toBeInTheDocument();
    });

    expect(screen.getByText(/the trip you're looking for doesn't exist/i)).toBeInTheDocument();
    
    const backButton = screen.getByRole('button', { name: /back to search/i });
    expect(backButton).toBeInTheDocument();
  });

  it('should navigate to search page when clicking back button on not found page', async () => {
    const user = userEvent.setup();
    renderWithRouter('999');

    await waitFor(() => {
      expect(screen.getByText('Trip Not Found')).toBeInTheDocument();
    });

    const backButton = screen.getByRole('button', { name: /back to search/i });
    await user.click(backButton);

    expect(mockNavigate).toHaveBeenCalledWith('/search');
  });

  it('should have accessible image gallery controls', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const prevButton = screen.getByLabelText(/previous image/i);
    const nextButton = screen.getByLabelText(/next image/i);

    expect(prevButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
    expect(nextButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
  });

  it('should have accessible favorite button', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const favoriteButton = screen.getByLabelText(/add to favorites/i);
    expect(favoriteButton).toHaveAttribute('aria-pressed');
    expect(favoriteButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
  });

  it('should have accessible book now button', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const bookButton = screen.getByRole('button', { name: /book now/i });
    expect(bookButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
  });

  it('should display all itinerary activities with checkmarks', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const activities = [
      'Airport transfer to hotel',
      'Check-in and welcome briefing',
      'Evening visit to Eiffel Tower',
      'Seine River cruise',
    ];

    activities.forEach(activity => {
      expect(screen.getByText(activity)).toBeInTheDocument();
    });
  });

  it('should render responsive layout classes', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const mainContainer = screen.getByText('Paris, France').closest('.container');
    expect(mainContainer).toHaveClass('mx-auto', 'px-4');
  });

  it('should display cancellation policy', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    expect(screen.getByText(/free cancellation up to 24 hours before departure/i)).toBeInTheDocument();
  });

  it('should render all thumbnail images', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const thumbnail1 = screen.getByLabelText(/view image 1/i);
    const thumbnail2 = screen.getByLabelText(/view image 2/i);
    const thumbnail3 = screen.getByLabelText(/view image 3/i);

    expect(thumbnail1).toBeInTheDocument();
    expect(thumbnail2).toBeInTheDocument();
    expect(thumbnail3).toBeInTheDocument();
  });

  it('should highlight active thumbnail', async () => {
    const user = userEvent.setup();
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const thumbnail2 = screen.getByLabelText(/view image 2/i);
    await user.click(thumbnail2);

    expect(thumbnail2).toHaveClass('border-blue-600');
  });

  it('should display day numbers in itinerary', async () => {
    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Paris, France')).toBeInTheDocument();
    });

    const itinerarySection = screen.getByText('Day-by-Day Itinerary').closest('div');
    expect(itinerarySection).toBeInTheDocument();

    const dayNumbers = within(itinerarySection!).getAllByText(/^[1-3]$/);
    expect(dayNumbers).toHaveLength(3);
  });
});
