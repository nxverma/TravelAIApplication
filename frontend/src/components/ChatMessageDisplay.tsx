import { useEffect, useRef, useState } from 'react';

export type MessageType = 'user' | 'ai' | 'system';

export interface ChatMessage {
  id: string;
  type: MessageType;
  content: string;
  timestamp: Date;
  isMarkdown?: boolean;
}

export interface ChatMessageDisplayProps {
  messages: ChatMessage[];
  isTyping?: boolean;
  className?: string;
  autoScroll?: boolean;
  onMessageClick?: (message: ChatMessage) => void;
}

export default function ChatMessageDisplay({
  messages,
  isTyping = false,
  className = '',
  autoScroll = true,
  onMessageClick,
}: ChatMessageDisplayProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);

  // Auto-scroll to latest message
  useEffect(() => {
    if (autoScroll && !userScrolled && messagesEndRef.current) {
      // Check if scrollIntoView is available (not available in some test environments)
      if (typeof messagesEndRef.current.scrollIntoView === 'function') {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages, isTyping, autoScroll, userScrolled]);

  // Detect user scroll
  const handleScroll = () => {
    if (!containerRef.current) return;

    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setUserScrolled(!isAtBottom);
  };

  // Group messages by sender
  const groupedMessages = messages.reduce((groups, message, index) => {
    const prevMessage = messages[index - 1];
    const shouldGroup =
      prevMessage &&
      prevMessage.type === message.type &&
      message.timestamp.getTime() - prevMessage.timestamp.getTime() < 60000; // 1 minute

    if (shouldGroup && groups.length > 0) {
      groups[groups.length - 1].push(message);
    } else {
      groups.push([message]);
    }

    return groups;
  }, [] as ChatMessage[][]);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className={`flex flex-col gap-4 overflow-y-auto p-4 ${className}`}
      role="log"
      aria-live="polite"
      aria-label="Chat messages"
    >
      {groupedMessages.map((group, groupIndex) => (
        <MessageGroup
          key={`group-${groupIndex}`}
          messages={group}
          onMessageClick={onMessageClick}
        />
      ))}

      {isTyping && <TypingIndicator />}

      <div ref={messagesEndRef} aria-hidden="true" />
    </div>
  );
}

// Message Group Component
interface MessageGroupProps {
  messages: ChatMessage[];
  onMessageClick?: (message: ChatMessage) => void;
}

function MessageGroup({ messages, onMessageClick }: MessageGroupProps) {
  if (messages.length === 0) return null;

  const firstMessage = messages[0];
  const isUser = firstMessage.type === 'user';
  const isSystem = firstMessage.type === 'system';

  return (
    <div
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} ${
        isSystem ? 'justify-center' : ''
      }`}
    >
      {/* Avatar */}
      {!isSystem && (
        <div className="flex-shrink-0">
          <MessageAvatar type={firstMessage.type} />
        </div>
      )}

      {/* Messages */}
      <div className={`flex flex-col gap-2 max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            onClick={onMessageClick}
          />
        ))}
        <MessageTimestamp timestamp={messages[messages.length - 1].timestamp} />
      </div>
    </div>
  );
}

// Message Avatar Component
interface MessageAvatarProps {
  type: MessageType;
}

function MessageAvatar({ type }: MessageAvatarProps) {
  const isAI = type === 'ai';

  return (
    <div
      className={`w-8 h-8 rounded-full flex items-center justify-center ${
        isAI ? 'bg-blue-600' : 'bg-gray-600'
      }`}
      aria-hidden="true"
    >
      {isAI ? (
        <svg
          className="w-5 h-5 text-white"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
      ) : (
        <svg
          className="w-5 h-5 text-white"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      )}
    </div>
  );
}

// Message Bubble Component
interface MessageBubbleProps {
  message: ChatMessage;
  onClick?: (message: ChatMessage) => void;
}

function MessageBubble({ message, onClick }: MessageBubbleProps) {
  const isUser = message.type === 'user';
  const isSystem = message.type === 'system';

  const handleClick = () => {
    if (onClick) {
      onClick(message);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && onClick) {
      e.preventDefault();
      onClick(message);
    }
  };

  const bubbleClasses = isSystem
    ? 'bg-gray-100 text-gray-700 text-sm italic px-4 py-2'
    : isUser
    ? 'bg-blue-600 text-white'
    : 'bg-gray-200 text-gray-900';

  return (
    <div
      className={`rounded-2xl px-4 py-2.5 break-words ${bubbleClasses} ${
        onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''
      }`}
      onClick={onClick ? handleClick : undefined}
      onKeyDown={onClick ? handleKeyDown : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${message.type} message: ${message.content}`}
    >
      {message.isMarkdown ? (
        <MarkdownContent content={message.content} />
      ) : (
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
      )}
    </div>
  );
}

// Markdown Content Component
interface MarkdownContentProps {
  content: string;
}

function MarkdownContent({ content }: MarkdownContentProps) {
  // Simple markdown parser for basic formatting
  const parseMarkdown = (text: string) => {
    // Bold: **text** or __text__
    let parsed = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    parsed = parsed.replace(/__(.+?)__/g, '<strong>$1</strong>');

    // Italic: *text* or _text_
    parsed = parsed.replace(/\*(.+?)\*/g, '<em>$1</em>');
    parsed = parsed.replace(/_(.+?)_/g, '<em>$1</em>');

    // Code: `code`
    parsed = parsed.replace(/`(.+?)`/g, '<code class="bg-gray-800 text-gray-100 px-1.5 py-0.5 rounded text-xs">$1</code>');

    // Links: [text](url)
    parsed = parsed.replace(
      /\[(.+?)\]\((.+?)\)/g,
      '<a href="$2" class="underline hover:text-blue-700" target="_blank" rel="noopener noreferrer">$1</a>'
    );

    return parsed;
  };

  return (
    <div
      className="text-sm leading-relaxed markdown-content"
      dangerouslySetInnerHTML={{ __html: parseMarkdown(content) }}
    />
  );
}

// Message Timestamp Component
interface MessageTimestampProps {
  timestamp: Date;
}

function MessageTimestamp({ timestamp }: MessageTimestampProps) {
  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <time
      className="text-xs text-gray-500 px-2"
      dateTime={timestamp.toISOString()}
      aria-label={`Sent at ${timestamp.toLocaleString()}`}
    >
      {formatTime(timestamp)}
    </time>
  );
}

// Typing Indicator Component
function TypingIndicator() {
  return (
    <div className="flex gap-3" role="status" aria-live="polite" aria-label="AI is typing">
      <div className="flex-shrink-0">
        <MessageAvatar type="ai" />
      </div>
      <div className="bg-gray-200 rounded-2xl px-5 py-3 flex items-center gap-1.5">
        <span className="sr-only">AI is typing</span>
        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}
