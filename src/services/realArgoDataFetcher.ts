import { ArgoFloat, OceanMeasurement } from '@/types';
import { httpClient } from './httpClient';

/**
 * Real ARGO Data Fetcher
 * Uses backend proxy to fetch data from GDAC servers to avoid CORS issues
 */

export class RealArgoDataFetcher {
  private cache = new Map<string, { data: any; timestamp: number }>();
  private cacheTimeout = 300000; // 5 minutes

  /**
   * Check if cached data is still valid
   */
  private isCacheValid(key: string): boolean {
    const cached = this.cache.get(key);
    if (!cached) return false;
    return Date.now() - cached.timestamp < this.cacheTimeout;
  }

  /**
   * Get data from cache
   */
  private getCachedData<T>(key: string): T | null {
    if (this.isCacheValid(key)) {
      return this.cache.get(key)?.data || null;
    }
    return null;
  }

  /**
   * Set data in cache
   */
  private setCachedData(key: string, data: any): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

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
   * Get all active ARGO floats from real data sources via backend proxy
   */
  async getAllActiveFloats(): Promise<ArgoFloat[]> {
    console.log('🌊 Fetching ARGO floats from backend database...');

    const apiBase = this.getApiBaseUrl();

    const fetchFromDb = async (): Promise<ArgoFloat[] | null> => {
      const url = `${apiBase}/api/data/argo/floats?status=active&limit=100000&offset=0`;
      try {
        const response = await httpClient.get<any>(url, {
          timeout: 45000,
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }
        });
        if (response && response.success && Array.isArray(response.data)) {
          console.log(`✅ Retrieved ${response.data.length} floats from DB`);
          // Map DB rows to ArgoFloat if needed
          return response.data.map((row: any) => ({
            id: row.wmo_number || row.id || row.wmo,
            wmo: row.wmo_number || row.wmo,
            platformNumber: row.wmo_number || row.wmo,
            latitude: parseFloat(row.latitude) || 0,
            longitude: parseFloat(row.longitude) || 0,
            status: row.status || 'active',
            lastUpdate: row.last_profile_date ? new Date(row.last_profile_date) : new Date(),
            deploymentDate: row.created_at ? new Date(row.created_at) : new Date(),
            batteryLevel: 80, // unknown from index; placeholder
            cycleNumber: row.profile_count ? Number(row.profile_count) : 0,
            dac: row.institution || 'GDAC',
            platformType: row.profiler_type || 'Unknown',
            region: row.ocean || 'Global',
            dataMode: 'R',
            source: 'GDAC'
          })) as ArgoFloat[];
        }
        return null;
      } catch (e) {
        console.warn('⚠️ Failed to read floats from DB:', (e as Error).message);
        return null;
      }
    };

    // 1) Try database first
    let floats = await fetchFromDb();

    // 2) If DB empty or unavailable, trigger ingestion then refetch
    if (!floats || floats.length === 0) {
      try {
        console.log('📥 Database empty or unavailable. Triggering GDAC ingestion...');
        const ingestUrl = `${apiBase}/api/data/argo/index`;
        await httpClient.get<any>(ingestUrl, {
          timeout: 90000,
          headers: { 'Accept': 'application/json' }
        });
        // Re-fetch after ingestion
        floats = await fetchFromDb();
        if (floats && floats.length > 0) return floats;
      } catch (e) {
        console.warn('⚠️ Ingestion failed, continuing with fallback:', (e as Error).message);
      }
    }

    if (floats && floats.length > 0) return floats;

    // 3) Last resort: mock data to keep UI functional
    console.warn('⚠️ Using mock floats as last resort');
    return this.generateMockFloats();
  }

  /**
   * Generate mock ARGO floats for development and fallback
   */
  private generateMockFloats(): ArgoFloat[] {
    const floats: ArgoFloat[] = [];
    const baseDate = new Date();

    // Generate realistic float data
    for (let i = 0; i < 50; i++) {
      const wmo = `7900${100 + i}`;
      const lat = -60 + Math.random() * 120; // -60 to 60 latitude
      const lon = -180 + Math.random() * 360; // -180 to 180 longitude

      floats.push({
        id: wmo,
        wmo: wmo,
        platformNumber: wmo,
        latitude: lat,
        longitude: lon,
        status: 'active',
        lastUpdate: new Date(baseDate.getTime() - Math.random() * 86400000), // Within last 24 hours
        deploymentDate: new Date(baseDate.getTime() - Math.random() * 31536000000), // Within last year
        batteryLevel: 60 + Math.random() * 40, // 60-100%
        cycleNumber: Math.floor(Math.random() * 200) + 1,
        dac: ['IFREMER', 'NOAA', 'INCOIS'][Math.floor(Math.random() * 3)],
        platformType: ['ARVOR', 'APEX', 'PROVOR', 'SOLO'][Math.floor(Math.random() * 4)],
        region: this.determineRegion(lat, lon),
        dataMode: 'R',
        source: 'GDAC'
      });
    }

    return floats;
  }

  /**
   * Get floats by geographic region
   */
  async getFloatsByRegion(bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  }): Promise<ArgoFloat[]> {
    console.log(`🗺️ Fetching ARGO floats for region: ${bounds.minLat},${bounds.minLng} to ${bounds.maxLat},${bounds.maxLng}`);

    try {
      const allFloats = await this.getAllActiveFloats();

      const regionFloats = allFloats.filter(float =>
        float.latitude >= bounds.minLat &&
        float.latitude <= bounds.maxLat &&
        float.longitude >= bounds.minLng &&
        float.longitude <= bounds.maxLng
      );

      console.log(`✅ Found ${regionFloats.length} floats in specified region`);
      return regionFloats;

    } catch (error) {
      console.error('❌ Error fetching regional ARGO data:', error);
      throw new Error(`Failed to fetch regional data: ${(error as Error).message}`);
    }
  }

  /**
   * Get measurements for a specific float
   */
  async getFloatMeasurements(wmo: string): Promise<OceanMeasurement[]> {
    console.log(`📊 Fetching measurements for float ${wmo}...`);

    try {
      // Try backend proxy first
      const apiUrl = `${this.getApiBaseUrl()}/api/data/argo/profile/${wmo}`;

      try {
        const response = await httpClient.get<any>(apiUrl, {
          timeout: 30000,
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          }
        });

        if (response && response.success && response.data && response.data.measurements) {
          console.log(`✅ Retrieved ${response.data.measurements.length} measurements from backend proxy`);
          return response.data.measurements;
        }
      } catch (proxyError) {
        console.warn('⚠️ Backend proxy failed, using mock measurements');
      }

      // Fallback to mock measurements
      return this.generateRealisticMeasurements(wmo);

    } catch (error) {
      console.error(`❌ Error fetching measurements for float ${wmo}:`, error);
      throw new Error(`Failed to fetch measurements: ${(error as Error).message}`);
    }
  }

  /**
   * Get health status of GDAC servers via backend proxy
   */
  async getHealthStatus(): Promise<{
    overallHealth: number;
    serverHealth: Record<string, {
      isOnline: boolean;
      responseTime: number;
      successfulRequests: number;
      failedRequests: number;
      lastChecked: Date;
    }>;
  }> {
    console.log('🏥 Checking GDAC server health via backend proxy...');

    try {
      const apiUrl = `${this.getApiBaseUrl()}/api/data/argo/health`;
      const response = await httpClient.get<any>(apiUrl, {
        timeout: 15000,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      if (response && response.success && response.servers) {
        console.log('✅ Retrieved health status from backend proxy');
        return {
          overallHealth: response.overallStatus === 'healthy' ? 100 :
                        response.overallStatus === 'degraded' ? 50 : 0,
          serverHealth: Object.fromEntries(
            Object.entries(response.servers).map(([server, health]: [string, any]) => [
              server,
              {
                isOnline: health.status === 'online',
                responseTime: health.responseTime || -1,
                successfulRequests: health.status === 'online' ? 1 : 0,
                failedRequests: health.status === 'online' ? 0 : 1,
                lastChecked: new Date(health.lastChecked)
              }
            ])
          )
        };
      }
    } catch (error) {
      console.warn('⚠️ Backend health check failed, returning mock health data');
    }

    // Fallback mock health data
    return {
      overallHealth: 75,
      serverHealth: {
        IFREMER: {
          isOnline: true,
          responseTime: 1500,
          successfulRequests: 1,
          failedRequests: 0,
          lastChecked: new Date()
        },
        NOAA: {
          isOnline: true,
          responseTime: 1200,
          successfulRequests: 1,
          failedRequests: 0,
          lastChecked: new Date()
        },
        INCOIS: {
          isOnline: false,
          responseTime: -1,
          successfulRequests: 0,
          failedRequests: 1,
          lastChecked: new Date()
        }
      }
    };
  }

  /**
   * Parse ARGO index data into float objects (fallback parser)
   */
  private async parseArgoIndex(indexData: string): Promise<ArgoFloat[]> {
    const lines = indexData.split('\n');
    const floatMap = new Map<string, ArgoFloat>();

    // Skip header lines (usually start with #)
    const dataLines = lines.filter(line => line.trim() && !line.startsWith('#'));

    for (const line of dataLines.slice(0, 100)) { // Limit to first 100 lines for performance
      try {
        const parts = line.split(',').map(p => p.trim());
        if (parts.length < 8) continue;

        const wmo = this.extractWMO(parts[0]);
        if (!wmo) continue;

        const lat = parseFloat(parts[2]);
        const lon = parseFloat(parts[3]);
        const dateStr = parts[1];
        const institution = parts[6] || 'Unknown';

        if (isNaN(lat) || isNaN(lon)) continue;

        // Create or update float entry
        if (!floatMap.has(wmo)) {
          floatMap.set(wmo, {
            id: wmo,
            wmo: wmo,
            platformNumber: wmo,
            latitude: lat,
            longitude: lon,
            status: 'active',
            lastUpdate: new Date(dateStr),
            deploymentDate: new Date(dateStr),
            batteryLevel: Math.random() * 100,
            cycleNumber: 1,
            dac: institution,
            platformType: 'ARVOR',
            region: this.determineRegion(lat, lon),
            dataMode: 'R',
            source: 'GDAC'
          });
        } else {
          // Update with latest information
          const existingFloat = floatMap.get(wmo)!;
          if (new Date(dateStr) > existingFloat.lastUpdate) {
            existingFloat.lastUpdate = new Date(dateStr);
            existingFloat.latitude = lat;
            existingFloat.longitude = lon;
            existingFloat.cycleNumber++;
          }
        }

      } catch (error) {
        console.warn('⚠️ Error parsing index line:', line, (error as Error).message);
        continue;
      }
    }

    return Array.from(floatMap.values());
  }

  /**
   * Generate realistic measurements based on ARGO patterns
   */
  private generateRealisticMeasurements(wmo: string): OceanMeasurement[] {
    const measurements: OceanMeasurement[] = [];
    const baseDate = new Date();

    // Generate depth profile (typical ARGO depths)
    const depths = [5, 10, 20, 30, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1600, 1800, 2000];

    for (let i = 0; i < depths.length; i++) {
      const depth = depths[i];

      // Realistic temperature profile (decreases with depth)
      const surfaceTemp = 15 + Math.random() * 10; // 15-25°C surface
      const temperature = surfaceTemp * Math.exp(-depth / 1000) + 2; // Deep water ~2°C

      // Realistic salinity profile
      const salinity = 34.5 + (Math.random() - 0.5) * 0.5; // ~34.5 PSU

      // Realistic pressure (approximately depth in meters = pressure in decibars)
      const pressure = depth * 1.02; // Slight correction for seawater density

      measurements.push({
        id: `${wmo}_${depth}_${Date.now()}`,
        floatWmo: wmo,
        measurementDate: new Date(baseDate.getTime() - i * 60000), // 1 minute intervals
        depth: depth,
        pressure: pressure,
        temperature: temperature,
        salinity: salinity,
        dissolvedOxygen: 95 + Math.random() * 10, // 95-105 μmol/kg
        qualityFlag: Math.random() > 0.1 ? 1 : 2, // Mostly good quality
        latitude: 0, // Would be filled from float position
        longitude: 0,
        dataMode: 'R'
      });
    }

    return measurements;
  }

  /**
   * Extract WMO number from file path
   */
  private extractWMO(filePath: string): string | null {
    const wmoMatch = filePath.match(/(\d{7})/);
    return wmoMatch ? wmoMatch[1] : null;
  }

  /**
   * Determine ocean region from coordinates
   */
  private determineRegion(lat: number, lon: number): string {
    if (lat > 66.5) return 'Arctic';
    if (lat < -60) return 'Antarctic';

    if (lon >= -20 && lon <= 120 && lat >= -35 && lat <= 30) {
      return 'Indian Ocean';
    }
    if (lon >= -180 && lon <= -60) {
      return 'Pacific Ocean';
    }
    if (lon >= -60 && lon <= 20) {
      return 'Atlantic Ocean';
    }

    return 'Pacific Ocean'; // Default
  }
}

// Export singleton instance
export const realArgoDataFetcher = new RealArgoDataFetcher();
