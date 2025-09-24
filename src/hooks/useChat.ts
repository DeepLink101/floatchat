import { useState, useCallback, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import { aiApi } from '@/services/api';
import { aiService } from '@/services/aiService';
import { chatAnalyticsService } from '@/services/chatAnalyticsService';
import { ChatMessage, ChatSession } from '@/types';
import { useToast } from './use-toast';
import { generateId } from '@/lib/utils';
import { useChatStore } from '@/store/useAppStore';

interface UseChatOptions {
  sessionId?: string;
  autoSave?: boolean;
  maxMessages?: number;
}

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;
  sessionId: string;
  etaSecondsRemaining: number | null;
  progressPercent: number | null; // 0..1
}

export const useChat = (options: UseChatOptions = {}) => {
  const { sessionId: initialSessionId, autoSave = true, maxMessages = 100 } = options;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { currentSession, addChatSession, updateChatSession, setCurrentSession } = useChatStore();

  const [state, setState] = useState<ChatState>({
    messages: [],
    isLoading: false,
    error: null,
    sessionId: initialSessionId || generateId(),
    etaSecondsRemaining: null,
    progressPercent: null,
  });

  const messagesRef = useRef<ChatMessage[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const genTimerRef = useRef<number | null>(null);
  const genStartTimeRef = useRef<number | null>(null);
  const predictedMsRef = useRef<number>(8000);

  // ----- ETA helpers -----
  const getEma = (key: string, def: number) => {
    try { return Number(window.localStorage.getItem(key) || String(def)); } catch { return def; }
  };
  const setEma = (key: string, value: number, alpha = 0.3) => {
    try {
      const prev = getEma(key, value);
      const next = Math.max(250, Math.round(prev * (1 - alpha) + value * alpha));
      window.localStorage.setItem(key, String(next));
      return next;
    } catch { return value; }
  };
  const predictFeatures = (text: string) => {
    const lower = text.toLowerCase();
    const willReport = /\breport\b|\bexport\b|\bpdf\b|\bexcel\b|\bmarkdown\b/.test(lower);
    const analyticsDetection = chatAnalyticsService.detectAnalyticsQuery(text);
    const willAnalytics = analyticsDetection.isAnalytics && analyticsDetection.confidence > 0.6;
    const willSearch = true; // aiService enforces web search
    const willArgo = true;   // aiService fetches ARGO context
    // Heuristic: vector/RAG often when query is generic or mentions float IDs
    const willVector = /(float|wmo|argo|compare|similar)/.test(lower);
    const willRag = /(context|papers|study|research|explain)/.test(lower);
    return { willReport, willAnalytics, willSearch, willArgo, willVector, willRag };
  };
  const estimateDurationMs = (features: ReturnType<typeof predictFeatures>) => {
    const base = getEma('fc_eta_base_ms', 2000);
    const web = features.willSearch ? getEma('fc_eta_web_ms', 1500) : 0;
    const argo = features.willArgo ? getEma('fc_eta_argo_ms', 1200) : 0;
    const analytics = features.willAnalytics ? getEma('fc_eta_analytics_ms', 2500) : 0;
    const report = features.willReport ? getEma('fc_eta_report_ms', 2200) : 0;
    const vector = features.willVector ? getEma('fc_eta_vector_ms', 800) : 0;
    const rag = features.willRag ? getEma('fc_eta_rag_ms', 900) : 0;
    // Token length factor (rough): 30ms per 100 chars bounded
    const lastMsg = messagesRef.current.length > 0 ? messagesRef.current[messagesRef.current.length - 1] : undefined;
    const tokenish = Math.min(2000, Math.max(0, Math.round(((lastMsg?.content.length) || 0) / 100) * 30));
    return base + web + argo + analytics + report + vector + rag + tokenish;
  };

  // Update messages ref when state changes
  useEffect(() => {
    messagesRef.current = state.messages;
  }, [state.messages]);

  // Load messages from current session when it changes
  useEffect(() => {
    if (currentSession && currentSession.id !== state.sessionId) {
      console.log('📂 Loading session:', currentSession.title, 'with', currentSession.messages.length, 'messages');
      setState(prev => ({
        ...prev,
        messages: currentSession.messages || [],
        sessionId: currentSession.id,
        error: null,
      }));
    } else if (currentSession && currentSession.id === state.sessionId && currentSession.messages.length !== state.messages.length) {
      // Update messages if the current session has been updated externally
      console.log('🔄 Syncing session messages:', currentSession.messages.length, 'messages');
      setState(prev => ({
        ...prev,
        messages: currentSession.messages || [],
      }));
    }
  }, [currentSession, state.sessionId, state.messages.length]);

  // Optional: listen to AI service progress events to refine ETA mid-flight
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { phase: string; stepIndex: number; totalSteps: number; status: 'start' | 'end'; timestamp: number } | undefined;
      if (!detail) return;
      if (!state.isLoading) return;
      // On step end, nudge progress toward stepIndex/totalSteps conservatively
      if (detail.status === 'end') {
        const frac = Math.max(0, Math.min(0.98, detail.stepIndex / Math.max(1, detail.totalSteps)));
        setState(prev => ({
          ...prev,
          progressPercent: Math.max(prev.progressPercent ?? 0, frac * 0.9),
        }));
      }
    };
    try {
      window.addEventListener('fc-ai-progress', handler as EventListener);
      return () => window.removeEventListener('fc-ai-progress', handler as EventListener);
    } catch {
      return () => {};
    }
  }, [state.isLoading]);

  // Load existing session from backend (fallback for server-stored sessions)
  const { data: sessionData } = useQuery(
    ['chatSession', state.sessionId],
    () => aiApi.getSession(state.sessionId),
    {
      enabled: !!initialSessionId && !currentSession,
      onSuccess: (data) => {
        if (data.success && data.data.messages) {
          setState(prev => ({
            ...prev,
            messages: data.data.messages,
          }));
        }
      },
    }
  );

  // Auto-generate title and save session
  const autoGenerateAndSaveSession = useCallback(async (messages: ChatMessage[]) => {
    try {
      console.log('🤖 Auto-generating chat title...');

      // Generate title using AI service
      const title = await aiService.generateChatTitle(messages);

      // Create new session with generated title, preserving existing session data if available
      const session: ChatSession = {
        id: currentSession?.id || state.sessionId,
        title,
        messages,
        createdAt: currentSession?.createdAt || new Date(),
        updatedAt: new Date(),
      };

      // Save to store (this will add it if it doesn't exist, or update if it does)
      addChatSession(session);
      
      // Update current session reference
      setCurrentSession(session);

      console.log(`✅ Auto-saved chat session: "${title}" with ID: ${session.id}`);

      toast({
        title: 'Chat Saved',
        description: `Your conversation has been saved as "${title}"`,
        variant: 'default',
      });
    } catch (error) {
      console.warn('❌ Failed to auto-generate title:', error);

      // Fallback: create session with generic title
      const fallbackTitle = 'Ocean Exploration';
      const session: ChatSession = {
        id: currentSession?.id || state.sessionId,
        title: fallbackTitle,
        messages,
        createdAt: currentSession?.createdAt || new Date(),
        updatedAt: new Date(),
      };

      addChatSession(session);
      setCurrentSession(session);

      toast({
        title: 'Chat Saved',
        description: 'Your conversation has been saved with a default title',
        variant: 'default',
      });
    }
  }, [state.sessionId, currentSession, addChatSession, setCurrentSession, toast]);

  // Send message mutation with fallback to direct AI service
  const sendMessageMutation = useMutation(
    async (data: { message: string; context?: any }) => {
      try {
        // Prefer Groq-backed backend endpoint to avoid frontend provider config issues
        const groqResp = await aiApi.sendGroqMessage({
          message: data.message,
          // Optional: let backend default the model; or specify explicitly if needed
          // model: 'moonshotai/kimi-k2-instruct-0905',
          temperature: 0.7,
          max_tokens: 800
        });

        // Normalize to the legacy shape expected by onSuccess handler
        if (groqResp?.success && (groqResp as any).data?.response) {
          return {
            success: true,
            data: {
              message: (groqResp as any).data.response,
              sessionId: state.sessionId,
              metadata: { model: (groqResp as any).data.model, usage: (groqResp as any).data.usage, source: 'groq_backend' }
            }
          } as any;
        }

        // If backend responded but not successful, throw to trigger fallback
        throw new Error((groqResp as any)?.message || 'Groq backend failed');
      } catch (error: any) {
        console.warn('Groq backend failed:', error);
        // Do NOT fallback to frontend provider manager to avoid 'No AI provider available'
        // Surface a clear error so onError handler shows a proper toast
        const errMsg = error?.response?.data?.message || error?.message || 'AI backend unavailable';
        throw new Error(errMsg);
      }
    },
    {
      onSuccess: (response) => {
        if (response.success && response.data) {
          const assistantMessage: ChatMessage = {
            id: generateId(),
            role: 'assistant',
            content: response.data.message,
            timestamp: new Date(),
            metadata: response.data.metadata,
          };

          const updatedMessages = [...messagesRef.current, assistantMessage];

          setState(prev => ({
            ...prev,
            messages: updatedMessages,
            isLoading: false,
            error: null,
            sessionId: response.data?.sessionId || state.sessionId,
          }));

          // Auto-generate title and save session if this is the first conversation
          console.log('🔍 Checking auto-save conditions:', {
            messagesLength: updatedMessages.length,
            hasCurrentSession: !!currentSession,
            currentSessionMessages: currentSession?.messages?.length || 0,
            sessionId: state.sessionId,
            isFirstConversation: updatedMessages.length === 2 && (!currentSession || currentSession.messages.length === 0)
          });

          // Only create a new session if this is truly the first message exchange (user + assistant = 2 messages)
          // AND there's no existing current session with messages
          if (updatedMessages.length === 2 && (!currentSession || currentSession.messages.length === 0)) {
            console.log('🚀 Triggering auto-save for NEW conversation (first exchange)');
            autoGenerateAndSaveSession(updatedMessages);
          } else if (currentSession) {
            console.log('📝 Updating existing session with new messages');
            // Update existing session with new messages
            updateChatSession(currentSession.id, {
              messages: updatedMessages,
              updatedAt: new Date(),
            });
          } else {
            console.log('⚠️ No current session found, but messages > 2. This should not happen.');
          }

          // Invalidate session cache if using backend
          if (response.data?.metadata?.source !== 'direct_gemini') {
            queryClient.invalidateQueries(['chatSession', response.data?.sessionId]);
          }
        }
      },
      onError: (error: any) => {
        const errorMessage = error.message || error.response?.data?.message || 'Failed to send message';
        
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: errorMessage,
          etaSecondsRemaining: null,
          progressPercent: null,
        }));

        // Clear timer
        if (genTimerRef.current) {
          window.clearInterval(genTimerRef.current);
          genTimerRef.current = null;
        }

        // Only show error toast if it's not a quota issue (mock responses handle quota)
        if (!errorMessage.includes('quota') && !errorMessage.includes('mock')) {
          toast({
            title: 'Connection Error',
            description: errorMessage,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Using Mock Responses',
            description: 'API quota exceeded. Using intelligent mock responses for now.',
            variant: 'default',
          });
        }
      },
    }
  );

  // Send message function with analytics integration
  const sendMessage = useCallback(
    async (content: string, context?: any) => {
      if (!content.trim()) return;

      // Cancel any ongoing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const userMessage: ChatMessage = {
        id: generateId(),
        role: 'user',
        content: content.trim(),
        timestamp: new Date(),
      };

      const updatedMessagesWithUser = [...state.messages, userMessage];
      
      setState(prev => ({
        ...prev,
        messages: updatedMessagesWithUser,
        isLoading: true,
        error: null,
        // Reset ETA/progress; they will be populated below
        etaSecondsRemaining: null,
        progressPercent: null,
      }));

      // Update current session with user message immediately
      if (currentSession) {
        updateChatSession(currentSession.id, {
          messages: updatedMessagesWithUser,
          updatedAt: new Date(),
        });
      }

      try {
        // Start ETA/progress timer using feature-based prediction
        genStartTimeRef.current = Date.now();
        try {
          const features = predictFeatures(content);
          const avg = estimateDurationMs(features);
          predictedMsRef.current = avg;
          const update = () => {
            const elapsed = Date.now() - (genStartTimeRef.current || Date.now());
            const pct = Math.min(0.98, elapsed / Math.max(750, avg));
            const remainingMs = Math.max(0, avg - elapsed);
            setState(prev => ({
              ...prev,
              progressPercent: pct,
              etaSecondsRemaining: Math.ceil(remainingMs / 1000),
            }));
          };
          update();
          genTimerRef.current = window.setInterval(update, 250);
        } catch {}

        // Check if this is an analytics query
        const detection = chatAnalyticsService.detectAnalyticsQuery(content);
        
        if (detection.isAnalytics && detection.confidence > 0.6) {
          console.log('🔬 Analytics query detected, processing with statistical analysis...');
          
          // Process with analytics service
          const analyticsResponse = await chatAnalyticsService.processAnalyticsQuery(
            content,
            { sessionId: state.sessionId, previousMessages: messagesRef.current }
          );
          
          // Add analytics response directly
          const finalMessages = [...updatedMessagesWithUser, analyticsResponse];
          
          setState(prev => ({
            ...prev,
            messages: finalMessages,
            isLoading: false,
            error: null,
          }));
          
          // Update session with analytics response
          if (currentSession) {
            updateChatSession(currentSession.id, {
              messages: finalMessages,
              updatedAt: new Date(),
            });
          }
          
          // Auto-save if needed (only for first conversation)
          if (finalMessages.length === 2 && (!currentSession || currentSession.messages.length === 0)) {
            console.log('🚀 Auto-saving analytics conversation (first exchange)');
            autoGenerateAndSaveSession(finalMessages);
          }
          
        } else {
          // Process with regular AI service
          await sendMessageMutation.mutateAsync({ message: content, context });
        }
      } catch (error) {
        // Error handling is done in the mutation or analytics service
        console.error('Error in sendMessage:', error);
      }
    },
    [sendMessageMutation, state.sessionId, currentSession, autoGenerateAndSaveSession]
  );

  // Regenerate last response
  const regenerateResponse = useCallback(async () => {
    const messages = messagesRef.current;
    if (messages.length < 2) return;

    const lastUserMessage = [...messages].reverse().find(msg => msg.role === 'user');
    if (!lastUserMessage) {
      toast({
        title: 'Cannot regenerate',
        description: 'No previous user message found to regenerate from.',
        variant: 'destructive',
      });
      return;
    }

    // Remove the last assistant message
    const filteredMessages = messages.filter(
      (msg, index) => !(index === messages.length - 1 && msg.role === 'assistant')
    );

    setState(prev => ({
      ...prev,
      messages: filteredMessages,
      isLoading: true,
      error: null,
    }));

    // Update in-memory ref and session store immediately so mutation uses correct base
    messagesRef.current = filteredMessages;
    if (currentSession) {
      updateChatSession(currentSession.id, {
        messages: filteredMessages,
        updatedAt: new Date(),
      });
    }

    try {
      await sendMessageMutation.mutateAsync({ message: lastUserMessage.content });
    } catch (error) {
      // Error handling is done in the mutation
    }
  }, [sendMessageMutation]);

  // Clear conversation
  const clearConversation = useCallback(() => {
    setState(prev => ({
      ...prev,
      messages: [],
      error: null,
    }));
  }, []);

  // Delete specific message and all following messages
  const deleteMessage = useCallback((messageId: string) => {
    setState(prev => {
      const messageIndex = prev.messages.findIndex(msg => msg.id === messageId);
      if (messageIndex === -1) return prev;

      return {
        ...prev,
        messages: prev.messages.slice(0, messageIndex),
      };
    });
  }, []);

  // Edit and resend message
  const editMessage = useCallback(
    async (messageId: string, newContent: string) => {
      const messageIndex = state.messages.findIndex(msg => msg.id === messageId);
      if (messageIndex === -1) return;

      // Remove all messages after the edited message
      const messagesBeforeEdit = state.messages.slice(0, messageIndex);
      
      setState(prev => ({
        ...prev,
        messages: messagesBeforeEdit,
      }));

      // Resend with new content
      await sendMessage(newContent);
    },
    [state.messages, sendMessage]
  );

  // Stop current generation
  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    setState(prev => ({
      ...prev,
      isLoading: false,
      etaSecondsRemaining: null,
      progressPercent: null,
    }));

    if (genTimerRef.current) {
      window.clearInterval(genTimerRef.current);
      genTimerRef.current = null;
    }
  }, []);

  // Export conversation
  const exportConversation = useCallback(
    (format: 'json' | 'txt' | 'md' = 'json') => {
      const messages = messagesRef.current;
      
      if (format === 'json') {
        const data = {
          sessionId: state.sessionId,
          messages,
          exportedAt: new Date().toISOString(),
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: 'application/json',
        });
        
        downloadFile(blob, `chat-${state.sessionId}.json`);
      } else if (format === 'txt') {
        const text = messages
          .map(msg => `${msg.role.toUpperCase()}: ${msg.content}`)
          .join('\n\n');
        
        const blob = new Blob([text], { type: 'text/plain' });
        downloadFile(blob, `chat-${state.sessionId}.txt`);
      } else if (format === 'md') {
        const markdown = messages
          .map(msg => {
            const role = msg.role === 'user' ? '**You**' : '**Assistant**';
            return `${role}: ${msg.content}`;
          })
          .join('\n\n---\n\n');
        
        const blob = new Blob([markdown], { type: 'text/markdown' });
        downloadFile(blob, `chat-${state.sessionId}.md`);
      }
    },
    [state.sessionId]
  );

  // Get conversation statistics
  const getStats = useCallback(() => {
    const messages = messagesRef.current;
    const userMessages = messages.filter(msg => msg.role === 'user');
    const assistantMessages = messages.filter(msg => msg.role === 'assistant');
    
    const totalTokens = assistantMessages.reduce(
      (sum, msg) => sum + (msg.metadata?.usage?.total_tokens || 0),
      0
    );

    return {
      totalMessages: messages.length,
      userMessages: userMessages.length,
      assistantMessages: assistantMessages.length,
      totalTokens,
      averageResponseTime: assistantMessages.length > 0 
        ? assistantMessages.reduce((sum, msg, index) => {
            if (index === 0) return 0;
            const prevMsg = messages[messages.indexOf(msg) - 1];
            return sum + (msg.timestamp.getTime() - prevMsg.timestamp.getTime());
          }, 0) / assistantMessages.length
        : 0,
    };
  }, []);

  // Handle quick action clicks from analytics responses
  const handleQuickAction = useCallback(
    async (query: string) => {
      await sendMessage(query);
    },
    [sendMessage]
  );

  // Set up quick action event listener
  useEffect(() => {
    const handleQuickActionEvent = (event: CustomEvent) => {
      if (event.detail?.query) {
        handleQuickAction(event.detail.query);
      }
    };

    window.addEventListener('quickActionClick', handleQuickActionEvent as EventListener);
    
    return () => {
      window.removeEventListener('quickActionClick', handleQuickActionEvent as EventListener);
    };
  }, [handleQuickAction]);

  return {
    // State
    messages: state.messages,
    isLoading: state.isLoading,
    error: state.error,
    sessionId: state.sessionId,
    etaSecondsRemaining: state.etaSecondsRemaining,
    progressPercent: state.progressPercent,
    
    // Actions
    sendMessage,
    regenerateResponse,
    clearConversation,
    deleteMessage,
    editMessage,
    stopGeneration,
    exportConversation,
    autoGenerateAndSaveSession,
    handleQuickAction,
    
    // Utilities
    getStats,
  };
};

// Hook for managing multiple chat sessions
export const useChatSessions = () => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const createSession = useCallback((title?: string) => {
    const newSession: ChatSession = {
      id: generateId(),
      title: title || `Chat ${sessions.length + 1}`,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    
    return newSession;
  }, [sessions.length]);

  const deleteSession = useCallback((sessionId: string) => {
    setSessions(prev => prev.filter(session => session.id !== sessionId));
    
    if (activeSessionId === sessionId) {
      setActiveSessionId(sessions[0]?.id || null);
    }
  }, [activeSessionId, sessions]);

  const updateSession = useCallback((sessionId: string, updates: Partial<ChatSession>) => {
    setSessions(prev =>
      prev.map(session =>
        session.id === sessionId
          ? { ...session, ...updates, updatedAt: new Date() }
          : session
      )
    );
  }, []);

  const getSession = useCallback((sessionId: string) => {
    return sessions.find(session => session.id === sessionId);
  }, [sessions]);

  return {
    sessions,
    activeSessionId,
    createSession,
    deleteSession,
    updateSession,
    getSession,
    setActiveSessionId,
  };
};

// Hook for AI analysis with integrated analytics
export const useAIAnalysis = () => {
  const { toast } = useToast();

  const analyzeData = useMutation(
    (params: {
      dataType: string;
      parameters: string[];
      spatialBounds?: any;
      temporalRange?: any;
      analysisType?: string;
    }) => aiApi.analyzeData(params),
    {
      onError: (error: any) => {
        toast({
          title: 'Analysis Failed',
          description: error.response?.data?.message || 'Failed to analyze data',
          variant: 'destructive',
        });
      },
    }
  );

  const generateInsights = useMutation(
    (params: { floatId?: string; timeRange?: string }) =>
      aiApi.generateInsights(params),
    {
      onError: (error: any) => {
        toast({
          title: 'Insights Generation Failed',
          description: error.response?.data?.message || 'Failed to generate insights',
          variant: 'destructive',
        });
      },
    }
  );

  // Direct analytics processing
  const processAnalyticsQuery = useMutation(
    async (query: string) => {
      return await chatAnalyticsService.processAnalyticsQuery(query);
    },
    {
      onError: (error: any) => {
        toast({
          title: 'Statistical Analysis Failed',
          description: error.message || 'Failed to perform statistical analysis',
          variant: 'destructive',
        });
      },
    }
  );

  return {
    analyzeData,
    generateInsights,
    processAnalyticsQuery,
    isAnalyzing: analyzeData.isLoading || generateInsights.isLoading || processAnalyticsQuery.isLoading,
  };
};

// Utility function to download files
const downloadFile = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
