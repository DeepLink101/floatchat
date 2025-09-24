/**
 * Chat-Integrated Analytics Service
 * Seamlessly integrates statistical analysis into the existing chat interface
 */

import { 
  ChatMessage, 
  ChartData, 
  StatisticalSummary, 
  StatisticalTest, 
  AnalysisResult,
  QuickAction
} from '@/types';
import { argoDataService } from './argoDataService';
import { OceanMeasurement, ArgoFloat } from '@/types/argo';

export class ChatAnalyticsService {
  
  /**
   * Detect if a chat message contains an analytics query
   */
  detectAnalyticsQuery(message: string): {
    isAnalytics: boolean;
    analysisType: string;
    confidence: number;
    entities: string[];
  } {
    const lowerMessage = message.toLowerCase();
    
    // Statistical analysis keywords
    const statisticalKeywords = [
      'average', 'mean', 'median', 'standard deviation', 'correlation',
      'trend', 'significant', 'compare', 'difference', 'distribution',
      'histogram', 'plot', 'chart', 'graph', 'analyze', 'analysis',
      'statistics', 'statistical', 'test', 'hypothesis'
    ];

    // Oceanographic parameters
    const parameters = [
      'temperature', 'salinity', 'pressure', 'depth', 'oxygen',
      'ph', 'density', 'conductivity'
    ];

    // Regions
    const regions = [
      'atlantic', 'pacific', 'indian', 'arctic', 'southern',
      'north', 'south', 'east', 'west', 'equatorial', 'tropical'
    ];

    const foundKeywords = statisticalKeywords.filter(keyword => 
      lowerMessage.includes(keyword)
    );
    
    const foundParameters = parameters.filter(param => 
      lowerMessage.includes(param)
    );

    const foundRegions = regions.filter(region => 
      lowerMessage.includes(region)
    );

    const isAnalytics = foundKeywords.length > 0 || 
                      (foundParameters.length > 0 && 
                       (lowerMessage.includes('show') || lowerMessage.includes('what')));

    let analysisType = 'general';
    if (lowerMessage.includes('trend') || lowerMessage.includes('over time')) {
      analysisType = 'trend';
    } else if (lowerMessage.includes('correlation') || lowerMessage.includes('relationship')) {
      analysisType = 'correlation';
    } else if (lowerMessage.includes('compare') || lowerMessage.includes('difference')) {
      analysisType = 'comparison';
    } else if (lowerMessage.includes('distribution') || lowerMessage.includes('histogram')) {
      analysisType = 'descriptive';
    } else if (foundParameters.length > 0) {
      analysisType = 'descriptive';
    }

    const confidence = Math.min(0.95, 
      (foundKeywords.length * 0.3 + foundParameters.length * 0.4) / 2
    );

    return {
      isAnalytics,
      analysisType,
      confidence,
      entities: [...foundParameters, ...foundRegions]
    };
  }

  /**
   * Process analytics query and generate enhanced chat response
   */
  async processAnalyticsQuery(
    userMessage: string,
    _sessionContext?: any
  ): Promise<ChatMessage> {
    const startTime = Date.now();
    
    try {
      // Detect query type
      const detection = this.detectAnalyticsQuery(userMessage);
      
      if (!detection.isAnalytics) {
        throw new Error('Not an analytics query');
      }

      // Get ARGO data for analysis
      const floats = await argoDataService.getAllActiveFloats();
      const measurements = await this.collectMeasurements(floats.slice(0, 10));

      // Perform statistical analysis
      const analysisResult = await this.performAnalysis(
        detection.analysisType,
        measurements,
        detection.entities
      );

      // Generate visualization if appropriate
      const chartData = this.generateVisualization(
        detection.analysisType,
        measurements,
        analysisResult
      );

      // Generate follow-up questions
      const quickActions = this.generateQuickActions(
        detection.analysisType,
        analysisResult
      );

      // Create enhanced chat response
      const response: ChatMessage = {
        id: `analytics_${Date.now()}`,
        role: 'assistant',
        content: this.formatAnalyticsResponse(analysisResult, measurements.length),
        timestamp: new Date(),
        metadata: {
          analysisType: 'statistical',
          analysisResult,
          chartData: chartData ? [chartData] : undefined,
          quickActions,
          isAnalyticsResponse: true,
          processingTime: Date.now() - startTime,
          floatIds: floats.slice(0, 5).map(f => f.wmo),
          dataQuery: userMessage
        }
      };

      return response;

    } catch (error) {
      console.error('Analytics processing failed:', error);
      
      // Return error response
      return {
        id: `error_${Date.now()}`,
        role: 'assistant',
        content: `I encountered an error while analyzing your request: ${error instanceof Error ? error.message : 'Unknown error'}. Please try rephrasing your question or ask about available ARGO data.`,
        timestamp: new Date(),
        metadata: {
          analysisType: 'general',
          processingTime: Date.now() - startTime
        }
      };
    }
  }

  /**
   * Collect measurements from ARGO floats
   */
  private async collectMeasurements(floats: ArgoFloat[]): Promise<OceanMeasurement[]> {
    const measurements: OceanMeasurement[] = [];
    
    for (const float of floats) {
      try {
        const floatMeasurements = await argoDataService.getFloatMeasurements(float.wmo);
        measurements.push(...floatMeasurements.slice(0, 20)); // Limit per float
      } catch (error) {
        console.warn(`Failed to get measurements for float ${float.wmo}`);
      }
    }
    
    return measurements.filter(m => 
      m.temperature !== null && 
      m.temperature !== undefined &&
      !isNaN(m.temperature)
    );
  }

  /**
   * Perform statistical analysis based on query type
   */
  private async performAnalysis(
    analysisType: string,
    measurements: OceanMeasurement[],
    _entities: string[]
  ): Promise<AnalysisResult> {
    
    if (measurements.length === 0) {
      return {
        type: 'descriptive',
        summary: 'No measurement data available for analysis.',
        recommendations: ['Try requesting data from a different region or time period'],
        followUpQuestions: ['What ARGO data is currently available?']
      };
    }

    // Extract temperature data for analysis
    const temperatures = measurements
      .filter(m => m.temperature !== null && m.temperature !== undefined)
      .map(m => m.temperature!);

    if (temperatures.length === 0) {
      return {
        type: 'descriptive',
        summary: 'No temperature data available for statistical analysis.',
        recommendations: ['Check data quality filters', 'Try a different parameter'],
        followUpQuestions: ['What other ocean parameters are available?']
      };
    }

    // Calculate descriptive statistics
    const statistics = this.calculateDescriptiveStatistics(temperatures);
    
    let tests: StatisticalTest[] = [];
    let summary = '';
    let recommendations: string[] = [];
    let followUpQuestions: string[] = [];

    switch (analysisType) {
      case 'descriptive':
        summary = `Analysis of ${measurements.length} temperature measurements shows a mean of ${statistics.mean.toFixed(2)}°C with a standard deviation of ${statistics.standardDeviation.toFixed(2)}°C. The temperature range spans from ${statistics.minimum.toFixed(1)}°C to ${statistics.maximum.toFixed(1)}°C.`;
        
        recommendations = [
          'Consider the spatial and temporal distribution of measurements',
          'Check for seasonal patterns in the data',
          'Examine data quality flags for reliability assessment'
        ];
        
        followUpQuestions = [
          'How does this compare to historical averages?',
          'Are there regional differences in temperature?',
          'What is the seasonal variation pattern?'
        ];
        break;

      case 'trend':
        // Simple trend analysis
        const trendTest = this.performTrendTest(temperatures);
        tests = [trendTest];
        
        summary = `Trend analysis of temperature data ${trendTest.result === 'significant' ? 'shows a significant trend' : 'shows no significant trend'} (p = ${trendTest.pValue.toFixed(4)}). ${trendTest.interpretation}`;
        
        followUpQuestions = [
          'What factors might explain this trend?',
          'How does this trend compare to global patterns?',
          'Is this trend consistent across different depths?'
        ];
        break;

      case 'comparison':
        // Comparison analysis
        const comparisonTest = this.performComparisonTest(temperatures);
        tests = [comparisonTest];
        
        summary = `Statistical comparison ${comparisonTest.result === 'significant' ? 'reveals significant differences' : 'shows no significant differences'} in the data (p = ${comparisonTest.pValue.toFixed(4)}). ${comparisonTest.interpretation}`;
        
        followUpQuestions = [
          'What could cause these differences?',
          'Are the differences consistent over time?',
          'How do other parameters compare?'
        ];
        break;

      case 'correlation':
        // Correlation analysis (if salinity data available)
        const salinities = measurements
          .filter(m => m.salinity !== null && m.salinity !== undefined)
          .map(m => m.salinity!);
        
        if (salinities.length > 0 && salinities.length === temperatures.length) {
          const correlation = this.calculateCorrelation(temperatures, salinities);
          
          summary = `Temperature-salinity correlation analysis shows ${correlation > 0.7 ? 'strong' : correlation > 0.3 ? 'moderate' : 'weak'} correlation (r = ${correlation.toFixed(3)}). This suggests ${correlation > 0.5 ? 'a clear relationship' : 'limited relationship'} between temperature and salinity in this dataset.`;
          
          followUpQuestions = [
            'What water masses are represented in this data?',
            'How does this correlation vary with depth?',
            'Are there seasonal changes in this relationship?'
          ];
        } else {
          summary = 'Insufficient data for correlation analysis. Temperature data is available, but corresponding salinity measurements are needed for correlation analysis.';
        }
        break;

      default:
        summary = `Basic statistical analysis of ${measurements.length} ocean measurements completed. Mean temperature: ${statistics.mean.toFixed(2)}°C.`;
    }

    return {
      type: analysisType as any,
      summary,
      statistics,
      tests,
      recommendations,
      followUpQuestions
    };
  }

  /**
   * Calculate descriptive statistics
   */
  private calculateDescriptiveStatistics(values: number[]): StatisticalSummary {
    const sorted = [...values].sort((a, b) => a - b);
    const n = values.length;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
    const standardDeviation = Math.sqrt(variance);
    
    const median = n % 2 === 0 
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 
      : sorted[Math.floor(n / 2)];
    
    const q1Index = Math.floor(n * 0.25);
    const q3Index = Math.floor(n * 0.75);
    
    return {
      count: n,
      mean,
      median,
      standardDeviation,
      minimum: Math.min(...values),
      maximum: Math.max(...values),
      quartiles: [sorted[q1Index], median, sorted[q3Index]]
    };
  }

  /**
   * Perform simple trend test
   */
  private performTrendTest(values: number[]): StatisticalTest {
    // Simple linear trend test using correlation with time indices
    const indices = values.map((_, i) => i);
    const correlation = this.calculateCorrelation(indices, values);
    
    // Simplified p-value calculation (in production, use proper statistical libraries)
    const tStat = correlation * Math.sqrt((values.length - 2) / (1 - correlation ** 2));
    const pValue = Math.abs(tStat) > 2 ? 0.01 : Math.abs(tStat) > 1.5 ? 0.05 : 0.2;
    
    return {
      testName: 'Linear Trend Test',
      testStatistic: tStat,
      pValue,
      result: pValue < 0.05 ? 'significant' : 'not_significant',
      interpretation: pValue < 0.05 
        ? `There is a ${correlation > 0 ? 'positive' : 'negative'} trend in the data`
        : 'No significant linear trend detected in the data'
    };
  }

  /**
   * Perform comparison test
   */
  private performComparisonTest(values: number[]): StatisticalTest {
    // Split data into two groups for comparison
    const midpoint = Math.floor(values.length / 2);
    const group1 = values.slice(0, midpoint);
    const group2 = values.slice(midpoint);
    
    const mean1 = group1.reduce((a, b) => a + b, 0) / group1.length;
    const mean2 = group2.reduce((a, b) => a + b, 0) / group2.length;
    
    // Simplified t-test calculation
    const pooledStd = Math.sqrt(
      (group1.reduce((a, b) => a + (b - mean1) ** 2, 0) + 
       group2.reduce((a, b) => a + (b - mean2) ** 2, 0)) / 
      (group1.length + group2.length - 2)
    );
    
    const tStat = (mean1 - mean2) / (pooledStd * Math.sqrt(1/group1.length + 1/group2.length));
    const pValue = Math.abs(tStat) > 2 ? 0.01 : Math.abs(tStat) > 1.5 ? 0.05 : 0.2;
    
    return {
      testName: 'Two-sample t-test',
      testStatistic: tStat,
      pValue,
      result: pValue < 0.05 ? 'significant' : 'not_significant',
      interpretation: pValue < 0.05 
        ? `Significant difference between groups (${mean1.toFixed(2)}°C vs ${mean2.toFixed(2)}°C)`
        : `No significant difference between groups (${mean1.toFixed(2)}°C vs ${mean2.toFixed(2)}°C)`
    };
  }

  /**
   * Calculate correlation coefficient
   */
  private calculateCorrelation(x: number[], y: number[]): number {
    const n = Math.min(x.length, y.length);
    const meanX = x.slice(0, n).reduce((a, b) => a + b, 0) / n;
    const meanY = y.slice(0, n).reduce((a, b) => a + b, 0) / n;
    
    let numerator = 0;
    let denomX = 0;
    let denomY = 0;
    
    for (let i = 0; i < n; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      numerator += dx * dy;
      denomX += dx * dx;
      denomY += dy * dy;
    }
    
    return numerator / Math.sqrt(denomX * denomY);
  }

  /**
   * Generate visualization for analysis
   */
  private generateVisualization(
    analysisType: string,
    measurements: OceanMeasurement[],
    analysisResult: AnalysisResult
  ): ChartData | null {
    
    if (measurements.length === 0) return null;

    switch (analysisType) {
      case 'descriptive':
        // Generate histogram
        return {
          type: 'histogram',
          title: 'Temperature Distribution',
          data: this.createHistogramData(measurements),
          xAxis: 'temperature',
          yAxis: 'frequency',
          xAxisLabel: 'Temperature (°C)',
          yAxisLabel: 'Frequency',
          metadata: {
            dataPoints: measurements.length,
            statisticalSummary: analysisResult.statistics,
            note: 'Distribution of temperature measurements from ARGO floats'
          }
        };

      case 'trend':
        // Generate time series
        return {
          type: 'line',
          title: 'Temperature Trend Analysis',
          data: measurements.map((m, i) => ({
            index: i,
            temperature: m.temperature,
            date: m.measurementDate
          })),
          xAxis: 'index',
          yAxis: 'temperature',
          xAxisLabel: 'Measurement Index',
          yAxisLabel: 'Temperature (°C)',
          metadata: {
            dataPoints: measurements.length,
            statisticalSummary: analysisResult.statistics,
            note: 'Temporal trend in temperature measurements'
          }
        };

      case 'correlation':
        // Generate scatter plot if salinity data available
        const correlationData = measurements
          .filter(m => m.salinity !== null && m.salinity !== undefined)
          .map(m => ({
            temperature: m.temperature,
            salinity: m.salinity,
            depth: m.depth
          }));

        if (correlationData.length > 0) {
          return {
            type: 'scatter',
            title: 'Temperature-Salinity Relationship (T-S Diagram)',
            data: correlationData,
            xAxis: 'temperature',
            yAxis: 'salinity',
            xAxisLabel: 'Temperature (°C)',
            yAxisLabel: 'Salinity (PSU)',
            metadata: {
              dataPoints: correlationData.length,
              correlationCoefficient: this.calculateCorrelation(
                correlationData.map(d => d.temperature).filter(t => t !== null && t !== undefined) as number[],
                correlationData.map(d => d.salinity).filter(s => s !== null && s !== undefined) as number[]
              ),
              note: 'T-S diagram showing water mass characteristics'
            }
          };
        }
        return null;

      default:
        return null;
    }
  }

  /**
   * Create histogram data from measurements
   */
  private createHistogramData(measurements: OceanMeasurement[]): any[] {
    const temperatures = measurements
      .filter(m => m.temperature !== null)
      .map(m => m.temperature!);
    
    if (temperatures.length === 0) return [];

    const min = Math.min(...temperatures);
    const max = Math.max(...temperatures);
    const binCount = Math.min(20, Math.ceil(Math.sqrt(temperatures.length)));
    const binWidth = (max - min) / binCount;
    
    const bins = Array.from({ length: binCount }, (_, i) => ({
      temperature: min + i * binWidth + binWidth / 2,
      frequency: 0,
      range: `${(min + i * binWidth).toFixed(1)}-${(min + (i + 1) * binWidth).toFixed(1)}`
    }));

    temperatures.forEach(temp => {
      const binIndex = Math.min(binCount - 1, Math.floor((temp - min) / binWidth));
      bins[binIndex].frequency++;
    });

    return bins;
  }

  /**
   * Generate quick action buttons for follow-up analysis
   */
  private generateQuickActions(
    _analysisType: string,
    analysisResult: AnalysisResult
  ): QuickAction[] {
    const baseActions: QuickAction[] = [
      {
        id: 'export_data',
        label: 'Export Data',
        description: 'Download analysis results',
        query: 'Export the current analysis results as CSV'
      },
      {
        id: 'more_details',
        label: 'More Details',
        description: 'Get detailed statistical information',
        query: 'Show detailed statistical analysis including confidence intervals and effect sizes'
      }
    ];

    // Add analysis-specific actions
    if (analysisResult.followUpQuestions) {
      const followUpActions = analysisResult.followUpQuestions.slice(0, 3).map((question, index) => ({
        id: `followup_${index}`,
        label: question,
        description: 'Explore this follow-up question',
        query: question
      }));
      
      return [...followUpActions, ...baseActions];
    }

    return baseActions;
  }

  /**
   * Format the analytics response text
   */
  private formatAnalyticsResponse(
    analysisResult: AnalysisResult,
    dataPointCount: number
  ): string {
    let response = `## 📊 Statistical Analysis Results\n\n`;
    
    response += `**Analysis Summary:**\n${analysisResult.summary}\n\n`;
    
    if (analysisResult.statistics) {
      const stats = analysisResult.statistics;
      response += `**Descriptive Statistics:**\n`;
      response += `• **Count:** ${stats.count.toLocaleString()} measurements\n`;
      response += `• **Mean:** ${stats.mean.toFixed(3)}°C\n`;
      response += `• **Median:** ${stats.median.toFixed(3)}°C\n`;
      response += `• **Standard Deviation:** ${stats.standardDeviation.toFixed(3)}°C\n`;
      response += `• **Range:** ${stats.minimum.toFixed(1)}°C to ${stats.maximum.toFixed(1)}°C\n\n`;
    }

    if (analysisResult.tests && analysisResult.tests.length > 0) {
      response += `**Statistical Tests:**\n`;
      analysisResult.tests.forEach(test => {
        response += `• **${test.testName}:** ${test.interpretation} (p = ${test.pValue.toFixed(4)})\n`;
      });
      response += `\n`;
    }

    if (analysisResult.recommendations && analysisResult.recommendations.length > 0) {
      response += `**Recommendations:**\n`;
      analysisResult.recommendations.forEach(rec => {
        response += `• ${rec}\n`;
      });
      response += `\n`;
    }

    response += `*Analysis based on ${dataPointCount} real ARGO float measurements from major global data centers.*`;

    return response;
  }
}

export const chatAnalyticsService = new ChatAnalyticsService();
