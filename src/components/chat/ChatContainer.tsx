import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { ConversationSidebar } from './ConversationSidebar';
import { QuickActions } from './QuickActions';
import { TypingIndicator } from './TypingIndicator';
import { useChat } from '@/hooks/useChat';
import { useChatStore } from '@/store/useAppStore';
import { ChatMessage } from '@/types';
import { Button } from '@/components/ui/button';
import { 
  PanelLeftClose, 
  PanelLeftOpen, 
  Sparkles,
  RefreshCw,
  Download
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatContainerProps {
  className?: string;
}

export const ChatContainer: React.FC<ChatContainerProps> = ({ className }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { currentSession } = useChatStore();
  const {
    messages,
    isLoading,
    error,
    etaSecondsRemaining,
    progressPercent,
    sendMessage,
    regenerateResponse,
    clearConversation,
    exportConversation,
  } = useChat({
    sessionId: currentSession?.id,
    autoSave: true,
  });

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ 
      behavior: 'smooth',
      block: 'end'
    });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Hide quick actions when there are messages
  useEffect(() => {
    setShowQuickActions(messages.length === 0);
  }, [messages.length]);

  const handleSendMessage = async (content: string) => {
    await sendMessage(content, {
      timestamp: new Date(),
      userAgent: navigator.userAgent,
    });
  };

  const handleQuickAction = (query: string) => {
    handleSendMessage(query);
  };

  const handleRegenerateResponse = () => {
    regenerateResponse();
  };

  const handleExportChat = () => {
    exportConversation('json');
  };

  return (
    <div className={cn(
      "flex h-full bg-gradient-to-br from-slate-50 via-white to-blue-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900",
      className
    )}>
      {/* Conversation Sidebar */}
      <AnimatePresence mode="wait">
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 320, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="border-r border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm"
          >
            <ConversationSidebar />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-5 w-5" />
              ) : (
                <PanelLeftOpen className="h-5 w-5" />
              )}
            </Button>
            
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg shadow-lg">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Ocean AI Assistant
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Ask questions, request analysis, or explore oceanographic data
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {messages.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRegenerateResponse}
                  disabled={isLoading}
                  className="text-slate-600 dark:text-slate-400"
                >
                  <RefreshCw className={cn(
                    "h-4 w-4 mr-2",
                    isLoading && "animate-spin"
                  )} />
                  Regenerate
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleExportChat}
                  className="text-slate-600 dark:text-slate-400"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div 
          ref={containerRef}
          className="flex-1 overflow-y-auto px-4 py-6 space-y-6 scroll-smooth"
        >
          {/* Welcome Message */}
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center py-12"
            >
              <div className="inline-flex p-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl shadow-lg mb-6">
                <Sparkles className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                Welcome to Ocean AI Assistant
              </h2>
              <p className="text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                I can help you explore oceanographic data and perform statistical analysis. 
                Ask me questions like "What's the average temperature in the Pacific?" or 
                "Show me temperature trends over time" - I'll provide comprehensive analysis 
                with interactive charts and statistical insights, all in our conversation.
              </p>
            </motion.div>
          )}

          {/* Quick Actions */}
          <AnimatePresence>
            {showQuickActions && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.4 }}
              >
                <QuickActions onActionClick={handleQuickAction} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Messages */}
          <AnimatePresence mode="popLayout">
            {messages.map((message, index) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ 
                  duration: 0.4,
                  delay: index * 0.1 
                }}
                layout
              >
                <MessageBubble
                  message={message}
                  isLast={index === messages.length - 1}
                  onRegenerate={message.role === 'assistant' ? handleRegenerateResponse : undefined}
                />
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Typing Indicator */}
          <AnimatePresence>
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <TypingIndicator 
                  etaSecondsRemaining={etaSecondsRemaining}
                  progressPercent={progressPercent}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error Message */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex justify-center"
              >
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 max-w-md">
                  <p className="text-red-700 dark:text-red-400 text-sm">
                    {error}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="border-t border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md">
          <MessageInput
            onSendMessage={handleSendMessage}
            disabled={isLoading}
            placeholder="Ask about ocean data, ARGO floats, or request analysis..."
          />
        </div>
      </div>
    </div>
  );
};
