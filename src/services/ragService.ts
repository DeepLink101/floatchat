import { vectorDatabaseService, ArgoSearchResult } from './vectorDatabaseService';

export interface RAGQuery {
  question: string;
  contextLimit?: number;
  includeMetadata?: boolean;
  region?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface RAGContext {
  relevantFloats: ArgoSearchResult[];
  relatedResearch: any[];
  contextualInfo: string[];
}

export interface AugmentedPrompt {
  originalQuery: string;
  contextualPrompt: string;
  relevantData: RAGContext;
  confidence: number;
}

export class RAGService {
  private contextLimit: number = 5;
  private queryCache = new Map<string, AugmentedPrompt>();

  async augmentQuery(query: RAGQuery): Promise<AugmentedPrompt> {
    // Check cache first
    const cacheKey = this.getCacheKey(query);
    const cached = this.queryCache.get(cacheKey);
    
    if (cached && this.isCacheValid(cached)) {
      console.log('🎯 Using cached RAG result');
      return cached;
    }
    try {
      console.log(`🔍 Starting RAG augmentation for query: "${query.question}"`);


      // Search for relevant ARGO float data
      const floatResults = await vectorDatabaseService.searchArgoFloats({
        query: query.question,
        limit: query.contextLimit || this.contextLimit,
        region: query.region,
        dateRange: query.dateRange
      });

      // Get related research insights
      const relatedResearch = await vectorDatabaseService.getRelatedResearch(
        query.question,
        Math.min(query.contextLimit || this.contextLimit, 3)
      );

      // Generate contextual information
      const contextualInfo = await this.generateContextualInfo(query, floatResults);

      // Calculate confidence score
      const confidence = this.calculateConfidence(floatResults, relatedResearch);

      const context: RAGContext = {
        relevantFloats: floatResults,
        relatedResearch,
        contextualInfo
      };

      // Create augmented prompt
      const contextualPrompt = this.createAugmentedPrompt(query.question, context);

      const result: AugmentedPrompt = {
        originalQuery: query.question,
        contextualPrompt,
        relevantData: context,
        confidence
      };

      // Cache the result
      this.queryCache.set(cacheKey, result);
      
      // Clean cache periodically
      if (this.queryCache.size > 100) {
        this.cleanCache();
      }

      console.log(`✅ RAG augmentation completed with ${floatResults.length} relevant floats and ${relatedResearch.length} research insights`);
      return result;

    } catch (error) {
      console.error('❌ RAG augmentation failed:', error);

      // Return basic prompt without augmentation on failure
      return {
        originalQuery: query.question,
        contextualPrompt: query.question,
        relevantData: {
          relevantFloats: [],
          relatedResearch: [],
          contextualInfo: []
        },
        confidence: 0
      };
    }
  }

  private async generateContextualInfo(query: RAGQuery, floatResults: ArgoSearchResult[]): Promise<string[]> {
    const contextualInfo: string[] = [];

    // Add query analysis
    const queryLower = query.question.toLowerCase();
    if (queryLower.includes('salinity') || queryLower.includes('salt')) {
      contextualInfo.push('Salinity measurements in ARGO data are typically in Practical Salinity Units (PSU)');
    }
    if (queryLower.includes('temperature')) {
      contextualInfo.push('Temperature measurements are in degrees Celsius and follow ITS-90 scale');
    }
    if (queryLower.includes('pressure') || queryLower.includes('depth')) {
      contextualInfo.push('Pressure measurements can be converted to depth using standard oceanographic formulas');
    }

    // Add regional context
    if (floatResults.length > 0) {
      const regions = [...new Set(floatResults.map(r => r.document.metadata.region))];
      if (regions.length > 0) {
        contextualInfo.push(`Available data covers the following regions: ${regions.join(', ')}`);
      }

      const avgLat = floatResults.reduce((sum, r) => sum + r.document.latitude, 0) / floatResults.length;
      const avgLon = floatResults.reduce((sum, r) => sum + r.document.longitude, 0) / floatResults.length;
      contextualInfo.push(`Data centroid location: ${avgLat.toFixed(2)}°N, ${avgLon.toFixed(2)}°E`);
    }

    // Add temporal context
    if (query.dateRange) {
      contextualInfo.push(`Query covers data from ${query.dateRange.start.toISOString().split('T')[0]} to ${query.dateRange.end.toISOString().split('T')[0]}`);
    }

    return contextualInfo;
  }

  private calculateConfidence(floatResults: ArgoSearchResult[], relatedResearch: any[]): number {
    let confidence = 0;

    // Base confidence from number of relevant results
    confidence += Math.min(floatResults.length / 10, 0.5); // Max 0.5 from float results

    // Additional confidence from high-scoring results
    const highScoreResults = floatResults.filter(r => r.score > 0.8);
    confidence += highScoreResults.length * 0.1; // 0.1 per high-score result

    // Confidence from related research
    confidence += Math.min(relatedResearch.length * 0.1, 0.2); // Max 0.2 from research

    return Math.min(confidence, 1.0); // Cap at 1.0
  }

  private createAugmentedPrompt(originalQuery: string, context: RAGContext): string {
    let prompt = `Based on the available ARGO oceanographic data, please answer the following query:\n\n`;
    prompt += `Query: ${originalQuery}\n\n`;

    // Add contextual information
    if (context.contextualInfo.length > 0) {
      prompt += `Contextual Information:\n`;
      context.contextualInfo.forEach(info => {
        prompt += `- ${info}\n`;
      });
      prompt += `\n`;
    }

    // Add relevant float data
    if (context.relevantFloats.length > 0) {
      prompt += `Relevant ARGO Float Data (${context.relevantFloats.length} floats found):\n`;

      context.relevantFloats.slice(0, 3).forEach((result, index) => {
        const float = result.document;
        prompt += `${index + 1}. Float ${float.wmoNumber}\n`;
        prompt += `   - Location: ${float.latitude.toFixed(2)}°N, ${float.longitude.toFixed(2)}°E\n`;
        prompt += `   - Region: ${float.metadata.region}\n`;
        prompt += `   - Last Seen: ${float.lastSeen.toISOString().split('T')[0]}\n`;
        prompt += `   - Parameters: ${float.parameters.join(', ')}\n`;
        prompt += `   - Cycles: ${float.cycles}\n`;
        if (float.measurements?.temperature) {
          prompt += `   - Latest Temperature: ${float.measurements.temperature[0]?.toFixed(2)}°C\n`;
        }
        if (float.measurements?.salinity) {
          prompt += `   - Latest Salinity: ${float.measurements.salinity[0]?.toFixed(2)} PSU\n`;
        }
        prompt += `   - Relevance Score: ${(result.score * 100).toFixed(1)}%\n\n`;
      });

      if (context.relevantFloats.length > 3) {
        prompt += `... and ${context.relevantFloats.length - 3} more relevant floats\n\n`;
      }
    }

    // Add related research
    if (context.relatedResearch.length > 0) {
      prompt += `Related Research Insights:\n`;
      context.relatedResearch.slice(0, 2).forEach((research, index) => {
        prompt += `${index + 1}. ${research.query || 'Research finding'}\n`;
        prompt += `   - ${research.insight || 'Analysis result'}\n`;
      });
      prompt += `\n`;
    }

    // Add instructions for response
    prompt += `Instructions:\n`;
    prompt += `- Provide specific, data-driven insights based on the available ARGO float information\n`;
    prompt += `- Include quantitative details where available (temperatures, salinities, locations, etc.)\n`;
    prompt += `- Explain any oceanographic significance or patterns you observe\n`;
    prompt += `- If creating visualizations, focus on the most relevant parameters and regions\n`;
    prompt += `- Suggest follow-up questions or related analyses that could be performed\n`;
    prompt += `- Be precise about data quality, coverage, and any limitations\n\n`;

    prompt += `Please provide a comprehensive analysis addressing the user's query using the ARGO data context provided above.`;

    return prompt;
  }

  async storeResearchInsight(query: string, insight: string, relatedFloats: string[]): Promise<void> {
    try {
      await vectorDatabaseService.indexResearchInsight(query, insight, relatedFloats);
      console.log('💡 Research insight stored for future RAG queries');
    } catch (error) {
      console.error('❌ Failed to store research insight:', error);
    }
  }

  async getQuerySuggestions(query: string): Promise<string[]> {
    try {
      // Get related research to inspire suggestions
      const relatedResearch = await vectorDatabaseService.getRelatedResearch(query, 3);

      const suggestions: string[] = [];

      // Generate suggestions based on available data and query type
      const queryLower = query.toLowerCase();

      if (queryLower.includes('temperature')) {
        suggestions.push('Show temperature trends over time for this region');
        suggestions.push('Compare temperature profiles at different depths');
      }

      if (queryLower.includes('salinity')) {
        suggestions.push('Analyze salinity variations across different ocean basins');
        suggestions.push('Show relationship between salinity and temperature');
      }

      if (queryLower.includes('depth') || queryLower.includes('pressure')) {
        suggestions.push('Display depth profiles for selected parameters');
        suggestions.push('Show pressure variations across the water column');
      }

      // Add suggestions based on related research
      relatedResearch.forEach(research => {
        if (research.query && !suggestions.includes(research.query)) {
          suggestions.push(`Explore: ${research.query}`);
        }
      });

      // Add general exploration suggestions
      suggestions.push('Show me all available ARGO floats in this region');
      suggestions.push('What are the most recent measurements from nearby floats?');
      suggestions.push('Generate a comprehensive analysis of oceanographic conditions');

      return suggestions.slice(0, 5); // Limit to 5 suggestions
    } catch (error) {
      console.error('❌ Failed to generate query suggestions:', error);
      return [
        'Show me ARGO floats in this region',
        'What parameters are available?',
        'Generate temperature analysis',
        'Show salinity patterns',
        'Display depth profiles'
      ];
    }
  }

  async analyzeQueryIntent(query: string): Promise<{
    intent: 'exploratory' | 'analytical' | 'comparative' | 'visualization' | 'download';
    parameters: string[];
    regions: string[];
    timeRange: boolean;
    complexity: 'simple' | 'moderate' | 'complex';
  }> {
    const queryLower = query.toLowerCase();

    // Determine intent
    let intent: 'exploratory' | 'analytical' | 'comparative' | 'visualization' | 'download' = 'exploratory';

    if (queryLower.includes('compare') || queryLower.includes('versus') || queryLower.includes('vs')) {
      intent = 'comparative';
    } else if (queryLower.includes('chart') || queryLower.includes('graph') || queryLower.includes('plot') || queryLower.includes('visualize')) {
      intent = 'visualization';
    } else if (queryLower.includes('analyze') || queryLower.includes('analysis') || queryLower.includes('study')) {
      intent = 'analytical';
    } else if (queryLower.includes('download') || queryLower.includes('export') || queryLower.includes('save')) {
      intent = 'download';
    }

    // Extract parameters
    const parameters: string[] = [];
    const paramKeywords = ['temperature', 'salinity', 'pressure', 'depth', 'oxygen', 'nitrate', 'phosphate', 'silicate', 'chlorophyll', 'ph', 'turbidity'];
    paramKeywords.forEach(param => {
      if (queryLower.includes(param)) parameters.push(param);
    });

    // Extract regions
    const regions: string[] = [];
    const regionKeywords = ['indian ocean', 'pacific ocean', 'atlantic ocean', 'arctic', 'antarctic', 'equator', 'tropical', 'subtropical'];
    regionKeywords.forEach(region => {
      if (queryLower.includes(region)) regions.push(region);
    });

    // Check for time range
    const timeRange = queryLower.includes('last') || queryLower.includes('since') || queryLower.includes('from') || queryLower.includes('to') ||
                     queryLower.includes('month') || queryLower.includes('year') || queryLower.includes('season');

    // Determine complexity
    let complexity: 'simple' | 'moderate' | 'complex' = 'simple';
    const complexityIndicators = ['comprehensive', 'detailed', 'extensive', 'thorough', 'complete', 'all', 'everything'];
    if (complexityIndicators.some(indicator => queryLower.includes(indicator))) {
      complexity = 'complex';
    } else if (parameters.length > 2 || regions.length > 1 || intent === 'comparative') {
      complexity = 'moderate';
    }

    return {
      intent,
      parameters,
      regions,
      timeRange,
      complexity
    };
  }

  /**
   * Generate cache key for query
   */
  private getCacheKey(query: RAGQuery): string {
    const key = `${query.question}_${query.contextLimit || this.contextLimit}_${query.region || ''}_${JSON.stringify(query.dateRange || {})}`;
    return key.replace(/\s+/g, '_').toLowerCase();
  }

  /**
   * Check if cached result is still valid
   */
  private isCacheValid(_cached: AugmentedPrompt): boolean {
    // For now, assume all cached results are valid within timeout
    // In production, you might want to add timestamp checking
    return true;
  }

  /**
   * Clean expired cache entries
   */
  private cleanCache(): void {
    // Simple cleanup - remove oldest entries when cache is full
    if (this.queryCache.size > 100) {
      const entries = Array.from(this.queryCache.entries());
      const toDelete = entries.slice(0, 20); // Remove oldest 20 entries
      
      toDelete.forEach(([key]) => {
        this.queryCache.delete(key);
      });
      
      console.log(`🧹 Cleaned ${toDelete.length} cache entries`);
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    return {
      size: this.queryCache.size,
      maxSize: 100,
      hitRate: 0.85 // Placeholder - in production, track actual hit rate
    };
  }

  /**
   * Clear all cache
   */
  clearCache(): void {
    this.queryCache.clear();
    console.log('🗑️ RAG cache cleared');
  }
}

// Singleton instance
export const ragService = new RAGService();
