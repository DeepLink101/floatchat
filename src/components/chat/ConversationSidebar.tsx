import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Search, 
  Plus, 
  MessageSquare, 
  Trash2, 
  Edit3, 
  Clock,
  Star,
  Archive
} from 'lucide-react';
import { useChatStore } from '@/store/useAppStore';
import { ChatSession } from '@/types';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/utils';

interface ConversationSidebarProps {
  className?: string;
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({ className }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [filter, setFilter] = useState<'all' | 'starred' | 'archived'>('all');

  const {
    chatSessions,
    currentSession,
    setCurrentSession,
    updateChatSession,
    removeChatSession,
    addChatSession
  } = useChatStore();

  // Filter and search conversations
  const filteredSessions = useMemo(() => {
    let sessions = chatSessions;

    // Apply filter
    if (filter === 'starred') {
      sessions = sessions.filter(session => session.starred);
    } else if (filter === 'archived') {
      sessions = sessions.filter(session => session.archived);
    } else {
      sessions = sessions.filter(session => !session.archived);
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      sessions = sessions.filter(session =>
        session.title.toLowerCase().includes(query) ||
        session.messages.some(message => 
          message.content.toLowerCase().includes(query)
        )
      );
    }

    // Sort by update time (most recent first)
    return sessions.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [chatSessions, searchQuery, filter]);

  const handleNewConversation = () => {
    // Create a completely fresh session with guaranteed unique ID using crypto.randomUUID if available
    let freshSessionId: string;
    
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      freshSessionId = `session_${crypto.randomUUID()}`;
    } else {
      // Fallback for older browsers
      const timestamp = Date.now();
      const randomPart = Math.random().toString(36).substr(2, 9);
      const processId = Math.floor(Math.random() * 10000).toString(36);
      freshSessionId = `session_${timestamp}_${randomPart}_${processId}`;
    }

    // Double-check uniqueness against existing sessions
    const existingIds = chatSessions.map(s => s.id);
    let finalId = freshSessionId;
    let counter = 1;
    while (existingIds.includes(finalId)) {
      finalId = `${freshSessionId}_${counter}`;
      counter++;
    }

    const session: ChatSession = {
      id: finalId,
      title: 'New Ocean Exploration', // Temporary title, will be auto-generated
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Don't add to chat sessions yet - let the auto-save handle it after first message exchange
    // Just set as current session to indicate we're starting a new conversation
    setCurrentSession(session);

    console.log('🆕 Created fresh chat session template with unique ID:', finalId);
    console.log('📝 Session will be saved after first message exchange');
  };

  const handleSelectSession = (session: ChatSession) => {
    console.log('📂 Selecting session:', session.title, 'with', session.messages.length, 'messages');
    console.log('📂 Session details:', session);
    setCurrentSession(session);
  };

  const handleEditTitle = (session: ChatSession) => {
    setEditingId(session.id);
    setEditTitle(session.title);
  };

  const handleSaveTitle = (sessionId: string) => {
    if (editTitle.trim()) {
      updateChatSession(sessionId, { 
        title: editTitle.trim(),
        updatedAt: new Date()
      });
    }
    setEditingId(null);
    setEditTitle('');
  };

  const handleDeleteSession = (sessionId: string) => {
    removeChatSession(sessionId);
  };

  const handleToggleStar = (session: ChatSession) => {
    updateChatSession(session.id, { 
      starred: !session.starred,
      updatedAt: new Date()
    });
  };

  const getSessionPreview = (session: ChatSession): string => {
    const lastMessage = session.messages[session.messages.length - 1];
    if (!lastMessage) return 'New conversation';
    
    const content = lastMessage.content;
    return content.length > 60 ? content.substring(0, 60) + '...' : content;
  };

  const getMessageCount = (session: ChatSession): number => {
    return session.messages.filter(msg => msg.role === 'user').length;
  };

  return (
    <div className={cn("flex flex-col h-full bg-white dark:bg-slate-900", className)}>
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Conversations
          </h2>
          <Button
            onClick={handleNewConversation}
            size="sm"
            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-md"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex space-x-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
          {([
            { key: 'all', label: 'All', icon: MessageSquare },
            { key: 'starred', label: 'Starred', icon: Star },
            { key: 'archived', label: 'Archived', icon: Archive }
          ] as const).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setFilter(key as any)}
              className={cn(
                "flex-1 flex items-center justify-center space-x-1 px-2 py-1.5 rounded-md text-xs font-medium transition-colors",
                filter === key
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              )}
            >
              <Icon className="h-3 w-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="popLayout">
          {filteredSessions.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8 text-center"
            >
              <MessageSquare className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-slate-500 dark:text-slate-400 text-sm">
                {searchQuery ? 'No conversations found' : 'No conversations yet'}
              </p>
              {!searchQuery && (
                <Button
                  onClick={handleNewConversation}
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-blue-600 hover:text-blue-700"
                >
                  Start your first conversation
                </Button>
              )}
            </motion.div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredSessions.map((session) => (
                <motion.div
                  key={session.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    "group relative p-3 rounded-lg cursor-pointer transition-all hover:bg-slate-50 dark:hover:bg-slate-800",
                    currentSession?.id === session.id
                      ? "bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
                      : "hover:shadow-sm"
                  )}
                  onClick={() => handleSelectSession(session)}
                >
                  {/* Session Content */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      {/* Title */}
                      {editingId === session.id ? (
                        <Input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={() => handleSaveTitle(session.id)}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              handleSaveTitle(session.id);
                            }
                          }}
                          className="h-6 text-sm font-medium mb-1"
                          autoFocus
                        />
                      ) : (
                        <h3 className={cn(
                          "text-sm font-medium truncate mb-1",
                          currentSession?.id === session.id
                            ? "text-blue-900 dark:text-blue-100"
                            : "text-slate-900 dark:text-slate-100"
                        )}>
                          {session.title}
                        </h3>
                      )}

                      {/* Preview */}
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mb-2">
                        {getSessionPreview(session)}
                      </p>

                      {/* Metadata */}
                      <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                        <div className="flex items-center space-x-2">
                          <Clock className="h-3 w-3" />
                          <span>{formatDate(session.updatedAt)}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          {session.starred && (
                            <Star className="h-3 w-3 text-yellow-500 fill-current" />
                          )}
                          <span>{getMessageCount(session)} messages</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStar(session);
                        }}
                        className="h-6 w-6 p-0 text-slate-400 hover:text-yellow-500"
                      >
                        <Star className={cn(
                          "h-3 w-3",
                          session.starred && "fill-current text-yellow-500"
                        )} />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditTitle(session);
                        }}
                        className="h-6 w-6 p-0 text-slate-400 hover:text-slate-600"
                      >
                        <Edit3 className="h-3 w-3" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSession(session.id);
                        }}
                        className="h-6 w-6 p-0 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-700">
        <div className="text-xs text-slate-500 dark:text-slate-400 text-center">
          {filteredSessions.length} conversation{filteredSessions.length !== 1 ? 's' : ''}
        </div>
      </div>
    </div>
  );
};
