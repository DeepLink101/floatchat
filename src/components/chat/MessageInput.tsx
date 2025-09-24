import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  Send, 
  Paperclip, 
  Mic, 
  Square,
  Sparkles,
  MapPin,
  BarChart3,
  TrendingUp,
  Calculator,
  Zap,
  Target
} from 'lucide-react';
import { NetCDFUploadZone } from '../NetCDFUploadZone';
import { cn } from '@/lib/utils';

interface MessageInputProps {
  onSendMessage: (message: string) => void;
  onNetCDFUpload?: (result: any) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export const MessageInput: React.FC<MessageInputProps> = ({
  onSendMessage,
  onNetCDFUpload,
  disabled = false,
  placeholder = "Type your message...",
  className
}) => {
  const [message, setMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showNetCDFUpload, setShowNetCDFUpload] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  // Auto-resize textarea
  const adjustTextareaHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      const maxHeight = 200; // Maximum height in pixels
      textarea.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
    }
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [message]);

  // Handle message submission
  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    
    if (!message.trim() || disabled) return;
    
    onSendMessage(message.trim());
    setMessage('');
    setShowSuggestions(false);
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  // Handle key press
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Handle voice recording
  const toggleRecording = async () => {
    if (isRecording) {
      // Stop recording
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        
        const audioChunks: Blob[] = [];
        
        mediaRecorder.ondataavailable = (event) => {
          audioChunks.push(event.data);
        };
        
        mediaRecorder.onstop = () => {
          const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
          // Here you would typically send the audio to a speech-to-text service
          console.log('Audio recorded:', audioBlob);
          
          // For demo purposes, add a placeholder message
          setMessage(prev => prev + '[Voice message recorded]');
          
          // Clean up
          stream.getTracks().forEach(track => track.stop());
        };
        
        mediaRecorder.start();
        setIsRecording(true);
      } catch (error) {
        console.error('Error accessing microphone:', error);
      }
    }
  };

  // Detect if current message looks like analytics query
  const isAnalyticsQuery = (text: string): boolean => {
    const lowerText = text.toLowerCase();
    const analyticsKeywords = [
      'average', 'mean', 'median', 'correlation', 'trend', 'significant',
      'compare', 'difference', 'distribution', 'histogram', 'analyze',
      'statistics', 'test', 'hypothesis'
    ];
    return analyticsKeywords.some(keyword => lowerText.includes(keyword));
  };

  // Dynamic suggestion templates based on message content
  const getContextualSuggestions = () => {
    const baseDataSuggestions = [
      {
        icon: MapPin,
        text: "Show temperature profiles near coordinates",
        template: "Show me temperature profiles near [latitude], [longitude]"
      },
      {
        icon: BarChart3,
        text: "Find ARGO floats in specific region",
        template: "Find all ARGO floats in the Indian Ocean"
      }
    ];

    const analyticsSuggestions = [
      {
        icon: Calculator,
        text: "Calculate average temperature",
        template: "What is the average temperature in the Pacific Ocean?"
      },
      {
        icon: TrendingUp,
        text: "Analyze temperature trends",
        template: "Show me temperature trends over the last decade"
      },
      {
        icon: Zap,
        text: "Compare regions statistically",
        template: "Compare salinity between Atlantic and Pacific oceans"
      },
      {
        icon: Target,
        text: "Test for significant differences",
        template: "Is there a significant difference in temperature between seasons?"
      },
      {
        icon: BarChart3,
        text: "Show distribution histogram",
        template: "Show me the distribution of temperature measurements"
      },
      {
        icon: Sparkles,
        text: "Correlation analysis",
        template: "What is the correlation between temperature and salinity?"
      }
    ];

    // If message contains analytics keywords, show analytics suggestions
    if (message.length > 0 && isAnalyticsQuery(message)) {
      return analyticsSuggestions;
    }
    
    return [...baseDataSuggestions, ...analyticsSuggestions.slice(0, 2)];
  };

  const suggestions = getContextualSuggestions();

  const handleSuggestionClick = (template: string) => {
    setMessage(template);
    setShowSuggestions(false);
    textareaRef.current?.focus();
  };

  const handleNetCDFUploadComplete = (result: any) => {
    console.log('NetCDF upload completed:', result);
    if (onNetCDFUpload) {
      onNetCDFUpload(result);
    }
    setShowNetCDFUpload(false);

    // Add a message about the upload
    const uploadMessage = `✅ Successfully uploaded NetCDF file: ${result.filename} (${result.processedProfiles} profiles, ${result.processedMeasurements} measurements)`;
    setMessage(uploadMessage);
  };

  const handleNetCDFUploadProgress = (progress: number) => {
    console.log('NetCDF upload progress:', progress);
  };

  const toggleNetCDFUpload = () => {
    setShowNetCDFUpload(!showNetCDFUpload);
  };

  return (
    <div className={cn("relative", className)}>
      {/* Suggestions Dropdown */}
      <AnimatePresence>
        {showSuggestions && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg backdrop-blur-sm z-10"
          >
            <div className="p-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 py-1">
                {message.length > 0 && isAnalyticsQuery(message) ? 'Statistical Analysis' : 'Quick Actions'}
              </div>
              {suggestions.map((suggestion: { icon: any; text: string; template: string }, index: number) => (
                <button
                  key={index}
                  onClick={() => handleSuggestionClick(suggestion.template)}
                  className="w-full flex items-center space-x-3 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                >
                  <suggestion.icon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {suggestion.text}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {suggestion.template}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Container */}
      <div className="p-4">
        <form onSubmit={handleSubmit} className="relative">
          <div className="flex items-end space-x-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all">
            {/* Attachment Button */}
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={toggleNetCDFUpload}
                className="m-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                disabled={disabled}
              >
                <Paperclip className="h-4 w-4" />
              </Button>

              {/* NetCDF Upload Dropdown */}
              <AnimatePresence>
                {showNetCDFUpload && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute bottom-full left-0 mb-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg backdrop-blur-sm z-10"
                  >
                    <div className="p-2">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 py-1">
                        Upload Options
                      </div>
                      <NetCDFUploadZone
                        onUploadComplete={handleNetCDFUploadComplete}
                        onProgress={handleNetCDFUploadProgress}
                        maxFileSize={50}
                        acceptedFormats={['.nc', '.nc4', '.cdf']}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Text Input */}
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={message}
                onKeyPress={handleKeyPress}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                onChange={(e) => {
                  setMessage(e.target.value);
                  // Show suggestions when typing analytics keywords
                  if (e.target.value.length > 3 && isAnalyticsQuery(e.target.value)) {
                    setShowSuggestions(true);
                  }
                }}
                placeholder={isAnalyticsQuery(message) ? 
                  "Ask about statistical analysis, trends, correlations..." : 
                  placeholder
                }
                disabled={disabled}
                rows={1}
                className="w-full resize-none border-0 bg-transparent py-3 px-0 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus:ring-0 min-h-6 max-h-[200px]"
              />
              
              {/* Character count for long messages */}
              {message.length > 500 && (
                <div className="absolute -top-6 right-0 text-xs text-slate-400">
                  {message.length}/2000
                </div>
              )}
            </div>

            {/* Voice Recording Button */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleRecording}
              disabled={disabled}
              className={cn(
                "m-2 transition-colors",
                isRecording
                  ? "text-red-500 hover:text-red-600 animate-pulse"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              {isRecording ? (
                <Square className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </Button>

            {/* Send Button */}
            <Button
              type="submit"
              size="sm"
              disabled={!message.trim() || disabled}
              className={cn(
                "m-2 rounded-xl transition-all duration-200",
                message.trim() && !disabled
                  ? "bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:scale-105"
                  : "bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500"
              )}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          {/* Recording Indicator */}
          <AnimatePresence>
            {isRecording && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute -top-12 left-4 right-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-center justify-center space-x-2"
              >
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span className="text-sm text-red-700 dark:text-red-400 font-medium">
                  Recording... Click to stop
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Disabled Overlay */}
          {disabled && (
            <div className="absolute inset-0 bg-white/50 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center backdrop-blur-sm">
              <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span className="text-sm">AI is thinking...</span>
              </div>
            </div>
          )}
        </form>

        {/* Input Hints */}
        <div className="flex items-center justify-between mt-2 px-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isAnalyticsQuery(message) ? (
              <span className="flex items-center">
                <Calculator className="h-3 w-3 mr-1" />
                Analytics query detected - statistical analysis will be performed
              </span>
            ) : (
              "Press Enter to send, Shift+Enter for new line"
            )}
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Powered by</span>
            <Sparkles className="h-3 w-3" />
            <span>Ocean AI</span>
          </div>
        </div>
      </div>
    </div>
  );
};
