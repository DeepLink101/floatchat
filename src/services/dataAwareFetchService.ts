/**
 * Phase 3: Data-aware Fetch + Compute Service
 * Intelligent data fetching from ARGO/NASA/NOAA with Indian Ocean bias
 */

import { argoDataService } from './argoDataService';
import { indianOceanArgoService } from './indianOceanArgoService';
import { historicalArgoService } from './historicalArgoService';
import { analyticsService } from './analyticsService';
import { OceanMeasurement } from '@/types';

interface DataSource {
  name: string;
  priority: number;
  region: string;
  reliability: number;
  coverage: string[];
  apiEndpoint?: string;
}

interface QueryContext {
  prompt: string;
  timeRange?: { start: Date; end: Date };
  region?: string;
  variables?: string[];
  analysisType?: string;
}

interface ComputePipelineResult {
  data: any[];
  statistics: any;
  charts: any[];
  sources: DataSource[];
  metadata: {
    processingTime: number;
    dataQuality: number;
    coverage: string;
    indianOceanBias: boolean;
  };
}

class DataAwareFetchService {
  private readonly dataSources: DataSource[] = [
    // Indian Ocean biased sources (higher priority)
    {
      name: 'INCOIS (Indian Ocean)',
      priority: 1.0,
      region: 'indian_ocean',
      reliability: 0.95,
      coverage: ['temperature', 'salinity', 'pressure', 'currents'],
      apiEndpoint: 'https://incois.gov.in/argo/api'
    },
    {
      name: 'Indian Ocean ARGO Network',
      priority: 0.9,
      region: 'indian_ocean',
      reliability: 0.92,
      coverage: ['temperature', 'salinity', 'pressure']
    },
    
    // Global sources (standard priority)
    {
      name: 'IFREMER Global ARGO',
      priority: 0.8,
      region: 'global',
      reliability: 0.98,
      coverage: ['temperature', 'salinity', 'pressure', 'oxygen']
    },
    {
      name: 'NOAA NCEI',
      priority: 0.7,
      region: 'global',
      reliability: 0.94,
      coverage: ['temperature', 'salinity', 'pressure', 'historical']
    },
    {
      name: 'NASA Goddard',
      priority: 0.6,
      region: 'global',
      reliability: 0.90,
      coverage: ['satellite', 'sst', 'chlorophyll', 'sea_level']
    }
  ];

  private readonly INDIAN_OCEAN_BOUNDS = {
    minLat: -35,
    maxLat: 30,
    minLng: 20,
    maxLng: 120
  };

  /**
   * Fetch uploaded NetCDF dataset measurements from backend, filtered by context
   */
  private async fetchUploadedMeasurements(context: QueryContext): Promise<OceanMeasurement[]> {
    try {
      // List datasets
      const listResp = await fetch('/api/data/netcdf/datasets');
      if (!listResp.ok) return [];
      const listJson = await listResp.json();
      const datasets: any[] = Array.isArray(listJson?.data) ? listJson.data : [];
      if (datasets.length === 0) return [];

      // Determine bounds if region is Indian Ocean or specified
      let bounds: { minLat?: number; maxLat?: number; minLng?: number; maxLng?: number } = {};
      if (context.region === 'indian_ocean') {
        bounds = { ...this.INDIAN_OCEAN_BOUNDS };
      }

      // Build query string for filters
      const qs = new URLSearchParams();
      if (context.timeRange) {
        qs.set('start', context.timeRange.start.toISOString());
        qs.set('end', context.timeRange.end.toISOString());
      }
      if (typeof bounds.minLat === 'number') {
        qs.set('minLat', String(bounds.minLat));
        qs.set('maxLat', String(bounds.maxLat));
        qs.set('minLng', String(bounds.minLng));
        qs.set('maxLng', String(bounds.maxLng));
      }

      // Fetch measurements for each dataset (limit to a reasonable count)
      const topN = Math.min(5, datasets.length);
      const results: OceanMeasurement[][] = await Promise.all(
        datasets.slice(0, topN).map(async (d: any) => {
          const id = d.id || d?.datasetId || d?.summary?.id;
          if (!id) return [] as OceanMeasurement[];
          const url = `/api/data/netcdf/datasets/${encodeURIComponent(id)}/measurements${qs.toString() ? `?${qs.toString()}` : ''}`;
          try {
            const r = await fetch(url);
            if (!r.ok) return [] as OceanMeasurement[];
            const j = await r.json();
            return Array.isArray(j?.data) ? (j.data as OceanMeasurement[]) : [];
          } catch {
            return [] as OceanMeasurement[];
          }
        })
      );

      // Flatten and return
      return results.flat();
    } catch (e) {
      console.warn('Failed to fetch uploaded NetCDF measurements:', e);
      return [];
    }
  }

  /**
   * Intelligent data fetching based on prompt analysis
   */
  async fetchRelevantData(context: QueryContext): Promise<ComputePipelineResult> {
    const startTime = Date.now();
    
    // Analyze prompt for data requirements
    const requirements = this.analyzePrompt(context.prompt);
    
    // Rank sources based on requirements and Indian Ocean bias
    const rankedSources = this.rankDataSources(requirements, context.region);
    
    // Fetch data from prioritized sources
    const fetchedData = await this.fetchFromSources(rankedSources, context);
    // Strict date filtering if timeRange provided
    if (context.timeRange && fetchedData.measurements?.length) {
      const { start, end } = context.timeRange;
      const s = start.getTime();
      const e = end.getTime();
      fetchedData.measurements = fetchedData.measurements.filter((m: OceanMeasurement) => {
        const t = new Date(m.measurementDate as any).getTime();
        return isFinite(t) && t >= s && t <= e;
      });
    }
    
    // Run compute pipeline
    const computeResults = await this.runComputePipeline(fetchedData, requirements, context);
    
    const processingTime = Date.now() - startTime;
    
    return {
      data: fetchedData.measurements,
      statistics: computeResults.statistics,
      charts: computeResults.charts,
      sources: rankedSources.slice(0, 3), // Top 3 sources used
      metadata: {
        processingTime,
        dataQuality: this.calculateDataQuality(fetchedData.measurements),
        coverage: this.calculateCoverage(fetchedData.measurements),
        indianOceanBias: this.isIndianOceanQuery(context)
      }
    };
  }

  /**
   * Analyze prompt to extract data requirements
   */
  private analyzePrompt(prompt: string): any {
    const lowerPrompt = prompt.toLowerCase();
    
    const requirements = {
      variables: [] as string[],
      analysisType: 'descriptive',
      timeRange: 'recent',
      spatialScope: 'regional',
      priority: 'standard'
    };

    // Extract variables
    if (lowerPrompt.includes('temperature') || lowerPrompt.includes('temp')) {
      requirements.variables.push('temperature');
    }
    if (lowerPrompt.includes('salinity') || lowerPrompt.includes('salt')) {
      requirements.variables.push('salinity');
    }
    if (lowerPrompt.includes('pressure') || lowerPrompt.includes('depth')) {
      requirements.variables.push('pressure');
    }
    if (lowerPrompt.includes('current') || lowerPrompt.includes('flow')) {
      requirements.variables.push('currents');
    }

    // Determine analysis type
    if (lowerPrompt.includes('trend') || lowerPrompt.includes('change')) {
      requirements.analysisType = 'trend';
    } else if (lowerPrompt.includes('compare') || lowerPrompt.includes('difference')) {
      requirements.analysisType = 'comparative';
    } else if (lowerPrompt.includes('anomaly') || lowerPrompt.includes('unusual')) {
      requirements.analysisType = 'anomaly';
    }

    // Time range
    if (lowerPrompt.includes('historical') || lowerPrompt.includes('past')) {
      requirements.timeRange = 'historical';
    } else if (lowerPrompt.includes('recent') || lowerPrompt.includes('current')) {
      requirements.timeRange = 'recent';
    }

    return requirements;
  }

  /**
   * Rank data sources with Indian Ocean bias
   */
  private rankDataSources(requirements: any, region?: string): DataSource[] {
    return this.dataSources
      .map(source => ({
        ...source,
        score: this.calculateSourceScore(source, requirements, region)
      }))
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Calculate source priority score with Indian Ocean bias
   */
  private calculateSourceScore(source: DataSource, requirements: any, region?: string): number {
    let score = source.priority * source.reliability;

    // Indian Ocean bias - boost Indian Ocean sources
    if (source.region === 'indian_ocean') {
      score *= 1.5; // 50% boost for Indian Ocean sources
    }

    // Regional relevance
    if (region && source.region === region) {
      score *= 1.3;
    }

    // Variable coverage
    const variableCoverage = requirements.variables.filter((v: string) => 
      source.coverage.includes(v)
    ).length / Math.max(requirements.variables.length, 1);
    score *= (0.5 + 0.5 * variableCoverage);

    return score;
  }

  /**
   * Fetch data from prioritized sources
   */
  private async fetchFromSources(sources: DataSource[], context: QueryContext): Promise<{
    measurements: OceanMeasurement[];
    metadata: any;
  }> {
    const measurements: OceanMeasurement[] = [];
    const sourceResults: any[] = [];

    // 0) Uploaded NetCDF datasets (always include automatically when overlapping filters)
    try {
      const uploaded = await this.fetchUploadedMeasurements(context);
      if (uploaded.length > 0) {
        measurements.push(...uploaded);
        sourceResults.push({ source: 'Uploaded NetCDF', dataPoints: uploaded.length, quality: this.calculateDataQuality(uploaded) });
        console.log(`📥 Included ${uploaded.length} measurements from uploaded NetCDF datasets`);
      }
    } catch (e) {
      console.warn('Uploaded datasets fetch failed:', e);
    }

    // Try sources in priority order
    for (const source of sources.slice(0, 3)) { // Top 3 sources
      try {
        let sourceData: OceanMeasurement[] = [];

        if (source.name.includes('Indian Ocean') || source.region === 'indian_ocean') {
          // Fetch from Indian Ocean service
          const floats = await indianOceanArgoService.getAllIndianOceanFloats();
          for (const float of floats.slice(0, 5)) {
            try {
              const floatMeasurements = await argoDataService.getFloatMeasurements(float.wmo);
              sourceData.push(...floatMeasurements.slice(0, 20));
            } catch (error) {
              console.warn(`Failed to get measurements for float ${float.wmo}`);
            }
          }
        } else if (context.timeRange || context.prompt.includes('historical')) {
          // Fetch historical data
          const historicalDate = context.timeRange?.start || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
          const historicalData = await historicalArgoService.getDataForDate(historicalDate);
          sourceData = historicalData.measurements.slice(0, 50);
        } else {
          // Fetch current ARGO data
          const floats = await argoDataService.getAllActiveFloats();
          for (const float of floats.slice(0, 5)) {
            try {
              const floatMeasurements = await argoDataService.getFloatMeasurements(float.wmo);
              sourceData.push(...floatMeasurements.slice(0, 20));
            } catch (error) {
              console.warn(`Failed to get measurements for float ${float.wmo}`);
            }
          }
        }

        measurements.push(...sourceData);
        sourceResults.push({
          source: source.name,
          dataPoints: sourceData.length,
          quality: this.calculateDataQuality(sourceData)
        });

        console.log(`✅ Fetched ${sourceData.length} measurements from ${source.name}`);

      } catch (error) {
        console.warn(`❌ Failed to fetch from ${source.name}:`, error);
        sourceResults.push({
          source: source.name,
          dataPoints: 0,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return {
      measurements,
      metadata: {
        sources: sourceResults,
        totalDataPoints: measurements.length,
        qualityScore: this.calculateDataQuality(measurements)
      }
    };
  }

  /**
   * Run compute pipeline with statistics and charts
   */
  private async runComputePipeline(data: { measurements: OceanMeasurement[] }, requirements: any, context?: QueryContext): Promise<{
    statistics: any;
    charts: any[];
  }> {
    const { measurements } = data;

    if (measurements.length === 0) {
      return {
        statistics: { error: 'No data available for analysis' },
        charts: []
      };
    }

    // Create analytics session
    const session = await analyticsService.createSession({
      userPreferences: { statisticalRigor: 'confirmatory' }
    });

    // Perform analysis based on requirements
    let analysisResults: any = {};
    const charts: any[] = [];

    try {
      if (requirements.analysisType === 'trend') {
        // Trend analysis
        const trendResult = await analyticsService.performTrendAnalysis(measurements, 'temperature');
        analysisResults.trend = trendResult;
        
        charts.push({
          type: 'time_series',
          title: 'Temperature Trend Analysis',
          data: measurements.map((m, i) => ({ x: i, y: m.temperature })),
          trend: trendResult
        });
      }

      if (requirements.analysisType === 'comparative') {
        // Comparative analysis
        const group1 = measurements.slice(0, Math.floor(measurements.length / 2))
          .map(m => m.temperature).filter(t => t != null);
        const group2 = measurements.slice(Math.floor(measurements.length / 2))
          .map(m => m.temperature).filter(t => t != null);
        
        if (group1.length > 0 && group2.length > 0) {
          const compareResult = await analyticsService.performComparativeAnalysis(group1, group2);
          analysisResults.comparison = compareResult;
          
          charts.push({
            type: 'box_plot',
            title: 'Temperature Comparison',
            data: [
              { group: 'Group 1', values: group1 },
              { group: 'Group 2', values: group2 }
            ],
            statistics: compareResult
          });
        }
      }

      // Always include descriptive statistics
      const temperatures = measurements.map(m => m.temperature).filter(t => t != null);
      if (temperatures.length > 0) {
        const mean = temperatures.reduce((a, b) => a + b, 0) / temperatures.length;
        const std = Math.sqrt(temperatures.reduce((sum, t) => sum + Math.pow(t - mean, 2), 0) / (temperatures.length - 1));
        
        analysisResults.descriptive = {
          parameter: 'temperature',
          count: temperatures.length,
          mean,
          standardDeviation: std,
          minimum: Math.min(...temperatures),
          maximum: Math.max(...temperatures)
        };

        charts.push({
          type: 'histogram',
          title: 'Temperature Distribution',
          data: temperatures,
          statistics: analysisResults.descriptive
        });
      }

    } catch (error) {
      console.error('Error in compute pipeline:', error);
      analysisResults.error = error instanceof Error ? error.message : 'Analysis failed';
    }

    return {
      statistics: analysisResults,
      charts
    };
  }

  /**
   * Check if query is Indian Ocean focused
   */
  private isIndianOceanQuery(context: QueryContext): boolean {
    const prompt = context.prompt.toLowerCase();
    return prompt.includes('indian ocean') || 
           prompt.includes('arabian sea') || 
           prompt.includes('bay of bengal') ||
           (context.region === 'indian_ocean');
  }

  /**
   * Calculate data quality score
   */
  private calculateDataQuality(measurements: OceanMeasurement[]): number {
    if (measurements.length === 0) return 0;

    let qualityScore = 0;
    let validMeasurements = 0;

    for (const measurement of measurements) {
      let measurementQuality = 0;
      let parameterCount = 0;

      // Check temperature
      if (measurement.temperature !== null && measurement.temperature !== undefined) {
        measurementQuality += measurement.temperature > -5 && measurement.temperature < 40 ? 1 : 0.5;
        parameterCount++;
      }

      // Check salinity
      if (measurement.salinity !== null && measurement.salinity !== undefined) {
        measurementQuality += measurement.salinity > 30 && measurement.salinity < 40 ? 1 : 0.5;
        parameterCount++;
      }

      // Check pressure
      if (measurement.pressure !== null && measurement.pressure !== undefined) {
        measurementQuality += measurement.pressure > 0 ? 1 : 0.5;
        parameterCount++;
      }

      if (parameterCount > 0) {
        qualityScore += measurementQuality / parameterCount;
        validMeasurements++;
      }
    }

    return validMeasurements > 0 ? qualityScore / validMeasurements : 0;
  }

  /**
   * Calculate spatial/temporal coverage
   */
  private calculateCoverage(measurements: OceanMeasurement[]): string {
    if (measurements.length === 0) return 'No coverage';

    const latitudes = measurements.map(m => m.latitude).filter(lat => lat != null);
    const longitudes = measurements.map(m => m.longitude).filter(lng => lng != null);

    if (latitudes.length === 0 || longitudes.length === 0) {
      return 'Limited coverage';
    }

    const latRange = Math.max(...latitudes) - Math.min(...latitudes);
    const lngRange = Math.max(...longitudes) - Math.min(...longitudes);

    if (latRange > 20 && lngRange > 20) {
      return 'Global coverage';
    } else if (latRange > 10 && lngRange > 10) {
      return 'Regional coverage';
    } else {
      return 'Local coverage';
    }
  }

  /**
   * Get data source recommendations based on query
   */
  getSourceRecommendations(context: QueryContext): DataSource[] {
    const requirements = this.analyzePrompt(context.prompt);
    return this.rankDataSources(requirements, context.region).slice(0, 5);
  }
}

export const dataAwareFetchService = new DataAwareFetchService();
