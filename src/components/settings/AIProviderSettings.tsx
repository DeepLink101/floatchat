import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/use-toast'
import { Settings, Plus, TestTube, Trash2 } from 'lucide-react'
import { AIProviderConfig, PROVIDER_TEMPLATES } from '@/types/aiProvider'
import { AIProviderManager } from '@/services/aiProviderManager'

export const AIProviderSettings: React.FC = () => {
  const [providers, setProviders] = useState<AIProviderConfig[]>([])
  const [selectedProvider, setSelectedProvider] = useState<string>('')
  const { toast } = useToast()
  const providerManager = new AIProviderManager()

  useEffect(() => {
    const configs = providerManager.getAllConfigs()
    setProviders(configs)
    if (configs.length > 0) setSelectedProvider(configs[0].id)
  }, [])

  const handleProviderChange = (providerId: string, field: string, value: any) => {
    const updated = providers.map(p => p.id === providerId ? { ...p, [field]: value } : p)
    setProviders(updated)
    providerManager.updateProvider(providerId, { [field]: value })
    window.dispatchEvent(new CustomEvent('fc-ai-config-updated'))
  }

  const addProvider = (templateId: string) => {
    const template = PROVIDER_TEMPLATES[templateId]
    if (!template) return

    const newProvider: AIProviderConfig = {
      ...template,
      id: `${templateId}_${Date.now()}`,
      enabled: false,
      priority: providers.length + 1,
      apiKey: '',
      maxTokens: 4096,
      temperature: 0.7,
      topP: 1.0,
      frequencyPenalty: 0,
      presencePenalty: 0,
      stopSequences: [],
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      rateLimitRpm: 60,
      rateLimitTpm: 90000,
      customHeaders: template.customHeaders || {},
      providerSettings: {},
      authMethod: template.authMethod || 'bearer',
      supportsStreaming: false,
      supportsFunctionCalling: false,
      supportsImages: false,
      maxImageSize: 20971520,
      supportedImageFormats: ['jpeg', 'png'],
      inputTokenCost: 0,
      outputTokenCost: 0,
      dailyLimit: 1000,
      monthlyLimit: 30000,
      trackUsage: true,
      logRequests: false,
      fallbackOnError: true,
      fallbackOnRateLimit: true,
      availableModels: []
    } as AIProviderConfig

    providerManager.addProvider(newProvider)
    setProviders([...providers, newProvider])
    setSelectedProvider(newProvider.id)
    toast({ title: 'Provider Added', description: `${template.displayName} added successfully` })
  }

  const removeProvider = (providerId: string) => {
    providerManager.removeProvider(providerId)
    const filtered = providers.filter(p => p.id !== providerId)
    setProviders(filtered)
    if (selectedProvider === providerId && filtered.length > 0) {
      setSelectedProvider(filtered[0].id)
    }
    toast({ title: 'Provider Removed', description: 'Provider removed successfully' })
  }

  const testProvider = async (providerId: string) => {
    try {
      const result = await providerManager.testProvider(providerId)
      toast({
        title: result ? 'Connection Successful' : 'Connection Failed',
        description: result ? 'Provider is working' : 'Check your configuration',
        variant: result ? 'default' : 'destructive'
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      toast({ title: 'Test Failed', description: errorMessage, variant: 'destructive' })
    }
  }

  const selectedConfig = providers.find(p => p.id === selectedProvider)

  // Detect branded vendor intros (e.g., Kimi) from current enabled providers
  const brandedProviders = providers.filter(p =>
    p.enabled && (
      (p.displayName && p.displayName.toLowerCase().includes('kimi')) ||
      (p.baseUrl && p.baseUrl.toLowerCase().includes('kimi')) ||
      (p.baseUrl && p.baseUrl.toLowerCase().includes('moonshot'))
    )
  )

  const disableBrandedProviders = () => {
    const updated = providers.map(p => {
      const isBranded = (p.displayName && p.displayName.toLowerCase().includes('kimi')) ||
                        (p.baseUrl && p.baseUrl.toLowerCase().includes('kimi')) ||
                        (p.baseUrl && p.baseUrl.toLowerCase().includes('moonshot'))
      if (isBranded && p.enabled) {
        providerManager.updateProvider(p.id, { enabled: false })
        return { ...p, enabled: false }
      }
      return p
    })
    setProviders(updated)
    window.dispatchEvent(new CustomEvent('fc-ai-config-updated'))
    toast({
      title: 'Branded providers disabled',
      description: 'Disabled providers that prepend branded intros. You can adjust priorities to prefer your desired provider.',
    })
  }

  return (
    <div className="space-y-6">
      {brandedProviders.length > 0 && (
        <div className="p-3 rounded border bg-yellow-50 text-yellow-900">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-medium">Provider intro detected</div>
              <div className="text-sm">One or more enabled providers add a branded intro (e.g., "I’m Kimi..."). Disable them or lower their priority to keep FloatChat’s persona.</div>
            </div>
            <Button size="sm" variant="outline" onClick={disableBrandedProviders}>Disable branded providers</Button>
          </div>
        </div>
      )}
      <div>
        <h3 className="text-lg font-semibold">AI Provider Configuration</h3>
        <p className="text-sm text-muted-foreground">Configure multiple AI providers</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Providers</CardTitle>
            <Select onValueChange={addProvider}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Add Provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="openai">OpenAI</SelectItem>
                <SelectItem value="openrouter">OpenRouter</SelectItem>
                <SelectItem value="gemini">Google Gemini</SelectItem>
                <SelectItem value="anthropic">Anthropic</SelectItem>
                <SelectItem value="huggingface">Hugging Face</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {providers.map((provider) => (
            <div key={provider.id} className="flex items-center justify-between p-3 border rounded mb-2">
              <div className="flex items-center space-x-3">
                <Switch
                  checked={provider.enabled}
                  onCheckedChange={(checked) => handleProviderChange(provider.id, 'enabled', checked)}
                />
                <div>
                  <h4 className="font-medium">{provider.displayName}</h4>
                  <p className="text-sm text-muted-foreground">Priority: {provider.priority}</p>
                </div>
              </div>
              <div className="flex space-x-2">
                <Button size="sm" variant="outline" onClick={() => testProvider(provider.id)}>
                  <TestTube className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => removeProvider(provider.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {selectedConfig && (
        <Card>
          <CardHeader>
            <CardTitle>{selectedConfig.displayName} Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>API Key</Label>
                <Input
                  type="password"
                  value={selectedConfig.apiKey}
                  onChange={(e) => handleProviderChange(selectedProvider, 'apiKey', e.target.value)}
                />
              </div>
              <div>
                <Label>Base URL</Label>
                <Input
                  value={selectedConfig.baseUrl}
                  onChange={(e) => handleProviderChange(selectedProvider, 'baseUrl', e.target.value)}
                />
              </div>
              <div>
                <Label>Model</Label>
                <Input
                  value={selectedConfig.defaultModel}
                  onChange={(e) => handleProviderChange(selectedProvider, 'defaultModel', e.target.value)}
                />
              </div>
              <div>
                <Label>Max Tokens</Label>
                <Input
                  type="number"
                  value={selectedConfig.maxTokens}
                  onChange={(e) => handleProviderChange(selectedProvider, 'maxTokens', parseInt(e.target.value))}
                />
              </div>
              <div>
                <Label>Temperature</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={selectedConfig.temperature}
                  onChange={(e) => handleProviderChange(selectedProvider, 'temperature', parseFloat(e.target.value))}
                />
              </div>
              <div>
                <Label>Priority</Label>
                <Input
                  type="number"
                  min="1"
                  value={selectedConfig.priority}
                  onChange={(e) => handleProviderChange(selectedProvider, 'priority', parseInt(e.target.value))}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
