const axios = require('axios');
const { logger } = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

/**
 * NCEI Global ARGO Repository Integration Service
 * Handles historical ARGO data access and NetCDF processing
 */
class NceiService {
  constructor(dbPool) {
    this.db = dbPool;
    this.baseUrl = 'https://www.ncei.noaa.gov/data/oceans/argo/gadr/data';
    this.apiUrl = 'https://www.ncei.noaa.gov/erddap/tabledap/ArgoFloats.json';
    this.dataPath = process.env.ARGO_DATA_PATH || './data/netcdf';
    this.cache = new Map();
    this.cacheTimeout = 60 * 60 * 1000; // 1 hour
  }

  /**
   * Fetch ARGO float data from NCEI repository
   */
  async fetchArgoFloats(constraints = {}) {
    try {
      const {
        bbox = null,
        timeStart = null,
        timeEnd = null,
        limit = 1000,
        format = 'json'
      } = constraints;

      const params = {
        format: 'json'
      };

      // Add spatial constraints
      if (bbox) {
        const [minLng, minLat, maxLng, maxLat] = bbox;
        params.longitude = `${minLng}:${maxLng}`;
        params.latitude = `${minLat}:${maxLat}`;
      }

      // Add temporal constraints
      if (timeStart) {
        params.time_start = timeStart;
      }
      if (timeEnd) {
        params.time_end = timeEnd;
      }

      const response = await axios.get(this.apiUrl, {
        params,
        timeout: 60000, // Longer timeout for historical data
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      const floats = this.parseNceiResponse(response.data);

      // Store floats in database
      await this.storeFloats(floats);

      return floats;

    } catch (error) {
      logger.error('NCEI ArgoFloats fetch failed:', error.message);
      throw error;
    }
  }

  /**
   * Download NetCDF files for specific floats
   */
  async downloadFloatData(wmoNumbers, constraints = {}) {
    try {
      const {
        dataType = 'profiles', // profiles, trajectories, metadata
        timeStart = null,
        timeEnd = null
      } = constraints;

      const downloadedFiles = [];

      for (const wmo of wmoNumbers) {
        try {
          const fileUrl = this.buildNetCdfUrl(wmo, dataType, timeStart, timeEnd);
          const localPath = await this.downloadNetCdfFile(fileUrl, wmo, dataType);

          if (localPath) {
            downloadedFiles.push({
              wmo,
              filePath: localPath,
              url: fileUrl,
              downloadedAt: new Date()
            });

            // Process the NetCDF file
            await this.processNetCdfFile(localPath, wmo);
          }
        } catch (error) {
          logger.warn(`Failed to download data for float ${wmo}:`, error.message);
        }
      }

      return downloadedFiles;

    } catch (error) {
      logger.error('NCEI download failed:', error.message);
      throw error;
    }
  }

  /**
   * Build NetCDF file URL
   */
  buildNetCdfUrl(wmo, dataType, timeStart, timeEnd) {
    // NCEI organizes data by DAC and WMO number
    // This is a simplified URL builder - in practice, you'd need to discover the actual structure
    const dac = this.getDacFromWmo(wmo);
    const basePath = `${this.baseUrl}/${dac}/${wmo}`;

    switch (dataType) {
      case 'profiles':
        return `${basePath}/${wmo}_prof.nc`;
      case 'trajectories':
        return `${basePath}/${wmo}_traj.nc`;
      case 'metadata':
        return `${basePath}/${wmo}_meta.nc`;
      default:
        return `${basePath}/${wmo}_prof.nc`;
    }
  }

  /**
   * Download NetCDF file
   */
  async downloadNetCdfFile(url, wmo, dataType) {
    try {
      // Ensure data directory exists
      const dataDir = path.join(this.dataPath, 'ncei', dataType);
      await fs.mkdir(dataDir, { recursive: true });

      const filename = path.basename(url);
      const localPath = path.join(dataDir, filename);

      // Check if file already exists
      try {
        await fs.access(localPath);
        logger.info(`File already exists: ${localPath}`);
        return localPath;
      } catch {
        // File doesn't exist, download it
      }

      const response = await axios.get(url, {
        timeout: 120000, // 2 minutes for large files
        responseType: 'arraybuffer',
        headers: {
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      await fs.writeFile(localPath, response.data);
      logger.info(`Downloaded NetCDF file: ${localPath}`);

      return localPath;

    } catch (error) {
      logger.error(`Failed to download ${url}:`, error.message);
      return null;
    }
  }

  /**
   * Process NetCDF file (placeholder - would require netcdf4 library)
   */
  async processNetCdfFile(filePath, wmo) {
    try {
      // This is a placeholder for NetCDF processing
      // In a real implementation, you'd use a library like netcdf4 or xarray
      logger.info(`Processing NetCDF file: ${filePath} for float ${wmo}`);

      // For now, we'll simulate processing by reading file metadata
      const stats = await fs.stat(filePath);

      const metadata = {
        wmo,
        filePath,
        fileSize: stats.size,
        modifiedTime: stats.mtime,
        processedAt: new Date(),
        source: 'NCEI'
      };

      // Store processing metadata
      await this.storeNetCdfMetadata(metadata);

      // In a real implementation, you'd extract actual oceanographic data here
      // and store it in the measurements table

    } catch (error) {
      logger.error(`Failed to process NetCDF file ${filePath}:`, error.message);
    }
  }

  /**
   * Get historical data for a specific time period
   */
  async getHistoricalData(constraints = {}) {
    try {
      const {
        bbox = null,
        timeStart = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(), // 1 year ago
        timeEnd = new Date().toISOString(),
        variables = ['temperature', 'salinity', 'pressure'],
        limit = 10000
      } = constraints;

      const params = {
        format: 'json',
        limit
      };

      // Add spatial constraints
      if (bbox) {
        const [minLng, minLat, maxLng, maxLat] = bbox;
        params.longitude = `${minLng}:${maxLng}`;
        params.latitude = `${minLat}:${maxLat}`;
      }

      // Add temporal constraints
      params.time_start = timeStart;
      params.time_end = timeEnd;

      const response = await axios.get(this.apiUrl, {
        params,
        timeout: 120000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      const data = this.parseNceiResponse(response.data);

      // Store historical data
      await this.storeHistoricalData(data);

      return data;

    } catch (error) {
      logger.error('NCEI historical data fetch failed:', error.message);
      throw error;
    }
  }

  /**
   * Parse NCEI response
   */
  parseNceiResponse(data) {
    const results = {
      floats: [],
      measurements: [],
      metadata: {
        source: 'NCEI',
        totalRecords: 0,
        temporalRange: null,
        spatialBounds: null
      }
    };

    try {
      if (data.table && data.table.rows) {
        results.metadata.totalRecords = data.table.rows.length;

        for (const row of data.table.rows) {
          const record = this.parseNceiRow(row, data.table.columnNames);

          if (record.platform_number) {
            results.floats.push(record);
          }

          if (record.temperature || record.salinity || record.pressure) {
            results.measurements.push(record);
          }
        }
      }

      return results;
    } catch (error) {
      logger.error('Error parsing NCEI response:', error);
      throw error;
    }
  }

  /**
   * Parse individual NCEI row
   */
  parseNceiRow(row, columnNames) {
    const record = {};

    columnNames.forEach((col, index) => {
      let value = row[index];

      // Parse data types
      if (col === 'time' && value) {
        value = new Date(value);
      } else if (typeof value === 'string' && !isNaN(value)) {
        value = parseFloat(value);
      }

      record[col] = value;
    });

    return record;
  }

  /**
   * Store floats in database
   */
  async storeFloats(floats) {
    try {
      for (const float of floats) {
        await this.db.query(`
          INSERT INTO live_argo_floats (
            wmo_number, latitude, longitude, platform_type,
            dac, source_gdac, data_mode, cycle_number,
            region, last_position_date
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (wmo_number)
          DO UPDATE SET
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            last_position_date = EXCLUDED.last_position_date,
            last_update = NOW(),
            updated_at = NOW()
        `, [
          float.platform_number?.toString(),
          parseFloat(float.latitude),
          parseFloat(float.longitude),
          float.platform_type || 'ARGO',
          float.institution || 'ncei',
          'NCEI',
          float.data_mode || 'R',
          parseInt(float.cycle_number) || 0,
          this.determineRegion(float.latitude, float.longitude),
          float.time
        ]);
      }

    } catch (error) {
      logger.error('Error storing NCEI floats:', error);
    }
  }

  /**
   * Store historical measurements
   */
  async storeHistoricalData(data) {
    try {
      for (const measurement of data.measurements) {
        await this.db.query(`
          INSERT INTO live_measurements (
            float_wmo, measurement_date, latitude, longitude,
            pressure, temperature, salinity, source
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          measurement.platform_number?.toString(),
          measurement.time,
          parseFloat(measurement.latitude),
          parseFloat(measurement.longitude),
          parseFloat(measurement.pressure),
          measurement.temperature ? parseFloat(measurement.temperature) : null,
          measurement.salinity ? parseFloat(measurement.salinity) : null,
          'NCEI_HISTORICAL'
        ]);
      }

    } catch (error) {
      logger.error('Error storing historical data:', error);
    }
  }

  /**
   * Store NetCDF processing metadata
   */
  async storeNetCdfMetadata(metadata) {
    try {
      await this.db.query(`
        INSERT INTO satellite_data (
          dataset, data_url, source, metadata
        ) VALUES ($1, $2, $3, $4)
      `, [
        `NCEI_NetCDF_${metadata.wmo}`,
        metadata.filePath,
        'NCEI',
        JSON.stringify(metadata)
      ]);

    } catch (error) {
      logger.error('Error storing NetCDF metadata:', error);
    }
  }

  /**
   * Get DAC from WMO number (simplified mapping)
   */
  getDacFromWmo(wmo) {
    // This is a simplified mapping - in practice, you'd have a more comprehensive mapping
    const wmoNum = parseInt(wmo);
    if (wmoNum >= 1900000 && wmoNum < 2000000) return 'bodc';
    if (wmoNum >= 2900000 && wmoNum < 3000000) return 'coriolis';
    if (wmoNum >= 3900000 && wmoNum < 4000000) return 'csio';
    if (wmoNum >= 4900000 && wmoNum < 5000000) return 'incois';
    if (wmoNum >= 5900000 && wmoNum < 6000000) return 'jma';
    if (wmoNum >= 6900000 && wmoNum < 7000000) return 'kma';
    if (wmoNum >= 7900000 && wmoNum < 8000000) return 'aoml';
    return 'unknown';
  }

  /**
   * Determine ocean region from coordinates
   */
  determineRegion(lat, lng) {
    if (lat > 66.5) return 'Arctic';
    if (lat < -60) return 'Antarctic';
    if (lng >= -20 && lng <= 45 && lat >= -35 && lat <= 70) return 'Atlantic';
    if (lng >= 20 && lng <= 147 && lat >= -35 && lat <= 30) return 'Indian Ocean';
    if (lng >= 100 && lng <= -60) return 'Pacific';
    if (lng >= -6 && lng <= 36 && lat >= 30 && lat <= 46) return 'Mediterranean';
    return 'Global';
  }

  /**
   * Get service status
   */
  async getServiceStatus() {
    try {
      const response = await axios.get(this.apiUrl, {
        params: { limit: 1 },
        timeout: 10000
      });

      return {
        status: 'active',
        responseTime: Date.now(),
        dataAvailable: response.data ? true : false,
        lastCheck: new Date()
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        lastCheck: new Date()
      };
    }
  }

  /**
   * Cache management
   */
  getFromCache(key) {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }
    return null;
  }

  setCache(key, data) {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }
}

module.exports = NceiService;
