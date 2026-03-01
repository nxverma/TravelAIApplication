import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ItineraryDisplay, { ItineraryDay } from './ItineraryDisplay';

describe('ItineraryDisplay', () => {
  const mockItinerary: ItineraryDay[] = [
    {
      day: 1,
      title: 'Arrival & Eiffel Tower',
      activities: [
        'Airport transfer to hotel',
        'Check-in and welcome briefing',
        'Evening visit to Eiffel Tower',
      ],
    },
    {
      day: 2,
      title: 'Louvre & Historic Paris',
      activities: [
        'Guided tour of the Louvre Museum',
        'Lunch at a traditional bistro',
      ],
    },
  ];

  describe('Rendering', () => {
    it('renders the component with heading', () => {
      render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      expect(screen.getByText('Day-by-Day Itinerary')).toBeInTheDocument();
    });

    it('renders all itinerary days', () => {
      render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      expect(screen.getByText('Arrival & Eiffel Tower')).toBeInTheDocument();
      expect(screen.getByText('Louvre & Historic Paris')).toBeInTheDocument();
    });

    it('renders day numbers in badges', () => {
      render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const dayBadges = screen.getAllByText(/^[0-9]+$/);
      expect(dayBadges).toHaveLength(2);
      expect(dayBadges[0]).toHaveTextContent('1');
      expect(dayBadges[1]).toHaveTextContent('2');
    });

    it('renders all activities for each day', () => {
      render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      expect(screen.getByText('Airport transfer to hotel')).toBeInTheDocument();
      expect(screen.getByText('Check-in and welcome briefing')).toBeInTheDocument();
      expect(screen.getByText('Evening visit to Eiffel Tower')).toBeInTheDocument();
      expect(screen.getByText('Guided tour of the Louvre Museum')).toBeInTheDocument();
      expect(screen.getByText('Lunch at a traditional bistro')).toBeInTheDocument();
    });

    it('renders checkmark icons for activities', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      // Count SVG checkmark icons (5 activities total)
      const checkmarks = container.querySelectorAll('svg path[d*="M5 13l4 4L19 7"]');
      expect(checkmarks).toHaveLength(5);
    });
  });

  describe('Styling', () => {
    it('applies default styling classes', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass('bg-white', 'rounded-lg', 'shadow-md', 'p-6');
    });

    it('applies custom className prop', () => {
      const { container } = render(
        <ItineraryDisplay itinerary={mockItinerary} className="custom-class" />
      );
      
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass('custom-class');
    });

    it('applies blue border to day sections', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const daySections = container.querySelectorAll('.border-l-4.border-blue-600');
      expect(daySections).toHaveLength(2);
    });

    it('applies blue background to day badges', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const dayBadges = container.querySelectorAll('.bg-blue-600.text-white.rounded-full');
      expect(dayBadges).toHaveLength(2);
    });
  });

  describe('Edge Cases', () => {
    it('renders empty itinerary without errors', () => {
      render(<ItineraryDisplay itinerary={[]} />);
      
      expect(screen.getByText('Day-by-Day Itinerary')).toBeInTheDocument();
    });

    it('renders single day itinerary', () => {
      const singleDay: ItineraryDay[] = [
        {
          day: 1,
          title: 'Day Trip',
          activities: ['Morning activity', 'Afternoon activity'],
        },
      ];

      render(<ItineraryDisplay itinerary={singleDay} />);
      
      expect(screen.getByText('Day Trip')).toBeInTheDocument();
      expect(screen.getByText('Morning activity')).toBeInTheDocument();
      expect(screen.getByText('Afternoon activity')).toBeInTheDocument();
    });

    it('renders day with no activities', () => {
      const noActivities: ItineraryDay[] = [
        {
          day: 1,
          title: 'Free Day',
          activities: [],
        },
      ];

      render(<ItineraryDisplay itinerary={noActivities} />);
      
      expect(screen.getByText('Free Day')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    it('renders day with single activity', () => {
      const singleActivity: ItineraryDay[] = [
        {
          day: 1,
          title: 'Arrival',
          activities: ['Airport transfer'],
        },
      ];

      render(<ItineraryDisplay itinerary={singleActivity} />);
      
      expect(screen.getByText('Airport transfer')).toBeInTheDocument();
    });

    it('handles long activity descriptions', () => {
      const longActivity: ItineraryDay[] = [
        {
          day: 1,
          title: 'Full Day Tour',
          activities: [
            'This is a very long activity description that contains multiple details about what will happen during this particular activity including timing, location, and special instructions for participants',
          ],
        },
      ];

      render(<ItineraryDisplay itinerary={longActivity} />);
      
      const activityText = screen.getByText(/This is a very long activity description/);
      expect(activityText).toBeInTheDocument();
    });

    it('handles large day numbers', () => {
      const largeDayNumber: ItineraryDay[] = [
        {
          day: 99,
          title: 'Final Day',
          activities: ['Departure'],
        },
      ];

      render(<ItineraryDisplay itinerary={largeDayNumber} />);
      
      expect(screen.getByText('99')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('uses semantic HTML structure', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      // Check for heading hierarchy
      const h2 = container.querySelector('h2');
      expect(h2).toBeInTheDocument();
      expect(h2).toHaveTextContent('Day-by-Day Itinerary');

      const h3Elements = container.querySelectorAll('h3');
      expect(h3Elements).toHaveLength(2);
    });

    it('uses list elements for activities', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const lists = container.querySelectorAll('ul');
      expect(lists).toHaveLength(2);

      const listItems = container.querySelectorAll('li');
      expect(listItems).toHaveLength(5);
    });

    it('hides decorative icons from screen readers', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const icons = container.querySelectorAll('svg[aria-hidden="true"]');
      expect(icons.length).toBeGreaterThan(0);
    });
  });

  describe('Responsive Design', () => {
    it('applies responsive spacing classes', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const dayContainer = container.querySelector('.space-y-6');
      expect(dayContainer).toBeInTheDocument();
    });

    it('uses flexible layout for day headers', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const dayHeaders = container.querySelectorAll('.flex.items-center.gap-3');
      expect(dayHeaders).toHaveLength(2);
    });
  });

  describe('Visual Indicators', () => {
    it('renders day badges with correct styling', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const badges = container.querySelectorAll('.w-10.h-10.bg-blue-600.text-white.rounded-full');
      expect(badges).toHaveLength(2);
      
      badges.forEach((badge, index) => {
        expect(badge).toHaveClass('flex', 'items-center', 'justify-center', 'font-bold');
      });
    });

    it('renders checkmarks with correct color', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const checkmarks = container.querySelectorAll('svg.text-blue-600');
      expect(checkmarks.length).toBeGreaterThan(0);
    });

    it('applies last:pb-0 to remove padding from last day', () => {
      const { container } = render(<ItineraryDisplay itinerary={mockItinerary} />);
      
      const daySections = container.querySelectorAll('.border-l-4.border-blue-600.pl-6.pb-6.last\\:pb-0');
      expect(daySections).toHaveLength(2);
    });
  });

  describe('Content Structure', () => {
    it('maintains correct order of days', () => {
      const multiDay: ItineraryDay[] = [
        { day: 1, title: 'Day One', activities: ['Activity 1'] },
        { day: 2, title: 'Day Two', activities: ['Activity 2'] },
        { day: 3, title: 'Day Three', activities: ['Activity 3'] },
      ];

      render(<ItineraryDisplay itinerary={multiDay} />);
      
      const titles = screen.getAllByRole('heading', { level: 3 });
      expect(titles[0]).toHaveTextContent('Day One');
      expect(titles[1]).toHaveTextContent('Day Two');
      expect(titles[2]).toHaveTextContent('Day Three');
    });

    it('maintains correct order of activities within a day', () => {
      const orderedActivities: ItineraryDay[] = [
        {
          day: 1,
          title: 'Test Day',
          activities: ['First', 'Second', 'Third', 'Fourth'],
        },
      ];

      render(<ItineraryDisplay itinerary={orderedActivities} />);
      
      const activities = screen.getAllByRole('listitem');
      expect(activities[0]).toHaveTextContent('First');
      expect(activities[1]).toHaveTextContent('Second');
      expect(activities[2]).toHaveTextContent('Third');
      expect(activities[3]).toHaveTextContent('Fourth');
    });
  });
});
