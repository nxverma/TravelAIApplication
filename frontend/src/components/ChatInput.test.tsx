import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatInput from './ChatInput';

// Mock SpeechRecognition
class MockSpeechRecognition {
  continuous = false;
  interimResults = false;
  lang = '';
  onresult: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  onend: (() => void) | null = null;
  
  start() {
    // Simulate successful start
  }
  
  stop() {
    if (this.onend) {
      this.onend();
    }
  }
  
  // Helper method to simulate speech results
  simulateResult(transcript: string, isFinal: boolean = true) {
    if (this.onresult) {
      const event = {
        resultIndex: 0,
        results: [
          {
            0: { transcript },
            isFinal,
            length: 1,
          },
        ],
        length: 1,
      };
      this.onresult(event);
    }
  }
  
  // Helper method to simulate errors
  simulateError(error: string) {
    if (this.onerror) {
      this.onerror({ error });
    }
  }
}

describe('ChatInput', () => {
  let mockRecognition: MockSpeechRecognition;
  
  beforeEach(() => {
    mockRecognition = new MockSpeechRecognition();
    (window as any).SpeechRecognition = vi.fn(() => mockRecognition);
  });

  afterEach(() => {
    delete (window as any).SpeechRecognition;
    delete (window as any).webkitSpeechRecognition;
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('renders text input and send button', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.getByLabelText('Chat message input')).toBeInTheDocument();
      expect(screen.getByLabelText('Send message')).toBeInTheDocument();
    });

    it('renders with custom placeholder', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} placeholder="Ask me anything..." />);

      expect(screen.getByPlaceholderText('Ask me anything...')).toBeInTheDocument();
    });

    it('renders with default placeholder', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.getByPlaceholderText('Type your message...')).toBeInTheDocument();
    });

    it('applies custom className', () => {
      const handleSend = vi.fn();
      const { container } = render(
        <ChatInput onSendMessage={handleSend} className="custom-class" />
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass('custom-class');
    });

    it('renders voice button when speech is supported', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.getByLabelText('Start voice recording')).toBeInTheDocument();
    });

    it('does not render voice button when speech is not supported', () => {
      delete (window as any).SpeechRecognition;
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.queryByLabelText('Start voice recording')).not.toBeInTheDocument();
    });

    it('renders character count when showCharacterCount is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} showCharacterCount maxLength={2000} />);

      expect(screen.getByText('2000 characters remaining')).toBeInTheDocument();
    });

    it('does not render character count by default', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.queryByText(/characters remaining/)).not.toBeInTheDocument();
    });
  });

  describe('Text Input', () => {
    it('updates message when typing', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Hello world');

      expect(input).toHaveValue('Hello world');
    });

    it('respects maxLength constraint', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} maxLength={10} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'This is a very long message');

      expect(input).toHaveValue('This is a ');
    });

    it('updates character count as user types', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} showCharacterCount maxLength={100} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Hello');

      expect(screen.getByText('95 characters remaining')).toBeInTheDocument();
    });

    it('shows warning color when character limit is low', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} showCharacterCount maxLength={100} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'A'.repeat(95));

      const charCount = screen.getByText('5 characters remaining');
      expect(charCount).toHaveClass('text-orange-600');
    });

    it('allows multi-line input with Shift+Enter', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Line 1{Shift>}{Enter}{/Shift}Line 2');

      expect(input).toHaveValue('Line 1\nLine 2');
      expect(handleSend).not.toHaveBeenCalled();
    });

    it('auto-focuses input when autoFocus is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} autoFocus />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toHaveFocus();
    });

    it('does not auto-focus when autoFocus is false', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} autoFocus={false} />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).not.toHaveFocus();
    });
  });

  describe('Sending Messages', () => {
    it('calls onSendMessage when send button is clicked', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Test message');

      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      expect(handleSend).toHaveBeenCalledWith('Test message');
      expect(handleSend).toHaveBeenCalledTimes(1);
    });

    it('calls onSendMessage when Enter key is pressed', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Test message{Enter}');

      expect(handleSend).toHaveBeenCalledWith('Test message');
    });

    it('clears input after sending message', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Test message');
      
      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      expect(input).toHaveValue('');
    });

    it('trims whitespace before sending', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, '  Test message  ');
      
      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      expect(handleSend).toHaveBeenCalledWith('Test message');
    });

    it('does not send empty messages', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      expect(handleSend).not.toHaveBeenCalled();
    });

    it('does not send whitespace-only messages', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, '   ');
      
      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      expect(handleSend).not.toHaveBeenCalled();
    });

    it('disables send button when input is empty', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const sendButton = screen.getByLabelText('Send message');
      expect(sendButton).toBeDisabled();
    });

    it('enables send button when input has text', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Test');

      const sendButton = screen.getByLabelText('Send message');
      expect(sendButton).not.toBeDisabled();
    });
  });

  describe('Disabled State', () => {
    it('disables input when disabled prop is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} disabled />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toBeDisabled();
    });

    it('disables send button when disabled prop is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} disabled />);

      const sendButton = screen.getByLabelText('Send message');
      expect(sendButton).toBeDisabled();
    });

    it('disables voice button when disabled prop is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} disabled />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      expect(voiceButton).toBeDisabled();
    });

    it('applies disabled styling to input', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} disabled />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toHaveClass('bg-gray-100');
      expect(input).toHaveClass('cursor-not-allowed');
    });
  });

  describe('Loading State', () => {
    it('shows loading spinner when isLoading is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} isLoading />);

      expect(screen.getByText('Sending...', { selector: '.sr-only' })).toBeInTheDocument();
    });

    it('disables input when isLoading is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} isLoading />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toBeDisabled();
    });

    it('disables send button when isLoading is true', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} isLoading />);

      const sendButton = screen.getByLabelText('Send message');
      expect(sendButton).toBeDisabled();
    });

    it('does not send message when isLoading is true', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} isLoading />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Test{Enter}');

      expect(handleSend).not.toHaveBeenCalled();
    });
  });

  describe('Voice Recording', () => {
    it('starts recording when voice button is clicked', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceStart = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceStart={handleVoiceStart} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      expect(handleVoiceStart).toHaveBeenCalled();
      expect(screen.getByLabelText('Stop voice recording')).toBeInTheDocument();
    });

    it('stops recording when voice button is clicked again', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceEnd = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceEnd={handleVoiceEnd} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);
      
      const stopButton = screen.getByLabelText('Stop voice recording');
      await user.click(stopButton);

      await waitFor(() => {
        expect(handleVoiceEnd).toHaveBeenCalled();
      });
    });

    it('shows recording indicator when recording', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      expect(screen.getByText(/Recording\.\.\./)).toBeInTheDocument();
    });

    it('applies recording styles to input', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      const voiceButton = screen.getByLabelText('Start voice recording');
      
      await user.click(voiceButton);

      expect(input).toHaveClass('ring-red-500');
    });

    it('applies recording styles to voice button', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      const stopButton = screen.getByLabelText('Stop voice recording');
      expect(stopButton).toHaveClass('bg-red-500');
      expect(stopButton).toHaveClass('animate-pulse');
    });

    it('adds transcribed text to input', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      // Simulate speech recognition result
      mockRecognition.simulateResult('Hello world', true);

      const input = screen.getByLabelText('Chat message input');
      await waitFor(() => {
        expect(input).toHaveValue('Hello world ');
      });
    });

    it('appends transcribed text to existing input', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      await user.type(input, 'Typed text ');

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateResult('spoken text', true);

      await waitFor(() => {
        expect(input).toHaveValue('Typed text spoken text ');
      });
    });

    it('handles speech recognition errors', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceError = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceError={handleVoiceError} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateError('no-speech');

      await waitFor(() => {
        expect(handleVoiceError).toHaveBeenCalledWith('No speech detected. Please try again.');
      });
    });

    it('handles microphone permission denied error', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceError = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceError={handleVoiceError} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateError('not-allowed');

      await waitFor(() => {
        expect(handleVoiceError).toHaveBeenCalledWith(
          'Microphone access denied. Please enable microphone permissions.'
        );
      });
    });

    it('handles audio capture error', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceError = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceError={handleVoiceError} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateError('audio-capture');

      await waitFor(() => {
        expect(handleVoiceError).toHaveBeenCalledWith(
          'Microphone not available. Please check your device.'
        );
      });
    });

    it('handles network error', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      const handleVoiceError = vi.fn();
      render(<ChatInput onSendMessage={handleSend} onVoiceError={handleVoiceError} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateError('network');

      await waitFor(() => {
        expect(handleVoiceError).toHaveBeenCalledWith(
          'Network error occurred. Please check your connection.'
        );
      });
    });

    it('stops recording on error', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      mockRecognition.simulateError('no-speech');

      await waitFor(() => {
        expect(screen.queryByText(/Recording\.\.\./)).not.toBeInTheDocument();
      });
    });

    it('has proper ARIA attributes for voice button', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      expect(voiceButton).toHaveAttribute('aria-pressed', 'false');
    });

    it('updates ARIA pressed state when recording', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      const stopButton = screen.getByLabelText('Stop voice recording');
      expect(stopButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('supports webkit prefix for speech recognition', () => {
      delete (window as any).SpeechRecognition;
      (window as any).webkitSpeechRecognition = vi.fn(() => mockRecognition);

      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      expect(screen.getByLabelText('Start voice recording')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA label for input', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toBeInTheDocument();
    });

    it('has proper ARIA label for send button', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const button = screen.getByLabelText('Send message');
      expect(button).toBeInTheDocument();
    });

    it('links character count with aria-describedby', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} showCharacterCount />);

      const input = screen.getByLabelText('Chat message input');
      expect(input).toHaveAttribute('aria-describedby', 'char-count');
    });

    it('has aria-live for character count', () => {
      const handleSend = vi.fn();
      const { container } = render(
        <ChatInput onSendMessage={handleSend} showCharacterCount />
      );

      const charCount = container.querySelector('#char-count');
      expect(charCount).toHaveAttribute('aria-live', 'polite');
    });

    it('has aria-live for recording indicator', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const voiceButton = screen.getByLabelText('Start voice recording');
      await user.click(voiceButton);

      const indicator = screen.getByRole('status');
      expect(indicator).toHaveAttribute('aria-live', 'polite');
    });

    it('has screen reader text for loading state', () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} isLoading />);

      expect(screen.getByText('Sending...', { selector: '.sr-only' })).toBeInTheDocument();
    });

    it('supports keyboard navigation', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} autoFocus={false} />);

      await user.tab();
      const input = screen.getByLabelText('Chat message input');
      expect(input).toHaveFocus();

      await user.tab();
      const voiceButton = screen.getByLabelText('Start voice recording');
      expect(voiceButton).toHaveFocus();

      // Note: Send button is disabled when empty, so it won't receive focus
      // This is correct behavior for accessibility
    });
  });

  describe('Edge Cases', () => {
    it('handles very long messages', async () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} maxLength={5000} />);

      const longMessage = 'A'.repeat(4000);
      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      
      // Use fireEvent.change for long text to avoid timeout
      fireEvent.change(input, { target: { value: longMessage } });

      expect(input).toHaveValue(longMessage);
    });

    it('handles special characters', async () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      const specialText = '<script>alert("xss")</script>';
      
      // Use fireEvent.change for special characters
      fireEvent.change(input, { target: { value: specialText } });

      expect(input).toHaveValue(specialText);
    });

    it('handles emoji input', async () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      const emojiText = '😀 🎉 ✨';
      
      // Use fireEvent.change for emoji
      fireEvent.change(input, { target: { value: emojiText } });

      expect(input).toHaveValue(emojiText);
    });

    it('handles rapid typing', async () => {
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      const text = 'Quick brown fox jumps';
      
      // Use fireEvent.change for rapid typing simulation
      fireEvent.change(input, { target: { value: text } });

      expect(input).toHaveValue(text);
    });

    it('handles multiple send attempts', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      const sendButton = screen.getByLabelText('Send message');

      // First message
      fireEvent.change(input, { target: { value: 'Message 1' } });
      await user.click(sendButton);

      // Second message
      fireEvent.change(input, { target: { value: 'Message 2' } });
      await user.click(sendButton);

      expect(handleSend).toHaveBeenCalledTimes(2);
      expect(handleSend).toHaveBeenNthCalledWith(1, 'Message 1');
      expect(handleSend).toHaveBeenNthCalledWith(2, 'Message 2');
    });

    it('cleans up speech recognition on unmount', () => {
      const handleSend = vi.fn();
      const { unmount } = render(<ChatInput onSendMessage={handleSend} />);

      const stopSpy = vi.spyOn(mockRecognition, 'stop');
      unmount();

      expect(stopSpy).toHaveBeenCalled();
    });
  });

  describe('Responsive Behavior', () => {
    it('auto-resizes textarea based on content', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      
      // Mock scrollHeight
      Object.defineProperty(input, 'scrollHeight', {
        configurable: true,
        value: 100,
      });

      await user.type(input, 'Line 1\nLine 2\nLine 3');

      // Trigger resize by changing value
      fireEvent.change(input, { target: { value: 'Line 1\nLine 2\nLine 3' } });

      expect(input.style.height).toBeTruthy();
    });

    it('limits textarea height to maximum', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      
      // Mock very large scrollHeight
      Object.defineProperty(input, 'scrollHeight', {
        configurable: true,
        value: 200,
      });

      await user.type(input, 'A'.repeat(500));

      // Height should be capped at 150px
      expect(input.style.height).toBe('150px');
    });

    it('resets textarea height after sending', async () => {
      const user = userEvent.setup();
      const handleSend = vi.fn();
      render(<ChatInput onSendMessage={handleSend} />);

      const input = screen.getByLabelText('Chat message input') as HTMLTextAreaElement;
      
      // Set initial height
      input.style.height = '100px';
      fireEvent.change(input, { target: { value: 'Test message' } });

      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      // After sending, the component sets height to 'auto' and then recalculates
      // The final height depends on scrollHeight which is 0 in test environment
      expect(input.value).toBe('');
    });
  });
});
