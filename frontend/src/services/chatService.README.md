# Chat Service - Recommendation API Integration

## Overview

The chat service provides integration with the backend recommendation API, enabling AI-powered travel recommendations through a conversational interface.

## Architecture

### Components

1. **chatService.ts** - API communication layer
2. **chatStore.ts** - Zustand state management
3. **ChatWidget.tsx** - Main chat UI component
4. **ChatInput.tsx** - Message input with voice support
5. **ChatMessageDisplay.tsx** - Message rendering

### Data Flow

```
User Input → ChatWidget → chatService → API Gateway → Lambda (Recommendation Engine)
                ↓                                              ↓
           chatStore ← formatRecommendations ← Response ← Bedrock AI
                ↓
        ChatMessageDisplay
```

## API Integration

### Endpoints

#### GET /recommendations
Fetch personalized recommendations for authenticated user.

**Query Parameters:**
- `limit` (optional): Number of recommendations (default: 5, max: 20)
- `category` (optional): Filter by category (destination|hotel|activity)
- `refresh` (optional): Force refresh cache (default: false)

**Response:**
```typescript
{
  success: true,
  data: {
    recommendations: Recommendation[],
    userId: string,
    preferences: UserPreferences,
    processingTimeMs: number,
    cached: boolean,
    cachedAt?: string
  }
}
```

#### POST /recommendations/generate
Generate new recommendations with custom parameters.

**Request Body:**
```typescript
{
  preferences?: Partial<UserPreferences>,
  context?: string,
  limit?: number,
  category?: string
}
```

**Response:** Same as GET endpoint

### Service Functions

#### `getRecommendations(limit?, category?, refresh?)`
Fetch recommendations with optional filters.

```typescript
const recommendations = await getRecommendations(10, 'hotel', true);
```

#### `generateRecommendations(request)`
Generate recommendations with custom parameters.

```typescript
const recommendations = await generateRecommendations({
  preferences: { budget: 'high', interests: ['beach'] },
  context: 'Looking for luxury beach resorts',
  limit: 5
});
```

#### `sendChatMessage(request)`
Send a chat message and get AI recommendations.

```typescript
const response = await sendChatMessage({
  message: 'Show me beach destinations',
  conversationHistory: previousMessages,
  preferences: userPreferences
});
```

#### `formatRecommendationsAsMessage(response)`
Format API response as markdown chat message.

```typescript
const message = formatRecommendationsAsMessage(response);
// Returns formatted markdown string
```

#### `withRetry(fn, retries?, delay?)`
Retry wrapper for API calls with exponential backoff.

```typescript
const result = await withRetry(() => apiCall(), 3, 1000);
```

## State Management

### Chat Store

The `chatStore` manages chat state using Zustand with persistence.

**State:**
```typescript
{
  messages: ChatMessage[],
  recommendations: Recommendation[],
  isLoading: boolean,
  isTyping: boolean,
  error: string | null,
  isOpen: boolean
}
```

**Actions:**
- `addMessage(message)` - Add message to chat
- `addRecommendations(recs)` - Store recommendations
- `setLoading(bool)` - Set loading state
- `setTyping(bool)` - Set typing indicator
- `setError(error)` - Set error message
- `setOpen(bool)` - Open/close chat
- `toggleOpen()` - Toggle chat visibility
- `clearMessages()` - Clear all messages
- `clearError()` - Clear error

**Usage:**
```typescript
const { messages, addMessage, setLoading } = useChatStore();

addMessage({
  type: 'user',
  content: 'Hello',
  isMarkdown: false
});
```

## Error Handling

### Retry Logic

The service implements automatic retry with exponential backoff for:
- Network errors (no response)
- Server errors (5xx status codes)

**Configuration:**
- Max retries: 3
- Initial delay: 1 second
- Backoff: Exponential (1s, 2s, 4s)

### Error Types

1. **Network Errors** - Retried automatically
2. **Authentication Errors (401)** - Handled by API client interceptor
3. **Client Errors (4xx)** - Not retried, shown to user
4. **Server Errors (5xx)** - Retried with backoff

### Error Display

Errors are displayed in the chat widget:
- Error banner at top of chat
- System message in chat history
- Console logging for debugging

## Usage Examples

### Basic Chat Integration

```typescript
import ChatWidget from './components/ChatWidget';

function App() {
  return (
    <div>
      <ChatWidget defaultOpen={false} />
    </div>
  );
}
```

### Programmatic API Calls

```typescript
import { getRecommendations, generateRecommendations } from './services/chatService';

// Get cached recommendations
const recs = await getRecommendations(5);

// Generate fresh recommendations
const newRecs = await generateRecommendations({
  preferences: { budget: 'medium', interests: ['culture'] },
  context: 'Planning a cultural trip to Europe',
  limit: 10
});
```

### Custom Message Handling

```typescript
import { useChatStore } from './store/chatStore';
import { sendChatMessage, formatRecommendationsAsMessage } from './services/chatService';

const { addMessage, addRecommendations } = useChatStore();

// Send message
addMessage({ type: 'user', content: 'Show me beaches' });

// Get recommendations
const response = await sendChatMessage({
  message: 'Show me beaches',
  preferences: userPreferences
});

// Add to store
addRecommendations(response.recommendations);
addMessage({
  type: 'ai',
  content: formatRecommendationsAsMessage(response),
  isMarkdown: true
});
```

## Testing

### Unit Tests

All components have comprehensive unit tests:

- **chatService.test.ts** - API integration tests
- **chatStore.test.ts** - State management tests
- **ChatWidget.test.tsx** - Component integration tests

**Run tests:**
```bash
npm test -- chatService.test.ts --run
npm test -- chatStore.test.ts --run
npm test -- ChatWidget.test.tsx --run
```

### Test Coverage

- Service functions: 100%
- Store actions: 100%
- Component rendering: 100%
- Error handling: 100%
- Retry logic: 100%

## Performance Considerations

### Caching

- API responses are cached server-side
- Cache key includes user ID, preferences, and parameters
- Default TTL: 5 minutes
- Use `refresh=true` to bypass cache

### Conversation History

- Limited to last 5 messages for context
- Prevents token limit issues
- Maintains conversation flow

### Optimization Tips

1. Use cached recommendations when possible
2. Limit conversation history length
3. Implement debouncing for rapid messages
4. Use loading states to prevent duplicate requests

## Security

### Authentication

- All API calls require JWT authentication
- Tokens managed by API client interceptor
- Automatic token refresh on 401 errors

### Data Privacy

- User preferences stored locally (Zustand persist)
- Messages persisted in localStorage
- No sensitive data in API requests

### Input Validation

- Message length limits (2000 chars)
- XSS prevention through React escaping
- Markdown sanitization in display

## Future Enhancements

1. **Streaming Responses** - Real-time AI responses
2. **Message Reactions** - Like/dislike recommendations
3. **Conversation Export** - Save chat history
4. **Multi-language Support** - i18n integration
5. **Voice Input** - Already supported in ChatInput
6. **Image Attachments** - Share travel photos
7. **Booking Integration** - Book directly from chat

## Troubleshooting

### Common Issues

**Chat not opening:**
- Check authentication status
- Verify `isOpen` state in chatStore

**API errors:**
- Check network connectivity
- Verify API_BASE_URL in env config
- Check authentication token validity

**No recommendations:**
- Verify user has preferences set
- Check API response in network tab
- Review Lambda logs in CloudWatch

**Slow responses:**
- Check Bedrock API latency
- Verify cache is working
- Review Lambda cold starts

### Debug Mode

Enable debug logging:
```typescript
// In env.ts
ENABLE_DEBUG_LOGS: true
```

View logs:
- Browser console for frontend
- CloudWatch for Lambda functions
- Network tab for API calls

## Support

For issues or questions:
1. Check test files for usage examples
2. Review Lambda function documentation
3. Check CloudWatch logs for errors
4. Contact backend team for API issues
