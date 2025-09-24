const express = require('express');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const { logger } = require('../utils/logger');
const UnifiedOceanService = require('../services/unifiedOceanService');
const ConversationalDataService = require('../services/conversationalDataService');

/**
 * Oceanographic Data API Service Layer
 * Provides RESTful endpoints with rate limiting and error handling
 */
class OceanApiService {
  constructor(dbPool, redisClient) {
    this.app = express();
    this.db = dbPool;
    this.redis = redisClient;

    // Initialize services
    this.unifiedService = new UnifiedOceanService(dbPool, redisClient);
    this.conversationalService = new ConversationalDataService(dbPool, redisClient);

    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // CORS configuration
    this.app.use(cors({
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: true
    }));

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
      message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: '15 minutes'
      },
      standardHeaders: true,
      legacyHeaders: false,
    });

    // Stricter limits for data-intensive endpoints
    const dataLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 20,
      message: {
        error: 'Data request limit exceeded, please try again later.',
        retryAfter: '15 minutes'
      }
    });

    // Chat-specific rate limiting
    const chatLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_CHAT_MAX) || 50,
      message: {
        error: 'Chat request limit exceeded, please try again later.',
        retryAfter: '15 minutes'
      }
    });

    // Auth rate limiting
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_AUTH_MAX) || 5,
      message: {
        error: 'Authentication attempt limit exceeded, please try again later.',
        retryAfter: '15 minutes'
      }
    });

    // Apply rate limiting
    this.app.use('/api/ocean', limiter);
    this.app.use('/api/ocean/search', dataLimiter);
    this.app.use('/api/ocean/chat', chatLimiter);
    this.app.use('/api/auth', authLimiter);

    // Request logging
    this.app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
      });
      next();
    });
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    const router = express.Router();

    // Health check
    router.get('/health', this.healthCheck.bind(this));

    // Data sources status
    router.get('/status', this.getStatus.bind(this));

    // Statistics
    router.get('/stats', this.getStatistics.bind(this));

    // Unified search endpoint
    router.post('/search', this.searchData.bind(this));
    router.get('/search', this.searchData.bind(this));

    // Conversational interface
    router.post('/chat/query', this.processChatQuery.bind(this));

    // ARGO-specific endpoints
    router.get('/argo/floats', this.getArgoFloats.bind(this));
    router.get('/argo/floats/:wmo', this.getArgoFloat.bind(this));
    router.get('/argo/floats/:wmo/measurements', this.getArgoMeasurements.bind(this));

    // ERDDAP endpoints
    router.get('/erddap/datasets', this.getErddapDatasets.bind(this));
    router.post('/erddap/search', this.searchErddap.bind(this));

    // Argovis endpoints
    router.get('/argovis/profiles', this.getArgovisProfiles.bind(this));
    router.get('/argovis/platforms', this.getArgovisPlatforms.bind(this));

    // NCEI endpoints
    router.get('/ncei/floats', this.getNceiFloats.bind(this));
    router.post('/ncei/download', this.downloadNceiData.bind(this));

    // Satellite data endpoints
    router.get('/satellite/datasets', this.getSatelliteDatasets.bind(this));

    // Marine weather endpoints
    router.get('/weather/marine', this.getMarineWeather.bind(this));

    // Fishing activity endpoints
    router.get('/fishing/activity', this.getFishingActivity.bind(this));

    // Export endpoints
    router.post('/export', this.exportData.bind(this));

    // Regional endpoints
    router.get('/regions/:region/floats', this.getFloatsByRegion.bind(this));

    // Parameter-specific endpoints
    router.get('/parameters/:parameter', this.getParameterData.bind(this));

    this.app.use('/api/ocean', router);
  }

  /**
   * Health check endpoint
   */
  async healthCheck(req, res) {
    try {
      const status = await this.unifiedService.getDataSourcesStatus();

      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: status.sources,
        uptime: process.uptime(),
        memory: process.memoryUsage()
      };

      res.json(health);
    } catch (error) {
      logger.error('Health check failed:', error);
      res.status(503).json({
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Get service status
   */
  async getStatus(req, res) {
    try {
      const status = await this.unifiedService.getDataSourcesStatus();
      res.json(status);
    } catch (error) {
      this.handleError(res, error, 'Failed to get service status');
    }
  }

  /**
   * Get data statistics
   */
  async getStatistics(req, res) {
    try {
      const stats = await this.unifiedService.getDataStatistics();
      res.json(stats);
    } catch (error) {
      this.handleError(res, error, 'Failed to get statistics');
    }
  }

  /**
   * Unified search endpoint
   */
  async searchData(req, res) {
    try {
      const {
        query,
        dataSources,
        bbox,
        timeStart,
        timeEnd,
        limit = 100,
        format = 'json'
      } = req.method === 'POST' ? req.body : req.query;

      if (!query) {
        return res.status(400).json({
          error: 'Query parameter is required'
        });
      }

      const constraints = {
        dataSources: dataSources ? dataSources.split(',') : undefined,
        bbox: bbox ? bbox.split(',').map(Number) : undefined,
        timeStart,
        timeEnd,
        limit: parseInt(limit),
        dataType: 'all'
      };

      const results = await this.unifiedService.searchData(query, constraints);

      if (format === 'geojson') {
        const geoJsonData = await this.unifiedService.exportData(results, 'geojson');
        res.setHeader('Content-Type', 'application/geo+json');
        res.setHeader('Content-Disposition', `attachment; filename="${geoJsonData.filename}"`);
        return res.send(geoJsonData.data);
      }

      res.json(results);

    } catch (error) {
      this.handleError(res, error, 'Search failed');
    }
  }

  /**
   * Process chat query
   */
  async processChatQuery(req, res) {
    try {
      const { query, context } = req.body;

      if (!query) {
        return res.status(400).json({
          error: 'Query is required'
        });
      }

      const result = await this.conversationalService.processQuery(query, context || {});

      if (!result.success) {
        return res.status(400).json(result);
      }

      res.json(result);

    } catch (error) {
      this.handleError(res, error, 'Chat query processing failed');
    }
  }

  /**
   * Get ARGO floats
   */
  async getArgoFloats(req, res) {
    try {
      const { bbox, limit = 100, status = 'active' } = req.query;

      const filters = { status };
      if (bbox) {
        filters.bounds = bbox.split(',').map(Number);
      }
      if (limit) {
        filters.limit = parseInt(limit);
      }

      const floats = await this.unifiedService.liveArgoService.getAllFloats(filters);
      res.json(floats);

    } catch (error) {
      this.handleError(res, error, 'Failed to get ARGO floats');
    }
  }

  /**
   * Get specific ARGO float
   */
  async getArgoFloat(req, res) {
    try {
      const { wmo } = req.params;
      const floats = await this.unifiedService.liveArgoService.getAllFloats();

      const float = floats.find(f => f.wmo_number === wmo || f.wmo === wmo);

      if (!float) {
        return res.status(404).json({ error: 'Float not found' });
      }

      res.json(float);

    } catch (error) {
      this.handleError(res, error, 'Failed to get ARGO float');
    }
  }

  /**
   * Get ARGO float measurements
   */
  async getArgoMeasurements(req, res) {
    try {
      const { wmo } = req.params;
      const measurements = await this.unifiedService.liveArgoService.getFloatMeasurements(wmo);

      res.json(measurements);

    } catch (error) {
      this.handleError(res, error, 'Failed to get ARGO measurements');
    }
  }

  /**
   * Get ERDDAP datasets
   */
  async getErddapDatasets(req, res) {
    try {
      const datasets = await this.unifiedService.erddapService.discoverDatasets(
        this.unifiedService.erddapService.erddapServers[0] // IFREMER
      );

      res.json(datasets);

    } catch (error) {
      this.handleError(res, error, 'Failed to get ERDDAP datasets');
    }
  }

  /**
   * Search ERDDAP data
   */
  async searchErddap(req, res) {
    try {
      const { server, datasetId, constraints } = req.body;

      const serverConfig = this.unifiedService.erddapService.erddapServers.find(s => s.name === server);
      if (!serverConfig) {
        return res.status(400).json({ error: 'Invalid server' });
      }

      const data = await this.unifiedService.erddapService.fetchFromErddapServer(serverConfig, constraints);
      res.json(data);

    } catch (error) {
      this.handleError(res, error, 'ERDDAP search failed');
    }
  }

  /**
   * Get Argovis profiles
   */
  async getArgovisProfiles(req, res) {
    try {
      const { bbox, limit = 100 } = req.query;

      const constraints = {
        limit: parseInt(limit)
      };

      if (bbox) {
        constraints.bbox = bbox.split(',').map(Number);
      }

      const profiles = await this.unifiedService.argovisService.fetchArgoProfiles(constraints);
      res.json(profiles);

    } catch (error) {
      this.handleError(res, error, 'Failed to get Argovis profiles');
    }
  }

  /**
   * Get Argovis platforms
   */
  async getArgovisPlatforms(req, res) {
    try {
      const { bbox, limit = 100 } = req.query;

      const constraints = {
        limit: parseInt(limit)
      };

      if (bbox) {
        constraints.bbox = bbox.split(',').map(Number);
      }

      const platforms = await this.unifiedService.argovisService.getPlatformsByRegion(bbox, constraints);
      res.json(platforms);

    } catch (error) {
      this.handleError(res, error, 'Failed to get Argovis platforms');
    }
  }

  /**
   * Get NCEI ARGO floats
   */
  async getNceiFloats(req, res) {
    try {
      const { bbox, timeStart, timeEnd, limit = 100 } = req.query;

      const constraints = {
        bbox: bbox ? bbox.split(',').map(Number) : undefined,
        timeStart,
        timeEnd,
        limit: parseInt(limit)
      };

      const floats = await this.unifiedService.nceiService.fetchArgoFloats(constraints);
      res.json(floats);

    } catch (error) {
      this.handleError(res, error, 'Failed to get NCEI floats');
    }
  }

  /**
   * Download NCEI data
   */
  async downloadNceiData(req, res) {
    try {
      const { wmoNumbers, dataType } = req.body;

      if (!wmoNumbers || !Array.isArray(wmoNumbers)) {
        return res.status(400).json({ error: 'wmoNumbers array is required' });
      }

      const files = await this.unifiedService.nceiService.downloadFloatData(wmoNumbers, { dataType });
      res.json({ downloaded: files });

    } catch (error) {
      this.handleError(res, error, 'NCEI download failed');
    }
  }

  /**
   * Get satellite datasets
   */
  async getSatelliteDatasets(req, res) {
    try {
      const datasets = await this.db.query(`
        SELECT * FROM satellite_data
        WHERE time_start > NOW() - INTERVAL '30 days'
        ORDER BY time_start DESC
        LIMIT 100
      `);

      res.json(datasets.rows);

    } catch (error) {
      this.handleError(res, error, 'Failed to get satellite datasets');
    }
  }

  /**
   * Get marine weather data
   */
  async getMarineWeather(req, res) {
    try {
      const { latitude, longitude } = req.query;

      if (!latitude || !longitude) {
        return res.status(400).json({ error: 'Latitude and longitude are required' });
      }

      // Get weather data for the specified location
      const weatherData = await this.db.query(`
        SELECT * FROM marine_weather
        WHERE latitude BETWEEN $1 - 1 AND $1 + 1
          AND longitude BETWEEN $2 - 1 AND $2 + 1
        ORDER BY timestamp DESC
        LIMIT 10
      `, [parseFloat(latitude), parseFloat(longitude)]);

      res.json(weatherData.rows);

    } catch (error) {
      this.handleError(res, error, 'Failed to get marine weather');
    }
  }

  /**
   * Get fishing activity data
   */
  async getFishingActivity(req, res) {
    try {
      const { bbox, limit = 100 } = req.query;

      let query = 'SELECT * FROM fishing_activity WHERE 1=1';
      const params = [];
      let paramCount = 0;

      if (bbox) {
        const [minLng, minLat, maxLng, maxLat] = bbox.split(',').map(Number);
        paramCount++;
        query += ` AND longitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
        params.push(minLng, maxLng);
        paramCount++;
        query += ` AND latitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
        params.push(minLat, maxLat);
      }

      query += ` ORDER BY timestamp DESC LIMIT $${paramCount + 1}`;
      params.push(parseInt(limit));

      const result = await this.db.query(query, params);
      res.json(result.rows);

    } catch (error) {
      this.handleError(res, error, 'Failed to get fishing activity');
    }
  }

  /**
   * Export data
   */
  async exportData(req, res) {
    try {
      const { data, format = 'json', options = {} } = req.body;

      if (!data) {
        return res.status(400).json({ error: 'Data is required for export' });
      }

      const exported = await this.unifiedService.exportData(data, format, options);

      res.setHeader('Content-Type', exported.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.setHeader('Content-Length', exported.size);

      res.send(exported.data);

    } catch (error) {
      this.handleError(res, error, 'Data export failed');
    }
  }

  /**
   * Get floats by region
   */
  async getFloatsByRegion(req, res) {
    try {
      const { region } = req.params;
      const { limit = 100 } = req.query;

      const floats = await this.unifiedService.liveArgoService.getFloatsByRegionRealtime(null, {
        region,
        limit: parseInt(limit)
      });

      res.json(floats);

    } catch (error) {
      this.handleError(res, error, 'Failed to get floats by region');
    }
  }

  /**
   * Get parameter-specific data
   */
  async getParameterData(req, res) {
    try {
      const { parameter } = req.params;
      const { bbox, timeStart, timeEnd, limit = 100 } = req.query;

      let query = `SELECT * FROM live_measurements WHERE ${parameter} IS NOT NULL`;
      const params = [];
      let paramCount = 0;

      if (bbox) {
        const [minLng, minLat, maxLng, maxLat] = bbox.split(',').map(Number);
        paramCount++;
        query += ` AND longitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
        params.push(minLng, maxLng);
        paramCount++;
        query += ` AND latitude BETWEEN $${paramCount} AND $${paramCount + 1}`;
        params.push(minLat, maxLat);
      }

      if (timeStart) {
        paramCount++;
        query += ` AND measurement_date >= $${paramCount}`;
        params.push(timeStart);
      }

      if (timeEnd) {
        paramCount++;
        query += ` AND measurement_date <= $${paramCount}`;
        params.push(timeEnd);
      }

      query += ` ORDER BY measurement_date DESC LIMIT $${paramCount + 1}`;
      params.push(parseInt(limit));

      const result = await this.db.query(query, params);
      res.json(result.rows);

    } catch (error) {
      this.handleError(res, error, `Failed to get ${parameter} data`);
    }
  }

  /**
   * Setup error handling
   */
  setupErrorHandling() {
    // 404 handler
    this.app.use('/api/*', (req, res) => {
      res.status(404).json({
        error: 'Endpoint not found',
        path: req.path,
        method: req.method
      });
    });

    // Global error handler
    this.app.use((error, req, res, next) => {
      logger.error('Unhandled error:', error);

      res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
      });
    });
  }

  /**
   * Handle API errors consistently
   */
  handleError(res, error, message = 'An error occurred') {
    logger.error(`${message}:`, error);

    const statusCode = error.statusCode || error.status || 500;
    const errorMessage = error.message || message;

    res.status(statusCode).json({
      error: message,
      message: errorMessage,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Get the Express app instance
   */
  getApp() {
    return this.app;
  }
}

module.exports = OceanApiService;
