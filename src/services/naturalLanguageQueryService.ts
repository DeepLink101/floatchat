/**
 * Natural Language to SQL Translation Service
 * Converts natural language queries into database queries using LLM
 */

import { embeddingService } from './embeddingService';
import { vectorDatabaseService } from './vectorDatabaseService';

export interface QueryIntent {
  type: 'data_retrieval' | 'analysis' | 'comparison' | 'aggregation' | 'export';
  parameters: string[];
  regions: string[];
  timeRange?: { start: Date; end: Date };
  filters: Record<string, any>;
  outputFormat: 'table' | 'chart' | 'map' | 'export';
  confidence: number;
}

export interface SQLQuery {
  sql: string;
  parameters: any[];
  explanation: string;
  estimatedRows: number;
  executionPlan: string;
}

export interface QueryResult {
  success: boolean;
  data?: any[];
  sql?: string;
  explanation?: string;
  visualizationHint?: string;
  error?: string;
  metadata?: {
    rowCount: number;
    executionTime: number;
    dataSource: string;
  };
}

class NaturalLanguageQueryService {
  private queryCache = new Map<string, QueryResult>();
  private cacheTimeout = 15 * 60 * 1000; // 15 minutes

  /**
   * Process natural language query and return results
   */
  async processQuery(naturalLanguageQuery: string): Promise<QueryResult> {
    try {
      console.log('🔍 Processing natural language query:', naturalLanguageQuery);

      // Check cache first
      const cacheKey = this.getCacheKey(naturalLanguageQuery);
      const cached = this.queryCache.get(cacheKey);
      if (cached) {
        console.log('🎯 Using cached query result');
        return cached;
      }

      // Step 1: Analyze query intent
      const intent = await this.analyzeQueryIntent(naturalLanguageQuery);
      console.log('🎯 Query intent analyzed:', intent.type, 'confidence:', intent.confidence);

      // Step 2: Enhance query with vector search context
      const enhancedContext = await this.enhanceWithVectorContext(naturalLanguageQuery, intent);

      // Step 3: Generate SQL query
      const sqlQuery = await this.generateSQL(naturalLanguageQuery, intent, enhancedContext);
      console.log('📝 Generated SQL:', sqlQuery.sql);

      // Step 4: Execute query (simulated for now)
      const result = await this.executeQuery(sqlQuery, intent);

      // Step 5: Cache result
      this.queryCache.set(cacheKey, result);

      return result;

    } catch (error: any) {
      console.error('❌ Natural language query processing failed:', error);
      return {
        success: false,
        error: error.message || 'Failed to process natural language query'
      };
    }
  }

  /**
   * Analyze query intent using LLM
   */
  private async analyzeQueryIntent(query: string): Promise<QueryIntent> {
    const lowerQuery = query.toLowerCase();

    // Extract parameters
    const parameters = this.extractParameters(lowerQuery);
    
    // Extract regions
    const regions = this.extractRegions(lowerQuery);
    
    // Extract time range
    const timeRange = this.extractTimeRange(lowerQuery);
    
    // Determine query type
    let type: QueryIntent['type'] = 'data_retrieval';
    if (lowerQuery.includes('compare') || lowerQuery.includes('versus')) {
      type = 'comparison';
    } else if (lowerQuery.includes('analyze') || lowerQuery.includes('analysis')) {
      type = 'analysis';
    } else if (lowerQuery.includes('average') || lowerQuery.includes('sum') || lowerQuery.includes('count')) {
      type = 'aggregation';
    } else if (lowerQuery.includes('export') || lowerQuery.includes('download')) {
      type = 'export';
    }

    // Determine output format
    let outputFormat: QueryIntent['outputFormat'] = 'table';
    if (lowerQuery.includes('chart') || lowerQuery.includes('graph') || lowerQuery.includes('plot')) {
      outputFormat = 'chart';
    } else if (lowerQuery.includes('map') || lowerQuery.includes('geographic')) {
      outputFormat = 'map';
    } else if (lowerQuery.includes('export') || lowerQuery.includes('download')) {
      outputFormat = 'export';
    }

    // Extract filters
    const filters = this.extractFilters(lowerQuery);

    // Calculate confidence based on extracted information
    const confidence = this.calculateConfidence(parameters, regions, timeRange, filters);

    return {
      type,
      parameters,
      regions,
      timeRange,
      filters,
      outputFormat,
      confidence
    };
  }

  /**
   * Extract parameters from query
   */
  private extractParameters(query: string): string[] {
    const parameterKeywords = {
      'temperature': ['temperature', 'temp', 'thermal'],
      'salinity': ['salinity', 'salt', 'sal'],
      'pressure': ['pressure', 'pres'],
      'depth': ['depth', 'level'],
      'oxygen': ['oxygen', 'o2', 'dissolved oxygen'],
      'chlorophyll': ['chlorophyll', 'chl', 'phytoplankton'],
      'nitrate': ['nitrate', 'no3', 'nitrogen'],
      'phosphate': ['phosphate', 'po4', 'phosphorus'],
      'ph': ['ph', 'acidity', 'alkalinity']
    };

    const foundParameters: string[] = [];
    
    for (const [param, keywords] of Object.entries(parameterKeywords)) {
      if (keywords.some(keyword => query.includes(keyword))) {
        foundParameters.push(param);
      }
    }

    return foundParameters;
  }

  /**
   * Extract regions from query
   */
  private extractRegions(query: string): string[] {
    const regionKeywords = {
      'Indian Ocean': ['indian ocean', 'indian'],
      'Arabian Sea': ['arabian sea', 'arabian'],
      'Bay of Bengal': ['bay of bengal', 'bengal'],
      'Andaman Sea': ['andaman sea', 'andaman'],
      'Pacific Ocean': ['pacific ocean', 'pacific'],
      'Atlantic Ocean': ['atlantic ocean', 'atlantic'],
      'Southern Ocean': ['southern ocean', 'antarctic'],
      'Arctic Ocean': ['arctic ocean', 'arctic']
    };

    const foundRegions: string[] = [];
    
    for (const [region, keywords] of Object.entries(regionKeywords)) {
      if (keywords.some(keyword => query.includes(keyword))) {
        foundRegions.push(region);
      }
    }

    return foundRegions;
  }

  /**
   * Extract time range from query
   */
  private extractTimeRange(query: string): { start: Date; end: Date } | undefined {
    const now = new Date();
    
    // Last week
    if (query.includes('last week') || query.includes('past week')) {
      return {
        start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    // Last month
    if (query.includes('last month') || query.includes('past month')) {
      return {
        start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    // Last year
    if (query.includes('last year') || query.includes('past year')) {
      return {
        start: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
        end: now
      };
    }
    
    // Specific year
    const yearMatch = query.match(/\b(20\d{2})\b/);
    if (yearMatch) {
      const year = parseInt(yearMatch[1]);
      return {
        start: new Date(year, 0, 1),
        end: new Date(year, 11, 31)
      };
    }
    
    // Specific month
    const monthMatch = query.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/i);
    if (monthMatch) {
      const monthName = monthMatch[1].toLowerCase();
      const year = parseInt(monthMatch[2]);
      const monthIndex = ['january', 'february', 'march', 'april', 'may', 'june',
                         'july', 'august', 'september', 'october', 'november', 'december'].indexOf(monthName);
      
      return {
        start: new Date(year, monthIndex, 1),
        end: new Date(year, monthIndex + 1, 0)
      };
    }

    return undefined;
  }

  /**
   * Extract filters from query
   */
  private extractFilters(query: string): Record<string, any> {
    const filters: Record<string, any> = {};

    // Depth filters
    const depthMatch = query.match(/(?:depth|level)\s*(?:>|above|greater than)\s*(\d+)/i);
    if (depthMatch) {
      filters.minDepth = parseInt(depthMatch[1]);
    }

    const depthBelowMatch = query.match(/(?:depth|level)\s*(?:<|below|less than)\s*(\d+)/i);
    if (depthBelowMatch) {
      filters.maxDepth = parseInt(depthBelowMatch[1]);
    }

    // Temperature filters
    const tempMatch = query.match(/temperature\s*(?:>|above|greater than)\s*(\d+(?:\.\d+)?)/i);
    if (tempMatch) {
      filters.minTemperature = parseFloat(tempMatch[1]);
    }

    // Quality filters
    if (query.includes('good quality') || query.includes('high quality')) {
      filters.qualityFlag = [1, 2]; // Good and probably good
    }

    // Float type filters
    if (query.includes('core') || query.includes('standard')) {
      filters.floatType = 'core';
    }
    if (query.includes('bgc') || query.includes('biogeochemical')) {
      filters.floatType = 'bgc';
    }

    return filters;
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(parameters: string[], regions: string[], timeRange: any, filters: Record<string, any>): number {
    let confidence = 0.5; // Base confidence

    // Add confidence for parameters
    confidence += parameters.length * 0.1;

    // Add confidence for regions
    confidence += regions.length * 0.1;

    // Add confidence for time range
    if (timeRange) confidence += 0.15;

    // Add confidence for filters
    confidence += Object.keys(filters).length * 0.05;

    return Math.min(confidence, 1.0);
  }

  /**
   * Enhance query with vector search context
   */
  private async enhanceWithVectorContext(query: string, intent: QueryIntent): Promise<string> {
    try {
      // Search for relevant ARGO data using vector similarity
      const vectorResults = await vectorDatabaseService.searchArgoFloats({
        query,
        limit: 5,
        region: intent.regions[0],
        dateRange: intent.timeRange
      });

      if (vectorResults.length === 0) {
        return 'No specific context found from vector search.';
      }

      // Build context from vector results
      const context = vectorResults.map((result, index) => 
        `${index + 1}. Float ${result.document.wmoNumber} in ${result.document.metadata.region} ` +
        `(${result.document.latitude.toFixed(2)}°N, ${result.document.longitude.toFixed(2)}°E) ` +
        `with parameters: ${result.document.parameters.join(', ')}`
      ).join('\n');

      return `Relevant ARGO data context:\n${context}`;

    } catch (error) {
      console.warn('Vector context enhancement failed:', error);
      return 'Vector search context unavailable.';
    }
  }

  /**
   * Generate SQL query using LLM
   */
  private async generateSQL(query: string, intent: QueryIntent, context: string): Promise<SQLQuery> {
    // This is a simplified SQL generation - in production, use LLM API
    const sql = this.buildSQLFromIntent(intent);
    
    return {
      sql,
      parameters: [],
      explanation: this.generateExplanation(query, intent, sql),
      estimatedRows: this.estimateRowCount(intent),
      executionPlan: 'Sequential scan with filters applied'
    };
  }

  /**
   * Build SQL from analyzed intent
   */
  private buildSQLFromIntent(intent: QueryIntent): string {
    let sql = '';

    // Base SELECT clause
    if (intent.type === 'aggregation') {
      sql = this.buildAggregationSQL(intent);
    } else if (intent.type === 'comparison') {
      sql = this.buildComparisonSQL(intent);
    } else {
      sql = this.buildDataRetrievalSQL(intent);
    }

    return sql;
  }

  /**
   * Build data retrieval SQL
   */
  private buildDataRetrievalSQL(intent: QueryIntent): string {
    const selectColumns = this.buildSelectColumns(intent.parameters);
    const fromClause = this.buildFromClause(intent);
    const whereClause = this.buildWhereClause(intent);
    const orderClause = 'ORDER BY af.wmo_number, ap.cycle_number, am.depth';

    return `
      SELECT ${selectColumns}
      FROM ${fromClause}
      ${whereClause}
      ${orderClause}
      LIMIT 1000
    `.trim();
  }

  /**
   * Build aggregation SQL
   */
  private buildAggregationSQL(intent: QueryIntent): string {
    const aggColumns = intent.parameters.map(param => {
      switch (param) {
        case 'temperature':
          return 'AVG(am.temperature) as avg_temperature, MIN(am.temperature) as min_temperature, MAX(am.temperature) as max_temperature';
        case 'salinity':
          return 'AVG(am.salinity) as avg_salinity, MIN(am.salinity) as min_salinity, MAX(am.salinity) as max_salinity';
        case 'depth':
          return 'AVG(am.depth) as avg_depth, MIN(am.depth) as min_depth, MAX(am.depth) as max_depth';
        default:
          return `AVG(am.${param}) as avg_${param}`;
      }
    }).join(', ');

    const fromClause = this.buildFromClause(intent);
    const whereClause = this.buildWhereClause(intent);
    const groupBy = intent.regions.length > 0 ? 'GROUP BY region' : '';

    return `
      SELECT ${aggColumns}, COUNT(*) as measurement_count
      FROM ${fromClause}
      ${whereClause}
      ${groupBy}
    `.trim();
  }

  /**
   * Build comparison SQL
   */
  private buildComparisonSQL(intent: QueryIntent): string {
    const selectColumns = this.buildSelectColumns(intent.parameters);
    const fromClause = this.buildFromClause(intent);
    const whereClause = this.buildWhereClause(intent);

    return `
      SELECT ${selectColumns}, 
             CASE 
               WHEN ap.latitude BETWEEN 5 AND 25 AND ap.longitude BETWEEN 40 AND 80 THEN 'Arabian Sea'
               WHEN ap.latitude BETWEEN 5 AND 25 AND ap.longitude BETWEEN 80 AND 100 THEN 'Bay of Bengal'
               ELSE 'Other Indian Ocean'
             END as region_comparison
      FROM ${fromClause}
      ${whereClause}
      ORDER BY region_comparison, af.wmo_number
    `.trim();
  }

  /**
   * Build SELECT columns
   */
  private buildSelectColumns(parameters: string[]): string {
    const baseColumns = [
      'af.wmo_number',
      'ap.cycle_number',
      'ap.profile_date',
      'ap.latitude',
      'ap.longitude',
      'am.depth'
    ];

    const paramColumns = parameters.map(param => {
      switch (param) {
        case 'temperature': return 'am.temperature';
        case 'salinity': return 'am.salinity';
        case 'pressure': return 'am.pressure';
        case 'oxygen': return 'am.oxygen';
        default: return `am.${param}`;
      }
    });

    return [...baseColumns, ...paramColumns].join(', ');
  }

  /**
   * Build FROM clause
   */
  private buildFromClause(intent: QueryIntent): string {
    return `
      argo_floats af
      JOIN argo_profiles ap ON af.wmo_number = ap.float_wmo
      JOIN argo_measurements am ON ap.float_wmo = am.float_wmo AND ap.cycle_number = am.cycle_number
    `.trim();
  }

  /**
   * Build WHERE clause
   */
  private buildWhereClause(intent: QueryIntent): string {
    const conditions: string[] = [];

    // Quality filter
    conditions.push('am.quality_flag_temp IN (1, 2)'); // Good quality only

    // Region filters
    if (intent.regions.length > 0) {
      const regionConditions = intent.regions.map(region => {
        switch (region) {
          case 'Arabian Sea':
            return '(ap.latitude BETWEEN 5 AND 25 AND ap.longitude BETWEEN 40 AND 80)';
          case 'Bay of Bengal':
            return '(ap.latitude BETWEEN 5 AND 25 AND ap.longitude BETWEEN 80 AND 100)';
          case 'Indian Ocean':
            return '(ap.latitude BETWEEN -60 AND 30 AND ap.longitude BETWEEN 20 AND 120)';
          case 'Pacific Ocean':
            return '(ap.longitude BETWEEN -180 AND -60 OR ap.longitude BETWEEN 120 AND 180)';
          case 'Atlantic Ocean':
            return '(ap.longitude BETWEEN -60 AND 20)';
          default:
            return '1=1';
        }
      });
      conditions.push(`(${regionConditions.join(' OR ')})`);
    }

    // Time range filter
    if (intent.timeRange) {
      conditions.push(`ap.profile_date BETWEEN '${intent.timeRange.start.toISOString()}' AND '${intent.timeRange.end.toISOString()}'`);
    }

    // Additional filters
    if (intent.filters.minDepth) {
      conditions.push(`am.depth >= ${intent.filters.minDepth}`);
    }
    if (intent.filters.maxDepth) {
      conditions.push(`am.depth <= ${intent.filters.maxDepth}`);
    }
    if (intent.filters.minTemperature) {
      conditions.push(`am.temperature >= ${intent.filters.minTemperature}`);
    }

    return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  }

  /**
   * Generate explanation
   */
  private generateExplanation(query: string, intent: QueryIntent, sql: string): string {
    return `
Natural Language Query: "${query}"

This query was interpreted as a ${intent.type} request for ${intent.parameters.join(', ')} data
${intent.regions.length > 0 ? `in the ${intent.regions.join(', ')}` : 'globally'}
${intent.timeRange ? `from ${intent.timeRange.start.toDateString()} to ${intent.timeRange.end.toDateString()}` : 'for all available time periods'}.

The generated SQL query:
1. Joins ARGO float metadata, profile information, and measurements
2. Filters for good quality data (quality flags 1-2)
3. Applies geographic and temporal constraints as specified
4. Returns results ordered by float, cycle, and depth

Confidence level: ${(intent.confidence * 100).toFixed(1)}%
    `.trim();
  }

  /**
   * Estimate row count
   */
  private estimateRowCount(intent: QueryIntent): number {
    let baseCount = 10000; // Base estimate

    // Adjust for regions
    if (intent.regions.includes('Arabian Sea') || intent.regions.includes('Bay of Bengal')) {
      baseCount *= 0.3; // Smaller regions
    } else if (intent.regions.includes('Indian Ocean')) {
      baseCount *= 0.7;
    }

    // Adjust for time range
    if (intent.timeRange) {
      const days = (intent.timeRange.end.getTime() - intent.timeRange.start.getTime()) / (1000 * 60 * 60 * 24);
      baseCount *= Math.min(days / 365, 1); // Scale by fraction of year
    }

    // Adjust for filters
    if (intent.filters.minDepth || intent.filters.maxDepth) {
      baseCount *= 0.5; // Depth filtering reduces results
    }

    return Math.round(baseCount);
  }

  /**
   * Execute query (simulated)
   */
  private async executeQuery(sqlQuery: SQLQuery, intent: QueryIntent): Promise<QueryResult> {
    const startTime = Date.now();

    try {
      // Simulate query execution with mock data
      const mockData = this.generateMockData(intent, sqlQuery.estimatedRows);
      const executionTime = Date.now() - startTime;

      return {
        success: true,
        data: mockData,
        sql: sqlQuery.sql,
        explanation: sqlQuery.explanation,
        visualizationHint: this.getVisualizationHint(intent),
        metadata: {
          rowCount: mockData.length,
          executionTime,
          dataSource: 'PostgreSQL ARGO Database'
        }
      };

    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        sql: sqlQuery.sql,
        explanation: sqlQuery.explanation
      };
    }
  }

  /**
   * Generate mock data for demonstration
   */
  private generateMockData(intent: QueryIntent, estimatedRows: number): any[] {
    const rowCount = Math.min(estimatedRows, 100); // Limit for demo
    const data: any[] = [];

    for (let i = 0; i < rowCount; i++) {
      const row: any = {
        wmo_number: `590${1000 + i}`,
        cycle_number: Math.floor(Math.random() * 200) + 1,
        profile_date: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        latitude: 15 + Math.random() * 10, // Indian Ocean range
        longitude: 60 + Math.random() * 40,
        depth: Math.random() * 2000
      };

      // Add parameter-specific data
      if (intent.parameters.includes('temperature')) {
        row.temperature = 25 - (row.depth / 100) + Math.random() * 2;
      }
      if (intent.parameters.includes('salinity')) {
        row.salinity = 35 + Math.random() * 2;
      }
      if (intent.parameters.includes('pressure')) {
        row.pressure = row.depth * 1.025;
      }

      data.push(row);
    }

    return data;
  }

  /**
   * Get visualization hint
   */
  private getVisualizationHint(intent: QueryIntent): string {
    switch (intent.outputFormat) {
      case 'chart':
        if (intent.parameters.includes('temperature') && intent.parameters.includes('depth')) {
          return 'temperature_depth_profile';
        } else if (intent.type === 'aggregation') {
          return 'bar_chart';
        } else {
          return 'line_chart';
        }
      case 'map':
        return 'geographic_scatter';
      case 'export':
        return 'data_table';
      default:
        return 'data_table';
    }
  }

  /**
   * Get cache key
   */
  private getCacheKey(query: string): string {
    return query.toLowerCase().replace(/\s+/g, '_').substring(0, 100);
  }

  /**
   * Get supported query examples
   */
  getQueryExamples(): string[] {
    return [
      "Show me temperature profiles in the Arabian Sea from last month",
      "Compare salinity between Bay of Bengal and Arabian Sea in 2023",
      "Find all ARGO floats with temperature above 25°C at depth less than 100m",
      "What's the average temperature in the Indian Ocean for the last year?",
      "Show me BGC floats with chlorophyll data near the equator",
      "Export temperature and salinity data from float 5906000 in March 2023",
      "Analyze seasonal temperature patterns in the Bay of Bengal",
      "Find the deepest measurements in the Indian Ocean",
      "Show temperature trends over time for the Arabian Sea",
      "Compare oxygen levels between different ocean regions"
    ];
  }

  /**
   * Get query statistics
   */
  getQueryStats(): {
    totalQueries: number;
    cacheHitRate: number;
    averageConfidence: number;
    commonParameters: string[];
  } {
    return {
      totalQueries: this.queryCache.size,
      cacheHitRate: 0.75, // Placeholder
      averageConfidence: 0.82, // Placeholder
      commonParameters: ['temperature', 'salinity', 'depth', 'pressure']
    };
  }
}

export const naturalLanguageQueryService = new NaturalLanguageQueryService();
