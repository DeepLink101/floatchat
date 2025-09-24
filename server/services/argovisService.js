const axios = require('axios');
const { logger } = require('../utils/logger');

/**
 * Argovis API Integration Service
 * Connects to Argovis for real-time ARGO float data and visualization
 */
class ArgovisService {
  constructor(dbPool) {
    this.db = dbPool;
    this.baseUrl = 'https://argovis.colorado.edu/api';
    this.cache = new Map();
    this.cacheTimeout = 15 * 60 * 1000; // 15 minutes
  }

  /**
   * Fetch ARGO profiles from Argovis
   */
  async fetchArgoProfiles(constraints = {}) {
    try {
      const {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // Last 30 days
        endDate = new Date().toISOString(),
        limit = 100,
        bbox = null,
        platform = null
      } = constraints;

      const params = {
        startDate,
        endDate,
        limit
      };

      // Add spatial constraints if provided
      if (bbox) {
        params.polygon = JSON.stringify(this.bboxToPolygon(bbox));
      }

      // Add platform filter if provided
      if (platform) {
        params.platform = platform;
      }

      const cacheKey = `argovis_profiles_${JSON.stringify(params)}`;
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        logger.info('Using cached Argovis profiles');
        return cached;
      }

      const response = await axios.get(`${this.baseUrl}/argo`, {
        params,
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      const profiles = this.parseProfilesResponse(response.data);
      this.setCache(cacheKey, profiles);

      // Store profiles in database
      await this.storeProfiles(profiles);

      return profiles;

    } catch (error) {
      logger.error('Argovis profiles fetch failed:', error.message);
      throw error;
    }
  }

  /**
   * Fetch specific float trajectory
   */
  async fetchFloatTrajectory(platformId, constraints = {}) {
    try {
      const {
        startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(), // Last year
        endDate = new Date().toISOString()
      } = constraints;

      const params = {
        startDate,
        endDate
      };

      const response = await axios.get(`${this.baseUrl}/argo/${platformId}`, {
        params,
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      return this.parseTrajectoryResponse(response.data, platformId);

    } catch (error) {
      logger.error(`Argovis trajectory fetch failed for ${platformId}:`, error.message);
      throw error;
    }
  }

  /**
   * Fetch recent measurements for a platform
   */
  async fetchPlatformMeasurements(platformId, constraints = {}) {
    try {
      const {
        startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // Last week
        endDate = new Date().toISOString(),
        limit = 50
      } = constraints;

      const params = {
        startDate,
        endDate,
        limit
      };

      const response = await axios.get(`${this.baseUrl}/argo/${platformId}/measurements`, {
        params,
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      const measurements = this.parseMeasurementsResponse(response.data);

      // Store measurements in database
      await this.storeMeasurements(measurements, platformId);

      return measurements;

    } catch (error) {
      logger.error(`Argovis measurements fetch failed for ${platformId}:`, error.message);
      throw error;
    }
  }

  /**
   * Get platforms by region
   */
  async getPlatformsByRegion(bbox, constraints = {}) {
    try {
      const {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        endDate = new Date().toISOString(),
        limit = 100
      } = constraints;

      const params = {
        startDate,
        endDate,
        limit,
        polygon: JSON.stringify(this.bboxToPolygon(bbox))
      };

      const response = await axios.get(`${this.baseUrl}/argo/platforms`, {
        params,
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      return this.parsePlatformsResponse(response.data);

    } catch (error) {
      logger.error('Argovis platforms fetch failed:', error.message);
      throw error;
    }
  }

  /**
   * Get ocean overview statistics
   */
  async getOceanOverview(constraints = {}) {
    try {
      const {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        endDate = new Date().toISOString()
      } = constraints;

      const params = {
        startDate,
        endDate
      };

      const response = await axios.get(`${this.baseUrl}/argo/overview`, {
        params,
        timeout: 30000,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FloatChat-SIH/1.0'
        }
      });

      return response.data;

    } catch (error) {
      logger.error('Argovis overview fetch failed:', error.message);
      throw error;
    }
  }

  /**
   * Parse profiles response
   */
  parseProfilesResponse(data) {
    const profiles = [];

    if (Array.isArray(data)) {
      for (const profile of data) {
        profiles.push({
          id: profile._id,
          platform: profile.platform,
          geolocation: profile.geolocation,
          timestamp: profile.timestamp,
          cycleNumber: profile.cycle_number,
          data_type: profile.data_type,
          data: profile.data,
          measurements: profile.measurements,
          source: 'ARGOVIS'
        });
      }
    }

    return profiles;
  }

  /**
   * Parse trajectory response
   */
  parseTrajectoryResponse(data, platformId) {
    const trajectory = {
      platform: platformId,
      positions: [],
      profiles: []
    };

    if (Array.isArray(data)) {
      for (const point of data) {
        if (point.geolocation) {
          trajectory.positions.push({
            latitude: point.geolocation.coordinates[1],
            longitude: point.geolocation.coordinates[0],
            timestamp: point.timestamp,
            cycleNumber: point.cycle_number
          });
        }

        if (point.data) {
          trajectory.profiles.push(point);
        }
      }
    }

    return trajectory;
  }

  /**
   * Parse measurements response
   */
  parseMeasurementsResponse(data) {
    const measurements = [];

    if (Array.isArray(data)) {
      for (const measurement of data) {
        measurements.push({
          platform: measurement.platform,
          timestamp: measurement.timestamp,
          geolocation: measurement.geolocation,
          pressure: measurement.pres,
          temperature: measurement.temp,
          salinity: measurement.psal,
          dissolvedOxygen: measurement.doxy,
          pH: measurement.ph,
          nitrate: measurement.nitrate,
          chlorophyll: measurement.chla,
          turbidity: measurement.turbidity,
          source: 'ARGOVIS'
        });
      }
    }

    return measurements;
  }

  /**
   * Parse platforms response
   */
  parsePlatformsResponse(data) {
    const platforms = [];

    if (Array.isArray(data)) {
      for (const platform of data) {
        platforms.push({
          id: platform.platform,
          type: platform.platform_type,
          lastLocation: platform.geolocation,
          lastTimestamp: platform.timestamp,
          cycleNumber: platform.cycle_number,
          dataType: platform.data_type,
          source: 'ARGOVIS'
        });
      }
    }

    return platforms;
  }

  /**
   * Convert bbox to GeoJSON polygon
   */
  bboxToPolygon(bbox) {
    const [minLng, minLat, maxLng, maxLat] = bbox;

    return {
      type: 'Polygon',
      coordinates: [[
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat] // Close the polygon
      ]]
    };
  }

  /**
   * Store profiles in database
   */
  async storeProfiles(profiles) {
    try {
      for (const profile of profiles) {
        const latitude = profile.geolocation?.coordinates?.[1];
        const longitude = profile.geolocation?.coordinates?.[0];

        await this.db.query(`
          INSERT INTO argovis_profiles (
            profile_id, float_wmo, latitude, longitude,
            timestamp, data, measurements, source
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (profile_id)
          DO UPDATE SET
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            timestamp = EXCLUDED.timestamp,
            data = EXCLUDED.data,
            measurements = EXCLUDED.measurements
        `, [
          profile.id,
          profile.platform,
          latitude,
          longitude,
          profile.timestamp,
          JSON.stringify(profile.data),
          JSON.stringify(profile.measurements),
          profile.source
        ]);

        // Also update live_argo_floats table
        await this.updateFloatFromArgovis(profile);
      }

    } catch (error) {
      logger.error('Error storing Argovis profiles:', error);
    }
  }

  /**
   * Store measurements in database
   */
  async storeMeasurements(measurements, platformId) {
    try {
      for (const measurement of measurements) {
        const latitude = measurement.geolocation?.coordinates?.[1];
        const longitude = measurement.geolocation?.coordinates?.[0];

        await this.db.query(`
          INSERT INTO live_measurements (
            float_wmo, measurement_date, latitude, longitude,
            pressure, temperature, salinity, dissolved_oxygen,
            ph, nitrate, chlorophyll, turbidity, source
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        `, [
          platformId,
          measurement.timestamp,
          latitude,
          longitude,
          measurement.pressure,
          measurement.temperature,
          measurement.salinity,
          measurement.dissolvedOxygen,
          measurement.pH,
          measurement.nitrate,
          measurement.chlorophyll,
          measurement.turbidity,
          measurement.source
        ]);
      }

    } catch (error) {
      logger.error('Error storing Argovis measurements:', error);
    }
  }

  /**
   * Update float information from Argovis data
   */
  async updateFloatFromArgovis(profile) {
    try {
      const latitude = profile.geolocation?.coordinates?.[1];
      const longitude = profile.geolocation?.coordinates?.[0];

      await this.db.query(`
        INSERT INTO live_argo_floats (
          wmo_number, latitude, longitude, platform_type,
          source_gdac, data_mode, cycle_number, last_position_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (wmo_number)
        DO UPDATE SET
          latitude = EXCLUDED.latitude,
          longitude = EXCLUDED.longitude,
          cycle_number = EXCLUDED.cycle_number,
          last_position_date = EXCLUDED.last_position_date,
          last_update = NOW(),
          updated_at = NOW()
      `, [
        profile.platform,
        latitude,
        longitude,
        profile.platform_type || 'ARGO',
        'ARGOVIS',
        'R',
        profile.cycle_number || 0,
        profile.timestamp
      ]);

    } catch (error) {
      logger.error('Error updating float from Argovis:', error);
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

  /**
   * Get service status
   */
  async getServiceStatus() {
    try {
      const response = await axios.get(`${this.baseUrl}/argo/overview`, {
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
}

module.exports = ArgovisService;
