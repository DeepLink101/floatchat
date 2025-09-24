const UnifiedOceanService = require('./unifiedOceanService');
const { logger } = require('../utils/logger');

/**
 * Conversational Data Access Service
 * Interprets natural language queries and provides oceanographic data
 */
class ConversationalDataService {
  constructor(dbPool, redisClient) {
    this.db = dbPool;
    this.redis = redisClient;
    this.unifiedService = new UnifiedOceanService(dbPool, redisClient);

    // Query patterns for different types of requests
    this.queryPatterns = {
      // Location-based queries
      location: [
        /\b(?:in|at|near|around|off)\s+(?:the\s+)?(?:coast\s+of\s+)?([a-zA-Z\s,]+)\b/i,
        /\b(?:latitude|lat)\s*[:=]\s*([+-]?\d+(?:\.\d+)?)\b.*?\b(?:longitude|lon|lng)\s*[:=]\s*([+-]?\d+(?:\.\d+)?)\b/i,
        /\b(\d+(?:\.\d+)?)[°]?\s*[NS]\s*,?\s*(\d+(?:\.\d+)?)[°]?\s*[EW]\b/i
      ],

      // Time-based queries
      time: [
        /\b(?:from|since|after)\s+(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/i,
        /\b(?:until|before|to)\s+(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/i,
        /\b(?:last|past)\s+(\d+)\s+(?:day|week|month|year)s?\b/i,
        /\b(\d{4}(?:-\d{2}(?:-\d{2})?)?)\s*(?:to|-)\s*(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/i
      ],

      // Parameter queries
      parameters: [
        /\b(?:temperature|temp|sst|sea surface temperature)\b/i,
        /\b(?:salinity|salt|conductivity)\b/i,
        /\b(?:pressure|depth)\b/i,
        /\b(?:oxygen|dissolved oxygen|do)\b/i,
        /\b(?:ph|pH)\b/i,
        /\b(?:nitrate|nutrients)\b/i,
        /\b(?:chlorophyll|chl)\b/i
      ],

      // Data source queries
      sources: [
        /\b(?:argo|float|buoy)\b/i,
        /\b(?:satellite|remote sensing|modis|viirs)\b/i,
        /\b(?:erddap|ifremer|noaa|coastwatch)\b/i,
        /\b(?:argovis|colorado)\b/i,
        /\b(?:ncei|historical)\b/i
      ],

      // Specific requests
      specific: [
        /\b(?:show|display|get|find)\s+me\b/i,
        /\b(?:what|how|where|when)\s+(?:is|are|was|were)\b/i,
        /\b(?:compare|versus|vs)\b/i,
        /\b(?:latest|recent|current|now)\b/i
      ]
    };
  }

  /**
   * Process natural language query
   */
  async processQuery(query, context = {}) {
    try {
      logger.info(`Processing conversational query: ${query}`);

      // Parse the query to extract intent and parameters
      const parsedQuery = this.parseQuery(query);

      // Execute the appropriate data retrieval
      const results = await this.executeQuery(parsedQuery);

      // Format results for chat interface
      const formattedResults = this.formatResults(results, parsedQuery);

      // Store query analytics
      await this.storeQueryAnalytics(query, parsedQuery, results);

      return {
        success: true,
        query: parsedQuery,
        results: formattedResults,
        metadata: {
          processingTime: Date.now(),
          dataSources: results.metadata?.sourcesQueried || [],
          totalResults: results.metadata?.totalResults || 0
        }
      };

    } catch (error) {
      logger.error('Query processing failed:', error);
      return {
        success: false,
        error: error.message,
        suggestions: this.generateSuggestions(query)
      };
    }
  }

  /**
   * Parse natural language query
   */
  parseQuery(query) {
    const parsed = {
      intent: this.determineIntent(query),
      location: this.extractLocation(query),
      timeRange: this.extractTimeRange(query),
      parameters: this.extractParameters(query),
      dataSources: this.extractDataSources(query),
      filters: this.extractFilters(query),
      raw: query
    };

    return parsed;
  }

  /**
   * Determine query intent
   */
  determineIntent(query) {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('show') || lowerQuery.includes('display') || lowerQuery.includes('get')) {
      return 'retrieve';
    }
    if (lowerQuery.includes('compare') || lowerQuery.includes('versus') || lowerQuery.includes('vs')) {
      return 'compare';
    }
    if (lowerQuery.includes('latest') || lowerQuery.includes('recent') || lowerQuery.includes('current')) {
      return 'latest';
    }
    if (lowerQuery.includes('what is') || lowerQuery.includes('how') || lowerQuery.includes('where')) {
      return 'information';
    }
    if (lowerQuery.includes('analyze') || lowerQuery.includes('analysis')) {
      return 'analyze';
    }

    return 'general';
  }

  /**
   * Extract location information
   */
  extractLocation(query) {
    // Check for named locations
    for (const pattern of this.queryPatterns.location) {
      const match = query.match(pattern);
      if (match) {
        if (match[1] && match[1].includes(',')) {
          // Coordinates format: lat, lng
          const [lat, lng] = match[1].split(',').map(coord => parseFloat(coord.trim()));
          return {
            type: 'coordinates',
            latitude: lat,
            longitude: lng,
            bbox: this.createBbox(lat, lng, 5) // 5 degree buffer
          };
        } else if (match[1]) {
          // Named location
          return {
            type: 'named',
            name: match[1].trim(),
            bbox: this.getLocationBbox(match[1].trim())
          };
        }
      }
    }

    return null;
  }

  /**
   * Extract time range
   */
  extractTimeRange(query) {
    const timeRange = {
      start: null,
      end: null
    };

    // Check for relative time
    const relativeMatch = query.match(/(?:last|past)\s+(\d+)\s+(day|week|month|year)s?/i);
    if (relativeMatch) {
      const amount = parseInt(relativeMatch[1]);
      const unit = relativeMatch[2].toLowerCase();

      const now = new Date();
      timeRange.end = now.toISOString();

      switch (unit) {
        case 'day':
          timeRange.start = new Date(now.getTime() - amount * 24 * 60 * 60 * 1000).toISOString();
          break;
        case 'week':
          timeRange.start = new Date(now.getTime() - amount * 7 * 24 * 60 * 60 * 1000).toISOString();
          break;
        case 'month':
          timeRange.start = new Date(now.getTime() - amount * 30 * 24 * 60 * 60 * 1000).toISOString();
          break;
        case 'year':
          timeRange.start = new Date(now.getTime() - amount * 365 * 24 * 60 * 60 * 1000).toISOString();
          break;
      }
    }

    // Check for absolute dates
    const dateMatches = query.match(/\b(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/g);
    if (dateMatches && dateMatches.length >= 1) {
      timeRange.start = dateMatches[0];
      if (dateMatches.length >= 2) {
        timeRange.end = dateMatches[1];
      }
    }

    return timeRange.start || timeRange.end ? timeRange : null;
  }

  /**
   * Extract oceanographic parameters
   */
  extractParameters(query) {
    const parameters = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('temperature') || lowerQuery.includes('temp')) {
      parameters.push('temperature');
    }
    if (lowerQuery.includes('salinity') || lowerQuery.includes('salt')) {
      parameters.push('salinity');
    }
    if (lowerQuery.includes('pressure') || lowerQuery.includes('depth')) {
      parameters.push('pressure');
    }
    if (lowerQuery.includes('oxygen')) {
      parameters.push('dissolved_oxygen');
    }
    if (lowerQuery.includes('ph')) {
      parameters.push('ph');
    }
    if (lowerQuery.includes('nitrate')) {
      parameters.push('nitrate');
    }
    if (lowerQuery.includes('chlorophyll')) {
      parameters.push('chlorophyll');
    }

    return parameters.length > 0 ? parameters : ['temperature', 'salinity']; // Default parameters
  }

  /**
   * Extract preferred data sources
   */
  extractDataSources(query) {
    const sources = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('argo') || lowerQuery.includes('float')) {
      sources.push('ARGO');
    }
    if (lowerQuery.includes('satellite') || lowerQuery.includes('modis')) {
      sources.push('ERDDAP');
    }
    if (lowerQuery.includes('argovis')) {
      sources.push('ARGOVIS');
    }
    if (lowerQuery.includes('historical') || lowerQuery.includes('ncei')) {
      sources.push('NCEI');
    }

    return sources.length > 0 ? sources : ['ARGO', 'ERDDAP', 'ARGOVIS']; // Default sources
  }

  /**
   * Extract additional filters
   */
  extractFilters(query) {
    const filters = {};

    // Quality filters
    if (query.toLowerCase().includes('good quality') || query.toLowerCase().includes('high quality')) {
      filters.quality = [1, 2]; // Good and probably good
    }

    // Platform type filters
    if (query.toLowerCase().includes('apex')) {
      filters.platformType = 'APEX';
    }
    if (query.toLowerCase().includes('solo')) {
      filters.platformType = 'SOLO';
    }

    return filters;
  }

  /**
   * Execute parsed query
   */
  async executeQuery(parsedQuery) {
    const constraints = {
      dataSources: parsedQuery.dataSources,
      dataType: 'all',
      limit: 100
    };

    // Add location constraints
    if (parsedQuery.location) {
      if (parsedQuery.location.bbox) {
        constraints.bbox = parsedQuery.location.bbox;
      }
    }

    // Add time constraints
    if (parsedQuery.timeRange) {
      if (parsedQuery.timeRange.start) {
        constraints.timeStart = parsedQuery.timeRange.start;
      }
      if (parsedQuery.timeRange.end) {
        constraints.timeEnd = parsedQuery.timeRange.end;
      }
    }

    // Execute search
    return await this.unifiedService.searchData(parsedQuery.raw, constraints);
  }

  /**
   * Format results for chat interface
   */
  formatResults(results, parsedQuery) {
    const formatted = {
      summary: this.generateSummary(results, parsedQuery),
      data: this.formatData(results),
      visualizations: this.suggestVisualizations(results),
      insights: this.generateInsights(results),
      followUp: this.generateFollowUpQuestions(parsedQuery)
    };

    return formatted;
  }

  /**
   * Generate human-readable summary
   */
  generateSummary(results, parsedQuery) {
    const totalResults = results.metadata?.totalResults || 0;
    const sources = results.metadata?.sourcesQueried || [];

    let summary = `Found ${totalResults} oceanographic data points`;

    if (parsedQuery.location) {
      if (parsedQuery.location.type === 'named') {
        summary += ` near ${parsedQuery.location.name}`;
      } else if (parsedQuery.location.type === 'coordinates') {
        summary += ` at ${parsedQuery.location.latitude}°, ${parsedQuery.location.longitude}°`;
      }
    }

    if (parsedQuery.timeRange) {
      summary += ` from ${parsedQuery.timeRange.start || 'recent data'}`;
      if (parsedQuery.timeRange.end) {
        summary += ` to ${parsedQuery.timeRange.end}`;
      }
    }

    if (sources.length > 0) {
      summary += ` using ${sources.join(', ')}`;
    }

    return summary;
  }

  /**
   * Format data for display
   */
  formatData(results) {
    const formatted = {};

    // Format floats
    if (results.floats && results.floats.length > 0) {
      formatted.floats = results.floats.slice(0, 10).map(float => ({
        wmo: float.wmo_number || float.wmo,
        location: `${float.latitude?.toFixed(2)}°, ${float.longitude?.toFixed(2)}°`,
        lastUpdate: float.last_update || float.lastUpdate,
        platformType: float.platform_type || float.platformType,
        source: float.source_gdac || float.source
      }));
    }

    // Format measurements
    if (results.measurements && results.measurements.length > 0) {
      formatted.measurements = results.measurements.slice(0, 20).map(m => ({
        wmo: m.float_wmo || m.wmo,
        timestamp: m.measurement_date || m.timestamp,
        location: `${m.latitude?.toFixed(2)}°, ${m.longitude?.toFixed(2)}°`,
        temperature: m.temperature ? `${m.temperature}°C` : 'N/A',
        salinity: m.salinity ? `${m.salinity} PSU` : 'N/A',
        pressure: m.pressure ? `${m.pressure} dbar` : 'N/A'
      }));
    }

    return formatted;
  }

  /**
   * Suggest visualizations
   */
  suggestVisualizations(results) {
    const suggestions = [];

    if (results.floats && results.floats.length > 0) {
      suggestions.push({
        type: 'map',
        title: 'ARGO Float Locations',
        description: 'Interactive map showing float positions'
      });
    }

    if (results.measurements && results.measurements.length > 0) {
      suggestions.push({
        type: 'profile',
        title: 'Temperature/Salinity Profiles',
        description: 'Vertical profiles of ocean parameters'
      });

      suggestions.push({
        type: 'timeseries',
        title: 'Time Series Analysis',
        description: 'Parameter variations over time'
      });
    }

    return suggestions;
  }

  /**
   * Generate data insights
   */
  generateInsights(results) {
    const insights = [];

    if (results.measurements && results.measurements.length > 10) {
      // Calculate basic statistics
      const temperatures = results.measurements
        .map(m => m.temperature)
        .filter(t => t !== null && !isNaN(t));

      if (temperatures.length > 0) {
        const avgTemp = temperatures.reduce((a, b) => a + b, 0) / temperatures.length;
        const minTemp = Math.min(...temperatures);
        const maxTemp = Math.max(...temperatures);

        insights.push(`Temperature range: ${minTemp.toFixed(1)}°C to ${maxTemp.toFixed(1)}°C (avg: ${avgTemp.toFixed(1)}°C)`);
      }
    }

    return insights;
  }

  /**
   * Generate follow-up questions
   */
  generateFollowUpQuestions(parsedQuery) {
    const questions = [
      "Would you like to see this data on a map?",
      "Would you like to compare this with data from a different time period?",
      "Would you like to see detailed profiles for any of these floats?"
    ];

    if (parsedQuery.parameters && !parsedQuery.parameters.includes('salinity')) {
      questions.push("Would you like to see salinity data as well?");
    }

    return questions;
  }

  /**
   * Store query analytics
   */
  async storeQueryAnalytics(query, parsedQuery, results) {
    try {
      await this.db.query(`
        INSERT INTO user_queries (
          query_text, query_type, data_sources, result_count, execution_time_ms
        ) VALUES ($1, $2, $3, $4, $5)
      `, [
        query,
        parsedQuery.intent,
        JSON.stringify(results.metadata?.sourcesQueried || []),
        results.metadata?.totalResults || 0,
        0 // Would need to track actual execution time
      ]);
    } catch (error) {
      logger.warn('Failed to store query analytics:', error.message);
    }
  }

  /**
   * Generate suggestions for failed queries
   */
  generateSuggestions(query) {
    return [
      "Try specifying a location (e.g., 'Arabian Sea', or coordinates)",
      "Include a time range (e.g., 'last 30 days', or specific dates)",
      "Specify parameters (e.g., 'temperature', 'salinity')",
      "Try simpler queries like 'show me ARGO floats in the Pacific'"
    ];
  }

  /**
   * Create bounding box from coordinates
   */
  createBbox(lat, lng, buffer = 5) {
    return [
      lng - buffer, // minLng
      lat - buffer, // minLat
      lng + buffer, // maxLng
      lat + buffer  // maxLat
    ];
  }

  /**
   * Get bounding box for named location
   */
  getLocationBbox(locationName) {
    // Simple location mapping - in practice, you'd use a geocoding service
    const locations = {
      'arabian sea': [50, 10, 80, 30],
      'bay of bengal': [80, 5, 100, 25],
      'indian ocean': [20, -70, 120, 30],
      'pacific ocean': [120, -70, -60, 70],
      'atlantic ocean': [-80, -70, 20, 70],
      'southern ocean': [-180, -90, 180, -30]
    };

    const key = locationName.toLowerCase();
    return locations[key] || [20, -70, 120, 30]; // Default to Indian Ocean
  }
}

module.exports = ConversationalDataService;
