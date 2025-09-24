import { ArgoFloat, OceanMeasurement } from '@/types';
import { realArgoDataFetcher } from './realArgoDataFetcher';

/**
 * Real ARGO Data Service
 * Provides access to live ARGO float data from actual sources
 * No mock or simulated data - only real oceanographic measurements
 */
export class ArgoDataService {

  /**
   * Get all active ARGO floats from real data sources
   * Filters for major floats only (active, recent data, established platforms)
   */
  async getAllActiveFloats(): Promise<ArgoFloat[]> {
    console.log('🌊 Fetching real ARGO data - major floats only...');
    
    try {
      const allFloats = await realArgoDataFetcher.getAllActiveFloats();
      
      // Additional filtering for dashboard - only major floats
      const majorFloats = this.filterForDashboard(allFloats);
      
      console.log(`✅ Retrieved ${majorFloats.length} major active ARGO floats for dashboard`);
      return majorFloats;
    } catch (error) {
      console.error('❌ Error fetching real ARGO data:', error);
      return [];
    }
  }

  /**
   * Get ALL ARGO floats (no dashboard filtering). Intended for global map plots.
   */
  async getAllFloatsRaw(): Promise<ArgoFloat[]> {
    try {
      const allFloats = await realArgoDataFetcher.getAllActiveFloats();
      console.log(`🌍 Raw global floats count (unfiltered): ${allFloats.length}`);
      return allFloats;
    } catch (error) {
      console.error('❌ Error fetching raw ARGO floats:', error);
      return [];
    }
  }

  /**
   * Filter floats specifically for dashboard display
   * Only show major, high-quality, recently active floats
   */
  private filterForDashboard(floats: ArgoFloat[]): ArgoFloat[] {
    const now = Date.now();
    const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
    
    return floats.filter(float => {
      // Only active floats
      if (float.status !== 'active') return false;
      
      // Only floats with very recent data (within 7 days for dashboard)
      if (new Date(float.lastUpdate).getTime() < sevenDaysAgo) return false;
      
      // Only major platform types (established, reliable platforms)
      const majorPlatforms = ['APEX', 'SOLO', 'ARVOR', 'PROVOR', 'NOVA'];
      if (!majorPlatforms.includes(float.platformType)) return false;
      
      // Only well-established floats (more than 20 cycles for dashboard)
      if (float.cycleNumber < 20) return false;
      
      // Only real-time or adjusted data modes
      if (!['R', 'A'].includes(float.dataMode)) return false;
      
      return true;
    });
  }

  /**
   * Get floats by region with real data
   */
  async getFloatsByRegion(bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  }): Promise<ArgoFloat[]> {
    try {
      const regionFloats = await realArgoDataFetcher.getFloatsByRegion(bounds);
      return this.filterForDashboard(regionFloats);
    } catch (error) {
      console.error('Error fetching regional ARGO data:', error);
      return [];
    }
  }

  /**
   * Get real measurements for a specific float
   */
  async getFloatMeasurements(wmo: string): Promise<OceanMeasurement[]> {
    try {
      console.log(`🌊 Fetching real measurements for float ${wmo}...`);
      const measurements = await realArgoDataFetcher.getFloatMeasurements(wmo);
      
      // Filter for high-quality measurements only
      return measurements.filter((m: OceanMeasurement) => 
        m.qualityFlag && [1, 2].includes(m.qualityFlag)
      );
    } catch (error) {
      console.error(`❌ Error fetching measurements for float ${wmo}:`, error);
      return [];
    }
  }

  /**
   * Get real-time statistics from live data
   */
  async getArgoStatistics(): Promise<{
    totalFloats: number;
    activeFloats: number;
    recentMeasurements: number;
    globalCoverage: Record<string, number>;
  }> {
    try {
      const allFloats = await this.getAllActiveFloats();
      const now = Date.now();
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      
      const recentMeasurements = allFloats.filter(float => 
        new Date(float.lastUpdate).getTime() > oneDayAgo
      ).length;
      
      const globalCoverage = allFloats.reduce((acc, float) => {
        const region = float.region || 'Unknown';
        acc[region] = (acc[region] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      return {
        totalFloats: allFloats.length,
        activeFloats: allFloats.filter(f => f.status === 'active').length,
        recentMeasurements,
        globalCoverage
      };
    } catch (error) {
      console.error('Error getting ARGO statistics:', error);
      return {
        totalFloats: 0,
        activeFloats: 0,
        recentMeasurements: 0,
        globalCoverage: {}
      };
    }
  }

  /**
   * Search floats by criteria (real data only)
   */
  async searchFloats(criteria: {
    wmo?: string;
    region?: string;
    platformType?: string;
    status?: string;
    maxAge?: number; // days
  }): Promise<ArgoFloat[]> {
    try {
      const allFloats = await this.getAllActiveFloats();
      
      return allFloats.filter(float => {
        if (criteria.wmo && !float.wmo.includes(criteria.wmo)) return false;
        if (criteria.region && !float.region?.toLowerCase().includes(criteria.region.toLowerCase())) return false;
        if (criteria.platformType && float.platformType !== criteria.platformType) return false;
        if (criteria.status && float.status !== criteria.status) return false;
        
        if (criteria.maxAge) {
          const maxAgeMs = criteria.maxAge * 24 * 60 * 60 * 1000;
          const floatAge = Date.now() - new Date(float.lastUpdate).getTime();
          if (floatAge > maxAgeMs) return false;
        }
        
        return true;
      });
    } catch (error) {
      console.error('Error searching floats:', error);
      return [];
    }
  }

  /**
   * Get floats for a specific ocean basin (major floats only)
   */
  async getFloatsByOcean(ocean: 'Atlantic' | 'Pacific' | 'Indian' | 'Arctic' | 'Southern'): Promise<ArgoFloat[]> {
    try {
      const allFloats = await this.getAllActiveFloats();
      
      return allFloats.filter(float => {
        const region = float.region?.toLowerCase() || '';
        const oceanLower = ocean.toLowerCase();
        
        return region.includes(oceanLower) || 
               (oceanLower === 'indian' && (region.includes('arabian') || region.includes('bengal'))) ||
               (oceanLower === 'southern' && region.includes('southern')) ||
               (oceanLower === 'arctic' && region.includes('arctic'));
      });
    } catch (error) {
      console.error(`Error fetching ${ocean} Ocean floats:`, error);
      return [];
    }
  }

  /**
   * Get health status of real data sources
   */
  async getDataSourceHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'offline';
    sources: Record<string, boolean>;
    lastUpdate: Date;
  }> {
    try {
      const healthStatus = await realArgoDataFetcher.getHealthStatus();
      
      return {
        status: healthStatus.overallHealth > 80 ? 'healthy' : 
                healthStatus.overallHealth > 50 ? 'degraded' : 'offline',
        sources: Object.fromEntries(
          Object.entries(healthStatus.serverHealth).map(([key, value]: [string, any]) => 
            [key, value.successfulRequests > 0]
          )
        ),
        lastUpdate: new Date()
      };
    } catch (error) {
      console.error('Error getting data source health:', error);
      return {
        status: 'offline',
        sources: {},
        lastUpdate: new Date()
      };
    }
  }
}

// Export singleton instance
export const argoDataService = new ArgoDataService();
