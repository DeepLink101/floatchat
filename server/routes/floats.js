const express = require('express');
const { logger } = require('../utils/logger');
const { Pool } = require('pg');

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
});

const router = express.Router();

// Get all Argo floats with pagination and filtering
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      status,
      wmo,
      minLat,
      maxLat,
      minLng,
      maxLng,
      startDate,
      endDate
    } = req.query;

    // Build filters object
    const filters = {};
    
    if (status) {
      filters.status = status;
    }

    if (wmo) {
      filters.wmo = { like: `%${wmo}%` };
    }

    // Build query options
    const queryOptions = {
      select: '*',
      filters,
      order: 'last_update desc',
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    };

    // Add spatial filtering if coordinates provided
    if (minLat && maxLat && minLng && maxLng) {
      queryOptions.filters.latitude = { gte: parseFloat(minLat), lte: parseFloat(maxLat) };
      queryOptions.filters.longitude = { gte: parseFloat(minLng), lte: parseFloat(maxLng) };
    }

    // Add date filtering if provided
    if (startDate) {
      queryOptions.filters.last_update = { gte: startDate };
    }

    const { data: floats, count } = await query('argo_floats', queryOptions);

    // Get total count for pagination
    const totalQuery = await query('argo_floats', {
      select: 'id',
      filters: queryOptions.filters
    });

    res.json({
      success: true,
      data: floats || [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalQuery.data?.length || 0,
        totalPages: Math.ceil((totalQuery.data?.length || 0) / parseInt(limit))
      }
    });

  } catch (error) {
    logger.error('Error fetching floats:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Get a specific float by ID or WMO
router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;

    // Try to find by WMO first, then by ID
    let floatData;
    
    try {
      const { data } = await query('argo_floats', {
        select: '*',
        filters: { wmo: identifier },
        limit: 1
      });
      floatData = data?.[0];
    } catch (error) {
      // If WMO search fails, try ID search
      const { data } = await query('argo_floats', {
        select: '*',
        filters: { id: identifier },
        limit: 1
      });
      floatData = data?.[0];
    }

    if (!floatData) {
      return res.status(404).json({
        success: false,
        message: 'Float not found'
      });
    }

    // Get recent measurements for this float
    const { data: measurements } = await query('ocean_measurements', {
      select: '*',
      filters: { wmo: floatData.wmo },
      order: 'measurement_date desc',
      limit: 10
    });

    res.json({
      success: true,
      data: {
        ...floatData,
        measurements: measurements || []
      }
    });

  } catch (error) {
    logger.error('Error fetching float:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Get measurements for a specific float
router.get('/:wmo/measurements', async (req, res) => {
  try {
    const { wmo } = req.params;
    const { limit = 100, parameter, startDate, endDate } = req.query;

    const filters = { wmo };
    
    if (startDate && endDate) {
      filters.measurement_date = { gte: startDate, lte: endDate };
    }

    const queryOptions = {
      select: '*',
      filters,
      order: 'measurement_date desc',
      limit: parseInt(limit)
    };

    const { data: measurements } = await query('ocean_measurements', queryOptions);

    // Filter by parameter if specified
    let filteredMeasurements = measurements || [];
    if (parameter && parameter !== 'all') {
      filteredMeasurements = filteredMeasurements.filter(m => 
        m[parameter] !== null && m[parameter] !== undefined
      );
    }

    res.json({
      success: true,
      data: filteredMeasurements,
      metadata: {
        wmo,
        parameter: parameter || 'all',
        count: filteredMeasurements.length
      }
    });

  } catch (error) {
    logger.error('Error fetching measurements:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Create a new float record
router.post('/', async (req, res) => {
  try {
    const {
      wmo,
      platform_type,
      latitude,
      longitude,
      deployment_date,
      status = 'active',
      project_name,
      data_center
    } = req.body;

    // Validate required fields
    if (!wmo || !latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'WMO, latitude, and longitude are required'
      });
    }

    const floatData = {
      wmo,
      platform_type,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      deployment_date: deployment_date || new Date().toISOString(),
      status,
      project_name,
      data_center
    };

    const result = await insert('argo_floats', floatData);

    logger.info(`New float created: ${wmo}`);

    res.status(201).json({
      success: true,
      data: result[0]
    });

  } catch (error) {
    logger.error('Error creating float:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Update float information
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Remove fields that shouldn't be updated
    const allowedFields = ['platform_type', 'latitude', 'longitude', 'status', 'cycle_number', 'project_name', 'data_center'];
    const filteredUpdates = {};

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        filteredUpdates[key] = updates[key];
      }
    });

    if (Object.keys(filteredUpdates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    // Add updated timestamp
    filteredUpdates.updated_at = new Date().toISOString();

    const result = await update('argo_floats', filteredUpdates, { id });

    if (!result || result.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Float not found'
      });
    }

    logger.info(`Float updated: ${id}`);

    res.json({
      success: true,
      data: result[0]
    });

  } catch (error) {
    logger.error('Error updating float:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Get float statistics
router.get('/:id/stats', async (req, res) => {
  try {
    const { id } = req.params;
    const cacheKey = `float:${id}:stats`;

    // Try cache first
    const cachedStats = await cache.get(cacheKey);
    if (cachedStats) {
      return res.json(cachedStats);
    }

    // Get comprehensive statistics
    const statsQuery = `
      SELECT 
        COUNT(op.id) as total_profiles,
        MIN(op.profile_date) as first_profile,
        MAX(op.profile_date) as last_profile,
        AVG(m.temperature) as avg_temperature,
        AVG(m.salinity) as avg_salinity,
        AVG(m.depth) as avg_depth,
        MIN(m.depth) as min_depth,
        MAX(m.depth) as max_depth,
        COUNT(m.id) as total_measurements
      FROM argo_floats af
      LEFT JOIN ocean_profiles op ON af.id = op.float_id
      LEFT JOIN measurements m ON op.id = m.profile_id
      WHERE af.id = $1
      GROUP BY af.id
    `;

    const result = await query(statsQuery, [id]);

    if (result.rows.length === 0) {
      throw new AppError('Float not found', 404);
    }

    const stats = result.rows[0];

    // Get monthly profile counts for the last year
    const monthlyQuery = `
      SELECT 
        DATE_TRUNC('month', profile_date) as month,
        COUNT(*) as profile_count
      FROM ocean_profiles 
      WHERE float_id = $1 
        AND profile_date >= NOW() - INTERVAL '1 year'
      GROUP BY DATE_TRUNC('month', profile_date)
      ORDER BY month
    `;

    const monthlyResult = await query(monthlyQuery, [id]);

    const response = {
      success: true,
      data: {
        ...stats,
        monthly_profiles: monthlyResult.rows
      }
    };

    // Cache for 1 hour
    await cache.set(cacheKey, response, 3600);

    res.json(response);
  } catch (error) {
    logger.error('Error fetching float statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Create a new float record
router.post('/', async (req, res) => {
  try {
    const {
      wmo,
      platform,
      latitude,
      longitude,
      deployment_date,
      status = 'active'
    } = req.body;

    // Validate required fields
    if (!wmo || !latitude || !longitude) {
      throw new AppError('WMO, latitude, and longitude are required', 400);
    }

    const insertQuery = `
      INSERT INTO argo_floats (wmo, platform, latitude, longitude, deployment_date, status)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const result = await query(insertQuery, [
      wmo,
      platform,
      parseFloat(latitude),
      parseFloat(longitude),
      deployment_date || new Date(),
      status
    ]);

    // Clear related caches
    await cache.del('floats:*');

    logger.info(`New float created: ${wmo}`);

    res.status(201).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error creating float:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Update float information
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Build dynamic update query
    const allowedFields = ['platform', 'latitude', 'longitude', 'status', 'cycle_number'];
    const setClause = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        setClause.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (setClause.length === 0) {
      throw new AppError('No valid fields to update', 400);
    }

    setClause.push(`updated_at = $${paramIndex}`);
    values.push(new Date());
    values.push(id);

    const updateQuery = `
      UPDATE argo_floats 
      SET ${setClause.join(', ')}
      WHERE id = $${paramIndex + 1}
      RETURNING *
    `;

    const result = await query(updateQuery, values);

    if (result.rows.length === 0) {
      throw new AppError('Float not found', 404);
    }

    // Clear related caches
    await cache.del(`float:${id}`);
    await cache.del(`float:${id}:stats`);

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    logger.error('Error updating float:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

module.exports = router;
