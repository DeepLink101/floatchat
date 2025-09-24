/**
 * AI Provider Manager - Configurable AI chat system
 */

import { AIProviderConfig, AIProviderInterface, AIProviderRequest, AIProviderResponse } from '@/types/aiProvider'

export class AIProviderManager {
  private providers: Map<string, AIProviderInterface> = new Map()
  private configs: Map<string, AIProviderConfig> = new Map()

  constructor() {
    this.loadConfigurations()
    this.initializeProviders()
  }

  private loadConfigurations(): void {
    const saved = localStorage.getItem('aiProviderConfigs')
    if (saved) {
      const configs = JSON.parse(saved)
      Object.values(configs).forEach((config: any) => {
        this.configs.set(config.id, config)
      })
    }
  }

  async sendMessage(request: AIProviderRequest): Promise<AIProviderResponse> {
    const providerId = this.selectProvider()
    const provider = this.providers.get(providerId)
    
    if (!provider) {
      throw new Error(`No AI provider available`)
    }
    
    return await provider.sendMessage(request)
  }

  private selectProvider(): string {
    const enabled = Array.from(this.configs.values())
      .filter(c => c.enabled && c.apiKey)
      .sort((a, b) => b.priority - a.priority)
    
    return enabled[0]?.id || 'openai'
  }

  private async initializeProviders(): Promise<void> {
    for (const [id, config] of this.configs.entries()) {
      if (config.enabled && config.apiKey) {
        const provider = this.createProvider(config)
        this.providers.set(id, provider)
      }
    }
  }

  private createProvider(config: AIProviderConfig): AIProviderInterface {
    switch (config.name) {
      case 'openai': return new OpenAIProvider(config)
      case 'gemini': return new GeminiProvider(config)
      default: return new CustomProvider(config)
    }
  }

  addProvider(config: AIProviderConfig): void {
    this.configs.set(config.id, config)
    this.saveConfigurations()
    
    if (config.enabled && config.apiKey) {
      const provider = this.createProvider(config)
      this.providers.set(config.id, provider)
    }
  }

  updateProvider(id: string, updates: Partial<AIProviderConfig>): void {
    const config = this.configs.get(id)
    if (config) {
      const updated = { ...config, ...updates }
      this.configs.set(id, updated)
      this.saveConfigurations()
      
      if (updated.enabled && updated.apiKey) {
        const provider = this.createProvider(updated)
        this.providers.set(id, provider)
      }
    }
  }

  getAllConfigs(): AIProviderConfig[] {
    return Array.from(this.configs.values())
  }

  removeProvider(id: string): void {
    this.configs.delete(id)
    this.providers.delete(id)
    this.saveConfigurations()
  }

  async testProvider(id: string): Promise<boolean> {
    const provider = this.providers.get(id)
    if (!provider) return false
    
    try {
      return await provider.testConnection()
    } catch (error) {
      console.error(`Provider ${id} test failed:`, error)
      return false
    }
  }

  private saveConfigurations(): void {
    const configsObj = Object.fromEntries(this.configs.entries())
    localStorage.setItem('aiProviderConfigs', JSON.stringify(configsObj))
  }
}

// Base provider implementations
export class OpenAIProvider implements AIProviderInterface {
  constructor(public config: AIProviderConfig) {}

  async sendMessage(request: AIProviderRequest): Promise<AIProviderResponse> {
    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
        ...this.config.customHeaders
      },
      body: JSON.stringify({
        model: request.model || this.config.defaultModel,
        messages: request.messages,
        max_tokens: request.maxTokens || this.config.maxTokens,
        temperature: request.temperature || this.config.temperature
      })
    })

    const data = await response.json()
    
    return {
      success: response.ok,
      content: data.choices?.[0]?.message?.content || '',
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
        cost: 0
      } : undefined,
      model: data.model,
      finishReason: data.choices?.[0]?.finish_reason || 'stop',
      provider: this.config.id,
      responseTime: 0
    }
  }

  async *streamMessage(): AsyncGenerator<string, AIProviderResponse, unknown> {
    throw new Error('Streaming not implemented')
  }

  async getAvailableModels() { return [] }
  validateModel() { return true }
  updateConfig() {}
  async validateConfig() { return true }
  async testConnection() { return true }
  getUsageStats() { return {} as any }
  resetUsageStats() {}
  async getHealthStatus() { return { status: 'healthy' as const, latency: 0, errorRate: 0 } }
}

export class GeminiProvider implements AIProviderInterface {
  constructor(public config: AIProviderConfig) {}

  async sendMessage(request: AIProviderRequest): Promise<AIProviderResponse> {
    // Build a single prompt including system and conversation messages
    const systemPrefix = request.messages
      .filter(m => m.role === 'system')
      .map(m => m.content)
      .join('\n');
    const conversation = request.messages
      .filter(m => m.role !== 'system')
      .map(m => `${m.role.toUpperCase()}: ${m.content}`)
      .join('\n');
    const fullPrompt = `${systemPrefix ? systemPrefix + '\n\n' : ''}${conversation}`.trim();

    const response = await fetch(`${this.config.baseUrl}/models/${request.model || this.config.defaultModel}:generateContent?key=${this.config.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.config.customHeaders
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: fullPrompt }]
        }],
        generationConfig: {
          maxOutputTokens: request.maxTokens || this.config.maxTokens,
          temperature: request.temperature || this.config.temperature
        }
      })
    })

    const data = await response.json()
    
    return {
      success: response.ok,
      content: data.candidates?.[0]?.content?.parts?.[0]?.text || '',
      model: request.model || this.config.defaultModel,
      finishReason: 'stop',
      provider: this.config.id,
      responseTime: 0
    }
  }

  async *streamMessage(): AsyncGenerator<string, AIProviderResponse, unknown> {
    throw new Error('Streaming not implemented')
  }

  async getAvailableModels() { return [] }
  validateModel() { return true }
  updateConfig() {}
  async validateConfig() { return true }
  async testConnection() { return true }
  getUsageStats() { return {} as any }
  resetUsageStats() {}
  async getHealthStatus() { return { status: 'healthy' as const, latency: 0, errorRate: 0 } }
}

export class CustomProvider implements AIProviderInterface {
  constructor(public config: AIProviderConfig) {}

  async sendMessage(request: AIProviderRequest): Promise<AIProviderResponse> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.config.customHeaders
    }

    if (this.config.authMethod === 'bearer') {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`
    } else if (this.config.authHeaderName) {
      headers[this.config.authHeaderName] = this.config.apiKey
    }

    const response = await fetch(this.config.baseUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: request.model || this.config.defaultModel,
        messages: request.messages,
        max_tokens: request.maxTokens || this.config.maxTokens,
        temperature: request.temperature || this.config.temperature,
        ...this.config.providerSettings
      })
    })

    const data = await response.json()
    
    return {
      success: response.ok,
      content: data.content || data.message || data.text || '',
      model: request.model || this.config.defaultModel,
      finishReason: 'stop',
      provider: this.config.id,
      responseTime: 0
    }
  }

  async *streamMessage(): AsyncGenerator<string, AIProviderResponse, unknown> {
    throw new Error('Streaming not implemented')
  }

  async getAvailableModels() { return [] }
  validateModel() { return true }
  updateConfig() {}
  async validateConfig() { return true }
  async testConnection() { return true }
  getUsageStats() { return {} as any }
  resetUsageStats() {}
  async getHealthStatus() { return { status: 'healthy' as const, latency: 0, errorRate: 0 } }
}
