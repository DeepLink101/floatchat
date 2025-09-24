import React, { useState, useEffect } from 'react'
import { useAppStore } from '@/store/useAppStore'
import { useTheme } from '@/components/theme-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@radix-ui/react-label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import * as RadixSwitch from '@radix-ui/react-switch'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { 
  Settings as SettingsIcon, 
  User, 
  Database, 
  Palette, 
  Bell, 
  Key,
  Info,
  Save,
  RotateCcw
} from 'lucide-react'

const Settings: React.FC = () => {
  const { preferences, updatePreferences, resetPreferences } = useAppStore()
  const { theme, setTheme } = useTheme()
  const { toast } = useToast()

  // Form state
  const [formData, setFormData] = useState({
    // Data preferences
    temperatureUnit: preferences.temperatureUnit,
    depthUnit: preferences.depthUnit,
    autoRefresh: preferences.autoRefresh,
    refreshInterval: preferences.refreshInterval,
    maxDataPoints: preferences.maxDataPoints,
    defaultMapZoom: preferences.defaultMapZoom,
    
    // Notification preferences
    notifications: {
      newData: preferences.notifications.newData,
      systemUpdates: preferences.notifications.systemUpdates,
      aiInsights: preferences.notifications.aiInsights,
    },
    
    // Profile settings
    firstName: '',
    lastName: '',
    email: '',
    organization: '',
    
    // API settings
    openaiApiKey: '',
    aiProvider: 'openrouter',
    aiBaseUrl: '',
    aiModel: 'anthropic/claude-3-haiku:beta',
    argoDataServer: 'https://data-argo.ifremer.fr',
    netcdfDataPath: '/data/netcdf',
  })

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // Load user profile data from localStorage or API
  useEffect(() => {
    const savedProfile = localStorage.getItem('floatchat-user-profile')
    if (savedProfile) {
      const profile = JSON.parse(savedProfile)
      setFormData(prev => ({
        ...prev,
        firstName: profile.firstName || '',
        lastName: profile.lastName || '',
        email: profile.email || '',
        organization: profile.organization || '',
      }))
    }
    // Load AI config if present
    try {
      const storedKey = localStorage.getItem('fc_openai_api_key')
        || localStorage.getItem('OPENROUTER_API_KEY')
        || localStorage.getItem('openai_api_key')
        || localStorage.getItem('floatchat-openai-key')
        || ''
      const provider = localStorage.getItem('fc_ai_provider') || 'openrouter'
      const baseUrl = localStorage.getItem('fc_ai_base_url') || ''
      const model = localStorage.getItem('fc_ai_model') || 'anthropic/claude-3-haiku:beta'
      setFormData(prev => ({
        ...prev,
        openaiApiKey: storedKey,
        aiProvider: provider,
        aiBaseUrl: baseUrl,
        aiModel: model,
      }))
    } catch {}
  }, [])

  // Track changes
  useEffect(() => {
    const hasChanges = 
      formData.temperatureUnit !== preferences.temperatureUnit ||
      formData.depthUnit !== preferences.depthUnit ||
      formData.autoRefresh !== preferences.autoRefresh ||
      formData.refreshInterval !== preferences.refreshInterval ||
      formData.maxDataPoints !== preferences.maxDataPoints ||
      formData.defaultMapZoom !== preferences.defaultMapZoom ||
      JSON.stringify(formData.notifications) !== JSON.stringify(preferences.notifications) ||
      // Also track AI configuration changes
      formData.openaiApiKey !== (localStorage.getItem('fc_openai_api_key') || localStorage.getItem('floatchat-openai-key') || '') ||
      formData.aiProvider !== (localStorage.getItem('fc_ai_provider') || 'openrouter') ||
      formData.aiBaseUrl !== (localStorage.getItem('fc_ai_base_url') || '') ||
      formData.aiModel !== (localStorage.getItem('fc_ai_model') || 'anthropic/claude-3-haiku:beta')

    setHasUnsavedChanges(hasChanges)
  }, [formData, preferences])

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handleNotificationChange = (field: string, value: boolean) => {
    setFormData(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [field]: value
      }
    }))
  }

  const handleSave = () => {
    // Update app preferences
    updatePreferences({
      temperatureUnit: formData.temperatureUnit,
      depthUnit: formData.depthUnit,
      autoRefresh: formData.autoRefresh,
      refreshInterval: formData.refreshInterval,
      maxDataPoints: formData.maxDataPoints,
      defaultMapZoom: formData.defaultMapZoom,
      notifications: formData.notifications,
    })

    // Save profile data
    const profileData = {
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email,
      organization: formData.organization,
    }
    localStorage.setItem('floatchat-user-profile', JSON.stringify(profileData))

    // Save API settings (encrypted in real app)
    if (formData.openaiApiKey) {
      localStorage.setItem('floatchat-openai-key', formData.openaiApiKey)
      localStorage.setItem('fc_openai_api_key', formData.openaiApiKey)
    }
    // Save AI provider configuration
    localStorage.setItem('fc_ai_provider', formData.aiProvider)
    if (formData.aiBaseUrl) localStorage.setItem('fc_ai_base_url', formData.aiBaseUrl)
    if (formData.aiModel) localStorage.setItem('fc_ai_model', formData.aiModel)

    // Broadcast changes so services can pick them up live
    try {
      window.dispatchEvent(new Event('fc-api-key-updated'))
      window.dispatchEvent(new Event('fc-ai-config-updated'))
    } catch {}

    setHasUnsavedChanges(false)
    
    toast({
      title: 'Settings Saved',
      description: 'Your preferences have been updated successfully.',
    })
  }

  const handleReset = () => {
    resetPreferences()
    setFormData(prev => ({
      ...prev,
      temperatureUnit: 'celsius',
      depthUnit: 'meters',
      autoRefresh: true,
      refreshInterval: 300,
      maxDataPoints: 1000,
      defaultMapZoom: 3,
      notifications: {
        newData: true,
        systemUpdates: true,
        aiInsights: true,
      }
    }))
    
    toast({
      title: 'Settings Reset',
      description: 'All settings have been restored to defaults.',
    })
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <SettingsIcon className="h-8 w-8 text-ocean-600" />
          <div>
            <h1 className="text-3xl font-bold text-foreground">Settings</h1>
            <p className="text-muted-foreground">Manage your FloatChat preferences and configuration</p>
          </div>
        </div>
        
        <div className="flex space-x-2">
          <Button 
            variant="outline" 
            onClick={handleReset}
            disabled={!hasUnsavedChanges}
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button 
            onClick={handleSave}
            disabled={!hasUnsavedChanges}
          >
            <Save className="h-4 w-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </div>

      {hasUnsavedChanges && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
          <p className="text-yellow-800 dark:text-yellow-200 text-sm">
            You have unsaved changes. Don't forget to save your settings.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Data Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Database className="h-5 w-5" />
              <span>Data Preferences</span>
            </CardTitle>
            <CardDescription>
              Configure how oceanographic data is displayed and refreshed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="temperature-unit">Temperature Unit</Label>
                <Select 
                  value={formData.temperatureUnit} 
                  onValueChange={(value) => handleInputChange('temperatureUnit', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="celsius">Celsius (°C)</SelectItem>
                    <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
                    <SelectItem value="kelvin">Kelvin (K)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="depth-unit">Depth Unit</Label>
                <Select 
                  value={formData.depthUnit} 
                  onValueChange={(value) => handleInputChange('depthUnit', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="meters">Meters (m)</SelectItem>
                    <SelectItem value="feet">Feet (ft)</SelectItem>
                    <SelectItem value="fathoms">Fathoms</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="map-zoom">Default Map Zoom Level</Label>
              <Input
                id="map-zoom"
                type="number"
                min="1"
                max="18"
                value={formData.defaultMapZoom}
                onChange={(e) => handleInputChange('defaultMapZoom', parseInt(e.target.value))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="refresh-interval">Data Refresh Rate</Label>
              <Select 
                value={formData.refreshInterval.toString()} 
                onValueChange={(value) => handleInputChange('refreshInterval', parseInt(value))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="300">5 minutes</SelectItem>
                  <SelectItem value="900">15 minutes</SelectItem>
                  <SelectItem value="1800">30 minutes</SelectItem>
                  <SelectItem value="3600">1 hour</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto Refresh</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically refresh data in the background
                </p>
              </div>
              <RadixSwitch.Root
                checked={formData.autoRefresh}
                onCheckedChange={(checked: boolean) => handleInputChange('autoRefresh', checked)}
                className="inline-flex h-6 w-10 items-center rounded-full bg-secondary data-[state=checked]:bg-primary transition-colors"
              >
                <RadixSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
              </RadixSwitch.Root>
            </div>
          </CardContent>
        </Card>

        {/* Appearance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Palette className="h-5 w-5" />
              <span>Appearance</span>
            </CardTitle>
            <CardDescription>
              Customize the look and feel of the application
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Theme</Label>
              <div className="flex space-x-2">
                <Button
                  variant={theme === 'light' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('light')}
                >
                  Light
                </Button>
                <Button
                  variant={theme === 'dark' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('dark')}
                >
                  Dark
                </Button>
                <Button
                  variant={theme === 'system' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('system')}
                >
                  System
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Bell className="h-5 w-5" />
              <span>Notifications</span>
            </CardTitle>
            <CardDescription>
              Control what notifications you receive
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>New Data Alerts</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when new ARGO data is available
                </p>
              </div>
              <RadixSwitch.Root
                checked={formData.notifications.newData}
                onCheckedChange={(checked: boolean) => handleNotificationChange('newData', checked)}
                className="inline-flex h-6 w-10 items-center rounded-full bg-secondary data-[state=checked]:bg-primary transition-colors"
              >
                <RadixSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
              </RadixSwitch.Root>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>System Updates</Label>
                <p className="text-sm text-muted-foreground">
                  Receive notifications about system maintenance
                </p>
              </div>
              <RadixSwitch.Root
                checked={formData.notifications.systemUpdates}
                onCheckedChange={(checked: boolean) => handleNotificationChange('systemUpdates', checked)}
                className="inline-flex h-6 w-10 items-center rounded-full bg-secondary data-[state=checked]:bg-primary transition-colors"
              >
                <RadixSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
              </RadixSwitch.Root>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>AI Insights</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified about AI-detected patterns
                </p>
              </div>
              <RadixSwitch.Root
                checked={formData.notifications.aiInsights}
                onCheckedChange={(checked: boolean) => handleNotificationChange('aiInsights', checked)}
                className="inline-flex h-6 w-10 items-center rounded-full bg-secondary data-[state=checked]:bg-primary transition-colors"
              >
                <RadixSwitch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
              </RadixSwitch.Root>
            </div>
          </CardContent>
        </Card>

        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <User className="h-5 w-5" />
              <span>Profile</span>
            </CardTitle>
            <CardDescription>
              Manage your personal information
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="first-name">First Name</Label>
                <Input
                  id="first-name"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  placeholder="Enter your first name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="last-name">Last Name</Label>
                <Input
                  id="last-name"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  placeholder="Enter your last name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="Enter your email address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="organization">Organization</Label>
              <Input
                id="organization"
                value={formData.organization}
                onChange={(e) => handleInputChange('organization', e.target.value)}
                placeholder="Enter your organization"
              />
            </div>
          </CardContent>
        </Card>

        {/* API Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Key className="h-5 w-5" />
              <span>API Configuration</span>
            </CardTitle>
            <CardDescription>
              Configure external API connections
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ai-provider">AI Provider</Label>
              <Select
                value={formData.aiProvider}
                onValueChange={(value) => handleInputChange('aiProvider', value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openrouter">OpenRouter (OpenAI-compatible)</SelectItem>
                  <SelectItem value="openai">OpenAI (OpenAI-compatible)</SelectItem>
                  <SelectItem value="together">Together (OpenAI-compatible)</SelectItem>
                  <SelectItem value="groq">Groq (OpenAI-compatible)</SelectItem>
                  <SelectItem value="custom">Custom (OpenAI-compatible)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">OpenAI-compatible providers are supported by setting the Base URL and Model.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="openai-key">OpenAI API Key</Label>
              <Input
                id="openai-key"
                type="password"
                value={formData.openaiApiKey}
                onChange={(e) => handleInputChange('openaiApiKey', e.target.value)}
                placeholder="Enter your OpenAI API key"
              />
              <p className="text-xs text-muted-foreground">
                Required for AI chat functionality. Your key is stored locally.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-base-url">AI Base URL</Label>
              <Input
                id="ai-base-url"
                value={formData.aiBaseUrl}
                onChange={(e) => handleInputChange('aiBaseUrl', e.target.value)}
                placeholder="e.g., https://openrouter.ai/api/v1 or https://api.openai.com/v1"
              />
              <p className="text-xs text-muted-foreground">Leave blank to use the default for the selected provider.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-model">Model</Label>
              <Input
                id="ai-model"
                value={formData.aiModel}
                onChange={(e) => handleInputChange('aiModel', e.target.value)}
                placeholder="e.g., gpt-4o-mini, anthropic/claude-3-haiku:beta"
              />
              <div className="flex gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => {
                  // Recommend a sensible default model per provider
                  const provider = formData.aiProvider;
                  let model = formData.aiModel;
                  if (provider === 'openrouter') model = 'anthropic/claude-3-haiku:beta';
                  else if (provider === 'openai') model = 'gpt-4o-mini';
                  else if (provider === 'together') model = 'meta-llama/Llama-3-8b-Instruct-Turbo';
                  else if (provider === 'groq') model = 'llama3-8b-8192';
                  else model = 'gpt-4o-mini';
                  handleInputChange('aiModel', model);
                  toast({ title: 'Model Recommended', description: `Set model to ${model} for ${provider}` });
                }}>Recommend Model</Button>
                <Button variant="outline" size="sm" onClick={async () => {
                  // Test current AI config by making a small request
                  const provider = formData.aiProvider;
                  let baseUrl = formData.aiBaseUrl;
                  if (!baseUrl) {
                    if (provider === 'openrouter') baseUrl = 'https://openrouter.ai/api/v1';
                    else if (provider === 'openai') baseUrl = 'https://api.openai.com/v1';
                    else if (provider === 'together') baseUrl = 'https://api.together.xyz/v1';
                    else if (provider === 'groq') baseUrl = 'https://api.groq.com/openai/v1';
                  }
                  const key = formData.openaiApiKey;
                  if (!key) {
                    toast({ title: 'Missing API Key', description: 'Please enter and save an API key first.', variant: 'destructive' });
                    return;
                  }
                  try {
                    const headers: Record<string, string> = {
                      'Authorization': `Bearer ${key}`,
                      'Content-Type': 'application/json',
                    };
                    if (provider === 'openrouter') {
                      headers['HTTP-Referer'] = window.location.origin;
                      headers['X-Title'] = 'FloatChat';
                    }
                    const resp = await fetch(`${baseUrl}/chat/completions`, {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({
                        model: formData.aiModel,
                        messages: [
                          { role: 'system', content: 'Reply with a single word OK.' },
                          { role: 'user', content: 'Test' }
                        ],
                        max_tokens: 5,
                        temperature: 0
                      })
                    });
                    if (!resp.ok) {
                      const errTxt = await resp.text();
                      throw new Error(errTxt || `HTTP ${resp.status}`);
                    }
                    const json = await resp.json();
                    const content = json?.choices?.[0]?.message?.content || 'OK';
                    toast({ title: 'AI Test Successful', description: `Model responded: ${String(content).slice(0, 60)}` });
                  } catch (e: any) {
                    toast({ title: 'AI Test Failed', description: e?.message || 'Unknown error', variant: 'destructive' });
                  }
                }}>Test AI</Button>
              </div>
              <p className="text-xs text-muted-foreground">Recommended defaults are provided per provider. Use Test AI to confirm connectivity and the selected model.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="argo-server">ARGO Data Server</Label>
              <Input
                id="argo-server"
                value={formData.argoDataServer}
                onChange={(e) => handleInputChange('argoDataServer', e.target.value)}
                placeholder="https://data-argo.ifremer.fr"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="netcdf-path">NetCDF Data Path</Label>
              <Input
                id="netcdf-path"
                value={formData.netcdfDataPath}
                onChange={(e) => handleInputChange('netcdfDataPath', e.target.value)}
                placeholder="/data/netcdf"
              />
            </div>
          </CardContent>
        </Card>

        {/* System Information */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Info className="h-5 w-5" />
              <span>System Information</span>
            </CardTitle>
            <CardDescription>
              Current system status and version information
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">Version</p>
                <Badge variant="secondary">v1.0.0</Badge>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Database</p>
                <Badge variant="secondary">PostgreSQL 15</Badge>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Cache</p>
                <Badge variant="secondary">Redis 7.0</Badge>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">AI Model</p>
                <Badge variant="secondary">Multimodal</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default Settings
