/**
 * Comprehensive ARGO Float Data Types
 * Supports all major ARGO data formats and live data integration
 */

// Enhanced ARGO Float interface with comprehensive metadata
export interface ArgoFloat {
  id: string;
  wmo: string;
  platformNumber: string;
  latitude: number;
  longitude: number;
  lastUpdate: Date;
  status: 'active' | 'inactive' | 'dead' | 'unknown';
  dac: string; // Data Assembly Center
  platformType: string; // APEX, SOLO, NOVA, ARVOR, PROVOR, etc.
  cycleNumber: number;
  dataMode: 'R' | 'A' | 'D'; // Real-time, Adjusted, Delayed
  source: string; // GDAC source (IFREMER, GODAE, etc.)
  region?: string; // Geographic region
  deploymentDate?: Date;
  endMissionDate?: Date;
  batteryLevel?: number;
  transmissionSystem?: string;
  positioningSystem?: string;
  profileDirection?: 'A' | 'D'; // Ascending or Descending
  qualityControlLevel?: number;
  lastTransmission?: Date;
  nextCycleDate?: Date;
  parkingDepth?: number;
  profileDepth?: number;
  cycleTime?: number; // in days
  metadata?: Record<string, any>;
}

// Ocean measurement with comprehensive parameters
export interface OceanMeasurement {
  id: string;
  floatWmo: string;
  measurementDate: Date;
  latitude: number;
  longitude: number;
  pressure: number; // in decibars
  depth: number; // in meters
  temperature?: number; // in Celsius
  salinity?: number; // in PSU
  dissolvedOxygen?: number; // in μmol/kg
  ph?: number;
  nitrate?: number; // in μmol/kg
  phosphate?: number; // in μmol/kg
  silicate?: number; // in μmol/kg
  chlorophyll?: number; // in mg/m³
  backscatter?: number;
  cdom?: number; // Colored Dissolved Organic Matter
  downwellingIrradiance?: number;
  qualityFlag: number; // 1=good, 2=probably good, 3=probably bad, 4=bad, 9=missing
  dataMode: 'R' | 'A' | 'D';
  adjustedValues?: {
    temperature?: number;
    salinity?: number;
    pressure?: number;
    dissolvedOxygen?: number;
  };
  qualityControlFlags?: {
    temperature?: number;
    salinity?: number;
    pressure?: number;
    dissolvedOxygen?: number;
  };
}

// ARGO Profile containing multiple measurements
export interface ArgoProfile {
  id: string;
  floatWmo: string;
  cycleNumber: number;
  profileDate: Date;
  latitude: number;
  longitude: number;
  direction: 'A' | 'D'; // Ascending or Descending
  dataMode: 'R' | 'A' | 'D';
  measurements: OceanMeasurement[];
  qualityControlLevel: number;
  processingVersion: string;
  dataCenter: string;
  profileType: 'primary' | 'secondary' | 'intermediate';
  verticalSamplingScheme?: string;
  configMissionNumber?: number;
  metadata?: {
    instrumentType?: string;
    serialNumber?: string;
    firmwareVersion?: string;
    calibrationDate?: Date;
    deploymentPlatform?: string;
    principalInvestigator?: string;
  };
}

// Data quality metrics
export interface DataQuality {
  goodQuality: number;
  probablyGood: number;
  probablyBad: number;
  bad: number;
  missing?: number;
  totalMeasurements?: number;
  qualityPercentage?: number;
}

// Geographic region definitions
export interface GeographicRegion {
  name: string;
  bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  floatCount: number;
  activeFloats: number;
  lastUpdate: Date;
  averageDepth?: number;
  dominantCurrents?: string[];
  seasonalPatterns?: Record<string, any>;
}

// GDAC (Global Data Assembly Center) information
export interface GDACServer {
  name: string;
  url: string;
  ftpUrl?: string; // Optional FTP URL for data access
  region: string;
  priority: number;
  active: boolean;
  lastSync?: Date;
  floatCount?: number;
  responseTime?: number;
  reliability?: number;
  supportedFormats?: string[];
  apiEndpoints?: {
    floats?: string;
    profiles?: string;
    realtime?: string;
    metadata?: string;
  };
}

// DAC (Data Assembly Center) information
export interface DataAssemblyCenter {
  code: string;
  name: string;
  country: string;
  institution: string;
  floatCount: number;
  activeFloats: number;
  platformTypes: string[];
  regions: string[];
  contact?: {
    email?: string;
    website?: string;
    principalInvestigator?: string;
  };
}

// Real-time data stream configuration
export interface DataStreamConfig {
  floatWmo?: string;
  region?: string;
  parameters?: string[];
  updateInterval?: number; // in seconds
  qualityFilter?: number[];
  depthRange?: {
    min: number;
    max: number;
  };
  timeWindow?: {
    start: Date;
    end: Date;
  };
}

// Live data update event
export interface LiveDataUpdate {
  type: 'float_position' | 'new_profile' | 'measurement' | 'status_change';
  floatWmo: string;
  timestamp: Date;
  data: any;
  source: string;
  qualityFlag?: number;
}

// Search and filter parameters
export interface ArgoSearchParams {
  wmo?: string[];
  region?: string;
  bounds?: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  dateRange?: {
    start: Date;
    end: Date;
  };
  status?: ('active' | 'inactive' | 'dead')[];
  platformTypes?: string[];
  dacs?: string[];
  dataMode?: ('R' | 'A' | 'D')[];
  qualityLevel?: number[];
  hasParameter?: string[];
  cycleRange?: {
    min: number;
    max: number;
  };
  depthRange?: {
    min: number;
    max: number;
  };
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// Statistical aggregation results
export interface ArgoStatistics {
  totalFloats: number;
  activeFloats: number;
  inactiveFloats: number;
  recentMeasurements: number;
  coverageByRegion: Record<string, number>;
  coverageByDAC: Record<string, number>;
  platformTypeDistribution: Record<string, number>;
  dataQuality: DataQuality;
  temporalCoverage: {
    earliestMeasurement: Date;
    latestMeasurement: Date;
    measurementDensity: Record<string, number>; // by month/year
  };
  spatialCoverage: {
    latitudeRange: { min: number; max: number };
    longitudeRange: { min: number; max: number };
    depthRange: { min: number; max: number };
  };
  parameterAvailability: Record<string, {
    floatCount: number;
    measurementCount: number;
    coverage: number; // percentage
  }>;
}

// Export format options
export interface ExportOptions {
  format: 'csv' | 'json' | 'netcdf' | 'matlab';
  parameters: string[];
  floats?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  region?: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  qualityFilter?: number[];
  includeMetadata?: boolean;
  includeQualityFlags?: boolean;
  compression?: boolean;
  maxRecords?: number;
}

// Data processing job status
export interface ProcessingJob {
  id: string;
  type: 'import' | 'export' | 'analysis' | 'quality_control';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number; // 0-100
  startTime?: Date;
  endTime?: Date;
  inputData: any;
  outputData?: any;
  errorMessage?: string;
  metadata?: {
    floatCount?: number;
    recordsProcessed?: number;
    recordsInserted?: number;
    processingTime?: number;
  };
}

// Cache configuration and status
export interface CacheConfig {
  enabled: boolean;
  ttl: number; // Time to live in seconds
  maxSize: number; // Maximum cache size in MB
  strategy: 'lru' | 'lfu' | 'fifo';
  compression: boolean;
}

export interface CacheStatus {
  hitRate: number;
  missRate: number;
  size: number; // Current size in MB
  itemCount: number;
  lastCleanup: Date;
  performance: {
    averageHitTime: number;
    averageMissTime: number;
  };
}

// API response wrappers
export interface ArgoApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
  timestamp: Date;
  source?: string;
  cached?: boolean;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
  metadata?: {
    queryTime: number;
    dataFreshness: Date;
    qualityScore: number;
    coverage: number;
  };
}

// WebSocket message types for real-time updates
export interface WebSocketMessage {
  type: 'float_update' | 'new_data' | 'status_change' | 'error' | 'heartbeat';
  payload: any;
  timestamp: Date;
  source: string;
  id: string;
}

// Error types for better error handling
export interface ArgoError {
  code: string;
  message: string;
  details?: any;
  timestamp: Date;
  source?: string;
  recoverable?: boolean;
  retryAfter?: number;
}

// Configuration for different ARGO data sources
export interface DataSourceConfig {
  name: string;
  type: 'gdac' | 'dac' | 'api' | 'ftp';
  url: string;
  authentication?: {
    type: 'none' | 'basic' | 'token' | 'oauth';
    credentials?: any;
  };
  rateLimiting?: {
    requestsPerSecond: number;
    burstLimit: number;
  };
  timeout: number;
  retryPolicy: {
    maxRetries: number;
    backoffStrategy: 'linear' | 'exponential';
    baseDelay: number;
  };
  dataFormat: 'netcdf' | 'json' | 'csv' | 'xml';
  updateFrequency: number; // in minutes
  priority: number;
  regions?: string[];
  parameters?: string[];
}
