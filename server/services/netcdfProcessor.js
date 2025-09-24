const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');
const { Pool } = require('pg');
const { logger } = require('../utils/logger');
const { createHash } = require('crypto');

class NetCDFProcessor {
  constructor(dbPool, redisClient) {
    this.db = dbPool;
    this.redis = redisClient;
    this.gdacServers = [
      'https://data-argo.ifremer.fr',
      'https://usgodae.org/pub/outgoing/argo',
      'https://www.nodc.noaa.gov/argo'
    ];
    this.processingQueue = [];
    this.isProcessing = false;
  }

  /**
   * Start automated ARGO data ingestion
   */
  async startIngestion() {
    logger.info('Starting ARGO data ingestion pipeline');
    
    try {
      // Check for new files every hour
      setInterval(async () => {
        await this.checkForNewData();
      }, 60 * 60 * 1000);

      // Process initial batch
      await this.checkForNewData();
      
    } catch (error) {
      logger.error('Failed to start ingestion pipeline:', error);
      throw error;
    }
  }

  /**
   * Check GDAC servers for new ARGO data files
   */
  async checkForNewData() {
    logger.info('Checking GDAC servers for new data');
    
    for (const server of this.gdacServers) {
      try {
        await this.scanGDACServer(server);
      } catch (error) {
        logger.error(`Failed to scan GDAC server ${server}:`, error);
      }
    }
  }

  /**
   * Scan a specific GDAC server for new files
   */
  async scanGDACServer(serverUrl) {
    try {
      // Get list of DACs (Data Assembly Centers)
      const dacsResponse = await axios.get(`${serverUrl}/dac/`, {
        timeout: 30000
      });
      
      const dacList = this.parseDACList(dacsResponse.data);
      
      for (const dac of dacList) {
        await this.scanDAC(serverUrl, dac);
      }
      
    } catch (error) {
      logger.error(`Error scanning GDAC server ${serverUrl}:`, error);
    }
  }

  /**
   * Parse DAC list from HTML response
   */
  parseDACList(html) {
    const dacRegex = /<a href="([^"]+)\/">/g;
    const dacs = [];
    let match;
    
    while ((match = dacRegex.exec(html)) !== null) {
      const dacName = match[1];
      if (dacName && !dacName.startsWith('.') && dacName !== 'Parent Directory') {
        dacs.push(dacName);
      }
    }
    
    return dacs;
  }

  /**
   * Scan a specific DAC for float data
   */
  async scanDAC(serverUrl, dacName) {
    try {
      const dacUrl = `${serverUrl}/dac/${dacName}/`;
      const response = await axios.get(dacUrl, { timeout: 30000 });
      
      const floatList = this.parseFloatList(response.data);
      
      // Limit concurrent processing
      const batchSize = 10;
      for (let i = 0; i < floatList.length; i += batchSize) {
        const batch = floatList.slice(i, i + batchSize);
        await Promise.all(
          batch.map(floatWmo => this.scanFloat(serverUrl, dacName, floatWmo))
        );
      }
      
    } catch (error) {
      logger.error(`Error scanning DAC ${dacName}:`, error);
    }
  }

  /**
   * Parse float list from DAC directory
   */
  parseFloatList(html) {
    const floatRegex = /<a href="(\d{7})\/?">/g;
    const floats = [];
    let match;
    
    while ((match = floatRegex.exec(html)) !== null) {
      floats.push(match[1]);
    }
    
    return floats;
  }

  /**
   * Scan a specific float for new files
   */
  async scanFloat(serverUrl, dacName, floatWmo) {
    try {
      const floatUrl = `${serverUrl}/dac/${dacName}/${floatWmo}/`;
      const response = await axios.get(floatUrl, { timeout: 15000 });
      
      const files = this.parseFileList(response.data);
      
      for (const file of files) {
        if (file.endsWith('.nc')) {
          await this.queueFileForProcessing(serverUrl, dacName, floatWmo, file);
        }
      }
      
    } catch (error) {
      logger.debug(`Error scanning float ${floatWmo}:`, error.message);
    }
  }

  /**
   * Parse file list from float directory
   */
  parseFileList(html) {
    const fileRegex = /<a href="([^"]+\.nc)">/g;
    const files = [];
    let match;
    
    while ((match = fileRegex.exec(html)) !== null) {
      files.push(match[1]);
    }
    
    return files;
  }

  /**
   * Queue a NetCDF file for processing
   */
  async queueFileForProcessing(serverUrl, dacName, floatWmo, filename) {
    const fileUrl = `${serverUrl}/dac/${dacName}/${floatWmo}/${filename}`;
    const fileHash = createHash('md5').update(fileUrl).digest('hex');
    
    try {
      // Check if file already exists in database
      const existingFile = await this.db.query(
        'SELECT id FROM data_sources WHERE file_hash = $1',
        [fileHash]
      );
      
      if (existingFile.rows.length > 0) {
        return; // File already processed
      }
      
      // Insert file record
      const fileRecord = await this.db.query(`
        INSERT INTO data_sources (
          source_type, source_url, filename, file_hash, 
          gdac_server, dac_name, float_wmo, data_type,
          processing_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id
      `, [
        'netcdf', fileUrl, filename, fileHash,
        serverUrl, dacName, floatWmo, this.getDataType(filename),
        'pending'
      ]);
      
      // Create processing job
      await this.createProcessingJob('netcdf_import', {
        dataSourceId: fileRecord.rows[0].id,
        fileUrl,
        filename,
        floatWmo
      });
      
      logger.info(`Queued file for processing: ${filename}`);
      
    } catch (error) {
      logger.error(`Error queueing file ${filename}:`, error);
    }
  }

  /**
   * Determine data type from filename
   */
  getDataType(filename) {
    if (filename.includes('_prof.nc')) return 'profile';
    if (filename.includes('_traj.nc')) return 'trajectory';
    if (filename.includes('_meta.nc')) return 'metadata';
    if (filename.includes('_tech.nc')) return 'technical';
    return 'profile'; // default
  }

  /**
   * Create a processing job
   */
  async createProcessingJob(jobType, inputData, priority = 5) {
    try {
      const job = await this.db.query(`
        INSERT INTO processing_jobs (job_type, input_data, priority, status)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `, [jobType, JSON.stringify(inputData), priority, 'pending']);
      
      // Add to Redis queue for worker processing
      await this.redis.lpush('processing_queue', JSON.stringify({
        jobId: job.rows[0].id,
        jobType,
        inputData,
        priority
      }));
      
      return job.rows[0].id;
      
    } catch (error) {
      logger.error('Error creating processing job:', error);
      throw error;
    }
  }

  /**
   * Process NetCDF file
   */
  async processNetCDFFile(jobData) {
    const { dataSourceId, fileUrl, filename, floatWmo } = jobData;
    
    try {
      // Update job status
      await this.updateJobStatus(jobData.jobId, 'running', 0);
      
      // Download file
      logger.info(`Downloading NetCDF file: ${filename}`);
      const filePath = await this.downloadFile(fileUrl, filename);
      
      await this.updateJobStatus(jobData.jobId, 'running', 20);
      
      // Parse NetCDF file (mock implementation - would use actual NetCDF library)
      const netcdfData = await this.parseNetCDFFile(filePath);
      
      await this.updateJobStatus(jobData.jobId, 'running', 40);
      
      // Validate data
      const validationResult = await this.validateData(netcdfData);
      if (!validationResult.isValid) {
        throw new Error(`Data validation failed: ${validationResult.errors.join(', ')}`);
      }
      
      await this.updateJobStatus(jobData.jobId, 'running', 60);
      
      // Transform and insert data
      await this.transformAndInsertData(netcdfData, floatWmo, dataSourceId);
      
      await this.updateJobStatus(jobData.jobId, 'running', 80);
      
      // Update data source status
      await this.db.query(`
        UPDATE data_sources 
        SET processing_status = 'completed',
            processing_completed_at = NOW(),
            records_processed = $1,
            records_inserted = $2
        WHERE id = $3
      `, [netcdfData.totalRecords, netcdfData.insertedRecords, dataSourceId]);
      
      // Clean up downloaded file
      await fs.unlink(filePath);
      
      await this.updateJobStatus(jobData.jobId, 'completed', 100);
      
      logger.info(`Successfully processed NetCDF file: ${filename}`);
      
    } catch (error) {
      logger.error(`Error processing NetCDF file ${filename}:`, error);
      
      // Update job status to failed
      await this.updateJobStatus(jobData.jobId, 'failed', 0, error.message);
      
      // Update data source status
      await this.db.query(`
        UPDATE data_sources 
        SET processing_status = 'failed',
            error_message = $1,
            retry_count = retry_count + 1
        WHERE id = $2
      `, [error.message, dataSourceId]);
      
      throw error;
    }
  }

  /**
   * Download NetCDF file
   */
  async downloadFile(url, filename) {
    const tempDir = path.join(__dirname, '../../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const filePath = path.join(tempDir, filename);
    
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream',
      timeout: 300000 // 5 minutes
    });
    
    const writer = require('fs').createWriteStream(filePath);
    response.data.pipe(writer);
    
    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve(filePath));
      writer.on('error', reject);
    });
  }

  /**
   * Parse NetCDF file (mock implementation)
   */
  async parseNetCDFFile(filePath) {
    // This is a mock implementation
    // In production, you would use a NetCDF library like netcdf4 or node-netcdf
    
    logger.info(`Parsing NetCDF file: ${filePath}`);
    
    // Mock data structure
    return {
      globalAttributes: {
        title: 'Argo float vertical profile',
        institution: 'IFREMER',
        source: 'Argo float',
        date_creation: new Date().toISOString(),
        format_version: '3.1'
      },
      dimensions: {
        N_PROF: 1,
        N_LEVELS: 100
      },
      variables: {
        JULD: {
          data: [Date.now() / 1000 / 86400 + 2440588], // Julian day
          attributes: { long_name: 'Julian day' }
        },
        LATITUDE: {
          data: [35.2 + (Math.random() - 0.5) * 0.1],
          attributes: { long_name: 'Latitude', units: 'degree_north' }
        },
        LONGITUDE: {
          data: [139.7 + (Math.random() - 0.5) * 0.1],
          attributes: { long_name: 'Longitude', units: 'degree_east' }
        },
        PRES: {
          data: Array.from({ length: 100 }, (_, i) => i * 20 + 5),
          attributes: { long_name: 'Sea water pressure', units: 'decibar' }
        },
        TEMP: {
          data: Array.from({ length: 100 }, (_, i) => 25 - i * 0.15 + Math.random() * 0.5),
          attributes: { long_name: 'Sea temperature', units: 'degree_Celsius' }
        },
        PSAL: {
          data: Array.from({ length: 100 }, (_, i) => 34.5 + i * 0.002 + Math.random() * 0.1),
          attributes: { long_name: 'Practical salinity', units: 'psu' }
        }
      },
      totalRecords: 100,
      insertedRecords: 0
    };
  }

  /**
   * Validate NetCDF data
   */
  async validateData(netcdfData) {
    const errors = [];
    
    try {
      // Check required variables
      const requiredVars = ['JULD', 'LATITUDE', 'LONGITUDE', 'PRES'];
      for (const varName of requiredVars) {
        if (!netcdfData.variables[varName]) {
          errors.push(`Missing required variable: ${varName}`);
        }
      }
      
      // Validate coordinate ranges
      const lat = netcdfData.variables.LATITUDE?.data[0];
      const lon = netcdfData.variables.LONGITUDE?.data[0];
      
      if (lat < -90 || lat > 90) {
        errors.push(`Invalid latitude: ${lat}`);
      }
      
      if (lon < -180 || lon > 180) {
        errors.push(`Invalid longitude: ${lon}`);
      }
      
      // Validate pressure values
      const pressures = netcdfData.variables.PRES?.data || [];
      if (pressures.some(p => p < 0 || p > 11000)) {
        errors.push('Invalid pressure values detected');
      }
      
      // Validate temperature values
      const temperatures = netcdfData.variables.TEMP?.data || [];
      if (temperatures.some(t => t < -5 || t > 50)) {
        errors.push('Invalid temperature values detected');
      }
      
      return {
        isValid: errors.length === 0,
        errors
      };
      
    } catch (error) {
      return {
        isValid: false,
        errors: [`Validation error: ${error.message}`]
      };
    }
  }

  /**
   * Transform and insert data into PostgreSQL
   */
  async transformAndInsertData(netcdfData, floatWmo, dataSourceId) {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get or create float record
      const floatResult = await client.query(
        'SELECT id FROM argo_floats WHERE wmo_number = $1',
        [floatWmo]
      );
      
      let floatId;
      if (floatResult.rows.length === 0) {
        // Create new float record
        const newFloat = await client.query(`
          INSERT INTO argo_floats (
            wmo_number, latitude, longitude, last_position_date,
            platform_type, status, metadata
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id
        `, [
          floatWmo,
          netcdfData.variables.LATITUDE.data[0],
          netcdfData.variables.LONGITUDE.data[0],
          new Date(),
          'APEX', // default platform type
          'active',
          JSON.stringify(netcdfData.globalAttributes)
        ]);
        floatId = newFloat.rows[0].id;
      } else {
        floatId = floatResult.rows[0].id;
        
        // Update float position
        await client.query(`
          UPDATE argo_floats 
          SET latitude = $1, longitude = $2, last_position_date = $3, updated_at = NOW()
          WHERE id = $4
        `, [
          netcdfData.variables.LATITUDE.data[0],
          netcdfData.variables.LONGITUDE.data[0],
          new Date(),
          floatId
        ]);
      }
      
      // Insert measurements
      const pressures = netcdfData.variables.PRES.data;
      const temperatures = netcdfData.variables.TEMP?.data || [];
      const salinities = netcdfData.variables.PSAL?.data || [];
      const measurementDate = new Date();
      
      let insertedCount = 0;
      
      for (let i = 0; i < pressures.length; i++) {
        if (pressures[i] && !isNaN(pressures[i])) {
          await client.query(`
            INSERT INTO measurements (
              float_id, measurement_date, latitude, longitude,
              pressure, depth, temperature, salinity,
              quality_flag, data_mode
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          `, [
            floatId,
            measurementDate,
            netcdfData.variables.LATITUDE.data[0],
            netcdfData.variables.LONGITUDE.data[0],
            pressures[i],
            pressures[i] * 1.02, // approximate depth from pressure
            temperatures[i] || null,
            salinities[i] || null,
            1, // good quality by default
            'R' // real-time mode
          ]);
          insertedCount++;
        }
      }
      
      netcdfData.insertedRecords = insertedCount;
      
      await client.query('COMMIT');
      
      logger.info(`Inserted ${insertedCount} measurements for float ${floatWmo}`);
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Update job status
   */
  async updateJobStatus(jobId, status, progress, errorMessage = null) {
    try {
      await this.db.query(`
        UPDATE processing_jobs 
        SET status = $1, progress = $2, error_message = $3, updated_at = NOW()
        WHERE id = $4
      `, [status, progress, errorMessage, jobId]);
    } catch (error) {
      logger.error('Error updating job status:', error);
    }
  }

  /**
   * Start job worker
   */
  async startWorker() {
    logger.info('Starting NetCDF processing worker');
    
    while (true) {
      try {
        // Get job from Redis queue
        const jobData = await this.redis.brpop('processing_queue', 10);
        
        if (jobData && jobData[1]) {
          const job = JSON.parse(jobData[1]);
          
          if (job.jobType === 'netcdf_import') {
            await this.processNetCDFFile(job);
          }
        }
        
      } catch (error) {
        logger.error('Worker error:', error);
        await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds before retry
      }
    }
  }
}

module.exports = NetCDFProcessor;
