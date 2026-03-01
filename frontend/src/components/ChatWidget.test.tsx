import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatWidget from './ChatWidget';
import { useChatStore } from '../store/chatStore';
import { useAuthStore } from '../store/authStore';
import * as chatService from '../services/chatService';
import type { RecommendationResponse } from '../types';

// Mock the stores
vi.mock('../store/chatStore');
vi.mock('../store/authStore');

// Mock the chat service
vi.mock('../services/chatService');

// Mock child components
vi.mock('./ChatMessageDisplay', () => ({
  default: ({ messages, isTyping }: any) => (
    <div data-testid="chat-messages">
      {messages.map((msg: any) => (
        <div key={msg.id} data-testid={`message-${msg.type}`}>
          {msg.content}
        </div>
      ))}
      {isTyping && <div data-testid="typing-indicator">Typing...</div>}
    </div>
  ),
}));

vi.mock('./ChatInput', () => ({
  default: ({ onSendMessage, disabled, placeholder, isLoading }: any) => (
    <div data-testid="chat-input">
      <input
        data-testid="message-input"
        placeholder={placeholder}
        disabled={disabled || isLoading}
        onChange={(e) => {
          if (e.target.value && !disabled && !isLoading) {
            onSendMessage(e.target.value);
          }
        }}
      />
    </div>
  ),
}));

describe('ChatWidget', () => {
  const mockChatStore = {
    messages: [],
    isLoading: false,
    isTyping: false,
    error: null,
    isOpen: false,
    addMessage: vi.fn(),
    addRecommendations: vi.fn(),
    setLoading: vi.fn(),
    setTyping: vi.fn(),
    setError: vi.fn(),
    setOpen: vi.fn(),
    clearError: vi.fn(),
    toggleOpen: vi.fn(),
  };

  const mockAuthStore = {
    user: {
      userId: 'user-123',
      email: 'test@example.com',
      name: 'Test User',
      preferences: {
        budget: 'medium',
        interests: ['beach'],
        travelStyle: 'adventure',
      },
      travelHistory: [],
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    },
    isAuthenticated: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useChatStore).mockReturnValue(mockChatStore as any);
    vi.mocked(useAuthStore).mockReturnValue(mockAuthStore as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('rendering', () => {
    it('should render closed chat button when not open', () => {
      render(<ChatWidget />);

      const button = screen.getByRole('button', { name: /open chat/i });
      expect(button).toBeInTheDocument();
    });

    it('should render chat dialog when open', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      render(<ChatWidget />);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('AI Travel Assistant')).toBeInTheDocument();
    });

    it('should apply custom className', () => {
      const { container } = render(<ChatWidget className="custom-class" />);

      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('open/close functionality', () => {
    it('should toggle chat when button is clicked', async () => {
      const user = userEvent.setup();
      render(<ChatWidget />);

      const button = screen.getByRole('button', { name: /open chat/i });
      await user.click(button);

      expect(mockChatStore.toggleOpen).toHaveBeenCalled();
    });

    it('should close chat when close button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      render(<ChatWidget />);

      const closeButton = screen.getByRole('button', { name: /close chat/i });
      await user.click(closeButton);

      expect(mockChatStore.toggleOpen).toHaveBeenCalled();
    });

    it('should open by default when defaultOpen is true', () => {
      render(<ChatWidget defaultOpen={true} />);

      expect(mockChatStore.setOpen).toHaveBeenCalledWith(true);
    });
  });

  describe('welcome message', () => {
    it('should show welcome message on first open', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        messages: [],
      } as any);

      render(<ChatWidget />);

      expect(mockChatStore.addMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'ai',
          content: expect.stringContaining('Hello Test User'),
        })
      );
    });

    it('should not show welcome message if messages exist', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        messages: [
          {
            id: '1',
            type: 'user',
            content: 'Test',
            timestamp: new Date(),
          },
        ],
      } as any);

      render(<ChatWidget />);

      expect(mockChatStore.addMessage).not.toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should display error banner when error exists', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        error: 'Test error message',
      } as any);

      render(<ChatWidget />);

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Test error message')).toBeInTheDocument();
    });

    it('should not display error banner when no error', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        error: null,
      } as any);

      render(<ChatWidget />);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('authentication', () => {
    it('should show login prompt when not authenticated', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        ...mockAuthStore,
        isAuthenticated: false,
        user: null,
      } as any);

      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      render(<ChatWidget />);

      expect(screen.getByPlaceholderText(/please log in to chat/i)).toBeInTheDocument();
    });

    it('should disable input when not authenticated', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        ...mockAuthStore,
        isAuthenticated: false,
        user: null,
      } as any);

      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      expect(input).toBeDisabled();
    });
  });

  describe('sending messages', () => {
    it('should send message and get recommendations', async () => {
      const mockResponse: RecommendationResponse = {
        recommendations: [
          {
            id: 'rec-1',
            title: 'Bali',
            category: 'destination',
            location: 'Indonesia',
            description: 'Beautiful island',
            highlights: ['Beaches'],
            bestTimeToVisit: 'Year-round',
            estimatedBudget: '$1500',
            duration: '7 days',
            matchReason: 'Matches preferences',
            generatedAt: new Date().toISOString(),
          },
        ],
        userId: 'user-123',
        preferences: mockAuthStore.user!.preferences,
        processingTimeMs: 100,
        cached: false,
      };

      vi.mocked(chatService.withRetry).mockResolvedValue(mockResponse);
      vi.mocked(chatService.formatRecommendationsAsMessage).mockReturnValue(
        'Formatted recommendations'
      );

      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      const user = userEvent.setup();
      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      await user.type(input, 'Show me beaches');

      await waitFor(() => {
        expect(mockChatStore.addMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'user',
            content: 'Show me beaches',
          })
        );
      });

      await waitFor(() => {
        expect(mockChatStore.setLoading).toHaveBeenCalledWith(true);
        expect(mockChatStore.setTyping).toHaveBeenCalledWith(true);
      });

      await waitFor(() => {
        expect(mockChatStore.addRecommendations).toHaveBeenCalledWith(
          mockResponse.recommendations
        );
      });

      await waitFor(() => {
        expect(mockChatStore.addMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'ai',
            content: 'Formatted recommendations',
            isMarkdown: true,
          })
        );
      });

      await waitFor(() => {
        expect(mockChatStore.setLoading).toHaveBeenCalledWith(false);
        expect(mockChatStore.setTyping).toHaveBeenCalledWith(false);
      });
    });

    it('should handle API errors gracefully', async () => {
      const error = new Error('API Error');
      vi.mocked(chatService.withRetry).mockRejectedValue(error);

      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      const user = userEvent.setup();
      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      await user.type(input, 'Test message');

      await waitFor(() => {
        expect(mockChatStore.setError).toHaveBeenCalledWith('API Error');
      });

      await waitFor(() => {
        expect(mockChatStore.addMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'system',
            content: expect.stringContaining('Error'),
          })
        );
      });

      await waitFor(() => {
        expect(mockChatStore.setLoading).toHaveBeenCalledWith(false);
        expect(mockChatStore.setTyping).toHaveBeenCalledWith(false);
      });
    });

    it('should not send message when not authenticated', async () => {
      vi.mocked(useAuthStore).mockReturnValue({
        ...mockAuthStore,
        isAuthenticated: false,
        user: null,
      } as any);

      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
      } as any);

      const user = userEvent.setup();
      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      await user.type(input, 'Test message');

      expect(chatService.withRetry).not.toHaveBeenCalled();
    });

    it('should clear error before sending new message', async () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        error: 'Previous error',
      } as any);

      const mockResponse: RecommendationResponse = {
        recommendations: [],
        userId: 'user-123',
        preferences: mockAuthStore.user!.preferences,
        processingTimeMs: 100,
        cached: false,
      };

      vi.mocked(chatService.withRetry).mockResolvedValue(mockResponse);
      vi.mocked(chatService.formatRecommendationsAsMessage).mockReturnValue('Response');

      const user = userEvent.setup();
      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      await user.type(input, 'New message');

      await waitFor(() => {
        expect(mockChatStore.clearError).toHaveBeenCalled();
      });
    });
  });

  describe('loading states', () => {
    it('should show loading state while processing', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        isLoading: true,
      } as any);

      render(<ChatWidget />);

      const input = screen.getByTestId('message-input');
      expect(input).toBeDisabled();
    });

    it('should show typing indicator', () => {
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        isTyping: true,
      } as any);

      render(<ChatWidget />);

      expect(screen.getByTestId('typing-indicator')).toBeInTheDocument();
    });
  });

  describe('History Management', () => {
    it('should show menu when menu button is clicked', async () => {
      const user = userEvent.setup();
      
      vi.mocked(useChatStore).mockReturnValue({
        ...mockChatStore,
        isOpen: true,
        clearMessages: vi.fn(),
        clearAllHistory: vi.fn(),
        exportHistory: vi.fn(() => ({
          version: '1.0',
          exportedAt: new Date().toISOString(),
          sessions: [],
        })),
        importHistory: vi.fn(),
      } as any);

      render(<ChatWidget />);

      const menuButton = screen.getByRole('button', { name: /chat menu/i });
      await user.click(menuButton);

      expect(screen.getByText(/export history/i)).toBeInTheDocument();
      expect(screen.getByText(/import history/i)).toBeInTheDocument();
      expect(screen.getByText(/clear current chat/i)).toBeInTheDocument();
      expect(screen.getByText(/clear all history/i)).toBeInTheDocument();
    });
  });
});
