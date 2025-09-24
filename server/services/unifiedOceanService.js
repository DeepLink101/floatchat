const LiveArgoService = require('./liveArgoService');
const ErddapService = require('./erddapService');
const ArgovisService = require('./argovisService');
const NceiService = require('./nceiService');
const { logger } = require('../utils/logger');

/**
 * Unified Oceanographic Data Service
 * Coordinates multiple data sources and provides unified API
 */
class UnifiedOceanService {
  constructor(dbPool, redisClient) {
    this.db = dbPool;
    this.redis = redisClient;

    // Initialize all data source services
    this.liveArgoService = new LiveArgoService(dbPool, redisClient);
    this.erddapService = new ErddapService(dbPool);
    this.argovisService = new ArgovisService(dbPool);
    this.nceiService = new NceiService(dbPool);

    this.services = {
      'ARGO': this.liveArgoService,
      'ERDDAP': this.erddapService,
      'ARGOVIS': this.argovisService,
      'NCEI': this.nceiService
    };
  }

  /**
   * Unified search across all data sources
   */
  async searchData(query, constraints = {}) {
    try {
      const {
        dataSources = ['ARGO', 'ERDDAP', 'ARGOVIS', 'NCEI'],
        bbox = null,
        timeStart = null,
        timeEnd = null,
        limit = 100,
        dataType = 'all' // floats, measurements, profiles, satellite
      } = constraints;

      const results = {
        floats: [],
        measurements: [],
        profiles: [],
        satellite: [],
        metadata: {
          query,
          dataSources,
          totalResults: 0,
          searchTime: Date.now(),
          sourcesQueried: []
        }
      };

      // Search each requested data source
      for (const source of dataSources) {
        if (!this.services[source]) {
          logger.warn(`Data source ${source} not available`);
          continue;
        }

        try {
          const sourceResults = await this.searchDataSource(source, query, {
            bbox,
            timeStart,
            timeEnd,
            limit,
            dataType
          });

          // Merge results
          if (sourceResults.floats) results.floats.push(...sourceResults.floats);
          if (sourceResults.measurements) results.measurements.push(...sourceResults.measurements);
          if (sourceResults.profiles) results.profiles.push(...sourceResults.profiles);
          if (sourceResults.satellite) results.satellite.push(...sourceResults.satellite);

          results.metadata.sourcesQueried.push(source);

        } catch (error) {
          logger.error(`Search failed for ${source}:`, error.message);
        }
      }

      results.metadata.totalResults =
        results.floats.length +
        results.measurements.length +
        results.profiles.length +
        results.satellite.length;

      // Cache search results
      await this.cacheSearchResults(query, constraints, results);

      return results;

    } catch (error) {
      logger.error('Unified search failed:', error.message);
      throw error;
    }
  }

  /**
   * Search specific data source
   */
  async searchDataSource(source, query, constraints) {
    switch (source) {
      case 'ARGO':
        return await this.searchArgoData(query, constraints);
      case 'ERDDAP':
        return await this.searchErddapData(query, constraints);
      case 'ARGOVIS':
        return await this.searchArgovisData(query, constraints);
      case 'NCEI':
        return await this.searchNceiData(query, constraints);
      default:
        throw new Error(`Unsupported data source: ${source}`);
    }
  }

  /**
   * Search ARGO data
   */
  async searchArgoData(query, constraints) {
    const { bbox, timeStart, timeEnd, limit, dataType } = constraints;

    let floats = [];
    let measurements = [];

    // Search for floats by region
    if (bbox && (dataType === 'all' || dataType === 'floats')) {
      floats = await this.liveArgoService.getFloatsByRegionRealtime(bbox);
    }

    // Search for measurements
    if (dataType === 'all' || dataType === 'measurements') {
      const dbQuery = this.buildMeasurementQuery(query, constraints);
      const result = await this.db.query(dbQuery.query, dbQuery.params);
      measurements = result.rows;
    }

    return { floats, measurements };
  }

  /**
   * Search ERDDAP data
   */
  async searchErddapData(query, constraints) {
    const { bbox, timeStart, timeEnd, limit } = constraints;

    // Search IFREMER ArgoFloats
    const argoFloats = await this.erddapService.fetchArgoFloatsFromIfremer({
      bbox,
      timeStart,
      timeEnd,
      limit
    });

    // Search for SST data if relevant
    let satellite = [];
    if (query.toLowerCase().includes('temperature') ||
        query.toLowerCase().includes('sst') ||
        query.toLowerCase().includes('sea surface')) {
      try {
        const sstData = await this.erddapService.fetchSSTFromNOAA({
          bbox,
          timeStart,
          timeEnd,
          limit: 50
        });
        satellite = sstData.measurements || [];
      } catch (error) {
        logger.warn('SST search failed:', error.message);
      }
    }

    return {
      floats: argoFloats.floats || [],
      measurements: argoFloats.measurements || [],
      satellite
    };
  }

  /**
   * Search Argovis data
   */
  async searchArgovisData(query, constraints) {
    const { bbox, timeStart, timeEnd, limit } = constraints;

    let profiles = [];
    let floats = [];

    // Search profiles
    try {
      profiles = await this.argovisService.fetchArgoProfiles({
        startDate: timeStart,
        endDate: timeEnd,
        limit,
        bbox
      });
    } catch (error) {
      logger.warn('Argovis profiles search failed:', error.message);
    }

    // Search platforms if bbox provided
    if (bbox) {
      try {
        floats = await this.argovisService.getPlatformsByRegion(bbox, {
          startDate: timeStart,
          endDate: timeEnd,
          limit
        });
      } catch (error) {
        logger.warn('Argovis platforms search failed:', error.message);
      }
    }

    return { profiles, floats };
  }

  /**
   * Search NCEI data
   */
  async searchNceiData(query, constraints) {
    const { bbox, timeStart, timeEnd, limit } = constraints;

    // Search historical data
    const historicalData = await this.nceiService.getHistoricalData({
      bbox,
      timeStart,
      timeEnd,
      limit
    });

    return {
      floats: historicalData.floats || [],
      measurements: historicalData.measurements || []
    };
  }

  /**
   * Build measurement query for database search
   */
  buildMeasurementQuery(query, constraints) {
    const { bbox, timeStart, timeEnd, limit = 100 } = constraints;

    let sql = `
      SELECT * FROM live_measurements
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    // Add spatial constraints
    if (bbox) {
      paramCount++;
      sql += ` AND latitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
      params.push(bbox[1], bbox[3]); // minLat, maxLat
      paramCount++;
      sql += ` AND longitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
      params.push(bbox[0], bbox[2]); // minLng, maxLng
      paramCount++;
    }

    // Add temporal constraints
    if (timeStart) {
      paramCount++;
      sql += ` AND measurement_date >= $${paramCount}`;
      params.push(timeStart);
    }
    if (timeEnd) {
      paramCount++;
      sql += ` AND measurement_date <= $${paramCount}`;
      params.push(timeEnd);
    }

    // Add data quality filter
    sql += ` AND quality_flag IN (1, 2)`;

    // Add ordering and limit
    sql += ` ORDER BY measurement_date DESC LIMIT $${paramCount + 1}`;
    params.push(limit);

    return { query: sql, params };
  }

  /**
   * Get data sources status
   */
  async getDataSourcesStatus() {
    const status = {
      timestamp: new Date(),
      sources: {}
    };

    // Check each service status
    for (const [name, service] of Object.entries(this.services)) {
      try {
        if (service.getServiceStatus) {
          status.sources[name] = await service.getServiceStatus();
        } else if (service.getStatus) {
          status.sources[name] = await service.getStatus();
        } else {
          status.sources[name] = { status: 'unknown' };
        }
      } catch (error) {
        status.sources[name] = {
          status: 'error',
          error: error.message
        };
      }
    }

    return status;
  }

  /**
   * Get data statistics
   */
  async getDataStatistics() {
    try {
      const stats = {
        timestamp: new Date(),
        totals: {},
        recent: {},
        bySource: {}
      };

      // Get total counts
      const totalFloats = await this.db.query('SELECT COUNT(*) as count FROM live_argo_floats');
      const totalMeasurements = await this.db.query('SELECT COUNT(*) as count FROM live_measurements');
      const totalProfiles = await this.db.query('SELECT COUNT(*) as count FROM argovis_profiles');
      const totalSatellite = await this.db.query('SELECT COUNT(*) as count FROM satellite_data');

      stats.totals = {
        floats: parseInt(totalFloats.rows[0].count),
        measurements: parseInt(totalMeasurements.rows[0].count),
        profiles: parseInt(totalProfiles.rows[0].count),
        satellite: parseInt(totalSatellite.rows[0].count)
      };

      // Get recent data (last 24 hours)
      const recentMeasurements = await this.db.query(`
        SELECT COUNT(*) as count FROM live_measurements
        WHERE created_at > NOW() - INTERVAL '24 hours'
      `);

      stats.recent = {
        measurements: parseInt(recentMeasurements.rows[0].count)
      };

      // Get stats by source
      const sourceStats = await this.db.query(`
        SELECT source, COUNT(*) as count
        FROM live_measurements
        GROUP BY source
      `);

      stats.bySource = {};
      sourceStats.rows.forEach(row => {
        stats.bySource[row.source] = parseInt(row.count);
      });

      return stats;

    } catch (error) {
      logger.error('Error getting data statistics:', error.message);
      throw error;
    }
  }

  /**
   * Cache search results
   */
  async cacheSearchResults(query, constraints, results) {
    try {
      const cacheKey = `search_${Buffer.from(JSON.stringify({query, constraints})).toString('base64')}`;

      await this.redis.setex(cacheKey, 3600, JSON.stringify({
        results,
        cachedAt: new Date(),
        expiresAt: new Date(Date.now() + 3600000) // 1 hour
      }));

    } catch (error) {
      logger.warn('Failed to cache search results:', error.message);
    }
  }

  /**
   * Get cached search results
   */
  async getCachedResults(query, constraints) {
    try {
      const cacheKey = `search_${Buffer.from(JSON.stringify({query, constraints})).toString('base64')}`;
      const cached = await this.redis.get(cacheKey);

      if (cached) {
        const parsed = JSON.parse(cached);
        if (new Date(parsed.expiresAt) > new Date()) {
          return parsed.results;
        }
      }

      return null;
    } catch (error) {
      logger.warn('Failed to get cached results:', error.message);
      return null;
    }
  }

  /**
   * Export data in various formats
   */
  async exportData(data, format = 'json', constraints = {}) {
    try {
      const {
        includeMetadata = true,
        compression = false,
        filename = `ocean_data_${Date.now()}`
      } = constraints;

      let exportedData = {};

      // Structure data for export
      if (includeMetadata) {
        exportedData.metadata = {
          exportTime: new Date(),
          format,
          totalRecords: 0,
          sources: []
        };
      }

      // Add data sections
      if (data.floats && data.floats.length > 0) {
        exportedData.floats = data.floats;
        if (includeMetadata) {
          exportedData.metadata.totalRecords += data.floats.length;
          exportedData.metadata.sources.push('floats');
        }
      }

      if (data.measurements && data.measurements.length > 0) {
        exportedData.measurements = data.measurements;
        if (includeMetadata) {
          exportedData.metadata.totalRecords += data.measurements.length;
          exportedData.metadata.sources.push('measurements');
        }
      }

      if (data.profiles && data.profiles.length > 0) {
        exportedData.profiles = data.profiles;
        if (includeMetadata) {
          exportedData.metadata.totalRecords += data.profiles.length;
          exportedData.metadata.sources.push('profiles');
        }
      }

      if (data.satellite && data.satellite.length > 0) {
        exportedData.satellite = data.satellite;
        if (includeMetadata) {
          exportedData.metadata.totalRecords += data.satellite.length;
          exportedData.metadata.sources.push('satellite');
        }
      }

      // Format data
      let formattedData;
      let mimeType;

      switch (format.toLowerCase()) {
        case 'csv':
          formattedData = this.convertToCSV(exportedData);
          mimeType = 'text/csv';
          break;
        case 'geojson':
          formattedData = this.convertToGeoJSON(exportedData);
          mimeType = 'application/geo+json';
          break;
        default:
          formattedData = JSON.stringify(exportedData, null, 2);
          mimeType = 'application/json';
      }

      return {
        data: formattedData,
        mimeType,
        filename: `${filename}.${format}`,
        size: Buffer.byteLength(formattedData, 'utf8')
      };

    } catch (error) {
      logger.error('Data export failed:', error.message);
      throw error;
    }
  }

  /**
   * Convert data to CSV format
   */
  convertToCSV(data) {
    // Simple CSV conversion - in practice, you'd use a proper CSV library
    const lines = [];

    // Add header
    lines.push('type,wmo,latitude,longitude,timestamp,value,source');

    // Add measurements
    if (data.measurements) {
      data.measurements.forEach(m => {
        lines.push(`measurement,${m.float_wmo},${m.latitude},${m.longitude},${m.measurement_date},${m.temperature || ''},measurements`);
      });
    }

    // Add floats
    if (data.floats) {
      data.floats.forEach(f => {
        lines.push(`float,${f.wmo_number},${f.latitude},${f.longitude},${f.last_position_date},,floats`);
      });
    }

    return lines.join('\n');
  }

  /**
   * Convert data to GeoJSON format
   */
  convertToGeoJSON(data) {
    const features = [];

    // Convert measurements to GeoJSON features
    if (data.measurements) {
      data.measurements.forEach(m => {
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [m.longitude, m.latitude]
          },
          properties: {
            type: 'measurement',
            wmo: m.float_wmo,
            timestamp: m.measurement_date,
            temperature: m.temperature,
            salinity: m.salinity,
            pressure: m.pressure,
            source: 'measurements'
          }
        });
      });
    }

    // Convert floats to GeoJSON features
    if (data.floats) {
      data.floats.forEach(f => {
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [f.longitude, f.latitude]
          },
          properties: {
            type: 'float',
            wmo: f.wmo_number,
            timestamp: f.last_position_date,
            platformType: f.platform_type,
            source: 'floats'
          }
        });
      });
    }

    return {
      type: 'FeatureCollection',
      features
    };
  }

  /**
   * Initialize all data sources
   */
  async initialize() {
    try {
      logger.info('Initializing unified oceanographic data service...');

      // Start the live ARGO service in the background (non-blocking)
      this.liveArgoService.start().catch(error => {
        logger.error('Live ARGO service failed to start:', error.message);
      });

      logger.info('Unified oceanographic data service initialized successfully');

    } catch (error) {
      logger.error('Failed to initialize unified data service:', error.message);
      throw error;
    }
  }

  /**
   * Shutdown all services
   */
  async shutdown() {
    try {
      await this.liveArgoService.stop();
      logger.info('Unified oceanographic data service shut down');
    } catch (error) {
      logger.error('Error during shutdown:', error.message);
    }
  }
}

module.exports = UnifiedOceanService;
