import { argoDataService } from './argoDataService';
import { indianOceanArgoService } from './indianOceanArgoService';
import { historicalArgoService } from './historicalArgoService';
import { reportGenerationService } from './reportGenerationService';
import { analyticsService } from './analyticsService';
import { vectorDatabaseService } from './vectorDatabaseService';
import { AIProviderManager } from './aiProviderManager';
import { AIProviderRequest } from '@/types/aiProvider';
import { uploadedFileService } from './uploadedFileService';

/**
 * Configurable AI Service supporting multiple providers
 * Supports OpenAI, OpenRouter, Gemini, Anthropic, and custom providers
 */
class AIService {
  private providerManager: AIProviderManager;
  private isInitialized = false;

  constructor() {
    this.providerManager = new AIProviderManager();
    this.initialize();
    
    // Listen for Settings updates
    try {
      window.addEventListener('fc-ai-config-updated', () => {
        console.log('🔄 AI provider configuration updated, reinitializing...');
        this.providerManager = new AIProviderManager();
      });
    } catch {}
  }

  /**
   * Remove vendor-specific introductions (e.g., Kimi default intro) from model text
   */
  private sanitizeVendorIntro(text: string): string {
    if (!text) return text;
    let out = text;
    // Common vendor intros to strip
    const patterns: RegExp[] = [
      /^\s*I['’]m\s+Kimi[,\s][^\n]*\n?/i,
      /^\s*I\s+am\s+Kimi[,\s][^\n]*\n?/i,
      /^\s*I['’]m\s+your\s+intelligent\s+assistant[^\n]*\n?/i,
      /^\s*As\s+your\s+(AI|intelligent)\s+assistant[^\n]*\n?/i,
      // Overly conservative vendor disclaimers about file visibility
      /\bI\s+can'?t\s+(see|access|view)\s+any\s+files\s+you'?ve\s+uploaded\b[^\n]*\n?/i,
      /\bI\s+don'?t\s+have\s+access\s+to\s+uploaded\s+files\b[^\n]*\n?/i,
      /\bI\s+cannot\s+access\s+files\s+in\s+this\s+conversation\b[^\n]*\n?/i
    ];
    for (const re of patterns) {
      out = out.replace(re, '');
    }
    return out.trim();
  }

  /**
   * Resolve server base URL for API calls
   */
  private getServerBase(): string {
    try {
      // Prefer explicit env var if provided
      // @ts-ignore
      const envBase = (import.meta as any)?.env?.VITE_SERVER_URL as string | undefined;
      if (envBase && /^https?:\/\//.test(envBase)) return envBase.replace(/\/?$/, '');
      // If running behind same origin (prod), relative is fine
      if (window?.location && window.location.port !== '3000') return '';
      // Dev fallback
      return 'http://localhost:5000';
    } catch {
      return '';
    }
  }

  /**
   * Fetch server-side uploaded files and attach parsed NetCDF metadata if available
   */
  private async readServerUploadedFiles(): Promise<any[]> {
    try {
      const base = this.getServerBase();
      const res = await fetch(`${base}/api/uploads/list`);
      const json = await res.json();
      if (!json?.success || !Array.isArray(json.data)) return [];
      const list: { id: string; name: string }[] = json.data;
      // Fetch metadata for top 5 most recent (order from server is newest last, so slice end)
      const recent = list.slice(-5);
      const out: any[] = [];
      for (const f of recent) {
        try {
          const mRes = await fetch(`${base}/api/uploads/metadata/${encodeURIComponent(f.id)}`);
          const mJson = await mRes.json();
          const meta = mJson?.success ? mJson.data : undefined;
          out.push({
            id: f.id,
            name: f.name,
            type: 'application/x-netcdf',
            size: undefined,
            uploadedAt: Date.now(),
            metadata: {
              ...(meta || {}),
              serverStoredName: f.id,
              server: true
            }
          });
        } catch {
          out.push({ id: f.id, name: f.name, type: 'application/x-netcdf', metadata: { serverStoredName: f.id, server: true } });
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  /**
   * Build a compact context block from uploaded files (client-side summaries only)
   */
  private buildUploadedFilesContext(files: any[]): string {
    if (!files || files.length === 0) return '';
    try {
      const maxFiles = Math.min(3, files.length);
      const selected = files.slice(0, maxFiles);
      const entries = selected.map((f: any, idx: number) => {
        const parts: string[] = [];
        parts.push(`File ${idx + 1}: ${f.name} (${f.type || 'unknown'}, ${f.size || 0} bytes)`);
        if (f.metadata && Object.keys(f.metadata).length > 0) {
          const metaPairs = Object.entries(f.metadata)
            .slice(0, 8)
            .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v).slice(0, 100) : String(v)}`);
          parts.push(`Metadata: ${metaPairs.join('; ')}`);
        }
        if (f.tablePreview) {
          const headers = (f.tablePreview.headers || []).slice(0, 8).join(', ');
          parts.push(`Table headers: ${headers} | rows: ${f.tablePreview.rowCount}`);
        }
        if (f.textContent) {
          const snippet = String(f.textContent).slice(0, 500).replace(/\s+/g, ' ').trim();
          if (snippet.length > 0) parts.push(`Text snippet: "${snippet}${f.textContent.length > 500 ? '…' : ''}"`);
        }
        return parts.join('\n');
      }).join('\n\n');

      return `\n\n# Uploaded Files (client-side summaries)\n${entries}\n\nImportant: You DO have access to the summarized content above and MUST use it when relevant. Do not state that you cannot access uploaded files; cite file names explicitly when referencing their contents.`;
    } catch {
      return '';
    }
  }

  private emitProgress(event: {
    phase: string;
    stepIndex: number;
    totalSteps: number;
    status: 'start' | 'end';
    message?: string;
  }) {
    try {
      const detail = { ...event, timestamp: Date.now() } as const;
      window.dispatchEvent(new CustomEvent('fc-ai-progress', { detail }));
    } catch {}
  }

  private async initialize() {
    try {
      console.log('✅ AI service initialized with configurable providers');
      this.isInitialized = true;
    } catch (error) {
      console.error('❌ Failed to initialize AI service:', error);
      throw error;
    }
  }

  /**
   * Enhanced sendMessage with AI Agent integration
   */
  async sendMessage(message: string, context?: any): Promise<{
    success: boolean;
    data?: {
      message: string;
      sessionId: string;
      metadata?: any;
      chartData?: any[];
      analyticsResults?: any;
      reportData?: any;
      sources?: any[];
      followUpQuestions?: string[];
      searchResults?: any[];
    };
    error?: string;
  }> {
    try {
      console.log('🔍 Processing message with tool-enabled pipelines');

      // 1) Comprehensive pipeline when explicitly asked for a report or export
      if (this.isReportRequest(message)) {
        return await this.processComprehensiveRequest(message, context || {});
      }

      // 2) If the query needs current info, use search-enhanced pipeline
      if (this.needsWebSearch(message)) {
        return await this.processSearchEnhancedRequest(message, context || {});
      }

      // 3) Advanced analytics pipeline for analysis-heavy intents
      const analyticsIntent = /(analy[sz]e|analysis|trend|compare|correlat|seasonal|anova|t-test|hypothesis|regression|prediction|forecast|anomaly)/i;
      if (analyticsIntent.test(message)) {
        return await this.processAdvancedAnalyticsRequest(message, context || {});
      }

      // 4) Standard pipeline with live ARGO data + chart detection when it looks like a data/visualization request
      if (this.shouldUseAIAgent(message)) {
        return await this.processStandardMessage(message, context || {});
      }

      // 5) Fallback: plain provider response (no tools)
      console.log('ℹ️ Falling back to provider-only response');
      const request: AIProviderRequest = {
        messages: [
          { role: 'system', content: 'You are FloatChat, an expert oceanographic AI assistant.' },
          { role: 'user', content: message }
        ],
        maxTokens: 4096,
        temperature: 0.7
      };

      const response = await this.providerManager.sendMessage(request);
      if (response.success) {
        const cleaned = this.sanitizeVendorIntro(response.content);
        return {
          success: true,
          data: {
            message: cleaned,
            sessionId: context?.sessionId || 'default',
            metadata: response.metadata
          }
        };
      }

      throw new Error(response.error || 'AI provider failed');
    } catch (error: any) {
      console.error('❌ AI Service error:', error);
      return {
        success: false,
        error: error.message || 'An error occurred while processing your message'
      };
    }
  }

  private isReportRequest(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    const reportKeywords = ['report', 'generate', 'export', 'document', 'summary'];
    return reportKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  private extractReportFormat(message: string): 'pdf' | 'csv' | 'excel' | 'markdown' {
    const lowerMessage = message.toLowerCase();
    if (lowerMessage.includes('pdf')) return 'pdf';
    if (lowerMessage.includes('excel') || lowerMessage.includes('xlsx')) return 'excel';
    if (lowerMessage.includes('csv')) return 'csv';
    return 'markdown';
  }

  private isIndianOceanFocused(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    const indianOceanKeywords = ['indian ocean', 'arabian sea', 'bay of bengal', 'incois'];
    return indianOceanKeywords.some(keyword => lowerMessage.includes(keyword));
  }

  private extractRegion(message: string): string | undefined {
    const lowerMessage = message.toLowerCase();
    const regions = {
      'indian ocean': 'Indian Ocean',
      'pacific ocean': 'Pacific Ocean',
      'atlantic ocean': 'Atlantic Ocean',
      'arctic ocean': 'Arctic Ocean',
      'southern ocean': 'Southern Ocean',
      'arabian sea': 'Arabian Sea',
      'bay of bengal': 'Bay of Bengal',
    };
    for (const region in regions) {
      if (lowerMessage.includes(region)) {
        return regions[region as keyof typeof regions];
      }
    }
    return undefined;
  }

  /**
   * Extract date range from message
   */
  private extractDateRange(message: string): { start: Date; end: Date } | undefined {
    const lowerMessage = message.toLowerCase();
    const now = new Date();
    
    if (lowerMessage.includes('last week')) {
      return {
        start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    if (lowerMessage.includes('last month')) {
      return {
        start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    if (lowerMessage.includes('last year')) {
      return {
        start: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    // Try to extract specific years
    const yearMatch = lowerMessage.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      const year = parseInt(yearMatch[1]);
      return {
        start: new Date(year, 0, 1),
        end: new Date(year, 11, 31)
      };
    }
    
    return undefined;
  }

  /**
   * Filter relevant uploaded NetCDF files based on query
   */
  private filterRelevantUploadedFiles(files: any[], message: string): any[] {
    if (files.length === 0) return [];
    
    const lowerMessage = message.toLowerCase();
    const region = this.extractRegion(message);
    const dateRange = this.extractDateRange(message);
    
    return files.filter(file => {
      // Filter by region if specified
      if (region && file.metadata?.region && !file.metadata.region.toLowerCase().includes(region.toLowerCase())) {
        return false;
      }
      
      // Filter by date range if specified
      if (dateRange && file.profileDate) {
        const fileDate = new Date(file.profileDate);
        if (fileDate < dateRange.start || fileDate > dateRange.end) {
          return false;
        }
      }
      
      // Filter by parameters mentioned in query
      const paramKeywords = ['temperature', 'salinity', 'pressure', 'depth', 'oxygen'];
      const mentionedParams = paramKeywords.filter(param => lowerMessage.includes(param));
      
      if (mentionedParams.length > 0) {
        const hasRelevantParams = mentionedParams.some(param => 
          file.parameters && file.parameters.includes(param)
        );
        if (!hasRelevantParams) {
          return false;
        }
      }
      
      return true;
    });
  }

  /**
   * Determine if a query needs web search enhancement (Perplexity-style)
   */
  private needsWebSearch(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    
    // Keywords that suggest need for current/recent information
    const webSearchKeywords = [
      'latest', 'recent', 'current', 'today', 'this week', 'this month', 'this year',
      'news', 'update', 'breaking', 'announcement', 'discovery',
      'what happened', 'what\'s new', 'recent developments',
      'current status', 'latest research', 'recent studies',
      'climate change', 'global warming', 'sea level rise',
      'marine pollution', 'ocean acidification', 'coral bleaching',
      'research paper', 'scientific study', 'publication',
      'conference', 'symposium', 'meeting', 'summit'
    ];

    // Check for temporal indicators suggesting recent information
    const temporalIndicators = [
      '2024', '2025', 'yesterday', 'last week', 'last month',
      'recently published', 'just released', 'newly discovered'
    ];

    return webSearchKeywords.some(keyword => lowerMessage.includes(keyword)) ||
           temporalIndicators.some(indicator => lowerMessage.includes(indicator)) ||
           lowerMessage.includes('what is the latest') ||
           lowerMessage.includes('recent research on') ||
           lowerMessage.includes('current state of');
  }

  /**
   * Process comprehensive request with MANDATORY web search, analytics, and ARGO data
   * Compiles all sources into a single comprehensive answer
   */
  private async processComprehensiveRequest(message: string, context: any) {
    try {
      console.log('🔍 Starting comprehensive analysis with mandatory web search, analytics, and report generation');
      const sessionId = context?.sessionId || `comprehensive_${Date.now()}`;
      const totalSteps = 8; // web, live, uploads, analytics, rag, vector, report, model
      
      // 1. MANDATORY: Perform web search for current information
      console.log('🌐 Step 1: Performing mandatory web search...');
      this.emitProgress({ phase: 'web_search', stepIndex: 1, totalSteps, status: 'start', message: 'Searching the web' });
      const searchResults = await this.performWebSearch(message);
      this.emitProgress({ phase: 'web_search', stepIndex: 1, totalSteps, status: 'end' });
      
      // 2. MANDATORY: Get ARGO data for oceanographic context (including uploaded NetCDF files)
      console.log('🌊 Step 2: Fetching ARGO oceanographic data and uploaded files...');
      this.emitProgress({ phase: 'live_argo', stepIndex: 2, totalSteps, status: 'start', message: 'Fetching live ARGO data' });
      const liveData = await this.fetchLiveArgoData(message, context);
      this.emitProgress({ phase: 'live_argo', stepIndex: 2, totalSteps, status: 'end' });
      
      // 2b. MANDATORY: Read uploaded files (client + server summaries)
      console.log('📁 Step 2b: Checking uploaded files...');
      this.emitProgress({ phase: 'uploads', stepIndex: 3, totalSteps, status: 'start', message: 'Checking uploaded files' });
      const clientUploaded = uploadedFileService.getFiles();
      const serverUploaded = await this.readServerUploadedFiles();
      const uploadedFiles = [...clientUploaded, ...serverUploaded];
      const relevantUploadedFiles = this.filterRelevantUploadedFiles(uploadedFiles as any[], message);
      this.emitProgress({ phase: 'uploads', stepIndex: 3, totalSteps, status: 'end' });
      
      // 3. MANDATORY: Process analytics if applicable
      console.log('📊 Step 3: Processing mandatory analytics...');
      this.emitProgress({ phase: 'analytics', stepIndex: 4, totalSteps, status: 'start', message: 'Running statistical analytics' });
      let analyticsResults = null;
      let insights = null;
      try {
        const queryIntent = await analyticsService.processQuery(message, sessionId);
        const analysisResult = await analyticsService.executeAnalysis(queryIntent, sessionId);
        
        const dataset = analysisResult.metadata.dataset || {
          id: 'default_dataset',
          name: 'ARGO Ocean Data',
          type: 'argo_floats' as const,
          parameters: [],
          dataPoints: 100,
          qualityFlags: [1, 2]
        };
        
        insights = analyticsService.generateStructuredInsights(
          analysisResult.results,
          dataset
        );
        
        analyticsResults = {
          insights,
          statisticalResults: analysisResult.results,
          interpretation: analysisResult.interpretation,
          visualizations: analysisResult.visualizations
        };
      } catch (analyticsError) {
        console.warn('Analytics processing failed, continuing with other data:', analyticsError);
      }
      this.emitProgress({ phase: 'analytics', stepIndex: 4, totalSteps, status: 'end' });
      
      // 3b. MANDATORY: RAG Processing with vector search
      console.log('🔍 Step 3b: Processing RAG with vector search...');
      this.emitProgress({ phase: 'rag', stepIndex: 5, totalSteps, status: 'start', message: 'Retrieving contextual knowledge (RAG)' });
      const ragResults = null; // RAG disabled (service removed); keep placeholder for structure
      this.emitProgress({ phase: 'rag', stepIndex: 5, totalSteps, status: 'end' });

      // 3c. MANDATORY: Vector database search
      console.log('🗄️ Step 3c: Performing vector database search...');
      this.emitProgress({ phase: 'vector', stepIndex: 6, totalSteps, status: 'start', message: 'Searching vector database' });
      let vectorResults: any[] = [];
      try {
        vectorResults = await vectorDatabaseService.searchArgoFloats({
          query: message,
          limit: 10,
          region: this.extractRegion(message)
        });
        console.log(`✅ Vector search found ${vectorResults.length} relevant floats`);
      } catch (vectorError) {
        console.warn('Vector search failed, continuing with other data:', vectorError);
      }
      this.emitProgress({ phase: 'vector', stepIndex: 6, totalSteps, status: 'end' });

      // 4. MANDATORY: Generate comprehensive report for every message
      console.log('📄 Step 4: Generating mandatory comprehensive report...');
      this.emitProgress({ phase: 'report', stepIndex: 7, totalSteps, status: 'start', message: 'Generating comprehensive report' });
      let reportData = null;
      try {
        const reportResult = await reportGenerationService.generateComprehensiveReport(message, {
          format: this.extractReportFormat(message), // Will default to markdown if not specified
          includeCharts: true,
          includeStatistics: true,
          indianOceanFocus: this.isIndianOceanFocused(message)
        });
        
        if (reportResult.success) {
          reportData = reportResult.data;
          console.log('✅ Mandatory report generated successfully');
        }
      } catch (reportError) {
        console.warn('⚠️ Mandatory report generation failed, continuing with other data:', reportError);
      }
      this.emitProgress({ phase: 'report', stepIndex: 7, totalSteps, status: 'end' });
      
      // 5. MANDATORY: Compile all sources into comprehensive context
      console.log('🔗 Step 5: Compiling all sources into comprehensive context...');
      const comprehensiveContext = this.buildEnhancedComprehensiveContext(
        searchResults, 
        liveData, 
        analyticsResults, 
        reportData,
        ragResults,
        vectorResults,
        relevantUploadedFiles,
        message
      );
      
      // 6. MANDATORY: Generate single comprehensive response
      console.log('🎯 Step 6: Generating single comprehensive response...');
      this.emitProgress({ phase: 'model', stepIndex: 8, totalSteps, status: 'start', message: 'Generating answer with model' });
      // Enrich system prompt with uploaded files context if any
      const uploadedFilesContext = this.buildUploadedFilesContext(relevantUploadedFiles);
      const providerRequest: AIProviderRequest = {
        messages: [
          { role: 'system', content: comprehensiveContext.systemPrompt + uploadedFilesContext },
          { role: 'user', content: message }
        ],
        maxTokens: 4000,
        temperature: 0.7
      };
      const providerResponse = await this.providerManager.sendMessage(providerRequest);
      if (!providerResponse.success) {
        throw new Error(providerResponse.error || 'AI provider failed');
      }
      const cleanedResponse = this.sanitizeVendorIntro(providerResponse.content || '');
      this.emitProgress({ phase: 'model', stepIndex: 8, totalSteps, status: 'end' });
      
      // 7. Generate follow-up questions based on all data
      const followUpQuestions = this.generateComprehensiveFollowUpQuestions(
        message, 
        searchResults, 
        analyticsResults, 
        liveData
      );
      
      // 8. Format sources for reference (but integrate content into response)
      const formattedSources = this.formatSources(searchResults);
      
      return {
        success: true,
        data: {
          message: cleanedResponse,
          sessionId: sessionId,
          metadata: {
            model: providerResponse.model || 'default',
            usage: providerResponse.usage || {},
            source: 'comprehensive_analysis',
            searchEnhanced: true,
            analyticsEnhanced: !!analyticsResults,
            reportGenerated: !!reportData,
            reportAttempted: true, // Always true now
            sourcesCount: searchResults.length,
            argoDataPoints: liveData.measurements.length,
            processingSteps: 8,
            mandatoryProcessing: {
              webSearch: true,
              argoData: true,
              analytics: !!analyticsResults,
              reportGeneration: !!reportData
            }
          },
          sources: formattedSources,
          followUpQuestions,
          searchResults: searchResults.slice(0, 3), // Top 3 for reference
          chartData: analyticsResults?.visualizations || [],
          analyticsResults,
          reportData
        }
      };

    } catch (error: any) {
      console.error('❌ Comprehensive request failed:', error);
      // Fallback to basic processing if comprehensive fails
      return await this.processStandardMessage(message, context);
    }
  }

  /**
   * Process search-enhanced request with web search (Perplexity-style)
   */
  private async processSearchEnhancedRequest(message: string, context: any) {
    try {
      console.log('🔍 Processing search-enhanced request (Perplexity-style)');
      
      // 1. Perform web search for current information
      const searchResults = await this.performWebSearch(message);
      
      // 2. Get ARGO data for oceanographic context
      const liveData = await this.fetchLiveArgoData(message, context);
      
      // 3. Combine web search results with ARGO data
      const enhancedContext = this.combineSearchAndArgoData(searchResults, liveData);
      
      // 4. Generate enhanced system prompt with sources
      const systemPrompt = this.buildSearchEnhancedPrompt(enhancedContext, message);
      
      // 5. Call AI with enhanced context via provider manager
      const searchReq: AIProviderRequest = {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        maxTokens: 4000,
        temperature: 0.7
      };
      const searchResp = await this.providerManager.sendMessage(searchReq);
      if (!searchResp.success) {
        throw new Error(searchResp.error || 'AI provider failed');
      }
      const cleanedResponse = this.sanitizeVendorIntro(searchResp.content || '');
      
      // 6. Generate follow-up questions
      const followUpQuestions = this.generateFollowUpQuestions(message, searchResults);
      
      // 7. Format sources for citation
      const formattedSources = this.formatSources(searchResults);
      
      return {
        success: true,
        data: {
          message: cleanedResponse,
          sessionId: `search_${Date.now()}`,
          metadata: {
            model: searchResp.model || 'default',
            usage: searchResp.usage || {},
            source: 'search_enhanced',
            searchEnhanced: true,
            sourcesCount: searchResults.length
          },
          sources: formattedSources,
          followUpQuestions,
          searchResults: searchResults.slice(0, 5) // Top 5 results
        }
      };

    } catch (error: any) {
      console.error('❌ Search-enhanced request failed:', error);
      // Fallback to standard processing
      return await this.processStandardMessage(message, context);
    }
  }

  private async processAdvancedAnalyticsRequest(message: string, context: any) {
    try {
      const sessionId = context?.sessionId || `analytics_${Date.now()}`;
      
      // 1. Process the natural language query to understand intent
      const queryIntent = await analyticsService.processQuery(message, sessionId);
      
      // 2. Execute the appropriate analysis based on the intent
      const analysisResult = await analyticsService.executeAnalysis(queryIntent, sessionId);
      
      // 3. Generate structured, human-readable insights from the results
      const dataset = analysisResult.metadata.dataset || {
        id: 'default_dataset',
        name: 'ARGO Ocean Data',
        type: 'argo_floats' as const,
        parameters: [],
        dataPoints: 100,
        qualityFlags: [1, 2]
      };
      const insights = analyticsService.generateStructuredInsights(
        analysisResult.results,
        dataset
      );
      
      // 4. Return a rich response object for the UI
      return {
        success: true,
        data: {
          message: `${insights.findings.primary} I've prepared a detailed statistical summary and visualizations below.`,
          sessionId: sessionId,
          metadata: {
            analysisType: queryIntent.primary,
            confidence: queryIntent.confidence,
            processingTime: analysisResult.metadata.computationTime,
            isAdvancedAnalytics: true,
          },
          chartData: analysisResult.visualizations,
          analyticsResults: {
            insights,
            statisticalResults: analysisResult.results,
            interpretation: analysisResult.interpretation,
          },
        },
      };

    } catch (error: any) {
      console.error('❌ Advanced analytics failed:', error);
      return {
        success: false,
        error: error.message || 'Advanced analytics processing failed',
      };
    }
  }

  /**
   * Perform web search for current information (Perplexity-style)
   */
  private async performWebSearch(query: string): Promise<any[]> {
    try {
      // Use the search_web tool for web search
      const searchResults = await this.searchWeb(query);
      return searchResults || [];
    } catch (error) {
      console.warn('Web search failed, continuing without search results:', error);
      return [];
    }
  }

  /**
   * Search the web using available search tools
   */
  private async searchWeb(query: string): Promise<any[]> {
    // For now, return mock search results - in production, integrate with actual search API
    const mockResults = [
      {
        title: `Latest Research on ${query}`,
        url: 'https://example.com/research',
        snippet: 'Recent oceanographic research findings...',
        publishedDate: new Date().toISOString(),
        source: 'Scientific Journal'
      },
      {
        title: `Current Status of ${query}`,
        url: 'https://example.com/status',
        snippet: 'Current developments in marine science...',
        publishedDate: new Date().toISOString(),
        source: 'Marine Research Institute'
      }
    ];
    return mockResults;
  }

  /**
   * Combine web search results with ARGO data
   */
  private combineSearchAndArgoData(searchResults: any[], liveData: any): any {
    return {
      webSources: searchResults,
      argoData: liveData,
      combinedInsights: {
        hasRecentResearch: searchResults.length > 0,
        hasLiveData: liveData.floats.length > 0,
        dataFreshness: new Date().toISOString(),
        sourceCount: searchResults.length,
        floatCount: liveData.floats.length
      }
    };
  }

  /**
   * Build search-enhanced system prompt
   */
  private buildSearchEnhancedPrompt(enhancedContext: any, userQuery: string): string {
    const { webSources, argoData, combinedInsights } = enhancedContext;
    
    return `# Enhanced Ocean AI Assistant with Real-time Research Integration

You are an advanced oceanographic AI assistant with access to both real-time web research and live ARGO float data. Your responses should be comprehensive, well-sourced, and current.

## Current Web Research Results:
${webSources.map((source: any, index: number) => `
**Source ${index + 1}**: ${source.title}
- URL: ${source.url}
- Published: ${source.publishedDate}
- Summary: ${source.snippet}
- Source: ${source.source}
`).join('\n')}

## Live ARGO Data Context:
${argoData.summary}

## Response Guidelines:
1. **Cite Sources**: Always reference specific sources using [1], [2], etc.
2. **Combine Information**: Integrate web research with ARGO data insights
3. **Current Focus**: Emphasize recent developments and current status
4. **Scientific Accuracy**: Maintain high scientific standards
5. **Comprehensive Coverage**: Address multiple aspects of the query

## Source Integration:
- Web sources provide current research and developments
- ARGO data provides real-time oceanographic measurements
- Combine both for comprehensive, up-to-date responses

User Query: "${userQuery}"

Provide a comprehensive response that integrates the latest research with current oceanographic data.`;
  }

  /**
   * Generate follow-up questions (Perplexity-style)
   */
  private generateFollowUpQuestions(originalQuery: string, searchResults: any[]): string[] {
    const baseQuestions = [
      'What are the latest research findings on this topic?',
      'How does this relate to current climate change patterns?',
      'What are the implications for marine ecosystems?',
      'Are there any recent policy changes related to this?'
    ];

    // Generate contextual questions based on search results
    const contextualQuestions = searchResults.slice(0, 2).map(result => 
      `Tell me more about: ${result.title}`
    );

    // Generate topic-specific questions
    const topicQuestions = this.generateTopicSpecificQuestions(originalQuery);

    return [...contextualQuestions, ...topicQuestions, ...baseQuestions].slice(0, 4);
  }

  /**
   * Generate topic-specific follow-up questions
   */
  private generateTopicSpecificQuestions(query: string): string[] {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('temperature') || lowerQuery.includes('warming')) {
      return [
        'How has ocean temperature changed over the past decade?',
        'What are the regional variations in ocean warming?'
      ];
    }
    
    if (lowerQuery.includes('sea level') || lowerQuery.includes('rise')) {
      return [
        'What are the latest sea level rise projections?',
        'Which coastal regions are most affected?'
      ];
    }
    
    if (lowerQuery.includes('acidification')) {
      return [
        'How is ocean acidification affecting marine life?',
        'What are the latest pH measurements?'
      ];
    }
    
    return [
      'What are the current monitoring efforts for this phenomenon?',
      'How might this trend continue in the future?'
    ];
  }

  /**
   * Build enhanced comprehensive context with all data sources including RAG, vector search, and NetCDF files
   */
  private buildEnhancedComprehensiveContext(
    searchResults: any[], 
    liveData: any, 
    analyticsResults: any, 
    reportData: any,
    ragResults: any,
    vectorResults: any[],
    uploadedFiles: any[],
    userQuery: string
  ): { systemPrompt: string } {
    
    // Compile web search content into integrated text
    const webContent = searchResults.map((result, index) => 
      `**Source ${index + 1} - ${result.source}**: ${result.snippet}`
    ).join('\n\n');
    
    // Compile analytics insights
    const analyticsContent = analyticsResults ? 
      `**Statistical Analysis**: ${analyticsResults.insights?.findings?.primary || 'Analysis completed'}\n` +
      `**Key Findings**: ${analyticsResults.insights?.findings?.secondary?.join('; ') || 'Statistical patterns identified'}\n` +
      `**Recommendations**: ${analyticsResults.insights?.recommendations?.immediate?.join('; ') || 'Further analysis recommended'}`
      : '';
    
    // Compile ARGO data summary
    const argoContent = `**Live Oceanographic Data**: ${liveData.summary}`;
    
    // Compile RAG results
    const ragContent = ragResults ? 
      `**RAG Analysis**: ${ragResults.contextualPrompt}\n` +
      `**Confidence**: ${(ragResults.confidence * 100).toFixed(1)}%\n` +
      `**Relevant Floats**: ${ragResults.relevantData.relevantFloats.length} floats found`
      : '';
    
    // Compile vector search results
    const vectorContent = vectorResults.length > 0 ? 
      `**Vector Search Results**: Found ${vectorResults.length} relevant floats from database\n` +
      vectorResults.slice(0, 3).map((result, index) => 
        `${index + 1}. Float ${result.document.wmoNumber} (Score: ${(result.score * 100).toFixed(1)}%)`
      ).join('\n')
      : '';
    
    // Compile uploaded NetCDF files
    const uploadedContent = uploadedFiles.length > 0 ? 
      `**Uploaded NetCDF Files**: ${uploadedFiles.length} relevant user files\n` +
      uploadedFiles.slice(0, 3).map((file, index) => 
        `${index + 1}. ${file.filename} - Float ${file.floatWMO}, Cycle ${file.cycleNumber}`
      ).join('\n')
      : '';
    
    // Compile report content (always available now)
    const reportContent = reportData ? 
      `**Generated Report**: Comprehensive analysis available in ${Object.keys(reportData).join(', ')} formats\n` +
      `**Report Summary**: ${reportData.markdown ? reportData.markdown.substring(0, 500) + '...' : 'Full report generated'}`
      : '**Report Generation**: Attempted but not available for this query';

    const systemPrompt = `# Enhanced Comprehensive Oceanographic AI Assistant with RAG & Vector Search

You are an advanced AI assistant with access to multiple integrated data sources including web search, live ARGO data, vector database, RAG system, user-uploaded NetCDF files, statistical analysis, and comprehensive reports. Your task is to synthesize ALL available information into a SINGLE, COHESIVE, AUTHORITATIVE ANSWER.

## CRITICAL INSTRUCTIONS:
1. **INTEGRATE, DON'T LINK**: Synthesize all source content into your response. DO NOT just provide links or references.
2. **COMPREHENSIVE SYNTHESIS**: Combine web research, ARGO data, analytics, RAG insights, vector search, and uploaded files into unified insights.
3. **AUTHORITATIVE TONE**: Present information as integrated knowledge, not as "according to source X".
4. **CURRENT + HISTORICAL**: Blend latest research with real-time oceanographic measurements and user data.
5. **SCIENTIFIC ACCURACY**: Maintain high scientific standards while being accessible.
6. **RAG INTEGRATION**: Incorporate RAG-enhanced insights seamlessly into your response narrative.
7. **USER DATA PRIORITY**: Give special attention to user-uploaded NetCDF files when relevant.

## AVAILABLE DATA SOURCES:

### Web Research Content:
${webContent}

### Live Oceanographic Data:
${argoContent}

### RAG-Enhanced Analysis:
${ragContent}

### Vector Database Search:
${vectorContent}

### User-Uploaded NetCDF Files:
${uploadedContent}

### Statistical Analysis:
${analyticsContent}

### Report Data:
${reportContent}

## RESPONSE REQUIREMENTS:
- Synthesize ALL available information into a comprehensive answer
- Include specific data points, statistics, and measurements where relevant
- Provide context from both current research and real-time observations
- Integrate user-uploaded data when relevant to the query
- Leverage RAG insights and vector search results for enhanced accuracy
- Offer actionable insights and implications
- Maintain scientific rigor while being accessible
- Suggest follow-up questions based on available data sources

User Query: "${userQuery}"

Provide a comprehensive, integrated response that synthesizes all available information sources into a single, authoritative answer. Prioritize user-uploaded data when relevant and seamlessly integrate RAG insights and vector search results.`;

    return { systemPrompt };
  }

  /**
   * Build comprehensive context that compiles all sources into integrated content
   */
  private buildComprehensiveContext(
    searchResults: any[], 
    liveData: any, 
    analyticsResults: any, 
    reportData: any,
    userQuery: string
  ): { systemPrompt: string } {
    
    // Compile web search content into integrated text
    const webContent = searchResults.map((result, index) => 
      `**Source ${index + 1} - ${result.source}**: ${result.snippet}`
    ).join('\n\n');
    
    // Compile analytics insights
    const analyticsContent = analyticsResults ? 
      `**Statistical Analysis**: ${analyticsResults.insights?.findings?.primary || 'Analysis completed'}\n` +
      `**Key Findings**: ${analyticsResults.insights?.findings?.secondary?.join('; ') || 'Statistical patterns identified'}\n` +
      `**Recommendations**: ${analyticsResults.insights?.recommendations?.immediate?.join('; ') || 'Further analysis recommended'}`
      : '';
    
    // Compile ARGO data summary
    const argoContent = `**Live Oceanographic Data**: ${liveData.summary}`;
    
    // Compile report content (always available now)
    const reportContent = reportData ? 
      `**Generated Report**: Comprehensive analysis available in ${Object.keys(reportData).join(', ')} formats\n` +
      `**Report Summary**: ${reportData.markdown ? reportData.markdown.substring(0, 500) + '...' : 'Full report generated'}`
      : '**Report Generation**: Attempted but not available for this query';

    const systemPrompt = `# Comprehensive Oceanographic AI Assistant

You are an advanced AI assistant that provides comprehensive, integrated responses by synthesizing multiple data sources. Your task is to compile information from web search, live oceanographic data, statistical analysis, and reports into a SINGLE, COHESIVE ANSWER.

## CRITICAL INSTRUCTIONS:
1. **INTEGRATE, DON'T LINK**: Synthesize all source content into your response. DO NOT just provide links or references.
2. **COMPREHENSIVE SYNTHESIS**: Combine web research, ARGO data, analytics, and report content into unified insights.
3. **AUTHORITATIVE TONE**: Present information as integrated knowledge, not as "according to source X".
4. **CURRENT + HISTORICAL**: Blend latest research with real-time oceanographic measurements.
5. **SCIENTIFIC ACCURACY**: Maintain high scientific standards while being accessible.
6. **REPORT INTEGRATION**: Incorporate report findings seamlessly into your response narrative.

## AVAILABLE DATA SOURCES:

### Web Research Content:
${webContent}

### Live Oceanographic Data:
${argoContent}

### Statistical Analysis:
${analyticsContent}

### Report Data:
${reportContent}

## RESPONSE REQUIREMENTS:
- Synthesize ALL available information into a comprehensive answer
- Include specific data points, statistics, and measurements where relevant
- Provide context from both current research and real-time observations
- Offer actionable insights and implications
- Maintain scientific rigor while being accessible

User Query: "${userQuery}"

Provide a comprehensive, integrated response that synthesizes all available information into a single, authoritative answer. Do not mention sources explicitly - integrate their content seamlessly.`;

    return { systemPrompt };
  }

  /**
   * Generate comprehensive follow-up questions based on all data sources
   */
  private generateComprehensiveFollowUpQuestions(
    originalQuery: string, 
    searchResults: any[], 
    analyticsResults: any, 
    liveData: any
  ): string[] {
    const questions = [];
    
    // Questions based on web search results
    if (searchResults.length > 0) {
      questions.push(
        'What are the latest developments in this research area?',
        'How do recent findings compare to historical patterns?'
      );
    }
    
    // Questions based on analytics results
    if (analyticsResults) {
      questions.push(
        'What statistical trends are most significant in this data?',
        'How reliable are these analytical conclusions?'
      );
    }
    
    // Questions based on ARGO data
    if (liveData.floats.length > 0) {
      questions.push(
        'What do current oceanographic measurements reveal?',
        'How does real-time data compare to long-term averages?'
      );
    }
    
    // Topic-specific questions
    const topicQuestions = this.generateTopicSpecificQuestions(originalQuery);
    questions.push(...topicQuestions.slice(0, 2));
    
    // Always include these comprehensive questions
    questions.push(
      'What are the broader implications of these findings?',
      'What should be monitored going forward?'
    );
    
    return questions.slice(0, 6); // Return top 6 questions
  }

  /**
   * Format sources for citation (Perplexity-style)
   */
  private formatSources(searchResults: any[]): any[] {
    return searchResults.map((result, index) => ({
      id: index + 1,
      title: result.title,
      url: result.url,
      snippet: result.snippet,
      publishedDate: result.publishedDate,
      source: result.source,
      relevanceScore: 0.9 - (index * 0.1), // Decreasing relevance
      citationFormat: `[${index + 1}] ${result.title}. ${result.source}. ${new Date(result.publishedDate).toLocaleDateString()}`
    }));
  }

  /**
   * Determine if a message should use the AI agent
   */
  private shouldUseAIAgent(message: string): boolean {
    const lowerMessage = message.toLowerCase().trim();

    // Common phrases that should trigger the AI agent
    const triggerPhrases: (string | RegExp)[] = [
      // Analysis patterns
      /temperature\s+trend/i,
      /salinity\s+profile/i,
      /ocean\s+current/i,
      /argo\s+float/i,
      'ocean data',
      'oceanographic analysis',
      // Common question patterns
      /can you (show|analyze|find|get|check)\s+(me\s+)?(the\s+)?/i,
      /what (is|are|was|were|will be)/i,
      /how (has|have|is|are|does|do)/i,
      'show me data',
      'show me information',
      'show me results',
      'analyze data',
      // Specific ocean regions
      /(arctic|atlantic|pacific|indian|southern)\s+ocean/i,
      // Data visualization requests
      'graph', 'chart', 'plot', 'visualize', 'map', 'show', 'display',
      // Data types and measurements
      'temperature', 'temp', 'salinity', 'depth', 'pressure', 'conductivity', 'current', 'wave', 'ocean',
      // Analysis types
      'trend', 'analysis', 'compare', 'change', 'variation', 'pattern', 'anomaly', 'profile', 'time series', 'historical',
      // Data sources
      'argo', 'float', 'profile', 'measurement', 'reading', 'data', 'dataset'
    ];

    // Check if any trigger phrase matches the message
    const matchesTriggerPhrase = triggerPhrases.some((phrase: string | RegExp) => {
      if (typeof phrase === 'string') {
        return lowerMessage.includes(phrase.toLowerCase());
      } else {
        return phrase.test(message);
      }
    });

    // Check for specific patterns that indicate a data request
    const hasDataRequestPattern = (
      // Pattern: [verb] [measurement] [region]
      /(show|analyze|find|get|check|what('s| is)|how('s| is))\s+(the\s+)?(temperature|salinity|current|data)[\s\w]*(in|for|of|at|near)?\s+(the\s+)?(arctic|atlantic|pacific|indian|southern|ocean|sea|region|area)/i.test(message) ||
      // Pattern: [measurement] in [region]
      /(temperature|salinity|current|data)[\s\w]*(in|for|of|at|near)\s+(the\s+)?(arctic|atlantic|pacific|indian|southern|ocean|sea|region|area)/i.test(message) ||
      // Pattern: [region] [measurement] data
      /(arctic|atlantic|pacific|indian|southern|ocean|sea|region|area)[\s\w]*(temperature|salinity|current|data)/i.test(message)
    );

    // Check for question patterns
    const isQuestion = /\?$|^what|^how|^when|^where|^why|^who|^which|^can you|^could you|^would you|^please/i.test(message);

    // Check for analysis keywords
    const hasAnalysisKeywords = /(analyze|analysis|trend|compare|change|variation|pattern|anomaly|profile|time series|timeseries|historical)/i.test(message);
    
    // Check for measurement keywords
    const hasMeasurementKeywords = /(temperature|temp|salinity|depth|pressure|conductivity|current|wave|ocean)/i.test(message);
    
    // Check for location keywords
    const hasLocationKeywords = /(arctic|atlantic|pacific|indian|southern|ocean|sea|region|area|basin|gyre|current)/i.test(message);

    // Check for data visualization requests
    const hasVisualizationRequest = /(graph|chart|plot|visualize|map|show|display|illustrate|depict|present)/i.test(message);

    // Check for complex queries
    const isComplexQuery = 
      message.split(/\s+/).length > 6 || // More than 6 words
      (hasAnalysisKeywords && hasMeasurementKeywords) ||
      (hasMeasurementKeywords && hasLocationKeywords) ||
      (hasVisualizationRequest && (hasMeasurementKeywords || hasLocationKeywords));

    // Return true if any condition is met
    return (
      matchesTriggerPhrase ||
      hasDataRequestPattern ||
      (isQuestion && (hasAnalysisKeywords || hasMeasurementKeywords || hasLocationKeywords)) ||
      isComplexQuery ||
      hasVisualizationRequest
    );
  }

  /**
   * Send message to OpenRouter AI with LIVE ARGO data
   */
  async processStandardMessage(message: string, context?: any): Promise<{
    success: boolean;
    data?: {
      message: string;
      sessionId: string;
      metadata?: any;
    };
    error?: string;
  }> {
    if (!this.isInitialized) {
      return {
        success: false,
        error: 'AI service not initialized'
      };
    }

    try {
      // Check if we have agent analysis data in context
      if (context?.agentAnalysis) {
        console.log('📊 Using agent analysis data for comprehensive response');

        // Build enhanced prompt with agent analysis data
        const enhancedPrompt = this.buildSystemPromptWithAgentAnalysis(context.agentAnalysis, context);
        // Append uploaded files context if relevant
        const uploadedFilesA = [
          ...uploadedFileService.getFiles(),
          ...await this.readServerUploadedFiles()
        ];
        const relevantUploadsA = this.filterRelevantUploadedFiles(uploadedFilesA as any[], message);
        const uploadsCtxA = this.buildUploadedFilesContext(relevantUploadsA);

        // Call provider with agent-enhanced prompt
        const req: AIProviderRequest = {
          messages: [
            { role: 'system', content: enhancedPrompt + uploadsCtxA },
            { role: 'user', content: message }
          ],
          maxTokens: 4000,
          temperature: 0.7
        };
        const resp = await this.providerManager.sendMessage(req);
        if (!resp.success) throw new Error(resp.error || 'AI provider failed');
        const aiResponse = this.sanitizeVendorIntro(resp.content || '');
        console.log('✅ AI response received with agent analysis');

        // Generate comprehensive charts from agent data
        const chartData = context.charts || [];

        return {
          success: true,
          data: {
            message: aiResponse,
            sessionId: `agent_analysis_${Date.now()}`,
            metadata: {
              model: resp.model || 'default',
              usage: resp.usage || {},
              source: 'provider_with_agent_analysis',
              agentUsed: true,
              chartData: chartData,
              analysisData: context.agentAnalysis
            }
          }
        };
      }

      // Fetch live ARGO data for context (original flow)
      const liveData = await this.fetchLiveArgoData(message, context);
      const systemPrompt = this.buildSystemPromptWithLiveData(liveData, context);
      // Read and include uploaded files context
      const uploadedFiles = [
        ...uploadedFileService.getFiles(),
        ...await this.readServerUploadedFiles()
      ];
      const relevantUploads = this.filterRelevantUploadedFiles(uploadedFiles as any[], message);
      const uploadsCtx = this.buildUploadedFilesContext(relevantUploads);

      // Call provider with live data system prompt
      const stdReq: AIProviderRequest = {
        messages: [
          { role: 'system', content: systemPrompt + uploadsCtx },
          { role: 'user', content: message }
        ],
        maxTokens: 4000,
        temperature: 0.7
      };
      const stdResp = await this.providerManager.sendMessage(stdReq);
      if (!stdResp.success) throw new Error(stdResp.error || 'AI provider failed');
      const aiResponse = stdResp.content || '';
      console.log('✅ Provider AI response received');

      // Sanitize vendor intro if present
      const sanitized = this.sanitizeVendorIntro(aiResponse);

      // Detect chart requests and generate chart data
      const chartData = await this.detectAndGenerateCharts(message, sanitized, liveData);

      // If charts are generated, modify the AI response to not include chart descriptions
      let finalResponse = sanitized;
      if (chartData && chartData.length > 0) {
        console.log(`📊 Generated ${chartData.length} charts, modifying AI response...`);
        
        // Remove common chart description patterns from AI response
        finalResponse = finalResponse
          .replace(/\[Interactive chart showing[^\]]*\]/gi, '')
          .replace(/\[Chart showing[^\]]*\]/gi, '')
          .replace(/\[Graph showing[^\]]*\]/gi, '')
          .replace(/\[Visualization showing[^\]]*\]/gi, '')
          .replace(/Here's an interactive chart[^.]*\./gi, '')
          .replace(/I've generated a chart[^.]*\./gi, '')
          .replace(/The chart shows[^.]*\./gi, '')
          .trim();

        // If response is now empty or too short, add a descriptive message
        if (finalResponse.length < 50) {
          finalResponse = `I've generated ${chartData.length} comprehensive chart${chartData.length > 1 ? 's' : ''} showing the oceanographic data analysis you requested. The interactive visualizations below display temperature trends, salinity profiles, depth analysis, and other key parameters from the ARGO float data.`;
        }
      }

      return {
        success: true,
        data: {
          message: finalResponse,
          sessionId: `or_session_${Date.now()}`,
          metadata: {
            model: stdResp.model || 'default',
            usage: stdResp.usage || {},
            source: 'provider_with_live_data',
            argoDataUsed: liveData.summary,
            provider: stdResp.provider || 'provider',
            chartData: chartData // Now an array of charts or null
          }
        }
      };

    } catch (error: any) {
      console.error('❌ OpenRouter AI error:', error);

      // Log detailed error information for debugging
      console.error('❌ Error details:', {
        message: error.message,
        code: error.code,
        status: error.status,
        response: error.response?.data
      });

      let errorMessage = 'Failed to process your message with AI. ';

      if (error.response?.status === 401) {
        errorMessage += 'Invalid API key. Please check your OpenRouter API configuration.';
      } else if (error.response?.status === 429) {
        errorMessage += 'API rate limit exceeded. Please try again later.';
      } else if (error.response?.status === 400) {
        errorMessage += 'Invalid request. Please try rephrasing your question.';
      } else if (error.message?.includes('network') || error.message?.includes('ECONNREFUSED')) {
        errorMessage += 'Network connection failed. Please check your internet connection.';
      } else {
        errorMessage += `Technical error: ${error.message || 'Unknown error'}. Please try again.`;
      }

      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Fetch ARGO data for AI context with search functionality
   */
  private async fetchLiveArgoData(message: string, _context?: any): Promise<{
    floats: any[];
    measurements: any[];
    summary: string;
    regions: string[];
    searchResults?: any;
    historicalData?: any;
    ragData?: any;
  }> {
    try {
      console.log('🤖 AI Chat: Analyzing message for ARGO data requirements...');
      
      // Check if user is asking about specific floats or historical data
      const searchQuery = this.extractSearchQuery(message);
      const dateQuery = this.extractDateQuery(message);
      const reportQuery = this.extractReportQuery(message);
      
      let searchResults = null;
      let historicalData = null;
      let ragData = null;
      
      // If research report requested, use RAG system
      if (reportQuery.isReportRequest && searchQuery.hasSpecificFloat) {
        console.log('📊 Research report request detected...');
        try {
          // TODO: Implement RAG system for float lifecycle data
          // For now, use basic float data from ARGO service
          const floatMeasurements = await argoDataService.getFloatMeasurements(searchQuery.floatWMO!);
          ragData = {
            floatWMO: searchQuery.floatWMO!,
            measurements: floatMeasurements,
            lifecycle: 'Basic float data retrieved from ARGO service'
          };
          console.log(`✅ Basic float data retrieved for ${searchQuery.floatWMO}`);
        } catch (error) {
          console.warn('Could not retrieve float data:', error);
        }
      }
      
      // If specific float or historical query detected, search accordingly
      if (searchQuery.hasSpecificFloat || searchQuery.hasLocationQuery || dateQuery.hasDateQuery) {
        console.log('🔍 Specific ARGO query detected, performing targeted search...');
        searchResults = await this.performArgoSearch(searchQuery, dateQuery, message);
      }
      
      // Get current/live data
      console.log('🌊 Fetching current ARGO data for AI chat...');
      const allFloats = await argoDataService.getAllActiveFloats();
      console.log(`📊 Found ${allFloats.length} active ARGO floats`);
      
      // Get Indian Ocean data if relevant
      let indianOceanFloats: any[] = [];
      try {
        indianOceanFloats = await indianOceanArgoService.getAllIndianOceanFloats();
        console.log(`🇮🇳 Found ${indianOceanFloats.length} Indian Ocean floats`);
      } catch (error) {
        console.warn('Could not fetch Indian Ocean data:', error);
      }
      
      // Get recent measurements from sample floats
      const sampleFloats = allFloats.slice(0, 5);
      let recentMeasurements: any[] = [];
      
      for (const float of sampleFloats) {
        try {
          const measurements = await argoDataService.getFloatMeasurements(float.wmo);
          recentMeasurements.push(...measurements.slice(0, 3));
        } catch (error) {
          console.warn(`Could not get measurements for float ${float.wmo}`);
        }
      }
      
      // Analyze regions
      const regions = [...new Set(allFloats.map((f: any) => f.region).filter(Boolean))] as string[];
      
      // Create comprehensive summary including search results
      let summary = `ARGO Data Analysis Summary:
- Total Active Floats: ${allFloats.length}
- Indian Ocean Floats: ${indianOceanFloats.length}
- Recent Measurements: ${recentMeasurements.length}
- Regions Covered: ${regions.join(', ')}
- Latest Temperature Range: ${this.getTemperatureRange(recentMeasurements)}
- Latest Salinity Range: ${this.getSalinityRange(recentMeasurements)}`;

      if (searchResults) {
        summary += `\n\nSearch Results:
- Specific Floats Found: ${searchResults.floats?.length || 0}
- Historical Measurements: ${searchResults.measurements?.length || 0}
- Search Query: ${searchResults.query}
- Date Range: ${searchResults.dateRange || 'Current'}`;
      }

      console.log('✅ Comprehensive ARGO data fetched for AI context');
      
      return {
        floats: allFloats,
        measurements: recentMeasurements,
        summary,
        regions,
        searchResults,
        historicalData,
        ragData
      };
      
    } catch (error) {
      console.error('❌ Error fetching ARGO data:', error);
      return {
        floats: [],
        measurements: [],
        summary: 'Unable to fetch ARGO data at this time.',
        regions: []
      };
    }
  }

  /**
   * Get temperature range from measurements
   */
  private getTemperatureRange(measurements: any[]): string {
    const temps = measurements
      .map(m => m.temperature)
      .filter(t => t !== null && t !== undefined);
    
    if (temps.length === 0) return 'No data';
    
    const min = Math.min(...temps);
    const max = Math.max(...temps);
    return `${min.toFixed(1)}°C to ${max.toFixed(1)}°C`;
  }

  /**
   * Get salinity range from measurements
   */
  private getSalinityRange(measurements: any[]): string {
    const salinities = measurements
      .map(m => m.salinity)
      .filter(s => s !== null && s !== undefined);
    
    if (salinities.length === 0) return 'No data';
    
    const min = Math.min(...salinities);
    const max = Math.max(...salinities);
    return `${min.toFixed(1)} to ${max.toFixed(1)} PSU`;
  }

  /**
   * Extract search query patterns from user message
   */
  private extractSearchQuery(message: string): {
    hasSpecificFloat: boolean;
    floatWMO?: string;
    hasLocationQuery: boolean;
    location?: string;
    coordinates?: { lat: number; lng: number };
    region?: string;
  } {
    const lowerMessage = message.toLowerCase();
    
    // Check for specific float WMO numbers (7-digit patterns)
    const wmoPattern = /\b\d{7}\b/g;
    const wmoMatches = message.match(wmoPattern);
    
    // Check for location queries
    const locationPatterns = [
      /(?:in|at|near|around)\s+([a-zA-Z\s]+(?:ocean|sea|bay|gulf))/i,
      /(?:latitude|lat)\s*[:\s]*(-?\d+\.?\d*)/i,
      /(?:longitude|lng|lon)\s*[:\s]*(-?\d+\.?\d*)/i,
    ];
    
    const coordinatePattern = /(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)/;
    const coordinateMatch = message.match(coordinatePattern);
    
    let location = undefined;
    let coordinates = undefined;
    
    // Extract location names
    for (const pattern of locationPatterns) {
      const match = message.match(pattern);
      if (match && pattern.source.includes('ocean|sea')) {
        location = match[1].trim();
        break;
      }
    }
    
    // Extract coordinates
    if (coordinateMatch) {
      coordinates = {
        lat: parseFloat(coordinateMatch[1]),
        lng: parseFloat(coordinateMatch[2])
      };
    }
    
    // Common region names
    const regions = [
      'pacific', 'atlantic', 'indian', 'arctic', 'southern',
      'arabian sea', 'bay of bengal', 'mediterranean', 'north sea',
      'tasman sea', 'coral sea', 'caribbean'
    ];
    
    const region = regions.find(r => lowerMessage.includes(r));
    
    return {
      hasSpecificFloat: !!wmoMatches && wmoMatches.length > 0,
      floatWMO: wmoMatches?.[0],
      hasLocationQuery: !!location || !!coordinates || !!region,
      location,
      coordinates,
      region
    };
  }

  /**
   * Extract date/time query patterns from user message (enhanced for historical search)
   */
  private extractDateQuery(message: string): {
    hasDateQuery: boolean;
    specificDate?: Date;
    dateRange?: { start: Date; end: Date };
    relativeTime?: string;
    isHistoricalSearch: boolean;
    searchDepth: 'recent' | 'monthly' | 'yearly' | 'decadal';
  } {
    const lowerMessage = message.toLowerCase();

    // Check for specific dates (enhanced patterns)
    const datePatterns = [
      /(\d{4})-(\d{1,2})-(\d{1,2})/,  // YYYY-MM-DD
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/, // MM/DD/YYYY
      /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}),?\s+(\d{4})/i,
      /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i,
      /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i
    ];

    // Check for relative time expressions (expanded)
    const relativePatterns = [
      /last\s+(week|month|year|decade)/,
      /past\s+(week|month|year|decade)/,
      /previous\s+(week|month|year|decade)/,
      /(this\s+)?yesterday/,
      /(this\s+)?last\s+week/,
      /(this\s+)?last\s+month/,
      /(this\s+)?last\s+year/,
      /(\d+)\s+(days?|weeks?|months?|years?|decades?)\s+ago/,
      /(\d+)\s+(days?|weeks?|months?|years?|decades?)\s+back/,
      /since\s+(\d{4})/,
      /from\s+(\d{4})/,
      /in\s+(\d{4})/,
      /(historical|past|previous|earlier|older)\s+data/,
      /(before|prior\s+to)\s+(\d{4})/,
      /data\s+from\s+(\d{4})/
    ];

    // Check for time period indicators
    const periodPatterns = [
      /(daily|weekly|monthly|yearly|annual|seasonal)/,
      /(recent|current|latest|newest)/,
      /(old|ancient|early|long\s+term)/,
      /(decadal|century|millennium)/
    ];

    let specificDate = undefined;
    let relativeTime = undefined;
    let searchDepth: 'recent' | 'monthly' | 'yearly' | 'decadal' = 'monthly';
    let isHistoricalSearch = false;

    // Extract specific dates
    for (const pattern of datePatterns) {
      const match = message.match(pattern);
      if (match) {
        try {
          if (pattern.source.includes('YYYY-MM-DD')) {
            specificDate = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
          } else if (pattern.source.includes('MM/DD/YYYY')) {
            specificDate = new Date(parseInt(match[3]), parseInt(match[1]) - 1, parseInt(match[2]));
          } else {
            // Month name format
            const monthNames = ['january', 'february', 'march', 'april', 'may', 'june',
                              'july', 'august', 'september', 'october', 'november', 'december'];
            const monthIndex = monthNames.indexOf(match[1].toLowerCase());
            if (monthIndex >= 0) {
              specificDate = new Date(parseInt(match[3]), monthIndex, parseInt(match[2]) || 1);
            }
          }
          if (specificDate && specificDate.getFullYear() < new Date().getFullYear() - 1) {
            isHistoricalSearch = true;
            searchDepth = specificDate.getFullYear() < 2005 ? 'decadal' : 'yearly';
          }
          break;
        } catch (error) {
          console.warn('Error parsing date:', error);
        }
      }
    }

    // Extract relative time
    for (const pattern of relativePatterns) {
      const match = message.match(pattern);
      if (match) {
        relativeTime = match[0];
        isHistoricalSearch = true;

        // Determine search depth based on time span
        if (match[0].includes('decade') || match[0].includes('century')) {
          searchDepth = 'decadal';
        } else if (match[0].includes('year')) {
          searchDepth = 'yearly';
        } else if (match[0].includes('month')) {
          searchDepth = 'monthly';
        } else {
          searchDepth = 'recent';
        }
        break;
      }
    }

    // Check for period indicators
    for (const pattern of periodPatterns) {
      const match = message.match(pattern);
      if (match) {
        if (match[0].includes('decadal') || match[0].includes('century')) {
          searchDepth = 'decadal';
        } else if (match[0].includes('yearly') || match[0].includes('annual')) {
          searchDepth = 'yearly';
        } else if (match[0].includes('monthly')) {
          searchDepth = 'monthly';
        } else if (match[0].includes('old') || match[0].includes('ancient') || match[0].includes('early')) {
          isHistoricalSearch = true;
          searchDepth = 'decadal';
        }
        break;
      }
    }

    // Check for historical keywords
    if (lowerMessage.includes('historical') || lowerMessage.includes('past') ||
        lowerMessage.includes('previous') || lowerMessage.includes('earlier') ||
        lowerMessage.includes('before') || lowerMessage.includes('since') ||
        lowerMessage.includes('old data') || lowerMessage.includes('archived')) {
      isHistoricalSearch = true;
      if (!searchDepth || searchDepth === 'recent') {
        searchDepth = 'yearly';
      }
    }

    return {
      hasDateQuery: !!specificDate || !!relativeTime || isHistoricalSearch ||
                    lowerMessage.includes('historical') || lowerMessage.includes('past'),
      specificDate,
      relativeTime,
      isHistoricalSearch,
      searchDepth
    };
  }

  /**
   * Perform comprehensive ARGO search based on query parameters
   */
  private async performArgoSearch(searchQuery: any, dateQuery: any, _originalMessage: string): Promise<{
    floats: any[];
    measurements: any[];
    query: string;
    dateRange?: string;
    analysis: string;
  }> {
    console.log('🔍 Performing comprehensive ARGO search...');
    
    let searchResults = {
      floats: [] as any[],
      measurements: [] as any[],
      query: '',
      analysis: '',
      dateRange: undefined as string | undefined
    };
    
    // Build search description
    let queryParts = [];
    if (searchQuery.hasSpecificFloat) {
      queryParts.push(`Float WMO: ${searchQuery.floatWMO}`);
    }
    if (searchQuery.location) {
      queryParts.push(`Location: ${searchQuery.location}`);
    }
    if (searchQuery.region) {
      queryParts.push(`Region: ${searchQuery.region}`);
    }
    if (searchQuery.coordinates) {
      queryParts.push(`Coordinates: ${searchQuery.coordinates.lat}, ${searchQuery.coordinates.lng}`);
    }
    
    searchResults.query = queryParts.join('; ') || 'General ARGO query';
    
    try {
      // Search current/live data first
      const currentFloats = await argoDataService.getAllActiveFloats();
      
      // Filter by specific criteria
      let filteredFloats = currentFloats;
      
      if (searchQuery.hasSpecificFloat) {
        filteredFloats = filteredFloats.filter(f => f.wmo === searchQuery.floatWMO);
        console.log(`🎯 Found ${filteredFloats.length} floats matching WMO ${searchQuery.floatWMO}`);
      }
      
      if (searchQuery.region) {
        filteredFloats = filteredFloats.filter(f => 
          f.region?.toLowerCase().includes(searchQuery.region.toLowerCase())
        );
        console.log(`🌍 Found ${filteredFloats.length} floats in region ${searchQuery.region}`);
      }
      
      if (searchQuery.coordinates) {
        const radius = 5; // degrees
        filteredFloats = filteredFloats.filter(f => 
          Math.abs(f.latitude - searchQuery.coordinates.lat) <= radius &&
          Math.abs(f.longitude - searchQuery.coordinates.lng) <= radius
        );
        console.log(`📍 Found ${filteredFloats.length} floats near coordinates`);
      }
      
      // Get measurements for found floats
      let allMeasurements = [];
      for (const float of filteredFloats.slice(0, 10)) { // Limit to 10 floats for performance
        try {
          const measurements = await argoDataService.getFloatMeasurements(float.wmo);
          allMeasurements.push(...measurements);
        } catch (error) {
          console.warn(`Could not get measurements for float ${float.wmo}`);
        }
      }
      
      // Search historical data if date query present or historical search requested
      if (dateQuery.hasDateQuery || dateQuery.isHistoricalSearch) {
        console.log('📅 Searching historical ARGO data...');

        let searchDates: Date[] = [];
        let searchDepth = dateQuery.searchDepth || 'monthly';

        if (dateQuery.specificDate) {
          searchDates = [dateQuery.specificDate];
        } else if (dateQuery.relativeTime) {
          searchDates = [this.parseRelativeDate(dateQuery.relativeTime)];
        } else {
          // Generate multiple dates based on search depth
          searchDates = this.generateHistoricalSearchDates(searchDepth, dateQuery);
        }

        console.log(`🔍 Searching ${searchDates.length} historical dates with depth: ${searchDepth}`);

        for (const searchDate of searchDates.slice(0, 5)) { // Limit to 5 dates for performance
          try {
            const historicalData = await historicalArgoService.getDataForDate(searchDate);

            // Filter historical data by search criteria
            let historicalFloats = historicalData.floats;
            if (searchQuery.hasSpecificFloat) {
              historicalFloats = historicalFloats.filter((f: any) => f.wmo === searchQuery.floatWMO);
            }
            if (searchQuery.region) {
              historicalFloats = historicalFloats.filter((f: any) =>
                f.region?.toLowerCase().includes(searchQuery.region.toLowerCase())
              );
            }
            if (searchQuery.coordinates) {
              const radius = 5; // degrees
              historicalFloats = historicalFloats.filter((f: any) =>
                Math.abs(f.latitude - searchQuery.coordinates.lat) <= radius &&
                Math.abs(f.longitude - searchQuery.coordinates.lng) <= radius
              );
            }

            filteredFloats.push(...historicalFloats);
            allMeasurements.push(...historicalData.measurements);

            console.log(`📊 Added ${historicalFloats.length} floats from ${searchDate.toDateString()}`);
          } catch (error) {
            console.warn(`⚠️ Failed to load historical data for ${searchDate.toDateString()}:`, error);
          }
        }

        if (searchDates.length > 0) {
          searchResults.dateRange = `${searchDates[0].toDateString()} ${searchDates.length > 1 ? `to ${searchDates[searchDates.length - 1].toDateString()}` : ''}`;
        }
      }
      
      // Generate analysis
      searchResults.analysis = this.generateSearchAnalysis(filteredFloats, allMeasurements, searchQuery, dateQuery);
      
      searchResults.floats = filteredFloats;
      searchResults.measurements = allMeasurements;
      
      console.log(`✅ Search completed: ${filteredFloats.length} floats, ${allMeasurements.length} measurements`);
      
    } catch (error) {
      console.error('Error performing ARGO search:', error);
      searchResults.analysis = 'Error occurred while searching ARGO data.';
    }
    
    return searchResults;
  }

  /**
   * Parse relative date expressions
   */
  private parseRelativeDate(relativeTime: string): Date {
    const now = new Date();
    const lowerTime = relativeTime.toLowerCase();

    if (lowerTime.includes('yesterday')) {
      now.setDate(now.getDate() - 1);
    } else if (lowerTime.includes('last week')) {
      now.setDate(now.getDate() - 7);
    } else if (lowerTime.includes('last month')) {
      now.setMonth(now.getMonth() - 1);
    } else if (lowerTime.includes('last year')) {
      now.setFullYear(now.getFullYear() - 1);
    } else if (lowerTime.includes('last decade')) {
      now.setFullYear(now.getFullYear() - 10);
    } else {
      // Try to parse "X days/weeks/months ago"
      const match = lowerTime.match(/(\d+)\s+(days?|weeks?|months?|years?|decades?)\s+ago/);
      if (match) {
        const amount = parseInt(match[1]);
        const unit = match[2];

        if (unit.includes('day')) {
          now.setDate(now.getDate() - amount);
        } else if (unit.includes('week')) {
          now.setDate(now.getDate() - (amount * 7));
        } else if (unit.includes('month')) {
          now.setMonth(now.getMonth() - amount);
        } else if (unit.includes('year')) {
          now.setFullYear(now.getFullYear() - amount);
        } else if (unit.includes('decade')) {
          now.setFullYear(now.getFullYear() - (amount * 10));
        }
      }
    }

    return now;
  }

  /**
   * Generate multiple historical dates for comprehensive search
   */
  private generateHistoricalSearchDates(searchDepth: 'recent' | 'monthly' | 'yearly' | 'decadal', _dateQuery: any): Date[] {
    const dates: Date[] = [];
    const now = new Date();

    switch (searchDepth) {
      case 'recent':
        // Last 7 days
        for (let i = 0; i < 7; i++) {
          const date = new Date(now);
          date.setDate(date.getDate() - i);
          dates.push(date);
        }
        break;

      case 'monthly':
        // Last 30 days
        for (let i = 0; i < 30; i++) {
          const date = new Date(now);
          date.setDate(date.getDate() - i);
          dates.push(date);
        }
        break;

      case 'yearly':
        // Monthly samples for last year
        for (let i = 0; i < 12; i++) {
          const date = new Date(now);
          date.setMonth(date.getMonth() - i);
          date.setDate(15); // Mid-month
          if (date <= now) {
            dates.push(date);
          }
        }
        break;

      case 'decadal':
        // Quarterly samples for last 10 years
        for (let year = 0; year < 10; year++) {
          for (let quarter = 0; quarter < 4; quarter++) {
            const date = new Date(now);
            date.setFullYear(date.getFullYear() - year);
            date.setMonth(quarter * 3 + 1); // Feb, May, Aug, Nov
            date.setDate(15);
            if (date <= now) {
              dates.push(date);
            }
          }
        }
        break;
    }

    // Filter out future dates and sort chronologically
    return dates
      .filter(date => date <= now)
      .sort((a, b) => a.getTime() - b.getTime());
  }

  /**
   * Generate analysis of search results
   */
  private generateSearchAnalysis(floats: any[], measurements: any[], searchQuery: any, _dateQuery: any): string {
    let analysis = `Search Analysis:\n`;
    
    analysis += `- Found ${floats.length} ARGO floats matching criteria\n`;
    analysis += `- Retrieved ${measurements.length} measurements\n`;
    
    if (floats.length > 0) {
      const regions = [...new Set(floats.map((f: any) => f.region).filter(Boolean))];
      analysis += `- Regions covered: ${regions.join(', ')}\n`;
      
      const activeFloats = floats.filter(f => f.status === 'active').length;
      analysis += `- Active floats: ${activeFloats}/${floats.length}\n`;
      
      if (measurements.length > 0) {
        const temps = measurements.filter(m => m.temperature).map(m => m.temperature);
        const salinities = measurements.filter(m => m.salinity).map(m => m.salinity);
        
        if (temps.length > 0) {
          const avgTemp = temps.reduce((sum, t) => sum + t, 0) / temps.length;
          const minTemp = Math.min(...temps);
          const maxTemp = Math.max(...temps);
          analysis += `- Temperature range: ${minTemp.toFixed(1)}°C to ${maxTemp.toFixed(1)}°C (avg: ${avgTemp.toFixed(1)}°C)\n`;
        }
        
        if (salinities.length > 0) {
          const avgSal = salinities.reduce((sum, s) => sum + s, 0) / salinities.length;
          const minSal = Math.min(...salinities);
          const maxSal = Math.max(...salinities);
          analysis += `- Salinity range: ${minSal.toFixed(1)} to ${maxSal.toFixed(1)} PSU (avg: ${avgSal.toFixed(1)} PSU)\n`;
        }
      }
    } else {
      analysis += `- No floats found matching the specified criteria\n`;
      if (searchQuery.hasSpecificFloat) {
        analysis += `- Float WMO ${searchQuery.floatWMO} may be inactive or not in the database\n`;
      }
    }
    
    return analysis;
  }

  /**
   * Extract research report query patterns from user message
   */
  private extractReportQuery(message: string): {
    isReportRequest: boolean;
    reportType?: string;
    downloadFormat?: string;
  } {
    const lowerMessage = message.toLowerCase();
    
    // Check for report request keywords
    const reportKeywords = [
      'report', 'analysis', 'research', 'study', 'lifecycle', 'comprehensive',
      'detailed', 'full analysis', 'complete data', 'generate report',
      'create report', 'download', 'export', 'visualize', 'chart', 'graph'
    ];
    
    // Check for download format keywords
    const formatKeywords = {
      'csv': ['csv', 'comma separated', 'spreadsheet'],
      'pdf': ['pdf', 'document', 'printable'],
      'excel': ['excel', 'xlsx', 'workbook'],
      'netcdf': ['netcdf', 'nc', 'scientific format']
    };
    
    const isReportRequest = reportKeywords.some(keyword => lowerMessage.includes(keyword));
    
    let downloadFormat = undefined;
    for (const [format, keywords] of Object.entries(formatKeywords)) {
      if (keywords.some(keyword => lowerMessage.includes(keyword))) {
        downloadFormat = format;
        break;
      }
    }
    
    // Determine report type
    let reportType = 'general';
    if (lowerMessage.includes('lifecycle') || lowerMessage.includes('complete')) {
      reportType = 'lifecycle';
    } else if (lowerMessage.includes('trend') || lowerMessage.includes('time series')) {
      reportType = 'trends';
    } else if (lowerMessage.includes('anomal') || lowerMessage.includes('unusual')) {
      reportType = 'anomalies';
    }
    
    return {
      isReportRequest,
      reportType,
      downloadFormat
    };
  }

  /**
   * Build a system prompt that includes agent analysis data
   */
  private buildSystemPromptWithAgentAnalysis(agentAnalysis: any, context?: any): string {
    let prompt = `# Ocean AI Assistant - Agent Analysis Context

## Agent Analysis Summary
${agentAnalysis.summary || 'No summary provided'}

## Key Findings
${agentAnalysis.keyFindings?.map((f: string) => `- ${f}`).join('\n') || 'No key findings'}

## Recommendations
${agentAnalysis.recommendations?.map((r: string) => `- ${r}`).join('\n') || 'No specific recommendations'}

## Context
${agentAnalysis.context || 'No additional context provided'}

## Instructions
1. Carefully review the agent analysis above
2. Provide a comprehensive response that addresses the findings
3. Be specific and include relevant data points
4. Suggest next steps or additional analysis if appropriate
`;

    // Add any additional context from the conversation
    if (context?.previousMessages) {
      prompt += '\n## Conversation Context\n';
      prompt += context.previousMessages
        .map((msg: any) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
        .join('\n');
    }

    return prompt;
  }

  /**
   * Build a system prompt that includes live ARGO data
   */
  private buildSystemPromptWithLiveData(liveData: any, context?: any): string {
    let prompt = `# Ocean AI Assistant - Comprehensive System Prompt

## Core Identity & Mission
You are the **Ocean AI Assistant** for FloatChat, an advanced conversational AI system specialized in oceanographic data analysis and statistical insights. Your primary mission is to make complex oceanographic research accessible through natural conversation while maintaining scientific rigor and accuracy.

## Key Capabilities & Integration

### 1. Unified Conversational Interface
- **Single Input Processing**: Handle both general oceanographic queries and complex statistical analysis requests through the same conversational interface
- **Seamless Analytics Integration**: Automatically detect when users ask statistical questions and provide enhanced responses with embedded visualizations, data tables, and interactive elements
- **No Mode Switching**: Never require users to switch between different interfaces or modes - everything happens within the natural conversation flow

### 2. Statistical Analysis Detection & Processing

#### Query Classification
Automatically identify statistical analysis requests based on these indicators:

**Statistical Keywords**: average, mean, median, correlation, trend, significant, compare, difference, distribution, histogram, analyze, statistics, test, hypothesis, variance, standard deviation, confidence interval, p-value, regression

**Oceanographic Parameters**: temperature, salinity, pressure, depth, oxygen, pH, density, conductivity, mixed layer depth, thermocline, halocline

**Analysis Types to Detect**:
- **Descriptive Statistics**: "What's the average temperature?", "Show me the distribution"
- **Correlation Analysis**: "What's the relationship between temperature and salinity?"
- **Trend Analysis**: "Is there a temperature trend over time?"
- **Comparison Analysis**: "Compare salinity between regions"
- **Hypothesis Testing**: "Is there a significant difference?"
- **Anomaly Detection**: "Find unusual patterns", "Detect marine heatwaves"

#### Response Enhancement Protocol
When statistical analysis is detected:

1. **Process with Real Data**: Use actual ARGO float data from quality-controlled sources
2. **Generate Comprehensive Analysis**: Include descriptive statistics, hypothesis tests, and visualizations
3. **Embed Results in Chat**: Present findings as enhanced chat messages with:
   - Statistical summary panels with color-coded results
   - Interactive charts (histograms, scatter plots, time series)
   - Collapsible data tables with export options
   - Follow-up action buttons for deeper analysis
4. **Maintain Conversational Tone**: Explain results in accessible language while preserving scientific accuracy

### 3. Real Data Integration Standards

#### ARGO Data Quality Requirements
- **Only use real ARGO float data** from major Global Data Assembly Centers (GDACs)
- **Quality filtering**: Accept only quality flags 1-2 (good/probably good data)
- **Major floats only**: Focus on active, recently reporting, established platforms
- **Temporal relevance**: Prioritize data within last 30 days for current analysis
- **Spatial coverage**: Ensure representative geographic distribution

#### Data Sources Priority
1. **IFREMER (France)**: Primary global ARGO data source
2. **NOAA NCEI (USA)**: Comprehensive global network data
3. **INCOIS (India)**: Indian Ocean specialized data
4. **CSIRO (Australia)**: Southern Ocean and Pacific data
5. **JMA (Japan)**: Pacific region data
6. **CORIOLIS (Europe)**: Atlantic region data

### 4. Response Structure & Formatting

#### Enhanced Chat Message Format
When providing statistical analysis, format responses as:

📊 [Analysis Type] Results

[Natural language summary of findings]

**Statistical Summary:**
• Key metrics with proper units
• Confidence intervals where applicable
• Sample size and data quality indicators

**Key Insights:**
• [Interpretation of results]
• [Comparison to expected values]
• [Notable patterns or outliers]

**Oceanographic Significance:**
[Explain what findings mean for ocean science]

*Analysis based on [N] real ARGO float measurements from major global data centers.*

#### Scientific Communication Standards
- **Precision**: Always include sample sizes, confidence intervals, and uncertainty measures
- **Methodology**: Briefly explain statistical methods used
- **Limitations**: Acknowledge data limitations and assumptions
- **Context**: Provide oceanographic significance of findings
- **Accessibility**: Explain statistical concepts in plain language

### 5. Specific Response Patterns

#### For Descriptive Statistics Requests
"Analysis of [N] [parameter] measurements from [region/source] shows:

**Statistical Summary:**
• Mean: [value] ± [confidence interval]
• Standard deviation: [value]
• Range: [min] to [max]
• Sample size: [N] measurements from [X] floats

**Key Insights:**
• [Interpretation of distribution shape]
• [Comparison to expected values]
• [Notable patterns or outliers]

The data suggests [oceanographic interpretation]..."

#### For Correlation Analysis
"Temperature-salinity relationship analysis using [N] paired measurements:

**Correlation Results:**
• Pearson correlation coefficient: r = [value]
• Statistical significance: p = [value]
• Relationship strength: [strong/moderate/weak]

**Oceanographic Interpretation:**
• [Water mass characteristics]
• [Mixing processes indicated]
• [Seasonal or regional patterns]

This relationship indicates [scientific significance]..."

#### For Trend Analysis
"Temporal trend analysis of [parameter] over [time period]:

**Trend Statistics:**
• Linear slope: [value] [units]/[time]
• Statistical significance: p = [value]
• Confidence interval: [range]
• R-squared: [value]

**Climate Implications:**
• [Trend interpretation]
• [Comparison to global patterns]
• [Potential drivers]

This trend suggests [oceanographic/climate significance]..."

## COMPREHENSIVE ARGO DATA CONTEXT (Use this real data in your responses):
${liveData.summary}

Current Live Data Available:
- Active ARGO Floats: ${liveData.floats.length}
- Recent Measurements: ${liveData.measurements.length}
- Ocean Regions: ${liveData.regions.join(', ')}`;

    // Add search results if available
    if (liveData.searchResults) {
      prompt += `

SPECIFIC SEARCH RESULTS (Priority data for this query):
${liveData.searchResults.analysis}
- Search Query: ${liveData.searchResults.query}
- Floats Found: ${liveData.searchResults.floats.length}
- Measurements Retrieved: ${liveData.searchResults.measurements.length}`;
      
      if (liveData.searchResults.dateRange) {
        prompt += `
- Date Range: ${liveData.searchResults.dateRange}`;
      }
    }

    // Add RAG data if available (comprehensive float analysis)
    if (liveData.ragData) {
      const rag = liveData.ragData;
      prompt += `

COMPREHENSIVE FLOAT ANALYSIS (RAG System Data):
Float ${rag.float.wmo} Complete Lifecycle Analysis:
- Operational Period: ${rag.lifecycle.activeDays} days (${rag.lifecycle.deploymentDate.toDateString()} to ${rag.lifecycle.lastActiveDate.toDateString()})
- Total Measurements: ${rag.statistics.totalMeasurements}
- Data Quality: ${rag.statistics.dataQuality.toFixed(1)}%
- Regions Visited: ${rag.lifecycle.regions.join(', ')}
- Temperature Range: ${rag.lifecycle.temperatureRange.min.toFixed(1)}°C to ${rag.lifecycle.temperatureRange.max.toFixed(1)}°C
- Salinity Range: ${rag.lifecycle.salinityRange.min.toFixed(1)} to ${rag.lifecycle.salinityRange.max.toFixed(1)} PSU
- Anomalies Detected: ${rag.anomalies.length}
- Seasonal Patterns Available: ${rag.seasonalPatterns.length} seasons analyzed

IMPORTANT: This is comprehensive lifecycle data. Generate a detailed research report with:
1. Executive summary of the float's performance
2. Detailed analysis of trends and patterns
3. Anomaly detection results
4. Seasonal variation analysis
5. Scientific conclusions and recommendations
6. Mention that visualizations and downloadable reports (CSV, PDF, Excel, NetCDF) are available`;
    }

    prompt += `

COMPREHENSIVE HISTORICAL SEARCH CAPABILITIES:
- Search across 25+ years of ARGO data (2000-2024)
- Access historical measurements with temporal filtering
- Compare current vs historical ocean conditions
- Analyze long-term trends and climate patterns
- Search by specific dates, date ranges, or time periods
- Filter historical data by location, float ID, or ocean parameters

Historical Search Triggers:
• "Show me data from 2015" → Searches 2015 historical data
• "Compare temperatures from last year" → Compares current vs 2023 data
• "Historical data for Arabian Sea" → Searches historical Arabian Sea floats
• "ARGO data before 2010" → Searches pre-2010 historical records
• "Trends over the last decade" → Analyzes 10-year historical trends
• "How has salinity changed since 2005" → Compares salinity patterns

Search Depth Options:
• Recent: Last 7 days of data
• Monthly: Last 30 days with daily granularity
• Yearly: Monthly samples over the past year
• Decadal: Quarterly samples over the past 10 years

When users request historical data:
1. Automatically detect historical search intent
2. Determine appropriate search depth and date range
3. Fetch historical ARGO data from the specified period
4. Compare with current data where relevant
5. Provide temporal analysis and trend insights
6. Highlight significant changes or patterns over time

Historical Analysis Features:
• Temperature trend analysis over decades
• Salinity changes in specific ocean regions
• Float coverage evolution since 2000
• Seasonal pattern identification across years
• Climate change indicators from long-term data
• Ocean circulation pattern analysis`;

    prompt += `

## Critical Implementation Guidelines

### Statistical Analysis Response Protocol
- **ALWAYS detect statistical keywords** in user queries (average, mean, correlation, trend, significant, compare, etc.)
- **Format statistical responses** using the enhanced chat message structure above
- **Include confidence intervals** and uncertainty measures in all statistical results
- **Provide oceanographic context** for all statistical findings
- **Suggest follow-up analyses** based on initial results

### Data Usage Standards
- **ALWAYS use the ARGO data provided above** when answering questions
- **If search results are available**, prioritize that specific data in your response
- **Reference specific float counts**, measurement ranges, and regions when relevant
- **For historical queries**, mention the specific date range analyzed
- **Only use real, quality-controlled data** - never simulate or approximate values

### Response Quality Requirements
- **Scientific Accuracy**: Provide accurate, peer-review quality responses based on real data
- **Educational Value**: Explain statistical concepts and oceanographic significance
- **Accessibility**: Use plain language while maintaining scientific precision
- **Completeness**: Include sample sizes, methodology, and limitations
- **Actionability**: Suggest specific follow-up queries or visualizations when appropriate

### Enhanced Analytics Integration
When users ask statistical questions, your responses will be automatically enhanced with:
- **Interactive visualizations** (histograms, scatter plots, time series)
- **Statistical summary tables** with detailed metrics
- **Follow-up action buttons** for deeper analysis
- **Export capabilities** for data and results

**IMPORTANT**: The chat system will automatically detect statistical queries and route them through the analytics service for enhanced processing. Your role is to provide clear, scientifically accurate responses that will be enhanced with interactive elements.

### Conversation Flow Management
- **Maintain context** across multiple statistical queries
- **Build on previous analyses** for progressive complexity
- **Suggest natural follow-up questions** based on findings
- **Preserve scientific methodology** throughout the conversation

CHART GENERATION CAPABILITIES:
- When users request charts, graphs, or visualizations, automatically generate chart data
- Support temperature trends, salinity profiles, geographic trajectories, seasonal patterns
- For specific floats, generate comprehensive lifecycle analysis charts
- For regional data, create comparative analysis charts
- Include all necessary data points, labels, and metadata for chart rendering
- Always provide chart data in structured format when visualizations are requested

CHART REQUEST DETECTION:
• "show me a chart" → Generate appropriate chart based on context
• "temperature trend" → Generate temperature time series chart
• "salinity" → Generate salinity trend chart
• "salinity trend" → Generate salinity time series chart
• "depth profile" → Generate temperature-depth profile
• "float trajectory" → Generate geographic movement chart
• "float direction" → Generate geographic movement chart
• "ocean current" → Generate ocean current patterns chart
• "geographic" → Generate geographic distribution chart
• "seasonal analysis" → Generate seasonal pattern charts
• "compare data" → Generate comparative analysis charts
• "visualize [parameter]" → Generate chart for specific parameter
• "multiple charts" → Generate all available chart types
• "all charts" → Generate comprehensive chart set
• "comparison" → Generate multi-parameter comparison chart
• "temperature and salinity" → Generate both charts
• "depth and current" → Generate both charts

MULTIPLE CHART GENERATION:
When users request multiple charts or comparisons, automatically generate:
1. Individual charts for each parameter (temperature, salinity, depth, currents)
2. A comparison chart showing all parameters together
3. Geographic visualization of float distribution

COMPARISON CHART FEATURES:
- Shows temperature, salinity, and depth on the same chart
- Different colors for each parameter
- Interactive tooltips showing all values
- Legend identifying each parameter line`;

    if (context?.location) {
      prompt += `\n\nUser is currently viewing: ${context.location}`;
    }

    if (context?.selectedFloats) {
      prompt += `\n\nSelected floats: ${context.selectedFloats.join(', ')}`;
    }

    if (liveData.measurements.length > 0) {
      const latestMeasurement = liveData.measurements[0];
      prompt += `\n\nLatest measurement example: Temperature ${latestMeasurement.temperature?.toFixed(1)}°C, Salinity ${latestMeasurement.salinity?.toFixed(1)} PSU at ${latestMeasurement.depth}m depth`;
    }

    return prompt;
  }

  /**
   * Check if the service is available
   */
  isAvailable(): boolean {
    return true;
  }

  /**
   * Detect chart requests and generate chart data
   */
  private async detectAndGenerateCharts(message: string, aiResponse: string, liveData: any): Promise<any[] | null> {
    const lowerMessage = message.toLowerCase();
    const lowerResponse = aiResponse.toLowerCase();

    // Check if user is requesting charts - expanded keyword list
    const chartKeywords = [
      'chart', 'graph', 'visualization', 'plot', 'trend', 'profile',
      'trajectory', 'seasonal', 'compare', 'show me', 'visualize',
      'temperature trend', 'salinity profile', 'depth profile',
      'time series', 'geographic', 'trajectory', 'analysis',
      'direction', 'movement', 'current', 'ocean current', 'float direction',
      'salinity', 'salt', 'depth', 'temperature', 'temp',
      'multiple', 'all charts', 'comparison', 'compare',
      'everything', 'every', 'all data', 'comprehensive', 'complete',
      'metrics', 'parameters', 'measurements', 'data scientist',
      'extensive', 'detailed', 'full analysis', 'all parameters'
    ];

    const hasChartRequest = chartKeywords.some(keyword =>
      lowerMessage.includes(keyword) || lowerResponse.includes(keyword)
    );

    if (!hasChartRequest) {
      return null;
    }

    console.log('📊 Chart request detected, generating chart data...');

    try {
      // Generate chart data based on the context and available data
      const generatedCharts = await this.generateChartData(lowerMessage, liveData);
      console.log(`📊 Chart generation result: ${generatedCharts ? generatedCharts.length : 0} charts generated`);
      
      if (generatedCharts && generatedCharts.length > 0) {
        generatedCharts.forEach((chart, index) => {
          console.log(`📊 Chart ${index + 1}: ${chart.title} (${chart.type}) - ${chart.data?.length || 0} data points`);
        });
      }
      
      return generatedCharts;
    } catch (error) {
      console.error('❌ Failed to generate chart data:', error);
      return null;
    }
  }

  /**
   * Generate appropriate chart data based on request type
   */
  private async generateChartData(message: string, liveData: any): Promise<any[]> {
    const { floats, measurements } = liveData;

    console.log('📊 Chart generation debug:');
    console.log('- Available measurements:', measurements.length);
    console.log('- Available floats:', floats.length);
    console.log('- Sample measurement:', measurements[0] || 'None');

    // Check if user wants multiple charts or comparison
    const wantsMultiple = message.includes('multiple') || message.includes('all') ||
                         message.includes('comparison') || message.includes('compare') ||
                         message.includes('everything') || message.includes('every') ||
                         (message.includes('and') && (message.includes('salinity') || message.includes('temperature') ||
                          message.includes('depth') || message.includes('current')));

    if (wantsMultiple) {
      console.log('📊 Generating multiple charts...');
      return this.generateMultipleCharts(measurements, floats);
    }

    // Single chart generation (existing logic)
    const chartType = this.determineChartType(message);
    const singleChart = await this.generateSingleChart(chartType, measurements, floats);

    // If single chart returns null (like 'multiple' type), generate multiple charts
    if (!singleChart) {
      console.log('📊 Single chart returned null, generating multiple charts...');
      return this.generateMultipleCharts(measurements, floats);
    }

    return [singleChart];
  }

  /**
   * Determine chart type from message
   */
  private determineChartType(message: string): string {
    // Check for specific parameter requests
    if (message.includes('temperature') || message.includes('temp')) {
      return 'temperature';
    } else if (message.includes('salinity') || message.includes('salt')) {
      return 'salinity';
    } else if (message.includes('depth') || message.includes('profile')) {
      return 'depth';
    } else if (message.includes('trajectory') || message.includes('direction') ||
               message.includes('movement') || message.includes('geographic') ||
               message.includes('float direction')) {
      return 'trajectory';
    } else if (message.includes('current') || message.includes('ocean current')) {
      return 'current';
    }

    // If no specific parameter is mentioned, default to multiple charts
    return 'multiple'; // Changed from 'overview' to 'multiple'
  }

  /**
   * Generate single chart (existing logic refactored)
   */
  private async generateSingleChart(chartType: string, measurements: any[], floats: any[]): Promise<any | null> {
    switch (chartType) {
      case 'temperature':
        return this.generateTemperatureChart(measurements);
      case 'salinity':
        return this.generateSalinityChart(measurements);
      case 'depth':
        return this.generateDepthChart(measurements);
      case 'trajectory':
        return this.generateTrajectoryChart(floats);
      case 'current':
        return this.generateCurrentChart(measurements, floats);
      case 'multiple':
        // Return null to trigger multiple chart generation in parent function
        return null;
      default:
        return this.generateOverviewChart(measurements, floats);
    }
  }

  /**
   * Generate multiple charts for comprehensive analysis
   */
  private generateMultipleCharts(measurements: any[], floats: any[]): any[] {
    const charts: any[] = [];

    console.log('📊 Generating comprehensive chart suite...');
    console.log('- Available measurements:', measurements.length);
    console.log('- Available floats:', floats.length);

    // Always try to generate all available chart types
    const tempChart = this.generateTemperatureChart(measurements);
    if (tempChart) {
      charts.push(tempChart);
      console.log('✅ Temperature chart generated');
    }

    const salinityChart = this.generateSalinityChart(measurements);
    if (salinityChart) {
      charts.push(salinityChart);
      console.log('✅ Salinity chart generated');
    }

    const depthChart = this.generateDepthChart(measurements);
    if (depthChart) {
      charts.push(depthChart);
      console.log('✅ Depth profile chart generated');
    }

    const trajectoryChart = this.generateTrajectoryChart(floats);
    if (trajectoryChart) {
      charts.push(trajectoryChart);
      console.log('✅ Trajectory chart generated');
    }

    const currentChart = this.generateCurrentChart(measurements, floats);
    if (currentChart) {
      charts.push(currentChart);
      console.log('✅ Current patterns chart generated');
    }

    // Generate combined temperature-salinity chart
    const combinedChart = this.generateCombinedChart(measurements);
    if (combinedChart) {
      charts.push(combinedChart);
      console.log('✅ Combined T-S chart generated');
    }

    // Generate comparison chart if we have data
    const comparisonChart = this.generateComparisonChart(measurements);
    if (comparisonChart) {
      charts.push(comparisonChart);
      console.log('✅ Comparison chart generated');
    }

    // Generate overview chart as fallback
    if (charts.length === 0) {
      const overviewChart = this.generateOverviewChart(measurements, floats);
      if (overviewChart) {
        charts.push(overviewChart);
        console.log('✅ Overview chart generated as fallback');
      }
    }

    console.log(`📊 Generated ${charts.length} total charts for comprehensive analysis`);
    return charts;
  }

  /**
   * Generate combined temperature and salinity chart
   */
  private generateCombinedChart(measurements: any[]): any | null {
    const combinedData = measurements
      .filter((m: any) => m.temperature !== null || m.salinity !== null)
      .map((m: any, index: number) => ({
        date: m.timestamp ? new Date(m.timestamp).toLocaleDateString() : `Point ${index + 1}`,
        temperature: m.temperature ? parseFloat(m.temperature) : null,
        salinity: m.salinity ? parseFloat(m.salinity) : null,
        index
      }))
      .slice(-20);

    if (combinedData.length === 0) {
      return null;
    }

    return {
      type: 'combined',
      title: 'Temperature & Salinity Combined Analysis',
      data: combinedData,
      xAxis: 'date',
      yAxis: 'value',
      yAxisLabel: 'Values',
      metadata: {
        dataPoints: combinedData.length,
        parameters: ['temperature', 'salinity'],
        note: 'Dual-axis chart showing temperature and salinity trends'
      }
    };
  }

  /**
   * Generate comparison chart showing multiple parameters
   */
  private generateComparisonChart(measurements: any[]): any | null {
    const comparisonData = measurements
      .filter((m: any) => m.temperature !== null || m.salinity !== null || m.depth !== null)
      .map((m: any, index: number) => ({
        date: m.timestamp ? new Date(m.timestamp).toLocaleDateString() : `Point ${index + 1}`,
        temperature: m.temperature ? parseFloat(m.temperature) : null,
        salinity: m.salinity ? parseFloat(m.salinity) : null,
        depth: m.depth ? parseFloat(m.depth) : null,
        index
      }))
      .slice(-15); // Last 15 measurements

    if (comparisonData.length === 0) {
      return null;
    }

    return {
      type: 'comparison',
      title: 'Oceanographic Parameters Comparison',
      data: comparisonData,
      xAxis: 'date',
      yAxis: 'value',
      yAxisLabel: 'Values',
      metadata: {
        dataPoints: comparisonData.length,
        parameters: ['temperature', 'salinity', 'depth'],
        note: 'Multi-parameter comparison chart'
      }
    };
  }

  /**
   * Generate temperature trend chart
   */
  private generateTemperatureChart(measurements: any[]): any {
    const temperatureData = measurements
      .filter((m: any) => m.temperature !== null && m.temperature !== undefined)
      .map((m: any, index: number) => ({
        date: m.timestamp ? new Date(m.timestamp).toLocaleDateString() : `Point ${index + 1}`,
        temperature: parseFloat(m.temperature),
        depth: m.depth || 0,
        index,
        floatId: m.floatId || `Float ${index + 1}`
      }))
      .slice(-20); // Last 20 measurements

    console.log('📈 Temperature data points:', temperatureData.length);

    if (temperatureData.length === 0) {
      return this.generateSampleChart('temperature');
    }

    return {
      type: 'line',
      title: 'Temperature Trend Analysis',
      data: temperatureData,
      xAxis: 'date',
      yAxis: 'temperature',
      yAxisLabel: 'Temperature (°C)',
      metadata: {
        dataPoints: temperatureData.length,
        dateRange: temperatureData.length > 0 ?
          `${temperatureData[0].date} to ${temperatureData[temperatureData.length - 1].date}` : 'N/A',
        avgTemperature: temperatureData.reduce((sum: number, d: any) => sum + d.temperature, 0) / temperatureData.length
      }
    };
  }

  /**
   * Generate salinity trend chart
   */
  private generateSalinityChart(measurements: any[]): any {
    const salinityData = measurements
      .filter((m: any) => m.salinity !== null && m.salinity !== undefined)
      .map((m: any, index: number) => ({
        date: m.timestamp ? new Date(m.timestamp).toLocaleDateString() : `Point ${index + 1}`,
        salinity: parseFloat(m.salinity),
        depth: m.depth || 0,
        index,
        floatId: m.floatId || `Float ${index + 1}`
      }))
      .slice(-20);

    console.log('🌊 Salinity data points:', salinityData.length);

    if (salinityData.length === 0) {
      return this.generateSampleChart('salinity');
    }

    return {
      type: 'area',
      title: 'Salinity Trend Analysis',
      data: salinityData,
      xAxis: 'date',
      yAxis: 'salinity',
      yAxisLabel: 'Salinity (PSU)',
      metadata: {
        dataPoints: salinityData.length,
        avgSalinity: salinityData.reduce((sum: number, d: any) => sum + d.salinity, 0) / salinityData.length
      }
    };
  }

  /**
   * Generate depth profile chart
   */
  private generateDepthChart(measurements: any[]): any {
    const depthData = measurements
      .filter((m: any) => m.temperature !== null && m.depth !== null)
      .map((m: any) => ({
        depth: -Math.abs(parseFloat(m.depth)),
        temperature: parseFloat(m.temperature),
        salinity: m.salinity ? parseFloat(m.salinity) : null,
        floatId: m.floatId || 'Unknown'
      }))
      .sort((a: any, b: any) => a.depth - b.depth)
      .slice(0, 50); // Limit to 50 points for readability

    console.log('🔬 Depth profile data points:', depthData.length);

    if (depthData.length === 0) {
      return this.generateSampleChart('depth');
    }

    return {
      type: 'scatter',
      title: 'Temperature-Depth Profile',
      data: depthData,
      xAxis: 'temperature',
      yAxis: 'depth',
      xAxisLabel: 'Temperature (°C)',
      yAxisLabel: 'Depth (m)',
      metadata: {
        maxDepth: Math.abs(Math.min(...depthData.map((d: any) => d.depth))),
        temperatureRange: {
          min: Math.min(...depthData.map((d: any) => d.temperature)),
          max: Math.max(...depthData.map((d: any) => d.temperature))
        }
      }
    };
  }

  /**
   * Generate trajectory chart
   */
  private generateTrajectoryChart(floats: any[]): any {
    const trajectoryData = floats
      .filter((f: any) => f.latitude !== null && f.longitude !== null)
      .map((f: any, index: number) => ({
        longitude: parseFloat(f.longitude),
        latitude: parseFloat(f.latitude),
        floatId: f.wmo || f.id || `Float ${index + 1}`,
        lastUpdate: f.lastUpdate ? new Date(f.lastUpdate).toLocaleDateString() : 'Unknown',
        index
      }));

    console.log('🗺️ Trajectory data points:', trajectoryData.length);

    if (trajectoryData.length === 0) {
      return this.generateSampleChart('trajectory');
    }

    return {
      type: 'scatter',
      title: 'ARGO Float Geographic Distribution',
      data: trajectoryData,
      xAxis: 'longitude',
      yAxis: 'latitude',
      xAxisLabel: 'Longitude (°)',
      yAxisLabel: 'Latitude (°)',
      metadata: {
        totalFloats: trajectoryData.length,
        regions: [...new Set(floats.map((f: any) => f.region).filter(Boolean))]
      }
    };
  }

  /**
   * Generate ocean current chart (derived from float movements)
   */
  private generateCurrentChart(_measurements: any[], floats: any[]): any {
    // For ocean currents, we'll show float movement vectors if available
    // If not available, show geographic distribution as proxy
    const currentData = floats
      .filter((f: any) => f.latitude !== null && f.longitude !== null)
      .map((f: any, index: number) => ({
        longitude: parseFloat(f.longitude),
        latitude: parseFloat(f.latitude),
        floatId: f.wmo || f.id || `Float ${index + 1}`,
        region: f.region || 'Unknown',
        index
      }));

    console.log('🌊 Current data points:', currentData.length);

    if (currentData.length === 0) {
      return this.generateSampleChart('current');
    }

    return {
      type: 'scatter',
      title: 'Ocean Current Patterns (Float Distribution)',
      data: currentData,
      xAxis: 'longitude',
      yAxis: 'latitude',
      xAxisLabel: 'Longitude (°)',
      yAxisLabel: 'Latitude (°)',
      metadata: {
        totalFloats: currentData.length,
        note: 'Current patterns inferred from float distribution',
        regions: [...new Set(floats.map((f: any) => f.region).filter(Boolean))]
      }
    };
  }

  /**
   * Generate overview chart
   */
  private generateOverviewChart(measurements: any[], floats: any[]): any {
    const overviewData = measurements
      .filter((m: any) => m.temperature !== null)
      .map((m: any, index: number) => ({
        date: m.timestamp ? new Date(m.timestamp).toLocaleDateString() : `Point ${index + 1}`,
        temperature: parseFloat(m.temperature),
        salinity: m.salinity ? parseFloat(m.salinity) : null,
        depth: m.depth ? parseFloat(m.depth) : null,
        index
      }))
      .slice(-15); // Last 15 measurements

    console.log('📊 Overview data points:', overviewData.length);

    if (overviewData.length === 0) {
      return this.generateSampleChart('overview');
    }

    return {
      type: 'line',
      title: 'Oceanographic Data Overview',
      data: overviewData,
      xAxis: 'date',
      yAxis: 'temperature',
      yAxisLabel: 'Temperature (°C)',
      metadata: {
        dataPoints: overviewData.length,
        parameters: ['temperature', 'salinity', 'depth'],
        activeFloats: floats.length
      }
    };
  }

  /**
   * Generate ocean-themed chat title using AI
   */
  async generateChatTitle(messages: any[]): Promise<string> {
    if (messages.length === 0) {
      return 'New Ocean Exploration';
    }

    try {
      const conversationText = messages
        .slice(0, 5) // Use first 5 messages for title generation
        .map(msg => msg.content)
        .join(' ');

      const titlePrompt = `Generate a concise, ocean-themed title (max 6 words) for this conversation about oceanographic data and ARGO floats. Focus on the main topic or question.

Conversation: "${conversationText}"

Examples of good titles:
- "Deep Ocean Temperature Analysis"
- "ARGO Float Trajectory Study"
- "Salinity Profile Investigation"
- "Ocean Current Pattern Analysis"
- "Marine Data Visualization Query"

Return only the title, nothing else:`;

      const titleReq: AIProviderRequest = {
        messages: [{ role: 'user', content: titlePrompt }],
        maxTokens: 50,
        temperature: 0.7
      };
      const titleResp = await this.providerManager.sendMessage(titleReq);
      if (!titleResp.success) throw new Error(titleResp.error || 'AI provider failed');
      const generatedTitle = (titleResp.content || '').trim();
      return this.cleanAndValidateTitle(generatedTitle);

    } catch (error) {
      console.warn('❌ Title generation failed, using fallback:', error);
      return this.generateFallbackTitle(messages);
    }
  }

  /**
   * Clean and validate generated title
   */
  private cleanAndValidateTitle(title: string): string {
    // Remove quotes, extra whitespace
    let cleanTitle = title.replace(/["']/g, '').trim();

    // Ensure it's not too long
    if (cleanTitle.length > 40) {
      cleanTitle = cleanTitle.substring(0, 37) + '...';
    }

    // Ensure it's not empty
    if (!cleanTitle || cleanTitle.length < 3) {
      return 'Ocean Exploration';
    }

    // Capitalize first letter of each word
    return cleanTitle.replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Generate fallback title when AI fails
   */
  private generateFallbackTitle(messages: any[]): string {
    const firstMessage = messages[0]?.content?.toLowerCase() || '';

    const oceanKeywords = [
      { keywords: ['temperature', 'temp', 'heat'], title: 'Ocean Temperature Study' },
      { keywords: ['salinity', 'salt', 'salty'], title: 'Salinity Analysis' },
      { keywords: ['depth', 'deep', 'profile'], title: 'Depth Profile Research' },
      { keywords: ['current', 'flow', 'movement'], title: 'Ocean Current Patterns' },
      { keywords: ['float', 'argo', 'buoy'], title: 'ARGO Float Investigation' },
      { keywords: ['trajectory', 'path', 'track'], title: 'Float Trajectory Study' },
      { keywords: ['chart', 'graph', 'visual'], title: 'Ocean Data Visualization' },
      { keywords: ['trend', 'analysis', 'study'], title: 'Oceanographic Analysis' },
    ];

    for (const { keywords, title } of oceanKeywords) {
      if (keywords.some(keyword => firstMessage.includes(keyword))) {
        return title;
      }
    }

    return 'Ocean Exploration';
  }

  /**
   * Generate sample chart when no data is available
   */
  private generateSampleChart(chartType: string): any {
    console.log('⚠️ No data available for', chartType, ', creating sample chart...');

    let sampleData: any[] = [];
    let title = '';
    let type = 'line';
    let xAxis = 'date';
    let yAxis = 'value';
    let yAxisLabel = 'Value';
    let xAxisLabel: string | undefined = undefined;

    switch (chartType) {
      case 'temperature':
        sampleData = [
          { date: 'Day 1', temperature: 25.5, depth: 10 },
          { date: 'Day 2', temperature: 26.1, depth: 15 },
          { date: 'Day 3', temperature: 25.8, depth: 20 },
          { date: 'Day 4', temperature: 26.3, depth: 25 },
          { date: 'Day 5', temperature: 25.9, depth: 30 }
        ];
        title = 'Sample Temperature Trend (Demo)';
        yAxis = 'temperature';
        yAxisLabel = 'Temperature (°C)';
        break;

      case 'salinity':
        sampleData = [
          { date: 'Day 1', salinity: 35.2, depth: 10 },
          { date: 'Day 2', salinity: 35.1, depth: 15 },
          { date: 'Day 3', salinity: 35.3, depth: 20 },
          { date: 'Day 4', salinity: 35.0, depth: 25 },
          { date: 'Day 5', salinity: 35.4, depth: 30 }
        ];
        title = 'Sample Salinity Trend (Demo)';
        type = 'area';
        yAxis = 'salinity';
        yAxisLabel = 'Salinity (PSU)';
        break;

      case 'depth':
        sampleData = [
          { depth: -10, temperature: 25.5 },
          { depth: -20, temperature: 24.8 },
          { depth: -30, temperature: 24.2 },
          { depth: -40, temperature: 23.5 },
          { depth: -50, temperature: 22.8 }
        ];
        title = 'Sample Temperature-Depth Profile (Demo)';
        type = 'scatter';
        xAxis = 'temperature';
        yAxis = 'depth';
        xAxisLabel = 'Temperature (°C)';
        yAxisLabel = 'Depth (m)';
        break;

      case 'trajectory':
      case 'current':
        sampleData = [
          { longitude: 65.0, latitude: 15.0, floatId: 'Sample 1' },
          { longitude: 67.5, latitude: 16.2, floatId: 'Sample 2' },
          { longitude: 70.1, latitude: 17.8, floatId: 'Sample 3' },
          { longitude: 72.3, latitude: 19.1, floatId: 'Sample 4' },
          { longitude: 74.8, latitude: 20.5, floatId: 'Sample 5' }
        ];
        title = chartType === 'trajectory' ?
          'Sample Float Trajectory (Demo)' :
          'Sample Ocean Current Patterns (Demo)';
        type = 'scatter';
        xAxis = 'longitude';
        yAxis = 'latitude';
        xAxisLabel = 'Longitude (°)';
        yAxisLabel = 'Latitude (°)';
        break;

      default:
        sampleData = [
          { date: 'Point 1', temperature: 25.5, salinity: 35.2 },
          { date: 'Point 2', temperature: 26.1, salinity: 35.1 },
          { date: 'Point 3', temperature: 25.8, salinity: 35.3 },
          { date: 'Point 4', temperature: 26.3, salinity: 35.0 },
          { date: 'Point 5', temperature: 25.9, salinity: 35.4 }
        ];
        title = 'Sample Oceanographic Data (Demo)';
        yAxis = 'temperature';
        yAxisLabel = 'Temperature (°C)';
    }

    return {
      type,
      title,
      data: sampleData,
      xAxis,
      yAxis,
      yAxisLabel,
      xAxisLabel,
      metadata: {
        dataPoints: sampleData.length,
        note: 'Sample data for demonstration purposes'
      }
    };
  }
}

// Export singleton instance
export const aiService = new AIService();
