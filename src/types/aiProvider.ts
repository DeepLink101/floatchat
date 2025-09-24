/**
 * Universal AI Provider Configuration Types
 * Supports any AI API provider with full customization
 */

export interface AIProviderConfig {
  id: string
  name: string
  displayName: string
  description: string
  enabled: boolean
  priority: number // Higher priority = preferred provider
  
  // API Configuration
  apiKey: string
  baseUrl: string
  apiVersion?: string
  organization?: string
  
  // Model Configuration
  defaultModel: string
  availableModels: AIModel[]
  
  // Request Configuration
  maxTokens: number
  temperature: number
  topP: number
  topK?: number
  frequencyPenalty: number
  presencePenalty: number
  stopSequences: string[]
  
  // Advanced Configuration
  timeout: number
  retryAttempts: number
  retryDelay: number
  rateLimitRpm: number // Requests per minute
  rateLimitTpm: number // Tokens per minute
  
  // Custom Headers
  customHeaders: Record<string, string>
  
  // Provider-specific settings
  providerSettings: Record<string, any>
  
  // Authentication method
  authMethod: 'bearer' | 'api-key' | 'custom'
  authHeaderName?: string
  
  // Request/Response transformation
  requestTransform?: string // JavaScript code for request transformation
  responseTransform?: string // JavaScript code for response transformation
  
  // Streaming support
  supportsStreaming: boolean
  streamingEndpoint?: string
  
  // Function calling support
  supportsFunctionCalling: boolean
  functionsEndpoint?: string
  
  // Image support
  supportsImages: boolean
  imageEndpoint?: string
  maxImageSize: number
  supportedImageFormats: string[]
  
  // Cost tracking
  inputTokenCost: number // Cost per 1K input tokens
  outputTokenCost: number // Cost per 1K output tokens
  
  // Usage limits
  dailyLimit: number
  monthlyLimit: number
  
  // Monitoring
  trackUsage: boolean
  logRequests: boolean
  
  // Fallback configuration
  fallbackProvider?: string
  fallbackOnError: boolean
  fallbackOnRateLimit: boolean
}

export interface AIModel {
  id: string
  name: string
  displayName: string
  description: string
  contextLength: number
  maxOutputTokens: number
  supportsStreaming: boolean
  supportsFunctionCalling: boolean
  supportsImages: boolean
  inputTokenCost: number
  outputTokenCost: number
  deprecated: boolean
  tags: string[] // e.g., ['chat', 'completion', 'code', 'reasoning']
}

export interface AIProviderResponse {
  success: boolean
  content: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
    cost: number
  }
  model: string
  finishReason: 'stop' | 'length' | 'function_call' | 'content_filter' | 'error'
  metadata?: Record<string, any>
  error?: string
  provider: string
  requestId?: string
  responseTime: number
}

export interface AIProviderRequest {
  messages: ChatMessage[]
  model?: string
  maxTokens?: number
  temperature?: number
  topP?: number
  topK?: number
  frequencyPenalty?: number
  presencePenalty?: number
  stopSequences?: string[]
  stream?: boolean
  functions?: any[]
  images?: string[]
  systemPrompt?: string
  userId?: string
  conversationId?: string
  metadata?: Record<string, any>
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'function'
  content: string
  name?: string
  functionCall?: {
    name: string
    arguments: string
  }
  images?: string[]
  timestamp?: string
}

export interface AIProviderStats {
  providerId: string
  totalRequests: number
  successfulRequests: number
  failedRequests: number
  totalTokensUsed: number
  totalCost: number
  averageResponseTime: number
  lastUsed: string
  dailyUsage: {
    date: string
    requests: number
    tokens: number
    cost: number
  }[]
  monthlyUsage: {
    month: string
    requests: number
    tokens: number
    cost: number
  }[]
  errorCounts: Record<string, number>
  rateLimitHits: number
}

export interface AIProviderInterface {
  config: AIProviderConfig
  
  // Core methods
  sendMessage(request: AIProviderRequest): Promise<AIProviderResponse>
  streamMessage(request: AIProviderRequest): AsyncGenerator<string, AIProviderResponse, unknown>
  
  // Model management
  getAvailableModels(): Promise<AIModel[]>
  validateModel(modelId: string): boolean
  
  // Configuration
  updateConfig(config: Partial<AIProviderConfig>): void
  validateConfig(): Promise<boolean>
  testConnection(): Promise<boolean>
  
  // Usage tracking
  getUsageStats(): AIProviderStats
  resetUsageStats(): void
  
  // Health monitoring
  getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy'
    latency: number
    errorRate: number
    lastError?: string
  }>
}

// Predefined provider templates
export const PROVIDER_TEMPLATES: Record<string, Partial<AIProviderConfig>> = {
  openai: {
    id: 'openai',
    name: 'openai',
    displayName: 'OpenAI',
    description: 'OpenAI GPT models including GPT-4, GPT-3.5-turbo',
    baseUrl: 'https://api.openai.com/v1',
    authMethod: 'bearer',
    supportsStreaming: true,
    supportsFunctionCalling: true,
    supportsImages: true,
    defaultModel: 'gpt-4',
    availableModels: [
      {
        id: 'gpt-4',
        name: 'gpt-4',
        displayName: 'GPT-4',
        description: 'Most capable GPT-4 model',
        contextLength: 8192,
        maxOutputTokens: 4096,
        supportsStreaming: true,
        supportsFunctionCalling: true,
        supportsImages: true,
        inputTokenCost: 0.03,
        outputTokenCost: 0.06,
        deprecated: false,
        tags: ['chat', 'reasoning', 'code']
      },
      {
        id: 'gpt-3.5-turbo',
        name: 'gpt-3.5-turbo',
        displayName: 'GPT-3.5 Turbo',
        description: 'Fast and efficient GPT-3.5 model',
        contextLength: 4096,
        maxOutputTokens: 4096,
        supportsStreaming: true,
        supportsFunctionCalling: true,
        supportsImages: false,
        inputTokenCost: 0.001,
        outputTokenCost: 0.002,
        deprecated: false,
        tags: ['chat', 'fast']
      }
    ]
  },
  
  openrouter: {
    id: 'openrouter',
    name: 'openrouter',
    displayName: 'OpenRouter',
    description: 'Access to multiple AI models through OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    authMethod: 'bearer',
    supportsStreaming: true,
    supportsFunctionCalling: true,
    supportsImages: true,
    defaultModel: 'openai/gpt-4',
    customHeaders: {
      'HTTP-Referer': 'https://floatchat.ai',
      'X-Title': 'FloatChat'
    }
  },
  
  gemini: {
    id: 'gemini',
    name: 'gemini',
    displayName: 'Google Gemini',
    description: 'Google Gemini Pro and Ultra models',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    authMethod: 'api-key',
    authHeaderName: 'x-goog-api-key',
    supportsStreaming: true,
    supportsFunctionCalling: true,
    supportsImages: true,
    defaultModel: 'gemini-pro',
    availableModels: [
      {
        id: 'gemini-pro',
        name: 'gemini-pro',
        displayName: 'Gemini Pro',
        description: 'Google Gemini Pro model',
        contextLength: 32768,
        maxOutputTokens: 8192,
        supportsStreaming: true,
        supportsFunctionCalling: true,
        supportsImages: false,
        inputTokenCost: 0.00025,
        outputTokenCost: 0.0005,
        deprecated: false,
        tags: ['chat', 'reasoning']
      },
      {
        id: 'gemini-pro-vision',
        name: 'gemini-pro-vision',
        displayName: 'Gemini Pro Vision',
        description: 'Gemini Pro with vision capabilities',
        contextLength: 16384,
        maxOutputTokens: 8192,
        supportsStreaming: true,
        supportsFunctionCalling: true,
        supportsImages: true,
        inputTokenCost: 0.00025,
        outputTokenCost: 0.0005,
        deprecated: false,
        tags: ['chat', 'vision', 'multimodal']
      }
    ]
  },
  
  anthropic: {
    id: 'anthropic',
    name: 'anthropic',
    displayName: 'Anthropic Claude',
    description: 'Anthropic Claude models',
    baseUrl: 'https://api.anthropic.com/v1',
    authMethod: 'api-key',
    authHeaderName: 'x-api-key',
    customHeaders: {
      'anthropic-version': '2023-06-01'
    },
    supportsStreaming: true,
    supportsFunctionCalling: false,
    supportsImages: true,
    defaultModel: 'claude-3-sonnet-20240229'
  },
  
  huggingface: {
    id: 'huggingface',
    name: 'huggingface',
    displayName: 'Hugging Face',
    description: 'Hugging Face Inference API with thousands of models',
    baseUrl: 'https://api-inference.huggingface.co',
    authMethod: 'bearer',
    supportsStreaming: false,
    supportsFunctionCalling: false,
    supportsImages: true,
    defaultModel: 'microsoft/DialoGPT-large',
    availableModels: [
      {
        id: 'microsoft/DialoGPT-large',
        name: 'DialoGPT Large',
        displayName: 'DialoGPT Large',
        description: 'Conversational AI model by Microsoft',
        contextLength: 1024,
        maxOutputTokens: 1024,
        supportsStreaming: false,
        supportsFunctionCalling: false,
        supportsImages: false,
        inputTokenCost: 0,
        outputTokenCost: 0,
        deprecated: false,
        tags: ['chat', 'conversation']
      },
      {
        id: 'meta-llama/Llama-2-7b-chat-hf',
        name: 'Llama 2 7B Chat',
        displayName: 'Llama 2 7B Chat',
        description: 'Meta Llama 2 7B Chat model',
        contextLength: 4096,
        maxOutputTokens: 2048,
        supportsStreaming: false,
        supportsFunctionCalling: false,
        supportsImages: false,
        inputTokenCost: 0,
        outputTokenCost: 0,
        deprecated: false,
        tags: ['chat', 'llama']
      }
    ]
  },

  custom: {
    id: 'custom',
    name: 'custom',
    displayName: 'Custom Provider',
    description: 'Custom AI provider with configurable endpoints',
    baseUrl: '',
    authMethod: 'bearer',
    supportsStreaming: false,
    supportsFunctionCalling: false,
    supportsImages: false,
    defaultModel: 'default'
  }
}
