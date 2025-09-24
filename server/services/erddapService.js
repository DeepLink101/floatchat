const axios = require('axios');
const { logger } = require('../utils/logger');

/**
 * ERDDAP Integration Service
 * Handles connections to various ERDDAP servers for oceanographic data
 */
class ErddapService {
  constructor(dbPool) {
    this.db = dbPool;
    this.erddapServers = [
      {
        name: 'IFREMER_ArgoFloats',
        baseUrl: 'https://erddap.ifremer.fr/erddap',
        datasetId: 'ArgoFloats',
        description: 'IFREMER ArgoFloats dataset',
        variables: ['latitude', 'longitude', 'time', 'platform_number', 'cycle_number'],
        temporalCoverage: null,
        spatialCoverage: null,
        lastSync: null
      },
      {
        name: 'NOAA_CoastWatch',
        baseUrl: 'https://coastwatch.noaa.gov/erddap',
        datasetId: null, // Will be discovered
        description: 'NOAA CoastWatch ERDDAP server',
        variables: [],
        temporalCoverage: null,
        spatialCoverage: null,
        lastSync: null
      },
      {
        name: 'PMEL_ERDDAP',
        baseUrl: 'https://data.pmel.noaa.gov/generic/erddap',
        datasetId: null, // Will be discovered
        description: 'PMEL ERDDAP server',
        variables: [],
        temporalCoverage: null,
        spatialCoverage: null,
        lastSync: null
      }
    ];
  }

  /**
   * Fetch data from a specific ERDDAP server
   */
  async fetchFromErddapServer(server, constraints = {}) {
    try {
      const {
        datasetId = server.datasetId,
        variables = server.variables,
        bbox = null,
        timeStart = null,
        timeEnd = null,
        limit = 1000,
        format = 'json'
      } = constraints;

      if (!datasetId) {
        // Discover available datasets
        return await this.discoverDatasets(server);
      }

      // Build ERDDAP query URL
      const queryUrl = this.buildErddapQuery(server.baseUrl, datasetId, {
        variables,
        bbox,
        timeStart,
        timeEnd,
        limit,
        format
      });

      logger.info(`Fetching from ERDDAP: ${queryUrl}`);

      const response = await axios.get(queryUrl, {
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      return this.parseErddapResponse(response.data, server, datasetId);

    } catch (error) {
      logger.error(`ERDDAP fetch failed for ${server.name}:`, error.message);
      throw error;
    }
  }

  /**
   * Build ERDDAP query URL
   */
  buildErddapQuery(baseUrl, datasetId, options) {
    let url = `${baseUrl}/tabledap/${datasetId}.${options.format}`;

    const params = [];

    // Add variables
    if (options.variables && options.variables.length > 0) {
      params.push(options.variables.join(','));
    }

    // Add constraints
    const constraints = [];

    // Spatial constraints
    if (options.bbox) {
      const [minLng, minLat, maxLng, maxLat] = options.bbox;
      constraints.push(`longitude>=${minLng}`);
      constraints.push(`longitude<=${maxLng}`);
      constraints.push(`latitude>=${minLat}`);
      constraints.push(`latitude<=${maxLat}`);
    }

    // Temporal constraints
    if (options.timeStart) {
      constraints.push(`time>=${options.timeStart}`);
    }
    if (options.timeEnd) {
      constraints.push(`time<=${options.timeEnd}`);
    }

    // Add constraints to URL
    if (constraints.length > 0) {
      url += `?${constraints.join('&')}`;
    }

    return url;
  }

  /**
   * Parse ERDDAP response
   */
  parseErddapResponse(data, server, datasetId) {
    const results = {
      floats: [],
      measurements: [],
      metadata: {
        server: server.name,
        dataset: datasetId,
        totalRecords: 0,
        variables: [],
        temporalRange: null,
        spatialBounds: null
      }
    };

    try {
      if (data.table && data.table.rows) {
        results.metadata.totalRecords = data.table.rows.length;
        results.metadata.variables = data.table.columnNames || [];

        // Process each row
        for (const row of data.table.rows) {
          const record = this.parseErddapRow(row, data.table.columnNames);

          // Determine if this is float metadata or measurement data
          if (record.platform_number || record.wmo) {
            results.floats.push(record);
          } else if (record.temperature || record.salinity || record.pressure) {
            results.measurements.push(record);
          }
        }
      }

      return results;
    } catch (error) {
      logger.error('Error parsing ERDDAP response:', error);
      throw error;
    }
  }

  /**
   * Parse individual ERDDAP row
   */
  parseErddapRow(row, columnNames) {
    const record = {};

    columnNames.forEach((col, index) => {
      let value = row[index];

      // Parse data types
      if (col.includes('time') && value) {
        value = new Date(value);
      } else if (typeof value === 'string' && !isNaN(value)) {
        value = parseFloat(value);
      }

      record[col] = value;
    });

    return record;
  }

  /**
   * Discover available datasets on an ERDDAP server
   */
  async discoverDatasets(server) {
    try {
      const discoveryUrl = `${server.baseUrl}/info/index.json`;

      const response = await axios.get(discoveryUrl, {
        timeout: 15000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      const datasets = [];

      if (response.data && response.data.table && response.data.table.rows) {
        for (const row of response.data.table.rows) {
          const dataset = {
            id: row[0],
            title: row[1],
            summary: row[2],
            institution: row[3],
            infoUrl: `${server.baseUrl}/info/${row[0]}/index.html`,
            dataUrl: `${server.baseUrl}/tabledap/${row[0]}.html`,
            rssUrl: `${server.baseUrl}/rss/${row[0]}.rss`
          };

          datasets.push(dataset);

          // Store dataset metadata
          await this.storeDatasetMetadata(dataset, server);
        }
      }

      return {
        server: server.name,
        datasets,
        totalDatasets: datasets.length
      };

    } catch (error) {
      logger.error(`Dataset discovery failed for ${server.name}:`, error.message);
      throw error;
    }
  }

  /**
   * Store dataset metadata in database
   */
  async storeDatasetMetadata(dataset, server) {
    try {
      await this.db.query(`
        INSERT INTO erddap_datasets (
          dataset_id, title, description, institution,
          data_url, info_url, rss_url, source
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (dataset_id)
        DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          institution = EXCLUDED.institution,
          data_url = EXCLUDED.data_url,
          info_url = EXCLUDED.info_url,
          rss_url = EXCLUDED.rss_url,
          last_updated = NOW()
      `, [
        dataset.id,
        dataset.title,
        dataset.summary,
        dataset.institution,
        dataset.dataUrl,
        dataset.infoUrl,
        dataset.rssUrl,
        server.name
      ]);

    } catch (error) {
      logger.error('Error storing dataset metadata:', error);
    }
  }

  /**
   * Fetch ArgoFloats data from IFREMER ERDDAP
   */
  async fetchArgoFloatsFromIfremer(constraints = {}) {
    const server = this.erddapServers.find(s => s.name === 'IFREMER_ArgoFloats');

    if (!server) {
      throw new Error('IFREMER ArgoFloats server not configured');
    }

    const data = await this.fetchFromErddapServer(server, {
      datasetId: 'ArgoFloats',
      variables: ['latitude', 'longitude', 'time', 'platform_number', 'cycle_number', 'institution'],
      ...constraints
    });

    // Process and store float data
    for (const float of data.floats) {
      await this.storeArgoFloatData(float, 'ERDDAP_IFREMER');
    }

    return data;
  }

  /**
   * Fetch satellite SST data from NOAA CoastWatch
   */
  async fetchSSTFromNOAA(constraints = {}) {
    const server = this.erddapServers.find(s => s.name === 'NOAA_CoastWatch');

    if (!server) {
      throw new Error('NOAA CoastWatch server not configured');
    }

    // First discover SST datasets
    const discovery = await this.discoverDatasets(server);
    const sstDatasets = discovery.datasets.filter(d =>
      d.title && d.title.toLowerCase().includes('sst')
    );

    if (sstDatasets.length === 0) {
      throw new Error('No SST datasets found on NOAA CoastWatch');
    }

    // Fetch from first available SST dataset
    const data = await this.fetchFromErddapServer(server, {
      datasetId: sstDatasets[0].id,
      variables: ['latitude', 'longitude', 'time', 'sea_surface_temperature'],
      ...constraints
    });

    // Store satellite data
    for (const record of data.measurements) {
      await this.storeSatelliteData({
        ...record,
        dataset: sstDatasets[0].id,
        source: 'NOAA_CoastWatch_ERDDAP'
      });
    }

    return data;
  }

  /**
   * Store Argo float data from ERDDAP
   */
  async storeArgoFloatData(floatData, source) {
    try {
      const float = {
        wmo: floatData.platform_number?.toString(),
        latitude: parseFloat(floatData.latitude),
        longitude: parseFloat(floatData.longitude),
        date: floatData.time,
        platformType: 'ARGO',
        dac: floatData.institution || 'unknown',
        sourceGdac: source,
        dataMode: 'R',
        cycleNumber: parseInt(floatData.cycle_number) || 0,
        region: this.determineRegion(floatData.latitude, floatData.longitude)
      };

      // Insert or update float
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
        float.wmo, float.latitude, float.longitude, float.platformType,
        float.dac, float.sourceGdac, float.dataMode, float.cycleNumber,
        float.region, float.date
      ]);

    } catch (error) {
      logger.error('Error storing Argo float data:', error);
    }
  }

  /**
   * Store satellite data
   */
  async storeSatelliteData(satelliteData) {
    try {
      await this.db.query(`
        INSERT INTO satellite_data (
          dataset, time_start, data_url, source, metadata
        ) VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (granule_id)
        DO NOTHING
      `, [
        satelliteData.dataset,
        satelliteData.time,
        null, // No direct data URL
        'ERDDAP_NOAA',
        JSON.stringify(satelliteData)
      ]);

    } catch (error) {
      logger.error('Error storing satellite data:', error);
    }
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
   * Get server status and capabilities
   */
  async getServerStatus() {
    const status = [];

    for (const server of this.erddapServers) {
      try {
        const response = await axios.get(`${server.baseUrl}/status.json`, {
          timeout: 10000
        });

        status.push({
          name: server.name,
          url: server.baseUrl,
          status: 'active',
          responseTime: response.data?.responseTime || null,
          lastSync: server.lastSync
        });
      } catch (error) {
        status.push({
          name: server.name,
          url: server.baseUrl,
          status: 'error',
          error: error.message,
          lastSync: server.lastSync
        });
      }
    }

    return status;
  }
}

module.exports = ErddapService;
