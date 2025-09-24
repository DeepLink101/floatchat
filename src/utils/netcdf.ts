// NetCDF processing utilities for oceanographic data
// This module handles reading, parsing, and processing NetCDF files from Argo floats

export interface NetCDFVariable {
  name: string;
  dimensions: string[];
  attributes: Record<string, any>;
  data: number[] | number[][] | number[][][];
  shape: number[];
  dataType: string;
}

export interface NetCDFFile {
  filename: string;
  variables: Record<string, NetCDFVariable>;
  globalAttributes: Record<string, any>;
  dimensions: Record<string, number>;
  metadata: {
    title?: string;
    institution?: string;
    source?: string;
    history?: string;
    references?: string;
    comment?: string;
    date_created?: string;
    date_modified?: string;
  };
}

export interface ArgoProfile {
  platformNumber: string;
  cycleNumber: number;
  profileDirection: 'A' | 'D'; // Ascending or Descending
  dataMode: 'R' | 'A' | 'D'; // Real-time, Adjusted, Delayed
  date: Date;
  latitude: number;
  longitude: number;
  measurements: ArgoMeasurement[];
}

export interface ArgoMeasurement {
  pressure: number;
  temperature?: number;
  salinity?: number;
  depth?: number;
  oxygenSaturation?: number;
  ph?: number;
  nitrate?: number;
  chlorophyll?: number;
  qualityFlags: {
    pressure: number;
    temperature?: number;
    salinity?: number;
    oxygen?: number;
    ph?: number;
    nitrate?: number;
    chlorophyll?: number;
  };
}

export class NetCDFProcessor {
  private static readonly QUALITY_FLAG_MEANINGS = {
    0: 'No QC was performed',
    1: 'Good data',
    2: 'Probably good data',
    3: 'Bad data that are potentially correctable',
    4: 'Bad data',
    5: 'Value changed',
    6: 'Not used',
    7: 'Not used',
    8: 'Estimated value',
    9: 'Missing value'
  };

  private static readonly FILL_VALUES = {
    float: 99999.0,
    double: 99999.0,
    int: 99999,
    byte: -128
  };

  /**
   * Parse NetCDF file buffer (placeholder - would use actual NetCDF library)
   */
  static async parseNetCDF(buffer: ArrayBuffer, filename: string): Promise<NetCDFFile> {
    // In a real implementation, this would use a NetCDF library like netcdf4-js
    // For now, we'll create a mock structure
    
    const mockData: NetCDFFile = {
      filename,
      variables: {
        PLATFORM_NUMBER: {
          name: 'PLATFORM_NUMBER',
          dimensions: ['N_PROF'],
          attributes: {
            long_name: 'Float unique identifier',
            conventions: 'WMO float identifier : A9IIIII'
          },
          data: ['5906468'],
          shape: [1],
          dataType: 'string'
        },
        CYCLE_NUMBER: {
          name: 'CYCLE_NUMBER',
          dimensions: ['N_PROF'],
          attributes: {
            long_name: 'Float cycle number',
            conventions: '0...N, 0 : launch cycle (if exists), 1 : first complete cycle'
          },
          data: [123],
          shape: [1],
          dataType: 'int'
        },
        JULD: {
          name: 'JULD',
          dimensions: ['N_PROF'],
          attributes: {
            long_name: 'Julian day (UTC) of the station relative to REFERENCE_DATE_TIME',
            standard_name: 'time',
            units: 'days since 1950-01-01 00:00:00 UTC'
          },
          data: [27000.5],
          shape: [1],
          dataType: 'double'
        },
        LATITUDE: {
          name: 'LATITUDE',
          dimensions: ['N_PROF'],
          attributes: {
            long_name: 'Latitude of the station, best estimate',
            standard_name: 'latitude',
            units: 'degree_north',
            valid_min: -90.0,
            valid_max: 90.0
          },
          data: [35.2],
          shape: [1],
          dataType: 'float'
        },
        LONGITUDE: {
          name: 'LONGITUDE',
          dimensions: ['N_PROF'],
          attributes: {
            long_name: 'Longitude of the station, best estimate',
            standard_name: 'longitude',
            units: 'degree_east',
            valid_min: -180.0,
            valid_max: 180.0
          },
          data: [139.7],
          shape: [1],
          dataType: 'float'
        },
        PRES: {
          name: 'PRES',
          dimensions: ['N_PROF', 'N_LEVELS'],
          attributes: {
            long_name: 'Sea water pressure, equals 0 at sea-level',
            standard_name: 'sea_water_pressure',
            units: 'decibar',
            valid_min: 0.0,
            valid_max: 12000.0,
            C_format: '%7.1f',
            FORTRAN_format: 'F7.1'
          },
          data: [[5.0, 10.0, 20.0, 30.0, 50.0, 75.0, 100.0]],
          shape: [1, 7],
          dataType: 'float'
        },
        TEMP: {
          name: 'TEMP',
          dimensions: ['N_PROF', 'N_LEVELS'],
          attributes: {
            long_name: 'Sea temperature in-situ ITS-90 scale',
            standard_name: 'sea_water_temperature',
            units: 'degree_Celsius',
            valid_min: -2.5,
            valid_max: 40.0,
            C_format: '%9.3f',
            FORTRAN_format: 'F9.3'
          },
          data: [[18.5, 18.2, 17.8, 17.5, 16.9, 16.2, 15.8]],
          shape: [1, 7],
          dataType: 'float'
        },
        PSAL: {
          name: 'PSAL',
          dimensions: ['N_PROF', 'N_LEVELS'],
          attributes: {
            long_name: 'Practical salinity',
            standard_name: 'sea_water_salinity',
            units: 'psu',
            valid_min: 2.0,
            valid_max: 41.0,
            C_format: '%9.3f',
            FORTRAN_format: 'F9.3'
          },
          data: [[34.2, 34.3, 34.4, 34.5, 34.6, 34.7, 34.8]],
          shape: [1, 7],
          dataType: 'float'
        }
      },
      globalAttributes: {
        title: 'Argo float vertical profile',
        institution: 'AOML',
        source: 'Argo float',
        history: 'Created by Argo processing software',
        references: 'http://www.argodatamgt.org/Documentation',
        comment: 'Free text',
        user_manual_version: '3.1',
        Conventions: 'Argo-3.1 CF-1.6',
        featureType: 'trajectoryProfile'
      },
      dimensions: {
        N_PROF: 1,
        N_LEVELS: 7,
        N_PARAM: 3,
        N_CALIB: 1,
        N_HISTORY: 1
      },
      metadata: {
        title: 'Argo float vertical profile',
        institution: 'AOML',
        source: 'Argo float',
        date_created: new Date().toISOString()
      }
    };

    return mockData;
  }

  /**
   * Convert NetCDF data to Argo profile format
   */
  static convertToArgoProfile(netcdfData: NetCDFFile): ArgoProfile[] {
    const profiles: ArgoProfile[] = [];
    
    const nProfiles = netcdfData.dimensions.N_PROF || 1;
    
    for (let i = 0; i < nProfiles; i++) {
      const profile: ArgoProfile = {
        platformNumber: this.getVariableValue(netcdfData, 'PLATFORM_NUMBER', i) as string,
        cycleNumber: this.getVariableValue(netcdfData, 'CYCLE_NUMBER', i) as number,
        profileDirection: this.getVariableValue(netcdfData, 'DIRECTION', i) as 'A' | 'D' || 'A',
        dataMode: this.getVariableValue(netcdfData, 'DATA_MODE', i) as 'R' | 'A' | 'D' || 'R',
        date: this.convertJulianDate(this.getVariableValue(netcdfData, 'JULD', i) as number),
        latitude: this.getVariableValue(netcdfData, 'LATITUDE', i) as number,
        longitude: this.getVariableValue(netcdfData, 'LONGITUDE', i) as number,
        measurements: this.extractMeasurements(netcdfData, i)
      };
      
      profiles.push(profile);
    }
    
    return profiles;
  }

  /**
   * Extract measurements for a specific profile
   */
  private static extractMeasurements(netcdfData: NetCDFFile, profileIndex: number): ArgoMeasurement[] {
    const measurements: ArgoMeasurement[] = [];
    const nLevels = netcdfData.dimensions.N_LEVELS || 0;
    
    for (let level = 0; level < nLevels; level++) {
      const pressure = this.getVariableValue(netcdfData, 'PRES', profileIndex, level) as number;
      
      // Skip if pressure is fill value or invalid
      if (this.isFillValue(pressure, 'float')) {
        continue;
      }
      
      const measurement: ArgoMeasurement = {
        pressure,
        temperature: this.getValidValue(netcdfData, 'TEMP', profileIndex, level),
        salinity: this.getValidValue(netcdfData, 'PSAL', profileIndex, level),
        depth: this.calculateDepth(pressure, netcdfData.variables.LATITUDE?.data[profileIndex] as number),
        oxygenSaturation: this.getValidValue(netcdfData, 'DOXY', profileIndex, level),
        ph: this.getValidValue(netcdfData, 'PH_IN_SITU_TOTAL', profileIndex, level),
        nitrate: this.getValidValue(netcdfData, 'NITRATE', profileIndex, level),
        chlorophyll: this.getValidValue(netcdfData, 'CHLA', profileIndex, level),
        qualityFlags: {
          pressure: this.getVariableValue(netcdfData, 'PRES_QC', profileIndex, level) as number || 1,
          temperature: this.getVariableValue(netcdfData, 'TEMP_QC', profileIndex, level) as number,
          salinity: this.getVariableValue(netcdfData, 'PSAL_QC', profileIndex, level) as number,
          oxygen: this.getVariableValue(netcdfData, 'DOXY_QC', profileIndex, level) as number,
          ph: this.getVariableValue(netcdfData, 'PH_IN_SITU_TOTAL_QC', profileIndex, level) as number,
          nitrate: this.getVariableValue(netcdfData, 'NITRATE_QC', profileIndex, level) as number,
          chlorophyll: this.getVariableValue(netcdfData, 'CHLA_QC', profileIndex, level) as number
        }
      };
      
      measurements.push(measurement);
    }
    
    return measurements;
  }

  /**
   * Get variable value with proper indexing
   */
  private static getVariableValue(
    netcdfData: NetCDFFile, 
    variableName: string, 
    profileIndex: number, 
    levelIndex?: number
  ): string | number | undefined {
    const variable = netcdfData.variables[variableName];
    if (!variable) return undefined;
    
    const data = variable.data;
    
    if (levelIndex !== undefined) {
      // 2D array access
      if (Array.isArray(data) && Array.isArray(data[profileIndex])) {
        return (data as number[][])[profileIndex][levelIndex];
      }
    } else {
      // 1D array access
      if (Array.isArray(data)) {
        return (data as (string | number)[])[profileIndex];
      }
    }
    
    return undefined;
  }

  /**
   * Get valid value (not fill value)
   */
  private static getValidValue(
    netcdfData: NetCDFFile, 
    variableName: string, 
    profileIndex: number, 
    levelIndex: number
  ): number | undefined {
    const value = this.getVariableValue(netcdfData, variableName, profileIndex, levelIndex) as number;
    
    if (value === undefined || this.isFillValue(value, 'float')) {
      return undefined;
    }
    
    return value;
  }

  /**
   * Check if value is a fill value
   */
  private static isFillValue(value: number, dataType: string): boolean {
    const fillValue = this.FILL_VALUES[dataType as keyof typeof this.FILL_VALUES];
    return Math.abs(value - fillValue) < 0.001;
  }

  /**
   * Convert Julian date to JavaScript Date
   */
  private static convertJulianDate(julianDay: number): Date {
    // Argo reference date is 1950-01-01 00:00:00 UTC
    const referenceDate = new Date('1950-01-01T00:00:00Z');
    const milliseconds = julianDay * 24 * 60 * 60 * 1000;
    return new Date(referenceDate.getTime() + milliseconds);
  }

  /**
   * Calculate depth from pressure using UNESCO formula
   */
  private static calculateDepth(pressure: number, latitude: number): number {
    // Simplified depth calculation (UNESCO 1983)
    // More accurate calculation would use the full UNESCO algorithm
    const g = 9.780318 * (1.0 + (5.2788e-3 + 2.36e-5 * latitude * latitude) * latitude * latitude);
    const depth = pressure * 10000 / (g + 1.092e-6 * pressure * 10000);
    return depth;
  }

  /**
   * Validate data quality based on quality flags
   */
  static validateMeasurement(measurement: ArgoMeasurement): boolean {
    // Check if primary measurements have good quality flags (1 or 2)
    const pressureQC = measurement.qualityFlags.pressure;
    const tempQC = measurement.qualityFlags.temperature;
    const salQC = measurement.qualityFlags.salinity;
    
    return (
      (pressureQC === 1 || pressureQC === 2) &&
      (!tempQC || tempQC === 1 || tempQC === 2) &&
      (!salQC || salQC === 1 || salQC === 2)
    );
  }

  /**
   * Filter measurements by quality
   */
  static filterByQuality(profile: ArgoProfile, minQuality: number = 2): ArgoProfile {
    const filteredMeasurements = profile.measurements.filter(measurement => {
      const maxQC = Math.max(
        measurement.qualityFlags.pressure,
        measurement.qualityFlags.temperature || 0,
        measurement.qualityFlags.salinity || 0
      );
      return maxQC <= minQuality;
    });

    return {
      ...profile,
      measurements: filteredMeasurements
    };
  }

  /**
   * Export profile to CSV format
   */
  static exportToCSV(profiles: ArgoProfile[]): string {
    const headers = [
      'platform_number',
      'cycle_number',
      'profile_direction',
      'data_mode',
      'date',
      'latitude',
      'longitude',
      'pressure',
      'temperature',
      'salinity',
      'depth',
      'oxygen_saturation',
      'ph',
      'nitrate',
      'chlorophyll'
    ];

    let csv = headers.join(',') + '\n';

    profiles.forEach(profile => {
      profile.measurements.forEach(measurement => {
        const row = [
          profile.platformNumber,
          profile.cycleNumber,
          profile.profileDirection,
          profile.dataMode,
          profile.date.toISOString(),
          profile.latitude,
          profile.longitude,
          measurement.pressure,
          measurement.temperature || '',
          measurement.salinity || '',
          measurement.depth || '',
          measurement.oxygenSaturation || '',
          measurement.ph || '',
          measurement.nitrate || '',
          measurement.chlorophyll || ''
        ];
        csv += row.join(',') + '\n';
      });
    });

    return csv;
  }

  /**
   * Get quality flag description
   */
  static getQualityFlagDescription(flag: number): string {
    return this.QUALITY_FLAG_MEANINGS[flag as keyof typeof this.QUALITY_FLAG_MEANINGS] || 'Unknown';
  }
}
