# FloatChat - Conversational Chat Interface

A modern, Claude AI-inspired chat interface for oceanographic data analysis with natural language processing capabilities.

## 🎨 Design System

### Visual Design

- **Clean, minimalist chat bubbles** with subtle shadows and glassmorphism effects
- **Modern gradients** and smooth animations powered by Framer Motion
- **Responsive design** that works seamlessly across desktop and mobile
- **Dark/light theme support** with system preference detection
- **Tailwind CSS** with custom ocean-themed color palette

### Typography & Spacing

- Consistent spacing using Tailwind's spacing scale
- Typography hierarchy with proper contrast ratios
- Readable font sizes optimized for chat conversations
- Proper line heights for comfortable reading

## 🚀 Features

### Core Chat Features

- **Natural language query processing** for ARGO oceanographic data
- **Conversation memory and context retention** across sessions
- **Real-time streaming responses** with typing indicators
- **Message status indicators** (sending, sent, delivered, error)
- **Markdown support** in AI responses with syntax highlighting
- **Code syntax highlighting** for SQL queries and data snippets

### Quick Actions

Pre-built query templates for common oceanographic tasks:
- "Show temperature profiles near [coordinates]"
- "Find ARGO floats in Indian Ocean"
- "Temperature trends last 30 days"
- Regional statistics and global overviews
- Salinity analysis and comparisons

### Advanced Features

- **Conversation search** with full-text search across message history
- **Message editing and regeneration** for improved responses
- **Export conversations** in JSON, TXT, or Markdown formats
- **Voice input support** with speech-to-text integration
- **File attachments** for data uploads and analysis
- **Conversation starring and archiving** for organization
- **Automatic AI-powered title generation** for ocean-themed conversation names
- **Seamless automatic chat history saving** with no user intervention required
- **Fresh chat creation** with the plus button for clean new conversations

## 🤖 Automatic Features

### AI-Powered Title Generation

The chat system automatically generates meaningful, ocean-themed titles for conversations:

```typescript
// Automatic title generation triggers on first message exchange
const title = await aiService.generateChatTitle(messages);

// Examples of generated titles:
// "Deep Ocean Temperature Analysis"
// "ARGO Float Trajectory Study"
// "Salinity Profile Investigation"
// "Ocean Current Pattern Analysis"
// "Marine Data Visualization Query"
```

**How it works:**
1. User sends first message in new conversation
2. AI analyzes conversation content and context
3. Generates ocean-themed title automatically
4. Saves conversation with generated title to history

### Automatic Chat History Saving

Conversations are automatically saved with zero user intervention:

```typescript
// Automatic saving after first conversation
if (updatedMessages.length >= 2 && !currentSession) {
  autoGenerateAndSaveSession(updatedMessages);
} else if (currentSession) {
  // Update existing session timestamp
  updateChatSession(currentSession.id, { updatedAt: new Date() });
}
```

**Features:**
- ✅ **No manual saving required** - conversations save automatically
- ✅ **Persistent across sessions** - survives browser refreshes
- ✅ **Smart updates** - existing chats update timestamps automatically
- ✅ **Local storage** - reliable browser-based persistence

### Fresh Chat Creation

The plus (+) button creates completely fresh conversations:

```typescript
const handleNewConversation = () => {
  // Create a completely fresh session with new ID
  const freshSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const session: ChatSession = {
    id: freshSessionId,
    title: 'New Ocean Exploration', // Temporary title
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Ready for automatic title generation
  addChatSession(session);
  setCurrentSession(session);
};
```

**Benefits:**
- 🆕 **Fresh start** - completely new conversation every time
- 🤖 **Auto-title ready** - prepared for AI title generation
- 💾 **Auto-save ready** - will be saved after first message
- 🔄 **Unique sessions** - each chat has its own identity

## 📦 Components

### ChatContainer

Main container component that orchestrates the entire chat experience.

```tsx
import { ChatContainer } from '@/components/chat';

<ChatContainer className="h-full" />
```

**Props:**
- `className?: string` - Additional CSS classes

**Features:**
- Responsive sidebar toggle
- Message area with auto-scroll
- Input area with typing indicators
- Header with conversation controls

### MessageBubble

Individual message display component with rich formatting support.

```tsx
import { MessageBubble } from '@/components/chat';

<MessageBubble 
  message={message}
  isLast={true}
  onRegenerate={() => regenerateResponse()}
/>
```

**Props:**
- `message: ChatMessage` - Message object with content and metadata
- `isLast?: boolean` - Whether this is the last message in conversation
- `onRegenerate?: () => void` - Callback for regenerating AI responses

**Features:**
- Markdown rendering with syntax highlighting
- Copy to clipboard functionality
- Thumbs up/down feedback
- Message metadata display (coordinates, float IDs, etc.)
- Timestamp and status indicators

### MessageInput

Advanced input component with auto-resize and rich features.

```tsx
import { MessageInput } from '@/components/chat';

<MessageInput
  onSendMessage={(message) => handleSend(message)}
  disabled={isLoading}
  placeholder="Ask about ocean data..."
/>
```

**Props:**
- `onSendMessage: (message: string) => void` - Message send callback
- `disabled?: boolean` - Disable input during processing
- `placeholder?: string` - Input placeholder text
- `className?: string` - Additional CSS classes

**Features:**
- Auto-resizing textarea (up to 200px height)
- Voice recording with visual feedback
- Quick action suggestions dropdown
- File attachment support
- Character count for long messages
- Keyboard shortcuts (Enter to send, Shift+Enter for new line)

### ConversationSidebar

Sidebar for managing multiple chat sessions with search and organization.

```tsx
import { ConversationSidebar } from '@/components/chat';

<ConversationSidebar className="w-80" />
```

**Features:**
- Search across all conversations
- Filter by starred, archived, or all conversations
- Edit conversation titles inline
- Delete conversations with confirmation
- Star/unstar important conversations
- Archive old conversations
- Real-time conversation previews

### QuickActions

Pre-built query suggestions for common oceanographic tasks.

```tsx
import { QuickActions } from '@/components/chat';

<QuickActions 
  onActionClick={(query) => sendMessage(query)}
  className="mb-6"
/>
```

**Props:**
- `onActionClick: (query: string) => void` - Callback when action is clicked
- `className?: string` - Additional CSS classes

**Features:**
- 6 main quick action categories
- Additional query suggestions
- Pro tips for effective querying
- Animated cards with hover effects

### TypingIndicator

Multiple variants of typing indicators for different contexts.

```tsx
import { 
  TypingIndicator, 
  SimpleTypingIndicator, 
  PulseTypingIndicator, 
  WaveTypingIndicator 
} from '@/components/chat';

// Default with progress bar
<TypingIndicator />

// Compact version
<TypingIndicator variant="compact" />

// Simple dots
<SimpleTypingIndicator />

// Pulse animation
<PulseTypingIndicator />

// Wave animation
<WaveTypingIndicator />
```

## 🎯 Usage Examples

### Basic Chat Interface

```tsx
import React from 'react';
import { ChatContainer } from '@/components/chat';

const ChatPage = () => {
  return (
    <div className="h-screen">
      <ChatContainer />
    </div>
  );
};
```

### Custom Chat with Hooks

```tsx
import React from 'react';
import { useChat } from '@/hooks/useChat';
import { MessageBubble, MessageInput, TypingIndicator } from '@/components/chat';

const CustomChat = () => {
  const { messages, isLoading, sendMessage } = useChat();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isLoading && <TypingIndicator />}
      </div>
      <MessageInput onSendMessage={sendMessage} disabled={isLoading} />
    </div>
  );
};
```

### Conversation Management

```tsx
import React from 'react';
import { useChatStore } from '@/store/useAppStore';
import { ConversationSidebar } from '@/components/chat';

const ChatWithSidebar = () => {
  const { currentSession, setCurrentSession } = useChatStore();

  return (
    <div className="flex h-full">
      <ConversationSidebar />
      <div className="flex-1">
        {currentSession ? (
          <ChatContainer />
        ) : (
          <div className="flex items-center justify-center h-full">
            <p>Select a conversation to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
};
```

## 🎨 Styling & Theming

### CSS Variables

The chat interface uses CSS custom properties for theming:

```css
:root {
  --chat-bubble-user: theme('colors.blue.500');
  --chat-bubble-assistant: theme('colors.white');
  --chat-input-bg: theme('colors.white');
  --chat-sidebar-bg: theme('colors.slate.50');
}

.dark {
  --chat-bubble-assistant: theme('colors.slate.800');
  --chat-input-bg: theme('colors.slate.800');
  --chat-sidebar-bg: theme('colors.slate.900');
}
```

### Custom Animations

```css
@keyframes message-slide-in {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message-enter {
  animation: message-slide-in 0.3s ease-out;
}
```

## 🔧 Configuration

### Environment Variables

```env
# AI Configuration
VITE_OPENAI_API_KEY=your_api_key_here
VITE_AI_MODEL=gpt-4
VITE_MAX_TOKENS=1000

# Chat Configuration
VITE_MAX_MESSAGE_LENGTH=2000
VITE_TYPING_DELAY=1500
VITE_AUTO_SAVE_INTERVAL=30000
```

### Chat Settings

```tsx
const chatConfig = {
  maxMessageLength: 2000,
  typingDelay: 1500,
  autoSaveInterval: 30000,
  enableVoiceInput: true,
  enableFileUpload: true,
  maxConversations: 100,
};
```

## 🚀 Performance Optimizations

### Virtualization

For conversations with many messages, consider using react-window:

```tsx
import { FixedSizeList as List } from 'react-window';

const VirtualizedMessages = ({ messages }) => (
  <List
    height={600}
    itemCount={messages.length}
    itemSize={100}
    itemData={messages}
  >
    {({ index, style, data }) => (
      <div style={style}>
        <MessageBubble message={data[index]} />
      </div>
    )}
  </List>
);
```

### Memoization

```tsx
import React, { memo } from 'react';

const MessageBubble = memo(({ message, isLast, onRegenerate }) => {
  // Component implementation
}, (prevProps, nextProps) => {
  return (
    prevProps.message.id === nextProps.message.id &&
    prevProps.isLast === nextProps.isLast
  );
});
```

## 🧪 Testing

### Component Tests

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MessageInput } from '@/components/chat';

test('sends message on enter key', () => {
  const onSendMessage = jest.fn();
  render(<MessageInput onSendMessage={onSendMessage} />);
  
  const input = screen.getByPlaceholderText(/type your message/i);
  fireEvent.change(input, { target: { value: 'Hello' } });
  fireEvent.keyPress(input, { key: 'Enter', code: 'Enter' });
  
  expect(onSendMessage).toHaveBeenCalledWith('Hello');
});
```

### Integration Tests

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { ChatContainer } from '@/components/chat';

test('displays typing indicator while loading', async () => {
  render(<ChatContainer />);
  
  // Send a message
  const input = screen.getByPlaceholderText(/ask about ocean data/i);
  fireEvent.change(input, { target: { value: 'Test message' } });
  fireEvent.click(screen.getByRole('button', { name: /send/i }));
  
  // Check for typing indicator
  await waitFor(() => {
    expect(screen.getByText(/ai is analyzing/i)).toBeInTheDocument();
  });
});
```

## 🔒 Security Considerations

### Input Sanitization

- All user inputs are sanitized before processing
- Markdown rendering uses safe rendering options
- File uploads are validated and scanned

### Data Privacy

- Conversations are stored locally with encryption
- Sensitive data is not logged or transmitted
- User consent is required for data collection

## 📱 Mobile Responsiveness

The chat interface is fully responsive with:
- Touch-optimized input controls
- Swipe gestures for sidebar navigation
- Adaptive layouts for different screen sizes
- Proper keyboard handling on mobile devices

## 🌐 Accessibility

### WCAG Compliance

- Proper ARIA labels and roles
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support
- Focus management for modal dialogs

### Keyboard Shortcuts

- `Enter` - Send message
- `Shift + Enter` - New line
- `Ctrl/Cmd + K` - Focus search
- `Ctrl/Cmd + N` - New conversation
- `Esc` - Close modals/dropdowns

## 🔄 State Management

The chat interface integrates with Zustand for state management:

```tsx
// Chat store slice
interface ChatState {
  currentSession: ChatSession | null;
  chatSessions: ChatSession[];
  isLoading: boolean;
  error: string | null;
}

// Actions
interface ChatActions {
  setCurrentSession: (session: ChatSession) => void;
  addMessage: (sessionId: string, message: ChatMessage) => void;
  updateMessage: (sessionId: string, messageId: string, updates: Partial<ChatMessage>) => void;
}
```

## 🎯 Future Enhancements

- **Multi-language support** with i18n
- **Voice synthesis** for AI responses
- **Advanced file processing** (NetCDF, CSV analysis)
- **Collaborative conversations** with real-time sync
- **Plugin system** for custom integrations
- **Advanced search** with filters and sorting
- **Message reactions** and annotations
- **Conversation templates** for common workflows

This chat interface provides a solid foundation for oceanographic data analysis with natural language processing, combining modern UI/UX patterns with powerful functionality.
