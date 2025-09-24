/**
 * Intelligent Chat Interface with Intent Recognition
 * Guides users through data discovery with contextual suggestions
 */

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Send, 
  Bot, 
  User, 
  Lightbulb, 
  Database, 
  Map, 
  BarChart3,
  Download,
  Search,
  HelpCircle,
  Sparkles,
  Brain,
  Target,
  TrendingUp
} from 'lucide-react';
import { naturalLanguageQueryService } from '@/services/naturalLanguageQueryService';
import { netcdfPipelineService } from '@/services/netcdfPipelineService';

interface ChatMessage {
  id: string;
  type: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  intent?: {
    type: string;
    confidence: number;
    parameters: string[];
    regions: string[];
  };
  queryResult?: {
    sql?: string;
    data?: any[];
    visualization?: string;
    explanation?: string;
  };
  suggestions?: string[];
}

interface IntentSuggestion {
  category: string;
  icon: React.ReactNode;
  suggestions: string[];
  description: string;
}

export const IntelligentChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [userIntent, setUserIntent] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize with welcome message
  useEffect(() => {
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      type: 'system',
      content: `Welcome to FloatChat's Intelligent Data Discovery! 🌊

I'm your AI oceanographic assistant. I can help you:
• Query ARGO float data using natural language
• Generate visualizations and maps
• Export data in various formats
• Analyze oceanographic patterns
• Process NetCDF files

Try asking me something like "Show me temperature data from the Arabian Sea" or choose from the suggestions below.`,
      timestamp: new Date(),
      suggestions: [
        "Show me recent temperature data from the Indian Ocean",
        "Compare salinity between Arabian Sea and Bay of Bengal",
        "Find ARGO floats with deep measurements",
        "What's the temperature trend in the last month?"
      ]
    };

    setMessages([welcomeMessage]);
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle message submission
  const handleSubmit = async (message?: string) => {
    const messageText = message || currentMessage.trim();
    if (!messageText) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      type: 'user',
      content: messageText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    setIsProcessing(true);
    setShowSuggestions(false);

    try {
      // Process the query
      const result = await naturalLanguageQueryService.processQuery(messageText);
      
      // Analyze intent for better responses
      const intent = await analyzeUserIntent(messageText);
      setUserIntent(intent.type);

      // Generate response
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        type: 'assistant',
        content: generateResponseContent(result, intent),
        timestamp: new Date(),
        intent,
        queryResult: result.success ? {
          sql: result.sql,
          data: result.data,
          visualization: result.visualizationHint,
          explanation: result.explanation
        } : undefined,
        suggestions: generateFollowUpSuggestions(intent, result)
      };

      setMessages(prev => [...prev, assistantMessage]);

    } catch (error) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        type: 'assistant',
        content: `I encountered an error processing your request: ${error}. Please try rephrasing your question or use one of the suggested queries.`,
        timestamp: new Date(),
        suggestions: getErrorRecoverySuggestions()
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion: string) => {
    handleSubmit(suggestion);
  };

  // Intent suggestions
  const intentSuggestions: IntentSuggestion[] = [
    {
      category: 'Data Exploration',
      icon: <Search className="h-4 w-4" />,
      description: 'Discover and explore oceanographic data',
      suggestions: [
        "Show me all ARGO floats in the Indian Ocean",
        "Find temperature measurements deeper than 1000m",
        "What data is available for the last 6 months?",
        "Show me BGC floats with oxygen data"
      ]
    },
    {
      category: 'Regional Analysis',
      icon: <Map className="h-4 w-4" />,
      description: 'Analyze data by geographic regions',
      suggestions: [
        "Compare temperature between Arabian Sea and Bay of Bengal",
        "Show salinity patterns in the Indian Ocean",
        "Find the warmest regions in the last month",
        "Map float locations colored by temperature"
      ]
    },
    {
      category: 'Temporal Analysis',
      icon: <TrendingUp className="h-4 w-4" />,
      description: 'Analyze trends and patterns over time',
      suggestions: [
        "Show temperature trends over the last year",
        "Compare seasonal patterns in different regions",
        "Find anomalous temperature readings",
        "Analyze monthly averages for 2023"
      ]
    },
    {
      category: 'Data Export',
      icon: <Download className="h-4 w-4" />,
      description: 'Export and download data in various formats',
      suggestions: [
        "Export temperature data as CSV",
        "Download NetCDF file for float 5906000",
        "Generate PDF report for Arabian Sea data",
        "Export all data from last month"
      ]
    }
  ];

  return (
    <div className="flex flex-col h-[800px] max-w-4xl mx-auto">
      {/* Header */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-blue-600" />
            Intelligent Data Discovery Chat
            {userIntent && (
              <Badge variant="outline" className="ml-2">
                Intent: {userIntent}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Ask questions about ARGO oceanographic data in natural language
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Messages Area */}
      <Card className="flex-1 flex flex-col">
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              {/* Message */}
              <div className={`flex items-start gap-3 ${
                message.type === 'user' ? 'flex-row-reverse' : ''
              }`}>
                <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  message.type === 'user' 
                    ? 'bg-blue-600 text-white' 
                    : message.type === 'system'
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-600 text-white'
                }`}>
                  {message.type === 'user' ? (
                    <User className="h-4 w-4" />
                  ) : message.type === 'system' ? (
                    <Sparkles className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                
                <div className={`flex-1 max-w-[80%] ${
                  message.type === 'user' ? 'text-right' : ''
                }`}>
                  <div className={`inline-block p-3 rounded-lg ${
                    message.type === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-800'
                  }`}>
                    <div className="whitespace-pre-wrap text-sm">
                      {message.content}
                    </div>
                    
                    {/* Intent Information */}
                    {message.intent && (
                      <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-2 text-xs opacity-75">
                          <Target className="h-3 w-3" />
                          <span>Detected: {message.intent.type}</span>
                          <Badge variant="secondary" className="text-xs">
                            {(message.intent.confidence * 100).toFixed(0)}% confidence
                          </Badge>
                        </div>
                        {message.intent.parameters.length > 0 && (
                          <div className="mt-1 text-xs opacity-75">
                            Parameters: {message.intent.parameters.join(', ')}
                          </div>
                        )}
                        {message.intent.regions.length > 0 && (
                          <div className="mt-1 text-xs opacity-75">
                            Regions: {message.intent.regions.join(', ')}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Query Result */}
                    {message.queryResult && (
                      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                        {message.queryResult.data && (
                          <div className="mb-2">
                            <div className="flex items-center gap-2 text-xs font-medium mb-1">
                              <Database className="h-3 w-3" />
                              Query Results ({message.queryResult.data.length} rows)
                            </div>
                            <div className="bg-gray-50 dark:bg-gray-900 p-2 rounded text-xs font-mono max-h-32 overflow-y-auto">
                              {message.queryResult.data.slice(0, 3).map((row, i) => (
                                <div key={i} className="mb-1">
                                  {JSON.stringify(row, null, 2)}
                                </div>
                              ))}
                              {message.queryResult.data.length > 3 && (
                                <div className="text-gray-500">
                                  ... and {message.queryResult.data.length - 3} more rows
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {message.queryResult.visualization && (
                          <div className="mb-2">
                            <Badge variant="outline" className="text-xs">
                              <BarChart3 className="h-3 w-3 mr-1" />
                              Suggested: {message.queryResult.visualization}
                            </Badge>
                          </div>
                        )}

                        {message.queryResult.sql && (
                          <details className="text-xs">
                            <summary className="cursor-pointer font-medium">
                              View Generated SQL
                            </summary>
                            <pre className="mt-1 bg-gray-50 dark:bg-gray-900 p-2 rounded overflow-x-auto">
                              {message.queryResult.sql}
                            </pre>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div className="text-xs text-gray-500 mt-1">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                </div>
              </div>

              {/* Suggestions */}
              {message.suggestions && message.suggestions.length > 0 && (
                <div className="ml-11 space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Lightbulb className="h-4 w-4" />
                    Suggested follow-ups:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {message.suggestions.map((suggestion, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="text-xs h-8"
                        onClick={() => handleSuggestionClick(suggestion)}
                      >
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Processing indicator */}
          {isProcessing && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-600 text-white flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-lg">
                <div className="flex items-center gap-2 text-sm">
                  <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                  Processing your query...
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </CardContent>

        {/* Input Area */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Input
              value={currentMessage}
              onChange={(e) => setCurrentMessage(e.target.value)}
              placeholder="Ask about ARGO data... (e.g., 'Show me temperature data from the Arabian Sea')"
              onKeyPress={(e) => e.key === 'Enter' && !isProcessing && handleSubmit()}
              disabled={isProcessing}
              className="flex-1"
            />
            <Button 
              onClick={() => handleSubmit()}
              disabled={!currentMessage.trim() || isProcessing}
              size="sm"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Intent Suggestions */}
      {showSuggestions && (
        <Card className="mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <HelpCircle className="h-5 w-5" />
              What would you like to explore?
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {intentSuggestions.map((category) => (
                <div key={category.category} className="space-y-2">
                  <div className="flex items-center gap-2 font-medium text-sm">
                    {category.icon}
                    {category.category}
                  </div>
                  <p className="text-xs text-gray-600 mb-2">
                    {category.description}
                  </p>
                  <div className="space-y-1">
                    {category.suggestions.map((suggestion, index) => (
                      <Button
                        key={index}
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-xs h-8 font-normal"
                        onClick={() => handleSuggestionClick(suggestion)}
                      >
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// Helper function to analyze user intent
async function analyzeUserIntent(message: string): Promise<{
  type: string;
  confidence: number;
  parameters: string[];
  regions: string[];
}> {
  const lowerMessage = message.toLowerCase();
  
  // Determine intent type
  let type = 'data_exploration';
  if (lowerMessage.includes('compare') || lowerMessage.includes('versus')) {
    type = 'comparison';
  } else if (lowerMessage.includes('trend') || lowerMessage.includes('over time')) {
    type = 'temporal_analysis';
  } else if (lowerMessage.includes('export') || lowerMessage.includes('download')) {
    type = 'data_export';
  } else if (lowerMessage.includes('map') || lowerMessage.includes('location')) {
    type = 'spatial_analysis';
  }

  // Extract parameters
  const parameters = [];
  if (lowerMessage.includes('temperature')) parameters.push('temperature');
  if (lowerMessage.includes('salinity')) parameters.push('salinity');
  if (lowerMessage.includes('depth')) parameters.push('depth');
  if (lowerMessage.includes('pressure')) parameters.push('pressure');

  // Extract regions
  const regions = [];
  if (lowerMessage.includes('arabian sea')) regions.push('Arabian Sea');
  if (lowerMessage.includes('bay of bengal')) regions.push('Bay of Bengal');
  if (lowerMessage.includes('indian ocean')) regions.push('Indian Ocean');

  // Calculate confidence
  const confidence = 0.7 + (parameters.length * 0.1) + (regions.length * 0.1);

  return {
    type,
    confidence: Math.min(confidence, 1.0),
    parameters,
    regions
  };
}

// Helper function to generate response content
function generateResponseContent(result: any, intent: any): string {
  if (!result.success) {
    return `I couldn't process your query: ${result.error}. Let me suggest some alternatives that might help.`;
  }

  let response = `Great! I found ${result.data?.length || 0} records matching your query.`;
  
  if (intent.type === 'comparison') {
    response += ` I've prepared a comparison analysis of ${intent.parameters.join(' and ')} data`;
    if (intent.regions.length > 0) {
      response += ` across ${intent.regions.join(' and ')}`;
    }
    response += '.';
  } else if (intent.type === 'temporal_analysis') {
    response += ` The temporal analysis shows patterns in ${intent.parameters.join(' and ')} over the specified time period.`;
  } else if (intent.type === 'spatial_analysis') {
    response += ` I've prepared a spatial visualization showing the geographic distribution of your data.`;
  } else if (intent.type === 'data_export') {
    response += ` The data is ready for export in your preferred format.`;
  }

  if (result.explanation) {
    response += `\n\n${result.explanation}`;
  }

  return response;
}

// Helper function to generate follow-up suggestions
function generateFollowUpSuggestions(intent: any, result: any): string[] {
  const suggestions = [];

  if (intent.type === 'data_exploration') {
    suggestions.push('Show this data on a map');
    suggestions.push('Generate a trend analysis');
    suggestions.push('Export this data as CSV');
  } else if (intent.type === 'comparison') {
    suggestions.push('Show statistical significance');
    suggestions.push('Create a visualization');
    suggestions.push('Add more regions to compare');
  } else if (intent.type === 'temporal_analysis') {
    suggestions.push('Show seasonal patterns');
    suggestions.push('Identify anomalies');
    suggestions.push('Compare with other regions');
  }

  // Add parameter-specific suggestions
  if (intent.parameters.includes('temperature')) {
    suggestions.push('Analyze temperature-depth profiles');
  }
  if (intent.parameters.includes('salinity')) {
    suggestions.push('Show salinity gradients');
  }

  return suggestions.slice(0, 4); // Limit to 4 suggestions
}

// Helper function for error recovery suggestions
function getErrorRecoverySuggestions(): string[] {
  return [
    "Show me all available ARGO floats",
    "What data is available in the Indian Ocean?",
    "Find temperature measurements from last month",
    "Help me explore the data"
  ];
}
