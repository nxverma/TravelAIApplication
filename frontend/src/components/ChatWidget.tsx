import { useEffect, useRef, useState } from 'react';
import { useChatStore } from '../store/chatStore';
import { useAuthStore } from '../store/authStore';
import { sendChatMessage, formatRecommendationsAsMessage, withRetry } from '../services/chatService';
import { downloadChatHistory, parseChatHistory, readFileAsText } from '../utils/chatHistory';
import ChatMessageDisplay from './ChatMessageDisplay';
import ChatInput from './ChatInput';

export interface ChatWidgetProps {
  className?: string;
  defaultOpen?: boolean;
}

export default function ChatWidget({ className = '', defaultOpen = false }: ChatWidgetProps) {
  const {
    messages,
    isLoading,
    isTyping,
    error,
    isOpen,
    addMessage,
    addRecommendations,
    setLoading,
    setTyping,
    setError,
    setOpen,
    clearError,
    toggleOpen,
    clearMessages,
    clearAllHistory,
    exportHistory,
    importHistory,
  } = useChatStore();

  const { user, isAuthenticated } = useAuthStore();
  const hasShownWelcome = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Show welcome message on first open
  useEffect(() => {
    try {
      if (isOpen && !hasShownWelcome.current && messages.length === 0) {
        hasShownWelcome.current = true;
        addMessage({
          type: 'ai',
          content: `Hello${user?.name ? ` ${user.name}` : ''}! 👋 I'm your AI travel assistant. I can help you discover amazing destinations, plan trips, and find personalized recommendations. What kind of travel experience are you looking for?`,
          isMarkdown: false,
        });
      }
    } catch (error) {
      console.error('[ChatWidget] Error showing welcome message:', error);
      // Don't throw - just log the error and continue
      // The chat widget will still be functional even if welcome message fails
    }
  }, [isOpen, messages.length, user, addMessage]);

  // Set default open state
  useEffect(() => {
    if (defaultOpen && !isOpen) {
      setOpen(true);
    }
  }, [defaultOpen, isOpen, setOpen]);

  // Handle sending a message
  const handleSendMessage = async (message: string) => {
    if (!isAuthenticated) {
      setError('Please log in to use the chat feature');
      return;
    }

    // Clear any previous errors
    clearError();

    // Add user message to chat
    addMessage({
      type: 'user',
      content: message,
      isMarkdown: false,
    });

    // Set loading and typing states
    setLoading(true);
    setTyping(true);

    try {
      // Send message with retry logic
      const response = await withRetry(() =>
        sendChatMessage({
          message,
          conversationHistory: messages,
          preferences: user?.preferences,
        })
      );

      // Add recommendations to store
      addRecommendations(response.recommendations);

      // Format recommendations as AI message
      const aiMessage = formatRecommendationsAsMessage(response);

      // Add AI response to chat
      addMessage({
        type: 'ai',
        content: aiMessage,
        isMarkdown: true,
      });
    } catch (err: any) {
      console.error('Failed to send chat message:', err);
      
      const errorMessage =
        err.message || 'Sorry, I encountered an error. Please try again.';
      
      setError(errorMessage);

      // Add error message to chat
      addMessage({
        type: 'system',
        content: `Error: ${errorMessage}`,
        isMarkdown: false,
      });
    } finally {
      setLoading(false);
      setTyping(false);
    }
  };

  // Handle voice recording events
  const handleVoiceStart = () => {
    console.log('Voice recording started');
  };

  const handleVoiceEnd = () => {
    console.log('Voice recording ended');
  };

  const handleVoiceError = (error: string) => {
    console.error('Voice error:', error);
    setError(error);
  };

  // Handle export history
  const handleExportHistory = () => {
    const historyData = exportHistory();
    downloadChatHistory(historyData);
    setShowMenu(false);
  };

  // Handle import history
  const handleImportHistory = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const content = await readFileAsText(file);
      const historyData = parseChatHistory(content);
      
      if (historyData) {
        importHistory(historyData);
        addMessage({
          type: 'system',
          content: `Successfully imported ${historyData.sessions.length} chat session(s)`,
          isMarkdown: false,
        });
      } else {
        setError('Invalid chat history file format');
      }
    } catch (err) {
      console.error('Failed to import history:', err);
      setError('Failed to import chat history');
    } finally {
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setShowMenu(false);
    }
  };

  // Handle clear current chat
  const handleClearChat = () => {
    setShowClearConfirm(true);
  };

  // Confirm clear chat
  const confirmClearChat = () => {
    clearMessages();
    setShowClearConfirm(false);
    setShowMenu(false);
    hasShownWelcome.current = false;
  };

  // Handle clear all history
  const handleClearAllHistory = () => {
    if (window.confirm('Are you sure you want to delete all chat history? This action cannot be undone.')) {
      clearAllHistory();
      setShowMenu(false);
      hasShownWelcome.current = false;
    }
  };

  // Handle button click with event propagation prevention
  const handleButtonClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    toggleOpen();
  };

  if (!isOpen) {
    return (
      <button
        onClick={handleButtonClick}
        className={`fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all z-50 ${className}`}
        aria-label="Open chat"
      >
        <svg
          className="w-6 h-6 mx-auto"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
          />
        </svg>
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-6 right-6 w-96 h-[600px] bg-white rounded-lg shadow-2xl flex flex-col z-50 ${className}`}
      role="dialog"
      aria-label="AI Travel Assistant Chat"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-blue-600 text-white rounded-t-lg">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-400 rounded-full" aria-label="Online" />
          <h2 className="font-semibold">AI Travel Assistant</h2>
        </div>
        <div className="flex items-center gap-2">
          {/* Menu Button */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1 hover:bg-blue-700 rounded transition-colors"
              aria-label="Chat menu"
              aria-expanded={showMenu}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                />
              </svg>
            </button>
            
            {/* Dropdown Menu */}
            {showMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg z-10 text-gray-800">
                <div className="py-1">
                  <button
                    onClick={handleExportHistory}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Export History
                  </button>
                  
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Import History
                  </button>
                  
                  <hr className="my-1" />
                  
                  <button
                    onClick={handleClearChat}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Clear Current Chat
                  </button>
                  
                  <button
                    onClick={handleClearAllHistory}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 text-red-600 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Clear All History
                  </button>
                </div>
              </div>
            )}
          </div>
          
          {/* Close Button */}
          <button
            onClick={toggleOpen}
            className="p-1 hover:bg-blue-700 rounded transition-colors"
            aria-label="Close chat"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportHistory}
        className="hidden"
        aria-label="Import chat history file"
      />

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-20 rounded-lg">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-sm mx-4">
            <h3 className="text-lg font-semibold mb-2">Clear Current Chat?</h3>
            <p className="text-gray-600 mb-4">
              This will delete all messages in the current conversation. This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmClearChat}
                className="px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded transition-colors"
              >
                Clear Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          className="px-4 py-2 bg-red-50 border-b border-red-200 text-red-700 text-sm"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <svg
              className="w-5 h-5 flex-shrink-0 mt-0.5"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-hidden">
        <ChatMessageDisplay
          messages={messages}
          isTyping={isTyping}
          className="h-full"
          autoScroll={true}
        />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4">
        <ChatInput
          onSendMessage={handleSendMessage}
          disabled={!isAuthenticated}
          placeholder={
            isAuthenticated
              ? 'Ask me about travel destinations...'
              : 'Please log in to chat'
          }
          isLoading={isLoading}
          onVoiceStart={handleVoiceStart}
          onVoiceEnd={handleVoiceEnd}
          onVoiceError={handleVoiceError}
          autoFocus={false}
        />
      </div>
    </div>
  );
}
