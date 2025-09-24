// Re-export all ARGO-related types
export * from './argo';

// Chart data types
export interface ChartData {
  type: 'line' | 'area' | 'scatter' | 'bar' | 'comparison' | 'combined' | 'histogram' | 'box_plot' | 'heatmap' | 'ts_diagram';
  title: string;
  data: any[];
  xAxis: string;
  yAxis: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  metadata?: {
    dataPoints?: number;
    dateRange?: string;
    avgTemperature?: number;
    avgSalinity?: number;
    totalFloats?: number;
    maxDepth?: number;
    note?: string;
    // Statistical metadata
    statisticalSummary?: StatisticalSummary;
    correlationCoefficient?: number;
    pValue?: number;
    confidenceInterval?: [number, number];
    trendSlope?: number;
    rSquared?: number;
  };
}

// Statistical analysis types for chat integration
export interface StatisticalSummary {
  count: number;
  mean: number;
  median: number;
  standardDeviation: number;
  minimum: number;
  maximum: number;
  quartiles: [number, number, number];
}

export interface StatisticalTest {
  testName: string;
  testStatistic: number;
  pValue: number;
  result: 'significant' | 'not_significant';
  interpretation: string;
}

export interface AnalysisResult {
  type: 'descriptive' | 'correlation' | 'trend' | 'comparison' | 'anomaly';
  summary: string;
  statistics?: StatisticalSummary;
  tests?: StatisticalTest[];
  recommendations?: string[];
  followUpQuestions?: string[];
}

// Chat and AI types
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    floatIds?: string[];
    coordinates?: [number, number];
    dataQuery?: string;
    visualizationType?: string;
    chartData?: ChartData | ChartData[];
    // Enhanced analytics metadata
    analysisType?: 'statistical' | 'visualization' | 'data_query' | 'general';
    analysisResult?: AnalysisResult;
    quickActions?: QuickAction[];
    isAnalyticsResponse?: boolean;
    processingTime?: number;
    usage?: {
      total_tokens?: number;
      prompt_tokens?: number;
      completion_tokens?: number;
    };
    // Perplexity-style features
    sources?: Array<{
      title: string;
      url: string;
      snippet: string;
      publishedAt?: string;
      domain?: string;
      relevanceScore?: number;
    }>;
    followUpQuestions?: string[];
  };
}

export interface QuickAction {
  id: string;
  label: string;
  description: string;
  query: string;
  icon?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  starred?: boolean;
  archived?: boolean;
  // Analytics session context
  analyticsContext?: {
    lastAnalysisType?: string;
    datasetContext?: string;
    analysisHistory?: string[];
  };
}
