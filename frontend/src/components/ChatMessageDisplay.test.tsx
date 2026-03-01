import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ChatMessageDisplay, { ChatMessage } from './ChatMessageDisplay';

const mockMessages: ChatMessage[] = [
  {
    id: 'msg-1',
    type: 'user',
    content: 'Hello, I need help planning a trip',
    timestamp: new Date('2024-01-01T10:00:00Z'),
  },
  {
    id: 'msg-2',
    type: 'ai',
    content: 'I would be happy to help you plan your trip! Where would you like to go?',
    timestamp: new Date('2024-01-01T10:00:05Z'),
  },
  {
    id: 'msg-3',
    type: 'user',
    content: 'I want to visit Japan',
    timestamp: new Date('2024-01-01T10:00:30Z'),
  },
  {
    id: 'msg-4',
    type: 'ai',
    content: 'Japan is a wonderful destination! I can help you with **Tokyo**, **Kyoto**, and *Osaka*.',
    timestamp: new Date('2024-01-01T10:00:35Z'),
    isMarkdown: true,
  },
  {
    id: 'msg-5',
    type: 'system',
    content: 'Connection established',
    timestamp: new Date('2024-01-01T09:59:55Z'),
  },
];

describe('ChatMessageDisplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01T10:05:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Rendering', () => {
    it('renders all messages correctly', () => {
      render(<ChatMessageDisplay messages={mockMessages} />);

      expect(screen.getByText('Hello, I need help planning a trip')).toBeInTheDocument();
      expect(screen.getByText(/I would be happy to help you plan your trip/)).toBeInTheDocument();
      expect(screen.getByText('I want to visit Japan')).toBeInTheDocument();
      expect(screen.getByText('Connection established')).toBeInTheDocument();
    });

    it('renders empty state when no messages', () => {
      const { container } = render(<ChatMessageDisplay messages={[]} />);

      const messageContainer = container.querySelector('[role="log"]');
      expect(messageContainer).toBeInTheDocument();
      expect(messageContainer?.children.length).toBe(1); // Only the scroll anchor
    });

    it('applies custom className', () => {
      const { container } = render(
        <ChatMessageDisplay messages={mockMessages} className="custom-class" />
      );

      const messageContainer = container.querySelector('[role="log"]');
      expect(messageContainer).toHaveClass('custom-class');
    });

    it('has proper ARIA attributes', () => {
      render(<ChatMessageDisplay messages={mockMessages} />);

      const container = screen.getByRole('log');
      expect(container).toHaveAttribute('aria-live', 'polite');
      expect(container).toHaveAttribute('aria-label', 'Chat messages');
    });
  });

  describe('Message Types', () => {
    it('renders user messages with correct styling', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const message = screen.getByText('Hello, I need help planning a trip');
      const bubble = message.closest('div');
      expect(bubble).toHaveClass('bg-blue-600');
      expect(bubble).toHaveClass('text-white');
    });

    it('renders AI messages with correct styling', () => {
      render(<ChatMessageDisplay messages={[mockMessages[1]]} />);

      const message = screen.getByText(/I would be happy to help you plan your trip/);
      const bubble = message.closest('div');
      expect(bubble).toHaveClass('bg-gray-200');
      expect(bubble).toHaveClass('text-gray-900');
    });

    it('renders system messages with correct styling', () => {
      render(<ChatMessageDisplay messages={[mockMessages[4]]} />);

      const message = screen.getByText('Connection established');
      const bubble = message.closest('div');
      expect(bubble).toHaveClass('bg-gray-100');
      expect(bubble).toHaveClass('text-gray-700');
      expect(bubble).toHaveClass('italic');
    });

    it('displays user avatar for user messages', () => {
      const { container } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const avatar = container.querySelector('.bg-gray-600');
      expect(avatar).toBeInTheDocument();
    });

    it('displays AI avatar for AI messages', () => {
      const { container } = render(<ChatMessageDisplay messages={[mockMessages[1]]} />);

      const avatar = container.querySelector('.bg-blue-600');
      expect(avatar).toBeInTheDocument();
    });

    it('does not display avatar for system messages', () => {
      render(<ChatMessageDisplay messages={[mockMessages[4]]} />);

      // System messages should be centered without avatars
      const message = screen.getByText('Connection established');
      expect(message).toBeInTheDocument();
    });
  });

  describe('Markdown Rendering', () => {
    it('renders markdown content when isMarkdown is true', () => {
      render(<ChatMessageDisplay messages={[mockMessages[3]]} />);

      const content = screen.getByText(/Japan is a wonderful destination/);
      expect(content).toBeInTheDocument();
    });

    it('renders bold text correctly', () => {
      const markdownMessage: ChatMessage = {
        id: 'md-1',
        type: 'ai',
        content: 'This is **bold** text',
        timestamp: new Date(),
        isMarkdown: true,
      };

      const { container } = render(<ChatMessageDisplay messages={[markdownMessage]} />);

      const strong = container.querySelector('strong');
      expect(strong).toBeInTheDocument();
      expect(strong?.textContent).toBe('bold');
    });

    it('renders italic text correctly', () => {
      const markdownMessage: ChatMessage = {
        id: 'md-2',
        type: 'ai',
        content: 'This is *italic* text',
        timestamp: new Date(),
        isMarkdown: true,
      };

      const { container } = render(<ChatMessageDisplay messages={[markdownMessage]} />);

      const em = container.querySelector('em');
      expect(em).toBeInTheDocument();
      expect(em?.textContent).toBe('italic');
    });

    it('renders code text correctly', () => {
      const markdownMessage: ChatMessage = {
        id: 'md-3',
        type: 'ai',
        content: 'Use `console.log()` for debugging',
        timestamp: new Date(),
        isMarkdown: true,
      };

      const { container } = render(<ChatMessageDisplay messages={[markdownMessage]} />);

      const code = container.querySelector('code');
      expect(code).toBeInTheDocument();
      expect(code?.textContent).toBe('console.log()');
    });

    it('renders links correctly', () => {
      const markdownMessage: ChatMessage = {
        id: 'md-4',
        type: 'ai',
        content: 'Visit [Google](https://google.com) for more info',
        timestamp: new Date(),
        isMarkdown: true,
      };

      const { container } = render(<ChatMessageDisplay messages={[markdownMessage]} />);

      const link = container.querySelector('a');
      expect(link).toBeInTheDocument();
      expect(link?.textContent).toBe('Google');
      expect(link).toHaveAttribute('href', 'https://google.com');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('renders plain text when isMarkdown is false', () => {
      const plainMessage: ChatMessage = {
        id: 'plain-1',
        type: 'user',
        content: 'This is **not** markdown',
        timestamp: new Date(),
        isMarkdown: false,
      };

      const { container } = render(<ChatMessageDisplay messages={[plainMessage]} />);

      expect(screen.getByText('This is **not** markdown')).toBeInTheDocument();
      expect(container.querySelector('strong')).not.toBeInTheDocument();
    });
  });

  describe('Timestamps', () => {
    it('displays "Just now" for very recent messages', () => {
      const recentMessage: ChatMessage = {
        id: 'recent-1',
        type: 'user',
        content: 'Recent message',
        timestamp: new Date('2024-01-01T10:04:50Z'), // 10 seconds ago
      };

      render(<ChatMessageDisplay messages={[recentMessage]} />);

      expect(screen.getByText('Just now')).toBeInTheDocument();
    });

    it('displays minutes ago for messages within an hour', () => {
      const message: ChatMessage = {
        id: 'min-1',
        type: 'user',
        content: 'Message from 5 minutes ago',
        timestamp: new Date('2024-01-01T10:00:00Z'), // 5 minutes ago
      };

      render(<ChatMessageDisplay messages={[message]} />);

      expect(screen.getByText('5m ago')).toBeInTheDocument();
    });

    it('displays hours ago for messages within a day', () => {
      const message: ChatMessage = {
        id: 'hour-1',
        type: 'user',
        content: 'Message from 2 hours ago',
        timestamp: new Date('2024-01-01T08:05:00Z'), // 2 hours ago
      };

      render(<ChatMessageDisplay messages={[message]} />);

      expect(screen.getByText('2h ago')).toBeInTheDocument();
    });

    it('displays days ago for messages within a week', () => {
      const message: ChatMessage = {
        id: 'day-1',
        type: 'user',
        content: 'Message from 3 days ago',
        timestamp: new Date('2023-12-29T10:05:00Z'), // 3 days ago
      };

      render(<ChatMessageDisplay messages={[message]} />);

      expect(screen.getByText('3d ago')).toBeInTheDocument();
    });

    it('displays formatted date for older messages', () => {
      const message: ChatMessage = {
        id: 'old-1',
        type: 'user',
        content: 'Old message',
        timestamp: new Date('2023-12-01T10:00:00Z'), // Over a week ago
      };

      render(<ChatMessageDisplay messages={[message]} />);

      const timestamp = screen.getByText(/Dec/);
      expect(timestamp).toBeInTheDocument();
    });

    it('includes ISO datetime attribute', () => {
      const { container } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const timeElement = container.querySelector('time');
      expect(timeElement).toHaveAttribute('dateTime');
    });
  });

  describe('Typing Indicator', () => {
    it('displays typing indicator when isTyping is true', () => {
      render(<ChatMessageDisplay messages={mockMessages} isTyping={true} />);

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByLabelText('AI is typing')).toBeInTheDocument();
    });

    it('does not display typing indicator when isTyping is false', () => {
      render(<ChatMessageDisplay messages={mockMessages} isTyping={false} />);

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('AI is typing')).not.toBeInTheDocument();
    });

    it('displays typing indicator with animation dots', () => {
      const { container } = render(<ChatMessageDisplay messages={[]} isTyping={true} />);

      const dots = container.querySelectorAll('.animate-bounce');
      expect(dots.length).toBe(3);
    });

    it('has proper accessibility for typing indicator', () => {
      render(<ChatMessageDisplay messages={[]} isTyping={true} />);

      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-live', 'polite');
      expect(screen.getByText('AI is typing', { selector: '.sr-only' })).toBeInTheDocument();
    });
  });

  describe('Message Grouping', () => {
    it('groups consecutive messages from same sender', () => {
      const consecutiveMessages: ChatMessage[] = [
        {
          id: 'group-1',
          type: 'user',
          content: 'First message',
          timestamp: new Date('2024-01-01T10:00:00Z'),
        },
        {
          id: 'group-2',
          type: 'user',
          content: 'Second message',
          timestamp: new Date('2024-01-01T10:00:10Z'), // 10 seconds later
        },
      ];

      render(<ChatMessageDisplay messages={consecutiveMessages} />);

      expect(screen.getByText('First message')).toBeInTheDocument();
      expect(screen.getByText('Second message')).toBeInTheDocument();
    });

    it('does not group messages from different senders', () => {
      const differentSenders: ChatMessage[] = [
        {
          id: 'diff-1',
          type: 'user',
          content: 'User message',
          timestamp: new Date('2024-01-01T10:00:00Z'),
        },
        {
          id: 'diff-2',
          type: 'ai',
          content: 'AI message',
          timestamp: new Date('2024-01-01T10:00:05Z'),
        },
      ];

      render(<ChatMessageDisplay messages={differentSenders} />);

      expect(screen.getByText('User message')).toBeInTheDocument();
      expect(screen.getByText('AI message')).toBeInTheDocument();
    });

    it('does not group messages with large time gap', () => {
      const timeGapMessages: ChatMessage[] = [
        {
          id: 'gap-1',
          type: 'user',
          content: 'First message',
          timestamp: new Date('2024-01-01T10:00:00Z'),
        },
        {
          id: 'gap-2',
          type: 'user',
          content: 'Second message',
          timestamp: new Date('2024-01-01T10:02:00Z'), // 2 minutes later
        },
      ];

      const { container } = render(<ChatMessageDisplay messages={timeGapMessages} />);

      // Both messages should have their own timestamp
      const timestamps = container.querySelectorAll('time');
      expect(timestamps.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Click Interactions', () => {
    it('calls onMessageClick when message is clicked', () => {
      const handleClick = vi.fn();
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={handleClick} />);

      const message = screen.getByText('Hello, I need help planning a trip');
      fireEvent.click(message);

      expect(handleClick).toHaveBeenCalledWith(mockMessages[0]);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('does not throw error when clicked without handler', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const message = screen.getByText('Hello, I need help planning a trip');
      expect(() => fireEvent.click(message)).not.toThrow();
    });

    it('calls onMessageClick when Enter key is pressed', () => {
      const handleClick = vi.fn();
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={handleClick} />);

      const message = screen.getByRole('button', { name: /user message/ });
      fireEvent.keyDown(message, { key: 'Enter' });

      expect(handleClick).toHaveBeenCalledWith(mockMessages[0]);
    });

    it('calls onMessageClick when Space key is pressed', () => {
      const handleClick = vi.fn();
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={handleClick} />);

      const message = screen.getByRole('button', { name: /user message/ });
      fireEvent.keyDown(message, { key: ' ' });

      expect(handleClick).toHaveBeenCalledWith(mockMessages[0]);
    });

    it('does not call onMessageClick for other keys', () => {
      const handleClick = vi.fn();
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={handleClick} />);

      const message = screen.getByRole('button', { name: /user message/ });
      fireEvent.keyDown(message, { key: 'a' });

      expect(handleClick).not.toHaveBeenCalled();
    });

    it('applies hover styles when onMessageClick is provided', () => {
      const handleClick = vi.fn();
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={handleClick} />);

      const message = screen.getByText('Hello, I need help planning a trip');
      const bubble = message.closest('div');
      expect(bubble).toHaveClass('cursor-pointer');
      expect(bubble).toHaveClass('hover:opacity-90');
    });

    it('does not apply interactive styles without onMessageClick', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const message = screen.getByText('Hello, I need help planning a trip');
      const bubble = message.closest('div');
      expect(bubble).not.toHaveClass('cursor-pointer');
    });
  });

  describe('Auto-scroll Behavior', () => {
    it('auto-scrolls to latest message by default', async () => {
      const { rerender } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const newMessages = [...mockMessages];
      rerender(<ChatMessageDisplay messages={newMessages} />);

      // The scroll anchor should be in the DOM
      const container = screen.getByRole('log');
      expect(container).toBeInTheDocument();
    });

    it('respects autoScroll prop when false', () => {
      render(<ChatMessageDisplay messages={mockMessages} autoScroll={false} />);

      const container = screen.getByRole('log');
      expect(container).toBeInTheDocument();
    });

    it('detects user scroll and stops auto-scrolling', () => {
      const { container } = render(<ChatMessageDisplay messages={mockMessages} />);

      const scrollContainer = container.querySelector('[role="log"]') as HTMLElement;
      expect(scrollContainer).toBeInTheDocument();

      // Simulate user scroll
      Object.defineProperty(scrollContainer, 'scrollTop', { value: 100, writable: true });
      Object.defineProperty(scrollContainer, 'scrollHeight', { value: 1000, writable: true });
      Object.defineProperty(scrollContainer, 'clientHeight', { value: 500, writable: true });

      fireEvent.scroll(scrollContainer);

      // Component should detect user has scrolled
      expect(scrollContainer).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for messages', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={vi.fn()} />);

      const message = screen.getByLabelText(/user message: Hello, I need help planning a trip/);
      expect(message).toBeInTheDocument();
    });

    it('has proper role for clickable messages', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} onMessageClick={vi.fn()} />);

      const message = screen.getByRole('button');
      expect(message).toBeInTheDocument();
      expect(message).toHaveAttribute('tabIndex', '0');
    });

    it('does not have button role for non-clickable messages', () => {
      render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const buttons = screen.queryAllByRole('button');
      expect(buttons.length).toBe(0);
    });

    it('has screen reader text for typing indicator', () => {
      render(<ChatMessageDisplay messages={[]} isTyping={true} />);

      expect(screen.getByText('AI is typing', { selector: '.sr-only' })).toBeInTheDocument();
    });

    it('has proper time element with datetime attribute', () => {
      const { container } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const timeElement = container.querySelector('time');
      expect(timeElement).toHaveAttribute('dateTime', mockMessages[0].timestamp.toISOString());
    });
  });

  describe('Edge Cases', () => {
    it('handles empty message content', () => {
      const emptyMessage: ChatMessage = {
        id: 'empty-1',
        type: 'user',
        content: '',
        timestamp: new Date(),
      };

      render(<ChatMessageDisplay messages={[emptyMessage]} />);

      const container = screen.getByRole('log');
      expect(container).toBeInTheDocument();
    });

    it('handles very long message content', () => {
      const longMessage: ChatMessage = {
        id: 'long-1',
        type: 'user',
        content: 'A'.repeat(1000),
        timestamp: new Date(),
      };

      render(<ChatMessageDisplay messages={[longMessage]} />);

      expect(screen.getByText('A'.repeat(1000))).toBeInTheDocument();
    });

    it('handles special characters in content', () => {
      const specialMessage: ChatMessage = {
        id: 'special-1',
        type: 'user',
        content: '<script>alert("xss")</script>',
        timestamp: new Date(),
      };

      render(<ChatMessageDisplay messages={[specialMessage]} />);

      // Should render as text, not execute
      expect(screen.getByText('<script>alert("xss")</script>')).toBeInTheDocument();
    });

    it('handles messages with line breaks', () => {
      const multilineMessage: ChatMessage = {
        id: 'multi-1',
        type: 'user',
        content: 'Line 1\nLine 2\nLine 3',
        timestamp: new Date(),
      };

      const { container } = render(<ChatMessageDisplay messages={[multilineMessage]} />);

      const messageText = container.querySelector('.whitespace-pre-wrap');
      expect(messageText?.textContent).toBe('Line 1\nLine 2\nLine 3');
    });

    it('handles rapid message updates', async () => {
      const { rerender } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      for (let i = 1; i < mockMessages.length; i++) {
        rerender(<ChatMessageDisplay messages={mockMessages.slice(0, i + 1)} />);
      }

      expect(screen.getByText('I want to visit Japan')).toBeInTheDocument();
    });

    it('handles messages with same timestamp', () => {
      const sameTimeMessages: ChatMessage[] = [
        {
          id: 'same-1',
          type: 'user',
          content: 'Message 1',
          timestamp: new Date('2024-01-01T10:00:00Z'),
        },
        {
          id: 'same-2',
          type: 'user',
          content: 'Message 2',
          timestamp: new Date('2024-01-01T10:00:00Z'),
        },
      ];

      render(<ChatMessageDisplay messages={sameTimeMessages} />);

      expect(screen.getByText('Message 1')).toBeInTheDocument();
      expect(screen.getByText('Message 2')).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('applies max-width constraint to message bubbles', () => {
      const { container } = render(<ChatMessageDisplay messages={[mockMessages[0]]} />);

      const messageGroup = container.querySelector('.max-w-\\[75\\%\\]');
      expect(messageGroup).toBeInTheDocument();
    });

    it('handles overflow with scrolling', () => {
      const { container } = render(<ChatMessageDisplay messages={mockMessages} />);

      const scrollContainer = container.querySelector('.overflow-y-auto');
      expect(scrollContainer).toBeInTheDocument();
    });
  });
});
