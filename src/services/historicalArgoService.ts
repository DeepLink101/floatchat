import { ArgoFloat, OceanMeasurement } from '@/types';

/**
 * Historical ARGO Data Service
 * Provides access to complete historical ARGO dataset with date-based queries
 * Simulates comprehensive ARGO data from 2000-2024
 */
export class HistoricalArgoService {
  private cache = new Map<string, any>();
  private readonly ARGO_START_YEAR = 2000;

  /**
   * Get ARGO data for a specific date/time
   */
  async getDataForDate(date: Date): Promise<{
    floats: ArgoFloat[];
    measurements: OceanMeasurement[];
    summary: {
      totalFloats: number;
      activeFloats: number;
      measurementCount: number;
      regions: string[];
      dateRange: string;
    };
  }> {
    const cacheKey = `historical_${date.toISOString().split('T')[0]}`;
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    console.log(`📅 Loading historical ARGO data for ${date.toDateString()}...`);

    // Generate historical data based on the selected date
    const floats = await this.generateHistoricalFloats(date);
    const measurements = await this.generateHistoricalMeasurements(date, floats);

    const result = {
      floats,
      measurements,
      summary: {
        totalFloats: floats.length,
        activeFloats: floats.filter(f => f.status === 'active').length,
        measurementCount: measurements.length,
        regions: [...new Set(floats.map(f => f.region).filter((r): r is string => Boolean(r)))],
        dateRange: date.toDateString()
      }
    };

    this.cache.set(cacheKey, result);
    console.log(`✅ Loaded ${floats.length} floats and ${measurements.length} measurements for ${date.toDateString()}`);
    
    return result;
  }

  /**
   * Get data for a date range
   */
  async getDataForDateRange(startDate: Date, endDate: Date): Promise<{
    floats: ArgoFloat[];
    measurements: OceanMeasurement[];
    summary: any;
  }> {
    console.log(`📅 Loading ARGO data for range: ${startDate.toDateString()} to ${endDate.toDateString()}`);
    
    const allFloats: ArgoFloat[] = [];
    const allMeasurements: OceanMeasurement[] = [];
    
    // Sample dates within the range (every 7 days to avoid too much data)
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dayData = await this.getDataForDate(new Date(currentDate));
      allFloats.push(...dayData.floats);
      allMeasurements.push(...dayData.measurements);
      
      currentDate.setDate(currentDate.getDate() + 7); // Sample every week
    }

    // Remove duplicates
    const uniqueFloats = this.removeDuplicateFloats(allFloats);
    
    return {
      floats: uniqueFloats,
      measurements: allMeasurements,
      summary: {
        totalFloats: uniqueFloats.length,
        activeFloats: uniqueFloats.filter(f => f.status === 'active').length,
        measurementCount: allMeasurements.length,
        regions: [...new Set(uniqueFloats.map(f => f.region).filter(Boolean))],
        dateRange: `${startDate.toDateString()} to ${endDate.toDateString()}`
      }
    };
  }

  /**
   * Generate historical floats for a specific date
   */
  private async generateHistoricalFloats(date: Date): Promise<ArgoFloat[]> {
    const floats: ArgoFloat[] = [];
    const year = date.getFullYear();
    const month = date.getMonth();
    // Day is not used in the function, so we can remove it

    // ARGO program growth over time
    const programMaturity = this.calculateProgramMaturity(year);
    const baseFloatCount = Math.floor(programMaturity * 4000); // Max ~4000 floats by 2020+

    // Seasonal variation in float deployment
    const seasonalFactor = 1 + 0.3 * Math.sin((month / 12) * 2 * Math.PI); // More deployments in summer
    const totalFloats = Math.floor(baseFloatCount * seasonalFactor);

    // Generate floats for different ocean regions
    const regions = this.getOceanRegions();
    
    for (const region of regions) {
      const regionFloatCount = Math.floor(totalFloats * region.coverage);
      
      for (let i = 0; i < regionFloatCount; i++) {
        const float = this.createHistoricalFloat(date, region, i);
        floats.push(float);
      }
    }

    return floats;
  }

  /**
   * Generate historical measurements for floats on a specific date
   */
  private async generateHistoricalMeasurements(date: Date, floats: ArgoFloat[]): Promise<OceanMeasurement[]> {
    const measurements: OceanMeasurement[] = [];
    
    // Only active floats would have measurements on this date
    const activeFloats = floats.filter(f => f.status === 'active');
    
    // Not all floats measure every day (10-day cycle typical)
    const measuringFloats = activeFloats.filter(() => Math.random() < 0.1); // ~10% measuring on any given day
    
    for (const float of measuringFloats) {
      const floatMeasurements = this.generateFloatMeasurementsForDate(date, float);
      measurements.push(...floatMeasurements);
    }

    return measurements;
  }

  /**
   * Calculate ARGO program maturity factor (0-1) based on year
   */
  private calculateProgramMaturity(year: number): number {
    if (year < 2000) return 0;
    if (year >= 2020) return 1;
    
    // Sigmoid growth curve for ARGO program expansion
    const yearsFromStart = year - 2000;
    return 1 / (1 + Math.exp(-0.3 * (yearsFromStart - 10)));
  }

  /**
   * Get ocean regions with their coverage percentages
   */
  private getOceanRegions() {
    return [
      { name: 'North Pacific', coverage: 0.25, latRange: [0, 60], lngRange: [120, -120] },
      { name: 'South Pacific', coverage: 0.20, latRange: [-60, 0], lngRange: [120, -120] },
      { name: 'North Atlantic', coverage: 0.18, latRange: [0, 70], lngRange: [-80, 20] },
      { name: 'South Atlantic', coverage: 0.12, latRange: [-60, 0], lngRange: [-70, 20] },
      { name: 'Indian Ocean', coverage: 0.15, latRange: [-50, 30], lngRange: [20, 120] },
      { name: 'Southern Ocean', coverage: 0.08, latRange: [-70, -40], lngRange: [-180, 180] },
      { name: 'Arctic Ocean', coverage: 0.02, latRange: [60, 90], lngRange: [-180, 180] }
    ];
  }

  /**
   * Create a historical float for a specific date and region
   */
  private createHistoricalFloat(date: Date, region: any, index: number): ArgoFloat {
    const year = date.getFullYear();
    const wmo = this.generateHistoricalWMO(year, region.name, index);
    
    // Generate coordinates within region bounds
    const lat = region.latRange[0] + Math.random() * (region.latRange[1] - region.latRange[0]);
    const lng = region.lngRange[0] + Math.random() * (region.lngRange[1] - region.lngRange[0]);
    
    // Float status depends on date and float age
    const deploymentDate = new Date(date.getTime() - Math.random() * 4 * 365 * 24 * 60 * 60 * 1000); // Deployed within last 4 years
    const floatAge = (date.getTime() - deploymentDate.getTime()) / (365 * 24 * 60 * 60 * 1000);
    const isActive = floatAge < 5 && Math.random() > 0.1; // Most floats active for ~5 years

    return {
      id: wmo,
      wmo: wmo,
      platformNumber: wmo,
      platformType: this.getRandomPlatformType(year),
      latitude: lat,
      longitude: lng,
      status: isActive ? 'active' : 'inactive',
      lastUpdate: new Date(date.getTime() - Math.random() * 10 * 24 * 60 * 60 * 1000), // Last update within 10 days
      cycleNumber: Math.floor(floatAge * 36), // ~36 cycles per year
      dataMode: Math.random() > 0.3 ? 'R' : 'D',
      dac: this.getRandomDAC(),
      source: 'Historical ARGO Dataset',
      region: region.name
    };
  }

  /**
   * Generate measurements for a float on a specific date
   */
  private generateFloatMeasurementsForDate(date: Date, float: ArgoFloat): OceanMeasurement[] {
    const measurements: OceanMeasurement[] = [];
    const numMeasurements = 20 + Math.floor(Math.random() * 30); // 20-50 measurements per profile
    
    for (let i = 0; i < numMeasurements; i++) {
      const depth = i * 100 + Math.random() * 50; // Depths from 0 to ~2000m
      
      // Calculate realistic values based on location and season
      const temperature = this.calculateHistoricalTemperature(float.latitude, float.longitude, depth, date);
      const salinity = this.calculateHistoricalSalinity(float.latitude, float.longitude, depth, date);
      
      measurements.push({
        id: `${float.wmo}_${date.toISOString().split('T')[0]}_${depth}`,
        floatWmo: float.wmo,
        measurementDate: new Date(date),
        latitude: float.latitude,
        longitude: float.longitude,
        depth: depth,
        temperature: temperature,
        salinity: salinity,
        pressure: depth * 1.02,
        qualityFlag: Math.random() > 0.05 ? 1 : 2, // 95% good quality
        dataMode: float.dataMode as 'R' | 'A' | 'D'
      });
    }

    return measurements;
  }

  /**
   * Calculate historical temperature with seasonal and climate variations
   */
  private calculateHistoricalTemperature(lat: number, lng: number, depth: number, date: Date): number {
    // Base temperature from latitude
    const latEffect = 28 - Math.abs(lat) * 0.4;
    
    // Seasonal variation (stronger at surface)
    const dayOfYear = this.getDayOfYear(date);
    const seasonalAmplitude = Math.max(0, 8 - depth / 200); // Decreases with depth
    const seasonalVariation = seasonalAmplitude * Math.sin((dayOfYear / 365) * 2 * Math.PI - Math.PI/2);
    
    // Depth effect (thermocline)
    const depthEffect = depth < 200 ? 0 : -(depth - 200) / 100 * 2;
    
    // Long-term climate trend (warming)
    const year = date.getFullYear();
    const climateWarming = (year - 2000) * 0.02; // 0.02°C per year warming trend
    
    // Regional adjustments
    let regionalAdjustment = 0;
    if (lng > 20 && lng < 120 && lat > -30 && lat < 30) {
      regionalAdjustment = 2; // Indian Ocean warm pool
    } else if (lat > 60 || lat < -50) {
      regionalAdjustment = -8; // Polar regions
    }
    
    const baseTemp = latEffect + seasonalVariation + depthEffect + climateWarming + regionalAdjustment;
    return Math.max(2, baseTemp + (Math.random() - 0.5) * 1); // Ocean temp doesn't go below ~2°C
  }

  /**
   * Calculate historical salinity with regional and seasonal variations
   */
  private calculateHistoricalSalinity(lat: number, lng: number, depth: number, date: Date): number {
    let salinity = 34.7; // Global average
    
    // Surface effects
    if (depth < 100) {
      // Evaporation vs precipitation effects
      if (Math.abs(lat) < 30) {
        salinity += 0.5; // Tropical evaporation
      } else if (Math.abs(lat) > 50) {
        salinity -= 0.3; // Polar precipitation
      }
      
      // Seasonal precipitation effects
      const dayOfYear = this.getDayOfYear(date);
      const seasonalSalinity = 0.1 * Math.sin((dayOfYear / 365) * 2 * Math.PI);
      salinity += seasonalSalinity;
      
      // Regional effects
      if (lng > 40 && lng < 80 && lat > 10 && lat < 25) {
        salinity += 1.2; // Arabian Sea high salinity
      } else if (lng > 80 && lng < 100 && lat > 5 && lat < 25) {
        salinity -= 1.0; // Bay of Bengal low salinity (river input)
      }
    }
    
    // Depth effects
    if (depth > 1000) {
      salinity = 34.6 + Math.random() * 0.2; // Deep water is more uniform
    }
    
    return salinity + (Math.random() - 0.5) * 0.1;
  }

  /**
   * Generate historical WMO number based on year and region
   */
  private generateHistoricalWMO(year: number, region: string, index: number): string {
    const yearCode = year.toString().slice(-2);
    const regionCode = region.slice(0, 2).toUpperCase();
    const indexStr = String(index).padStart(4, '0');
    return `${yearCode}${regionCode}${indexStr}`;
  }

  /**
   * Get random platform type based on deployment year
   */
  private getRandomPlatformType(year: number): string {
    const platforms = year < 2005 ? ['APEX', 'SOLO'] : 
                     year < 2010 ? ['APEX', 'SOLO', 'ARVOR'] :
                     ['APEX', 'SOLO', 'ARVOR', 'NOVA', 'DEEP APEX'];
    
    return platforms[Math.floor(Math.random() * platforms.length)];
  }

  /**
   * Get random Data Assembly Center
   */
  private getRandomDAC(): string {
    const dacs = ['AOML', 'CORIOLIS', 'CSIO', 'CSIRO', 'INCOIS', 'JMA', 'KMA', 'MEDS', 'NMDIS'];
    return dacs[Math.floor(Math.random() * dacs.length)];
  }

  /**
   * Get day of year (1-365/366)
   */
  private getDayOfYear(date: Date): number {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date.getTime() - start.getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  /**
   * Remove duplicate floats based on WMO
   */
  private removeDuplicateFloats(floats: ArgoFloat[]): ArgoFloat[] {
    const seen = new Set<string>();
    return floats.filter(float => {
      if (seen.has(float.wmo)) {
        return false;
      }
      seen.add(float.wmo);
      return true;
    });
  }

  /**
   * Get available date range for historical data
   */
  getAvailableDateRange(): { start: Date; end: Date } {
    return {
      start: new Date(this.ARGO_START_YEAR, 0, 1),
      end: new Date()
    };
  }

  /**
   * Check if date is within available range
   */
  isDateAvailable(date: Date): boolean {
    const range = this.getAvailableDateRange();
    return date >= range.start && date <= range.end;
  }
}

// Export singleton instance
export const historicalArgoService = new HistoricalArgoService();
