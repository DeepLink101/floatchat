import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
// Prefer component-level use-toast if available
import { useToast } from '@/components/ui/use-toast'
import { reportGenerationService } from '@/services/reportGenerationService'
import { 
  FileText, 
  Download, 
  Calendar, 
  MapPin, 
  BarChart3,
  FileSpreadsheet,
  FileImage,
  Settings,
  Play,
  Clock,
  CheckCircle,
  AlertCircle,
  Eye,
  Trash2
} from 'lucide-react'

interface ReportTemplate {
  id: string
  name: string
  description: string
  type: 'comprehensive' | 'summary' | 'technical' | 'executive'
  parameters: string[]
  regions: string[]
  formats: string[]
}

interface GeneratedReport {
  id: string
  name: string
  type: string
  status: 'generating' | 'completed' | 'error'
  createdAt: Date
  parameters: string[]
  region: string
  formats: string[]
  downloadLinks?: { [format: string]: string }
  errorMessage?: string
  etaSeconds?: number
}

const Reports: React.FC = () => {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('')
  const [reportName, setReportName] = useState('')
  const [selectedRegion, setSelectedRegion] = useState('')
  const [selectedParameters, setSelectedParameters] = useState<string[]>([])
  const [selectedFormats, setSelectedFormats] = useState<string[]>(['pdf'])
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [customQuery, setCustomQuery] = useState('')
  const [generatedReports, setGeneratedReports] = useState<GeneratedReport[]>([])
  // Refs to programmatically open native date pickers
  const startDateRef = useRef<HTMLInputElement | null>(null)
  const endDateRef = useRef<HTMLInputElement | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null)
  const etaTimerRef = useRef<number | null>(null)
  const { toast } = useToast()
  const [history, setHistory] = useState<Array<{
    id: string
    name: string
    type?: string
    region?: string
    parameters?: string[]
    formats: string[]
    createdAt: string
    links: { pdf?: string|null; excel?: string|null; csv?: string|null; markdown?: string|null }
  }>>([])

  const reportTemplates: ReportTemplate[] = [
    {
      id: 'comprehensive',
      name: 'Comprehensive Analysis',
      description: 'Complete oceanographic analysis with all available parameters',
      type: 'comprehensive',
      parameters: ['temperature', 'salinity', 'pressure', 'oxygen', 'ph'],
      regions: ['global', 'indian_ocean', 'pacific', 'atlantic'],
      formats: ['pdf', 'excel', 'markdown']
    },
    {
      id: 'indian_ocean_focus',
      name: 'Indian Ocean Focus',
      description: 'Specialized analysis for Indian Ocean region with monsoon context',
      type: 'comprehensive',
      parameters: ['temperature', 'salinity', 'currents'],
      regions: ['indian_ocean', 'arabian_sea', 'bay_of_bengal'],
      formats: ['pdf', 'excel']
    },
    {
      id: 'executive_summary',
      name: 'Executive Summary',
      description: 'High-level overview for decision makers',
      type: 'executive',
      parameters: ['temperature', 'salinity'],
      regions: ['global'],
      formats: ['pdf', 'markdown']
    },
    {
      id: 'technical_deep_dive',
      name: 'Technical Deep Dive',
      description: 'Detailed technical analysis for researchers',
      type: 'technical',
      parameters: ['temperature', 'salinity', 'pressure', 'oxygen', 'ph', 'currents'],
      regions: ['global', 'indian_ocean'],
      formats: ['pdf', 'excel', 'csv', 'markdown']
    }
  ]

  const availableParameters = [
    'temperature', 'salinity', 'pressure', 'oxygen', 'ph', 'currents', 'density'
  ]

  const availableRegions = [
    { value: 'global', label: 'Global Ocean' },
    { value: 'indian_ocean', label: 'Indian Ocean' },
    { value: 'pacific', label: 'Pacific Ocean' },
    { value: 'atlantic', label: 'Atlantic Ocean' },
    { value: 'arabian_sea', label: 'Arabian Sea' },
    { value: 'bay_of_bengal', label: 'Bay of Bengal' },
    { value: 'southern_ocean', label: 'Southern Ocean' }
  ]

  const availableFormats = [
    { value: 'pdf', label: 'PDF', icon: FileText },
    { value: 'excel', label: 'Excel', icon: FileSpreadsheet },
    { value: 'csv', label: 'CSV', icon: FileSpreadsheet },
    { value: 'markdown', label: 'Markdown', icon: FileText }
  ]

  useEffect(() => {
    // Load saved reports from localStorage
    const savedReports = localStorage.getItem('floatchat-generated-reports')
    if (savedReports) {
      setGeneratedReports(JSON.parse(savedReports))
    }
    // Load persisted report history from backend
    void loadReportHistory()
  }, [])

  const loadReportHistory = async () => {
    try {
      const res = await fetch('/api/reports')
      if (!res.ok) return
      const json = await res.json()
      if (json?.success && Array.isArray(json.data)) {
        setHistory(json.data)
      }
    } catch {}
  }

  const blobToBase64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })

  const persistReport = async (
    report: GeneratedReport,
    formats: { pdf?: Blob; excel?: Blob; csv?: string; markdown?: string },
    metadata: any
  ) => {
    try {
      const payload: any = {
        id: report.id,
        name: report.name,
        type: report.type,
        region: report.region,
        parameters: report.parameters,
        formats: report.formats,
        metadata,
      }
      if (formats.pdf) payload.pdfBase64 = await blobToBase64(formats.pdf)
      if (formats.excel) payload.excelBase64 = await blobToBase64(formats.excel)
      if (typeof formats.csv === 'string') payload.csvText = formats.csv
      if (typeof formats.markdown === 'string') payload.markdownText = formats.markdown

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) throw new Error('Failed to persist report')

      // Refresh history and fetch single report to get stable links
      void loadReportHistory()
      try {
        const one = await fetch(`/api/reports/${report.id}`)
        if (one.ok) {
          const j = await one.json()
          const links = j?.data?.links
          if (links) {
            setGeneratedReports(prev => prev.map(r => r.id === report.id ? {
              ...r,
              downloadLinks: {
                pdf: links.pdf || r.downloadLinks?.pdf,
                excel: links.excel || r.downloadLinks?.excel,
                csv: links.csv || r.downloadLinks?.csv,
                markdown: links.markdown || r.downloadLinks?.markdown,
              }
            } : r))
          }
        }
      } catch {}
    } catch (e) {
      console.warn('Report persistence failed:', (e as Error).message)
    }
  }

  const handleTemplateSelect = (templateId: string) => {
    const template = reportTemplates.find(t => t.id === templateId)
    if (template) {
      setSelectedTemplate(templateId)
      setReportName(template.name)
      setSelectedParameters(template.parameters)
      setSelectedFormats(template.formats)
      if (template.regions.length === 1) {
        setSelectedRegion(template.regions[0])
      }
    }
  }

  const handleParameterToggle = (parameter: string) => {
    setSelectedParameters(prev => 
      prev.includes(parameter)
        ? prev.filter(p => p !== parameter)
        : [...prev, parameter]
    )
  }

  const handleFormatToggle = (format: string) => {
    setSelectedFormats(prev => 
      prev.includes(format)
        ? prev.filter(f => f !== format)
        : [...prev, format]
    )
  }

  const stopEtaTimer = () => {
    if (etaTimerRef.current) {
      window.clearInterval(etaTimerRef.current)
      etaTimerRef.current = null
    }
  }

  const startEtaTimer = (seconds: number) => {
    setEtaSeconds(seconds)
    stopEtaTimer()
    etaTimerRef.current = window.setInterval(() => {
      setEtaSeconds(prev => {
        if (prev == null) return null
        if (prev <= 1) {
          stopEtaTimer()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const estimateGenerationSeconds = () => {
    const dayMs = 24 * 60 * 60 * 1000
    let days = 30
    try {
      if (dateRange.start && dateRange.end) {
        const s = new Date(dateRange.start).getTime()
        const e = new Date(dateRange.end).getTime()
        if (!isNaN(s) && !isNaN(e) && e > s) {
          days = Math.max(1, Math.round((e - s) / dayMs))
        }
      }
    } catch {}
    const base = 8
    const paramFactor = selectedParameters.length * 3
    const formatFactor = selectedFormats.length * 4
    const rangeFactor = Math.min(60, Math.ceil(days / 30) * 10)
    return Math.max(6, Math.min(120, base + paramFactor + formatFactor + rangeFactor))
  }

  const generateReport = async () => {
    if (!reportName || !selectedRegion || selectedParameters.length === 0 || selectedFormats.length === 0) {
      toast({
        title: 'Missing Information',
        description: 'Please fill in all required fields.',
        variant: 'destructive'
      })
      return
    }

    // Validate date range if both provided
    if (dateRange.start && dateRange.end) {
      const s = new Date(dateRange.start).getTime()
      const e = new Date(dateRange.end).getTime()
      if (!isFinite(s) || !isFinite(e) || e < s) {
        toast({ title: 'Invalid date range', description: 'End date must be on or after Start date.', variant: 'destructive' })
        return
      }
    }

    setIsGenerating(true)
    startEtaTimer(estimateGenerationSeconds())

    const newReport: GeneratedReport = {
      id: crypto.randomUUID(),
      name: reportName,
      type: selectedTemplate || 'custom',
      status: 'generating',
      createdAt: new Date(),
      parameters: selectedParameters,
      region: selectedRegion,
      formats: selectedFormats
    }

    setGeneratedReports(prev => [newReport, ...prev])

    try {
      // Build a rich prompt that encodes date range, parameters, region, and custom query
      const dateText = dateRange.start && dateRange.end ? `Date range: ${dateRange.start} to ${dateRange.end}.` : 'Date range: not specified.'
      const paramText = selectedParameters.length ? `Parameters: ${selectedParameters.join(', ')}.` : 'Parameters: default.'
      const regionText = selectedRegion ? `Region: ${selectedRegion}.` : 'Region: global.'
      const custom = customQuery ? `User query: ${customQuery}` : ''
      const prompt = `${reportName}. ${regionText} ${paramText} ${dateText} ${custom}`.trim()

      const indianFocus = selectedRegion.includes('indian')
      const timeRange = (dateRange.start && dateRange.end)
        ? { start: new Date(dateRange.start), end: new Date(dateRange.end) }
        : undefined

      const result = await reportGenerationService.generateComprehensiveReport(prompt, {
        format: 'all',
        includeCharts: true,
        includeStatistics: true,
        indianOceanFocus: indianFocus,
        timeRange,
        variables: selectedParameters
      })

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Report generation failed')
      }

      // Build download links (object URLs) from returned formats
      const links: { [k: string]: string } = {}
      if (result.data.pdf) {
        links.pdf = URL.createObjectURL(result.data.pdf)
      }
      if (result.data.excel) {
        links.excel = URL.createObjectURL(result.data.excel)
      }
      if (result.data.csv) {
        const csvBlob = new Blob([result.data.csv], { type: 'text/csv' })
        links.csv = URL.createObjectURL(csvBlob)
      }
      if (result.data.markdown) {
        const mdBlob = new Blob([result.data.markdown], { type: 'text/markdown' })
        links.markdown = URL.createObjectURL(mdBlob)
      }

      const completedReport: GeneratedReport = {
        ...newReport,
        status: 'completed',
        downloadLinks: links,
        etaSeconds: 0,
      }

      setGeneratedReports(prev => prev.map(r => r.id === newReport.id ? completedReport : r))

      const updatedReports = generatedReports.map(r => r.id === newReport.id ? completedReport : r)
      localStorage.setItem('floatchat-generated-reports', JSON.stringify(updatedReports))

      toast({ title: 'Report Generated', description: `${reportName} has been generated successfully.` })

      // Persist to backend to get stable URLs
      await persistReport(
        completedReport,
        {
          pdf: result.data.pdf,
          excel: result.data.excel,
          csv: result.data.csv,
          markdown: result.data.markdown,
        },
        result.data.metadata
      )

    } catch (error) {
      const errorReport: GeneratedReport = {
        ...newReport,
        status: 'error',
        errorMessage: 'Failed to generate report. Please try again.'
      }

      setGeneratedReports(prev => 
        prev.map(report => 
          report.id === newReport.id ? errorReport : report
        )
      )

      toast({
        title: 'Generation Failed',
        description: 'Failed to generate report. Please try again.',
        variant: 'destructive'
      })
    }

    setIsGenerating(false)
    stopEtaTimer()
  }

  const handleDownload = (report: GeneratedReport, format: string) => {
    const href = report.downloadLinks?.[format]
    if (!href) {
      toast({ title: 'Download unavailable', description: `No ${format.toUpperCase()} file for this report.`, variant: 'destructive' })
      return
    }
    const a = document.createElement('a')
    a.href = href
    const ts = new Date(report.createdAt).toISOString().slice(0,19).replace(/[:T]/g,'-')
    a.download = `${report.name.replace(/\s+/g,'_')}_${ts}.${format === 'excel' ? 'xlsx' : format === 'markdown' ? 'md' : format}`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const deleteReport = (reportId: string) => {
    setGeneratedReports(prev => prev.filter(report => report.id !== reportId))
    const updatedReports = generatedReports.filter(report => report.id !== reportId)
    localStorage.setItem('floatchat-generated-reports', JSON.stringify(updatedReports))
    
    toast({
      title: 'Report Deleted',
      description: 'Report has been removed.',
    })
  }

  const getStatusIcon = (status: GeneratedReport['status']) => {
    switch (status) {
      case 'generating':
        return <Clock className="h-4 w-4 animate-pulse text-blue-500" />
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />
    }
  }

  const getStatusBadge = (status: GeneratedReport['status']) => {
    switch (status) {
      case 'generating':
        return <Badge variant="secondary">Generating</Badge>
      case 'completed':
        return <Badge variant="default" className="bg-green-500">Completed</Badge>
      case 'error':
        return <Badge variant="destructive">Error</Badge>
    }
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-2">
        <FileText className="h-8 w-8 text-ocean-600" />
        <div>
          <h1 className="text-3xl font-bold text-foreground">Reports</h1>
          <p className="text-muted-foreground">Generate comprehensive oceanographic analysis reports</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Report Configuration */}
        <div className="lg:col-span-2 space-y-6">
          {/* Templates */}
          <Card>
            <CardHeader>
              <CardTitle>Report Templates</CardTitle>
              <CardDescription>
                Choose from pre-configured report templates or create a custom report
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reportTemplates.map(template => (
                  <div
                    key={template.id}
                    className={`
                      p-4 border rounded-lg cursor-pointer transition-colors
                      ${selectedTemplate === template.id 
                        ? 'border-ocean-500 bg-ocean-50 dark:bg-ocean-900/20' 
                        : 'border-gray-200 dark:border-gray-700 hover:border-ocean-300'
                      }
                    `}
                    onClick={() => handleTemplateSelect(template.id)}
                  >
                    <h3 className="font-medium">{template.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{template.description}</p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {template.parameters.slice(0, 3).map(param => (
                        <Badge key={param} variant="outline" className="text-xs">
                          {param}
                        </Badge>
                      ))}
                      {template.parameters.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{template.parameters.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Settings className="h-5 w-5" />
                <span>Report Configuration</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="report-name">Report Name</Label>
                  <Input
                    id="report-name"
                    value={reportName}
                    onChange={(e) => setReportName(e.target.value)}
                    placeholder="Enter report name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="region">Region</Label>
                  <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select region" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableRegions.map(region => (
                        <SelectItem key={region.value} value={region.value}>
                          {region.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Parameters</Label>
                <div className="flex flex-wrap gap-2">
                  {availableParameters.map(parameter => (
                    <Badge
                      key={parameter}
                      variant={selectedParameters.includes(parameter) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => handleParameterToggle(parameter)}
                    >
                      {parameter}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Output Formats</Label>
                <div className="flex flex-wrap gap-2">
                  {availableFormats.map(format => {
                    const Icon = format.icon
                    return (
                      <Badge
                        key={format.value}
                        variant={selectedFormats.includes(format.value) ? "default" : "outline"}
                        className="cursor-pointer flex items-center space-x-1"
                        onClick={() => handleFormatToggle(format.value)}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{format.label}</span>
                      </Badge>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-date">Start Date</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="start-date"
                      type="date"
                      value={dateRange.start}
                      max={dateRange.end || undefined}
                      onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                      ref={startDateRef}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Open start date picker"
                      onClick={() => {
                        const el = startDateRef.current as any
                        if (el && typeof el.showPicker === 'function') {
                          el.showPicker()
                        } else {
                          // Fallback: focus the input to hint native UI
                          startDateRef.current?.focus()
                        }
                      }}
                    >
                      <Calendar className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-date">End Date</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="end-date"
                      type="date"
                      value={dateRange.end}
                      min={dateRange.start || undefined}
                      onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                      ref={endDateRef}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Open end date picker"
                      onClick={() => {
                        const el = endDateRef.current as any
                        if (el && typeof el.showPicker === 'function') {
                          el.showPicker()
                        } else {
                          endDateRef.current?.focus()
                        }
                      }}
                    >
                      <Calendar className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="custom-query">Custom Analysis Query (Optional)</Label>
                <Textarea
                  id="custom-query"
                  value={customQuery}
                  onChange={(e) => setCustomQuery(e.target.value)}
                  placeholder="Describe specific analysis requirements..."
                  rows={3}
                />
              </div>

              <div className="flex items-center gap-3">
                <Button 
                  onClick={generateReport} 
                  disabled={isGenerating}
                  className="flex-1"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {isGenerating ? 'Generating Report...' : 'Generate Report'}
                </Button>
                {isGenerating && (
                  <div className="text-sm text-muted-foreground whitespace-nowrap flex items-center">
                    <Clock className="h-4 w-4 mr-1" />
                    ETA: ~{etaSeconds ?? 0}s
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Report History (Persisted) */}
          <Card>
            <CardHeader>
              <CardTitle>Report History</CardTitle>
              <CardDescription>Persisted reports with stable download links</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {history.length === 0 ? (
                <div className="text-muted-foreground text-sm">No persisted reports yet.</div>
              ) : (
                history.map(item => (
                  <div key={item.id} className="border rounded p-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{item.name}</div>
                        <div className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</div>
                      </div>
                      <div className="flex gap-2">
                        {item.formats.includes('pdf') && item.links.pdf && (
                          <a className="text-xs underline" href={item.links.pdf} target="_blank" rel="noreferrer">PDF</a>
                        )}
                        {item.formats.includes('excel') && item.links.excel && (
                          <a className="text-xs underline" href={item.links.excel} target="_blank" rel="noreferrer">Excel</a>
                        )}
                        {item.formats.includes('csv') && item.links.csv && (
                          <a className="text-xs underline" href={item.links.csv} target="_blank" rel="noreferrer">CSV</a>
                        )}
                        {item.formats.includes('markdown') && item.links.markdown && (
                          <a className="text-xs underline" href={item.links.markdown} target="_blank" rel="noreferrer">MD</a>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Generated Reports */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Generated Reports</CardTitle>
              <CardDescription>
                Your recently generated reports
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {generatedReports.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No reports generated yet</p>
                  <p className="text-sm">Generate your first report to see it here</p>
                </div>
              ) : (
                generatedReports.map(report => (
                  <div key={report.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(report.status)}
                        <div>
                          <h4 className="font-medium">{report.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {report.createdAt.toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      {getStatusBadge(report.status)}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center space-x-2 text-sm">
                        <MapPin className="h-3 w-3" />
                        <span className="capitalize">{report.region.replace('_', ' ')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {report.parameters.map(param => (
                          <Badge key={param} variant="outline" className="text-xs">
                            {param}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {report.status === 'generating' && (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Clock className="h-3 w-3 mr-1 animate-pulse" />
                        Preparing files... {typeof report.etaSeconds === 'number' ? `(~${Math.max(0, report.etaSeconds)}s)` : ''}
                      </div>
                    )}

                    {report.status === 'completed' && report.downloadLinks && (
                      <div className="space-y-2">
                        <Separator />
                        <div className="flex flex-wrap gap-2">
                          {report.formats.map(format => (
                            <Button key={format} variant="outline" size="sm" onClick={() => handleDownload(report, format)}>
                              <Download className="h-3 w-3 mr-1" />
                              {format.toUpperCase()}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {report.status === 'error' && report.errorMessage && (
                      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded p-2">
                        <p className="text-sm text-red-700 dark:text-red-300">{report.errorMessage}</p>
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-2">
                      <div className="flex space-x-2">
                        {report.status === 'completed' && (
                          <Button variant="ghost" size="sm">
                            <Eye className="h-3 w-3 mr-1" />
                            Preview
                          </Button>
                        )}
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => deleteReport(report.id)}
                        disabled={report.status === 'generating'}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default Reports
