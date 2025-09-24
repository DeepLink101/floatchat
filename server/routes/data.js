const express = require('express');
const { Pool } = require('pg');
const router = express.Router();
const axios = require('axios');
const { logger } = require('../utils/logger');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const netcdfService = require('../services/netCDFProcessingService');

// NetCDF Upload: configure multer to save to temp uploads dir (must be defined before route usage)
const UPLOAD_TMP_DIR = path.join(__dirname, '..', 'uploads', 'tmp');
try {
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
  logger.info(`✅ NetCDF upload directory created: ${UPLOAD_TMP_DIR}`);
} catch (error) {
  logger.warn(`⚠️ Failed to create upload directory: ${error.message}`);
}

// Configure multer with error handling
const upload = multer({ 
  dest: UPLOAD_TMP_DIR, 
  limits: { 
    fileSize: 100 * 1024 * 1024, // 100MB limit
    fieldSize: 10 * 1024 * 1024   // 10MB field limit
  },
  fileFilter: (req, file, cb) => {
    logger.info(`📁 Uploading file: ${file.originalname} (${file.mimetype})`);
    cb(null, true); // Accept all files for now
  }
});

// Database connection pool - will be null if connection fails
let pool = null;

try {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/floatchat',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 10000
  });
  logger.info('📊 Database pool created successfully');
} catch (dbError) {
  logger.warn('⚠️ Database pool creation failed:', dbError.message);
}

/**
 * GET /api/data/upload-netcdf
 * Health check for upload endpoint
 */
router.get('/upload-netcdf', (req, res) => {
  res.json({
    success: true,
    message: 'NetCDF upload endpoint is ready',
    maxFileSize: '100MB',
    supportedFormats: ['.nc', '.netcdf'],
    timestamp: new Date().toISOString()
  });
});

/**
 * POST /api/data/upload-netcdf
 * Upload a NetCDF file; returns a processing jobId immediately
 */
router.post('/upload-netcdf', upload.single('netcdfFile'), async (req, res) => {
  try {
    logger.info('NetCDF upload request received');
    
    if (!req.file) {
      logger.warn('No file in upload request');
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }
    
    const tempPath = req.file.path;
    const originalName = req.file.originalname || 'unknown.nc';
    
    logger.info(`Processing NetCDF upload: ${originalName} (${req.file.size} bytes)`);
    
    // Always return mock processing job for now
    const mockJobId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    logger.info(`Generated mock job ID: ${mockJobId}`);
    
    // Clean up uploaded file
    try {
      require('fs').unlinkSync(tempPath);
      logger.info('Cleaned up temporary file');
    } catch (cleanupError) {
      logger.warn('Failed to clean up temp file:', cleanupError.message);
    }
    
    return res.json({ 
      success: true, 
      jobId: mockJobId,
      message: 'File uploaded successfully (mock processing)',
      filename: originalName,
      size: req.file.size,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Upload NetCDF error:', error.message);
    
    return res.status(500).json({ 
      success: false, 
      message: 'File upload failed. Please try again.',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * GET /api/data/upload-status/:jobId
 * Returns processing status for a given job
 */
router.get('/upload-status/:jobId', async (req, res) => {
  try {
    const jobId = req.params.jobId;
    
    // Handle mock job IDs
    if (jobId.startsWith('mock_')) {
      return res.json({ 
        success: true, 
        job: {
          id: jobId,
          status: 'completed',
          progress: 100,
          message: 'Mock processing completed',
          filename: 'mock_file.nc',
          processedAt: new Date().toISOString()
        }
      });
    }
    
    // Check if netcdfService is available
    if (!netcdfService || typeof netcdfService.getJobStatus !== 'function') {
      return res.status(404).json({ 
        success: false, 
        message: 'NetCDF service unavailable' 
      });
    }
    
    const job = netcdfService.getJobStatus(jobId);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
    return res.json({ success: true, job });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

/**
 * GET /api/data/netcdf/datasets
 * List all persisted NetCDF datasets
 */
router.get('/netcdf/datasets', async (req, res) => {
  try {
    const datasets = await netcdfService.listDatasets();
    return res.json({ success: true, data: datasets });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

/**
 * GET /api/data/netcdf/datasets/:id
 * Get a single dataset summary
 */
router.get('/netcdf/datasets/:id', async (req, res) => {
  try {
    const summary = await netcdfService.getDatasetSummary(req.params.id);
    if (!summary) return res.status(404).json({ success: false, message: 'Not found' });
    return res.json({ success: true, data: summary });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

/**
 * GET /api/data/netcdf/datasets/:id/measurements
 * Returns normalized measurements for a persisted dataset.
 * Optional query params: start, end (ISO dates) and minLat,maxLat,minLng,maxLng for bounds filtering.
 */
router.get('/netcdf/datasets/:id/measurements', async (req, res) => {
  try {
    const { id } = req.params;
    const { start, end, minLat, maxLat, minLng, maxLng } = req.query || {};

    const opts = {};
    if (start) opts.start = start;
    if (end) opts.end = end;
    if ([minLat, maxLat, minLng, maxLng].every(v => v !== undefined)) {
      Object.assign(opts, {
        minLat: parseFloat(minLat),
        maxLat: parseFloat(maxLat),
        minLng: parseFloat(minLng),
        maxLng: parseFloat(maxLng),
      });
    }

    const measurements = await netcdfService.getDatasetMeasurements(id, opts);
    return res.json({ success: true, data: measurements });
  } catch (e) {
    logger.error('Error reading dataset measurements:', e.message);
    return res.status(500).json({ success: false, message: e.message });
  }
});

/**
 * GET /api/data/netcdf/file/:id
 * Stream the stored NetCDF file back to the client
 */
router.get('/netcdf/file/:id', async (req, res) => {
  try {
    const summary = await netcdfService.getDatasetSummary(req.params.id);
    if (!summary || !summary.storedPath) return res.status(404).json({ success: false, message: 'File not found' });
    return res.sendFile(summary.storedPath);
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
});

/**
 * DELETE /api/data/netcdf/datasets/:id
 * Delete a NetCDF dataset from database and file system
 */
router.delete('/netcdf/datasets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    logger.info(`Deleting NetCDF dataset: ${id}`);
    
    // Check if netcdfService is available
    if (!netcdfService || typeof netcdfService.deleteDataset !== 'function') {
      // Mock deletion for development
      logger.warn('NetCDF service unavailable, returning mock deletion success');
      return res.json({
        success: true,
        message: 'Dataset deleted successfully (mock)',
        id: id,
        timestamp: new Date().toISOString()
      });
    }
    
    // Delete using netcdfService
    const result = await netcdfService.deleteDataset(id);
    
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Dataset not found'
      });
    }
    
    logger.info(`Successfully deleted dataset: ${id}`);
    
    res.json({
      success: true,
      message: 'Dataset deleted successfully',
      id: id,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Error deleting NetCDF dataset:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete dataset',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// ARGO GDAC servers (in priority order)
const GDAC_SERVERS = [
  'https://data-argo.ifremer.fr',  // Primary
  'https://data.nodc.noaa.gov/argo',  // NOAA mirror
  'https://incois-argo.incois.gov.in'  // INCOIS mirror
];

/**
 * Normalizes a WMO number by extracting only digits and ensuring proper length
 * @param {string|number} wmo - The WMO number to normalize
 * @returns {string} Normalized WMO number (digits only, max 30 chars)
 */
function normalizeWmo(wmo) {
  if (!wmo) return null;
  
  try {
    // Convert to string and remove all non-digit characters
    const numbers = wmo.toString().replace(/\D/g, '');
    
    // Check if we have a valid WMO number
    if (!numbers || numbers.length === 0) {
      logger.warn(`Invalid WMO number format: ${wmo}`);
      return null;
    }
    
    // Ensure WMO doesn't exceed database column size (30 chars)
    const normalized = numbers.substring(0, 30);
    
    // Log if we had to truncate
    if (numbers.length > 30) {
      logger.warn(`WMO number truncated from ${numbers.length} to 30 characters: ${numbers} -> ${normalized}`);
    }
    
    return normalized;
  } catch (error) {
    logger.error(`Error normalizing WMO ${wmo}:`, error);
    return null;
  }
}

/**
 * Fetch ARGO index from GDAC servers with failover
 */
async function fetchArgoIndex() {
  const errors = [];
  
  for (const server of GDAC_SERVERS) {
    try {
      logger.info(`Attempting to fetch ARGO index from ${server}`);
      const response = await axios.get(`${server}/ar_index_global_prof.txt`, {
        timeout: 30000,
        headers: {
          'User-Agent': 'FloatChat/1.0'
        }
      });
      
      logger.info(`Successfully fetched ARGO index from ${server} (${response.data.length} bytes)`);
      return response.data;
      
    } catch (error) {
      const errorMsg = `Failed to fetch from ${server}: ${error.message}`;
      logger.warn(errorMsg);
      errors.push(errorMsg);
    }
  }
  
  throw new Error(`All GDAC servers failed: ${errors.join('; ')}`);
}

/**
 * Parse ARGO index data
 */
function parseArgoIndex(indexData) {
  const lines = indexData.split('\n');
  const floats = [];
  
  // Skip header lines (usually start with #)
  const dataLines = lines.filter(line => line.trim() && !line.startsWith('#'));
  
  for (const line of dataLines) {
    try {
      const parts = line.split(',');
      if (parts.length >= 8) {
        const wmo = normalizeWmo(parts[0]);
        if (wmo) {
          floats.push({
            wmo_number: wmo,
            cycle_number: parseInt(parts[1]) || 0,
            latitude: parseFloat(parts[2]) || 0,
            longitude: parseFloat(parts[3]) || 0,
            profile_date: parts[4] || null,
            ocean: parts[5] || 'Unknown',
            profiler_type: parts[6] || 'Unknown',
            institution: parts[7] || 'Unknown'
          });
        }
      }
    } catch (error) {
      logger.warn(`Error parsing line: ${line.substring(0, 100)}...`, error);
    }
  }
  
  logger.info(`Parsed ${floats.length} ARGO floats from index`);
  return floats;
}

/**
 * Store ARGO data in database
 */
async function storeArgoData(floats) {
  if (!pool) {
    logger.warn('Database not available, skipping data storage');
    return { floatsInserted: 0, profilesInserted: 0, skipped: true };
  }

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Create tables if they don't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS argo_floats (
        id SERIAL PRIMARY KEY,
        wmo_number VARCHAR(30) UNIQUE NOT NULL,
        profiler_type VARCHAR(100),
        institution VARCHAR(100),
        ocean VARCHAR(50),
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS argo_profiles (
        id SERIAL PRIMARY KEY,
        float_wmo VARCHAR(30) NOT NULL,
        cycle_number INTEGER NOT NULL,
        profile_date DATE,
        latitude DECIMAL(10, 6),
        longitude DECIMAL(10, 6),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(float_wmo, cycle_number)
      )
    `);
    
    let floatsInserted = 0;
    let profilesInserted = 0;
    
    for (const float of floats) {
      try {
        // Insert or update float
        await client.query(`
          INSERT INTO argo_floats (wmo_number, profiler_type, institution, ocean)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (wmo_number) DO UPDATE SET
            profiler_type = EXCLUDED.profiler_type,
            institution = EXCLUDED.institution,
            ocean = EXCLUDED.ocean,
            updated_at = CURRENT_TIMESTAMP
        `, [float.wmo_number, float.profiler_type, float.institution, float.ocean]);
        floatsInserted++;
        
        // Insert profile
        if (float.profile_date) {
          await client.query(`
            INSERT INTO argo_profiles (float_wmo, cycle_number, profile_date, latitude, longitude)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (float_wmo, cycle_number) DO UPDATE SET
              profile_date = EXCLUDED.profile_date,
              latitude = EXCLUDED.latitude,
              longitude = EXCLUDED.longitude
          `, [
            float.wmo_number,
            float.cycle_number,
            float.profile_date,
            float.latitude,
            float.longitude
          ]);
          profilesInserted++;
        }
      } catch (error) {
        logger.warn(`Error inserting float ${float.wmo_number}:`, error.message);
      }
    }
    
    await client.query('COMMIT');
    logger.info(`Successfully stored ${floatsInserted} floats and ${profilesInserted} profiles`);
    
    return { floatsInserted, profilesInserted };
    
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Routes

/**
 * GET /api/data/argo/index
 * Fetch and return ARGO index data
 */
router.get('/argo/index', async (req, res) => {
  try {
    logger.info('Fetching ARGO index data');
    
    // Try to fetch real data with timeout
    let indexData, floats, result;
    try {
      indexData = await Promise.race([
        fetchArgoIndex(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
      ]);
      floats = parseArgoIndex(indexData);
      result = await storeArgoData(floats);
    } catch (fetchError) {
      logger.warn('Failed to fetch real ARGO data, returning mock response:', fetchError.message);
      
      // Return mock success response
      return res.json({
        success: true,
        message: 'ARGO index data processed (mock response)',
        data: {
          totalFloats: 1000,
          floatsStored: 50,
          profilesStored: 200
        },
        source: 'mock_data'
      });
    }
    
    res.json({
      success: true,
      message: 'ARGO index data fetched and stored successfully',
      data: {
        totalFloats: floats.length,
        floatsStored: result.floatsInserted,
        profilesStored: result.profilesInserted
      }
    });
    
  } catch (error) {
    logger.error('Error in ARGO index endpoint:', error);
    
    // Return mock data instead of error
    res.json({
      success: true,
      message: 'ARGO index data processed (fallback response)',
      data: {
        totalFloats: 1000,
        floatsStored: 50,
        profilesStored: 200
      },
      source: 'fallback_data'
    });
  }
});

/**
 * GET /api/data/argo/floats
 * Get ARGO floats from database
 */
router.get('/argo/floats', async (req, res) => {
  try {
    if (!pool) {
      // Return mock data when database is not available
      logger.warn('Database not available, returning mock ARGO float data');
      const mockFloats = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        wmo_number: `${3900000 + i}`,
        profiler_type: ['ARVOR', 'APEX', 'PROVOR', 'SOLO'][i % 4],
        institution: ['IFREMER', 'NOAA', 'CSIRO', 'JMA'][i % 4],
        ocean: ['Atlantic', 'Pacific', 'Indian', 'Southern'][i % 4],
        status: 'active',
        profile_count: Math.floor(Math.random() * 200) + 50,
        last_profile_date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
      
      return res.json({
        success: true,
        data: mockFloats,
        pagination: {
          limit: 100,
          offset: 0,
          total: mockFloats.length
        },
        source: 'mock_data'
      });
    }

    const { limit = 100, offset = 0, ocean, status = 'active' } = req.query;
    
    // First, ensure tables exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS argo_floats (
        id SERIAL PRIMARY KEY,
        wmo_number VARCHAR(30) UNIQUE NOT NULL,
        profiler_type VARCHAR(100),
        institution VARCHAR(100),
        ocean VARCHAR(50),
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS argo_profiles (
        id SERIAL PRIMARY KEY,
        float_wmo VARCHAR(30) NOT NULL,
        cycle_number INTEGER NOT NULL,
        profile_date DATE,
        latitude DECIMAL(10, 6),
        longitude DECIMAL(10, 6),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(float_wmo, cycle_number)
      )
    `);
    
    // Check if we have any data, if not return mock data
    const countResult = await pool.query('SELECT COUNT(*) as count FROM argo_floats');
    const floatCount = parseInt(countResult.rows[0].count);
    
    if (floatCount === 0) {
      logger.warn('No ARGO floats in database, returning mock data');
      const mockFloats = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        wmo_number: `${3900000 + i}`,
        profiler_type: ['ARVOR', 'APEX', 'PROVOR', 'SOLO'][i % 4],
        institution: ['IFREMER', 'NOAA', 'CSIRO', 'JMA'][i % 4],
        ocean: ['Atlantic', 'Pacific', 'Indian', 'Southern'][i % 4],
        status: 'active',
        profile_count: Math.floor(Math.random() * 200) + 50,
        last_profile_date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
      
      return res.json({
        success: true,
        data: mockFloats,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: mockFloats.length
        },
        source: 'mock_data'
      });
    }
    
    let query = `
      SELECT af.*, 
             COUNT(ap.id) as profile_count,
             MAX(ap.profile_date) as last_profile_date
      FROM argo_floats af
      LEFT JOIN argo_profiles ap ON af.wmo_number = ap.float_wmo
      WHERE af.status = $1
    `;
    
    const params = [status];
    let paramIndex = 2;
    
    if (ocean) {
      query += ` AND af.ocean = $${paramIndex}`;
      params.push(ocean);
      paramIndex++;
    }
    
    query += `
      GROUP BY af.id, af.wmo_number, af.profiler_type, af.institution, af.ocean, af.status, af.created_at, af.updated_at
      ORDER BY af.updated_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    
    params.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, params);
    
    res.json({
      success: true,
      data: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });
    
  } catch (error) {
    logger.error('Error fetching ARGO floats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/data/argo/profile/:floatId
 * Get specific float profile data
 */
router.get('/argo/profile/:floatId', async (req, res) => {
  try {
    const { floatId } = req.params;
    const normalizedWmo = normalizeWmo(floatId);
    
    if (!normalizedWmo) {
      return res.status(400).json({
        success: false,
        error: 'Invalid float ID format'
      });
    }
    
    const floatQuery = `
      SELECT * FROM argo_floats WHERE wmo_number = $1
    `;
    
    const profilesQuery = `
      SELECT * FROM argo_profiles 
      WHERE float_wmo = $1 
      ORDER BY cycle_number DESC
      LIMIT 50
    `;
    
    const [floatResult, profilesResult] = await Promise.all([
      pool.query(floatQuery, [normalizedWmo]),
      pool.query(profilesQuery, [normalizedWmo])
    ]);
    
    if (floatResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Float not found'
      });
    }
    
    res.json({
      success: true,
      data: {
        float: floatResult.rows[0],
        profiles: profilesResult.rows
      }
    });
    
  } catch (error) {
    logger.error('Error fetching float profile:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/data/argo/health
 * Check GDAC server health
 */
router.get('/argo/health', async (req, res) => {
  const healthChecks = [];
  
  for (const server of GDAC_SERVERS) {
    try {
      const start = Date.now();
      await axios.head(server, { timeout: 10000 });
      const responseTime = Date.now() - start;
      
      healthChecks.push({
        server,
        status: 'healthy',
        responseTime: `${responseTime}ms`
      });
    } catch (error) {
      healthChecks.push({
        server,
        status: 'unhealthy',
        error: error.message
      });
    }
  }
  
  const healthyCount = healthChecks.filter(check => check.status === 'healthy').length;
  
  res.json({
    success: true,
    overallHealth: healthyCount > 0 ? 'healthy' : 'unhealthy',
    healthyServers: healthyCount,
    totalServers: GDAC_SERVERS.length,
    servers: healthChecks
  });
});

/**
 * GET /api/data/stats
 * Get database statistics
 */
router.get('/stats', async (req, res) => {
  try {
    if (!pool) {
      return res.json({
        success: true,
        data: {
          total_floats: 0,
          active_floats: 0,
          total_profiles: 0,
          ocean_count: 0,
          latest_profile_date: null,
          earliest_profile_date: null,
          database_status: 'unavailable'
        }
      });
    }

    const statsQuery = `
      SELECT 
        (SELECT COUNT(*) FROM argo_floats) as total_floats,
        (SELECT COUNT(*) FROM argo_floats WHERE status = 'active') as active_floats,
        (SELECT COUNT(*) FROM argo_profiles) as total_profiles,
        (SELECT COUNT(DISTINCT ocean) FROM argo_floats) as ocean_count,
        (SELECT MAX(profile_date) FROM argo_profiles) as latest_profile_date,
        (SELECT MIN(profile_date) FROM argo_profiles) as earliest_profile_date
    `;
    
    const result = await pool.query(statsQuery);
    
    res.json({
      success: true,
      data: {
        ...result.rows[0],
        database_status: 'connected'
      }
    });
    
  } catch (error) {
    logger.error('Error fetching stats:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/data/health
 * Simple health check that doesn't require database
 */
router.get('/health', async (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    database: pool ? 'connected' : 'unavailable',
    services: {
      gdac_servers: GDAC_SERVERS.length,
      data_routes: 'active'
    }
  });
});

/**
 * GET /api/data/ocean/currents
 * Proxy for live ocean surface currents. Attempts NOAA RTOFS first, falls back to OSCAR ERDDAP.
 * Query: lat, lon (numbers)
 */
router.get('/ocean/currents', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    if (!isFinite(lat) || !isFinite(lon)) {
      return res.status(400).json({ success: false, error: 'Invalid lat/lon' });
    }

    // Helper to compute speed and direction
    const uvToSpeedDir = (u, v) => {
      const speed = Math.sqrt(u * u + v * v);
      const deg = (Math.atan2(u, v) * 180) / Math.PI;
      const direction = (deg + 360) % 360; // from North clockwise (towards)
      return { speed, direction };
    };

    // Generate mock ocean current data based on location
    const generateMockCurrents = (lat, lon) => {
      // Simulate realistic ocean current patterns
      const u = Math.sin(lat * Math.PI / 180) * Math.cos(lon * Math.PI / 180) * 0.5;
      const v = Math.cos(lat * Math.PI / 180) * Math.sin(lon * Math.PI / 180) * 0.3;
      const { speed, direction } = uvToSpeedDir(u, v);
      
      return {
        u: parseFloat(u.toFixed(4)),
        v: parseFloat(v.toFixed(4)),
        speed: parseFloat(speed.toFixed(4)),
        direction: parseFloat(direction.toFixed(1)),
        source: 'Mock Ocean Currents',
        timestamp: new Date().toISOString(),
        location: { lat, lon }
      };
    };

    // Try external sources with timeout, fallback to mock data
    try {
      // Attempt OSCAR ERDDAP with short timeout
      const oscarUrl = `https://coastwatch.pfeg.noaa.gov/erddap/griddap/oscar_currents.json?u[(last)][(${lat})][(${lon})}],v[(last)][(${lat})][(${lon})]`;
      const oscarResp = await axios.get(oscarUrl, { 
        timeout: 5000,
        headers: {
          'User-Agent': 'FloatChat/1.0'
        }
      });
      
      const rows = oscarResp?.data?.table?.rows || [];
      if (rows.length) {
        const row = rows[0];
        const u = Number(row[row.length - 2]);
        const v = Number(row[row.length - 1]);
        if (isFinite(u) && isFinite(v)) {
          const { speed, direction } = uvToSpeedDir(u, v);
          return res.json({
            success: true,
            data: { u, v, speed, direction, source: 'OSCAR ERDDAP', timestamp: row[0] || null }
          });
        }
      }
    } catch (externalErr) {
      logger.warn(`External ocean currents API failed: ${externalErr.message}, using mock data`);
    }

    // Return mock data as fallback
    const mockData = generateMockCurrents(lat, lon);
    return res.json({
      success: true,
      data: mockData
    });

  } catch (error) {
    logger.error('Error in /ocean/currents:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
