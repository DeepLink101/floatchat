import axios from 'axios';
import { ArgoFloat, OceanMeasurement } from '@/types';
import { realArgoDataFetcher } from './realArgoDataFetcher';

/**
 * Real Indian Ocean ARGO Data Service
 * Fetches live data from actual ARGO data sources via backend proxy
 */
export class IndianOceanArgoService {

  // Indian Ocean bounds for filtering
  private readonly INDIAN_OCEAN_BOUNDS = {
    minLat: -70,
    maxLat: 30,
    minLng: 20,
    maxLng: 120
  };

  private cache = new Map<string, any>();
  private cacheTimeout = 15 * 60 * 1000; // 15 minutes

  /**
   * Get API base URL for backend proxy
   */
  private getApiBaseUrl(): string {
    // Use environment variable or default to localhost
    const env = (import.meta as any).env;
    const baseUrl = env?.VITE_API_URL || 'http://localhost:5000';
    // Remove trailing slash and ensure no duplicate /api
    return baseUrl.replace(/\/$/, '').replace(/\/api$/, '');
  }

  /**
   * Get all active ARGO floats in the Indian Ocean from real data sources - now using backend proxy
   */
  async getAllIndianOceanFloats(): Promise<ArgoFloat[]> {
    console.log('🌊 Fetching real Indian Ocean ARGO data from GDAC servers...');

    const cacheKey = 'indian_ocean_floats';

    // Check cache first
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      console.log('✅ Using cached Indian Ocean ARGO data');
      return cached;
    }

    try {
      // Get floats specifically for Indian Ocean region
      const floats = await realArgoDataFetcher.getFloatsByRegion(this.INDIAN_OCEAN_BOUNDS);

      // Additional filtering for major floats
      const majorFloats = this.filterMajorFloats(floats);
      const uniqueFloats = this.removeDuplicates(majorFloats);

      console.log(`🎯 Total active Indian Ocean ARGO floats: ${uniqueFloats.length}`);
      this.logIndianOceanCoverage(uniqueFloats);

      // Cache the results
      this.setCache(cacheKey, uniqueFloats);

      return uniqueFloats;
    } catch (error) {
      console.error('Error fetching Indian Ocean floats from backend proxy:', error);
      return [];
    }
  }

  /**
   * Parse API response into ArgoFloat objects
   */
  private parseAPIResponse(data: any, api: any): ArgoFloat[] {
    const floats: ArgoFloat[] = [];

    try {
      const floatData = Array.isArray(data) ? data : data.floats || data.data || [];

      for (const item of floatData) {
        const float: ArgoFloat = {
          id: item.wmo || item.platform_number || item.id,
          wmo: item.wmo || item.platform_number,
          platformNumber: item.platform_number || item.wmo,
          latitude: parseFloat(item.latitude || item.lat),
          longitude: parseFloat(item.longitude || item.lon),
          lastUpdate: new Date(item.last_update || item.date || item.timestamp),
          status: item.status === 'A' || item.active ? 'active' : 'inactive',
          dac: item.dac || api.name.split(' ')[0].toLowerCase(),
          platformType: item.platform_type || item.type || 'UNKNOWN',
          cycleNumber: parseInt(item.cycle_number || item.cycles || '0'),
          dataMode: item.data_mode || 'R',
          source: api.name,
          region: this.determineIndianOceanSubregion(
            parseFloat(item.latitude || item.lat),
            parseFloat(item.longitude || item.lon)
          )
        };

        if (this.isValidFloat(float)) {
          floats.push(float);
        }
      }
    } catch (error) {
      console.error('Error parsing API response:', error);
    }

    return floats;
  }

  /**
   * Filter floats to only include those in Indian Ocean bounds
   */
  private filterIndianOceanFloats(floats: ArgoFloat[]): ArgoFloat[] {
    return floats.filter(float => 
      float.latitude >= this.INDIAN_OCEAN_BOUNDS.minLat &&
      float.latitude <= this.INDIAN_OCEAN_BOUNDS.maxLat &&
      float.longitude >= this.INDIAN_OCEAN_BOUNDS.minLng &&
      float.longitude <= this.INDIAN_OCEAN_BOUNDS.maxLng
    );
  }

  /**
   * Filter for major ARGO floats only (active, recent data, established platforms)
   */
  private filterMajorFloats(floats: ArgoFloat[]): ArgoFloat[] {
    const now = Date.now();
    const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);
    
    return floats.filter(float => {
      // Only active floats
      if (float.status !== 'active') return false;
      
      // Recent data (within 30 days)
      if (new Date(float.lastUpdate).getTime() < thirtyDaysAgo) return false;
      
      // Major platform types only
      const majorPlatforms = ['APEX', 'SOLO', 'ARVOR', 'PROVOR', 'NOVA'];
      if (!majorPlatforms.includes(float.platformType)) return false;
      
      // Established floats (more than 10 cycles)
      if (float.cycleNumber < 10) return false;
      
      return true;
    });
  }

  /**
   * Remove duplicate floats based on WMO number
   */
  private removeDuplicates(floats: ArgoFloat[]): ArgoFloat[] {
    const seen = new Map<string, ArgoFloat>();
    
    floats.forEach(float => {
      const key = float.wmo;
      if (!seen.has(key)) {
        seen.set(key, float);
      } else {
        // Keep the float with more recent data
        const existing = seen.get(key)!;
        if (float.lastUpdate > existing.lastUpdate) {
          seen.set(key, float);
        }
      }
    });
    
    return Array.from(seen.values());
  }

  /**
   * Validate float data
   */
  private isValidFloat(float: ArgoFloat): boolean {
    return (
      !!float.wmo &&
      !isNaN(float.latitude) &&
      !isNaN(float.longitude) &&
      float.latitude >= -90 && float.latitude <= 90 &&
      float.longitude >= -180 && float.longitude <= 180 &&
      float.lastUpdate instanceof Date &&
      !isNaN(float.lastUpdate.getTime())
    );
  }

  /**
   * Determine Indian Ocean subregion from coordinates
   */
  private determineIndianOceanSubregion(lat: number, lng: number): string {
    if (lat >= 0 && lat <= 30 && lng >= 50 && lng <= 80) {
      return 'Arabian Sea';
    }
    if (lat >= 0 && lat <= 25 && lng >= 80 && lng <= 100) {
      return 'Bay of Bengal';
    }
    if (lat >= -10 && lat <= 10 && lng >= 50 && lng <= 100) {
      return 'Equatorial Indian Ocean';
    }
    if (lat >= -40 && lat <= 30 && lng >= 20 && lng <= 60) {
      return 'Western Indian Ocean';
    }
    if (lat >= -30 && lat <= 0 && lng >= 60 && lng <= 90) {
      return 'Central Indian Ocean';
    }
    if (lat >= -40 && lat <= 0 && lng >= 90 && lng <= 120) {
      return 'Eastern Indian Ocean';
    }
    if (lat >= -70 && lat <= -30 && lng >= 20 && lng <= 120) {
      return 'Southern Indian Ocean';
    }
    return 'Indian Ocean';
  }

  /**
   * Get real measurements for a specific Indian Ocean float - now using backend proxy
   */
  async getIndianOceanFloatMeasurements(wmo: string): Promise<OceanMeasurement[]> {
    console.log(`🌊 Fetching real measurements for Indian Ocean float ${wmo} via backend proxy...`);

    try {
      // Use backend proxy for measurements - correct URL
      const apiUrl = `${this.getApiBaseUrl()}/api/data/argo/profile/${wmo}`;

      const response = await axios.get(apiUrl, {
        timeout: 15000,
        headers: { 'Accept': 'application/json' }
      });

      const measurements = this.parseMeasurementResponse(response.data, wmo);
      if (measurements.length > 0) {
        console.log(`✅ Fetched ${measurements.length} real measurements for float ${wmo}`);
        return measurements;
      }

      console.warn(`No real measurement data available for Indian Ocean float ${wmo}`);
      return [];
    } catch (error) {
      console.warn(`Failed to fetch measurements for float ${wmo}:`, error);
      return [];
    }
  }

  /**
   * Parse measurement response from APIs
   */
  private parseMeasurementResponse(data: any, wmo: string): OceanMeasurement[] {
    const measurements: OceanMeasurement[] = [];
    
    try {
      const profileData = Array.isArray(data) ? data : data.profiles || data.measurements || data.data || [];
      
      for (const profile of profileData) {
        const profileMeasurements = profile.measurements || profile.data || [profile];
        
        for (const item of profileMeasurements) {
          const measurement: OceanMeasurement = {
            id: `${wmo}_${item.pressure || item.depth || Date.now()}`,
            floatWmo: wmo,
            measurementDate: new Date(item.date || item.timestamp || profile.date),
            latitude: parseFloat(item.latitude || profile.latitude),
            longitude: parseFloat(item.longitude || profile.longitude),
            pressure: parseFloat(item.pressure || item.pres),
            depth: parseFloat(item.depth || item.pressure * 1.02),
            temperature: item.temperature ? parseFloat(item.temperature) : undefined,
            salinity: item.salinity ? parseFloat(item.salinity) : undefined,
            dissolvedOxygen: item.oxygen ? parseFloat(item.oxygen) : undefined,
            ph: item.ph ? parseFloat(item.ph) : undefined,
            qualityFlag: parseInt(item.quality_flag || item.qc || '1'),
            dataMode: item.data_mode || profile.data_mode || 'R'
          };
          
          if (!isNaN(measurement.pressure) && measurement.pressure > 0) {
            measurements.push(measurement);
          }
        }
      }
    } catch (error) {
      console.error('Error parsing measurement response:', error);
    }
    
    return measurements;
  }

  /**
   * Cache management
   */
  private getFromCache(key: string): any {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }
    return null;
  }

  private setCache(key: string, data: any): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  /**
   * Log Indian Ocean coverage statistics
   */
  private logIndianOceanCoverage(floats: ArgoFloat[]): void {
    console.log('\n🌊 Indian Ocean ARGO Coverage Summary:');
    
    const regionCounts = floats.reduce((acc, float) => {
      const region = float.region || 'Unknown';
      acc[region] = (acc[region] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(regionCounts).forEach(([region, count]) => {
      console.log(`   ${region}: ${count} active floats`);
    });

    const activeFloats = floats.filter(f => f.status === 'active').length;
    console.log(`\n📈 Statistics:`);
    console.log(`   Total Floats: ${floats.length}`);
    console.log(`   Active Floats: ${activeFloats}`);
    console.log(`   Coverage: Indian Ocean Basin`);
  }
}

// Export singleton instance
export const indianOceanArgoService = new IndianOceanArgoService();
