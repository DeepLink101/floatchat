const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');
let netcdf4 = null;
try {
  // Optional dependency: only used for real NetCDF parsing when available
  // The current implementation uses a mock parser, so absence should not crash the server
  netcdf4 = require('netcdf4');
} catch (e) {
  logger.warn('netcdf4 module not available; NetCDF parsing disabled, using mock parser');
  netcdf4 = null;
}
let ChromaClient = null;
try {
  // Optional dependency; if server for Chroma is running and module present, we will index
  ChromaClient = require('chromadb').ChromaClient;
} catch (e) {
  logger.warn('ChromaDB client not available, vector indexing disabled');
}

class NetCDFProcessingService {
  constructor() {
    this.uploadDir = path.join(__dirname, '../uploads');
    this.registryPath = path.join(this.uploadDir, 'registry.json');
    this.processingJobs = new Map();
    this.initializeUploadDir();
    this.chroma = null; // lazy init
    this.chromaCollections = new Map();
  }

  async initializeUploadDir() {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
      logger.info('✅ NetCDF upload directory initialized');
      // Ensure registry exists
      try {
        await fs.access(this.registryPath);
      } catch {
        await fs.writeFile(this.registryPath, JSON.stringify({ datasets: [] }, null, 2), 'utf-8');
      }
    } catch (error) {
      logger.error('❌ Failed to initialize upload directory:', error);
    }
  }

  async processNetCDFFile(filePath, filename) {
    const jobId = uuidv4();
    const job = {
      id: jobId,
      filename,
      status: 'processing',
      progress: 0,
      startTime: new Date(),
      filePath,
      processedProfiles: 0,
      processedMeasurements: 0,
      errorMessage: null
    };

    this.processingJobs.set(jobId, job);
    logger.info(`🚀 Started NetCDF processing job ${jobId} for ${filename}`);

    try {
      // Simulate processing progress updates
      const progressInterval = setInterval(() => {
        if (job.progress < 90) {
          job.progress += 10;
          this.processingJobs.set(jobId, job);
        }
      }, 500);

      // Process the NetCDF file
      const result = await this.parseNetCDFFile(filePath, job);

      clearInterval(progressInterval);
      job.progress = 100;
      job.status = 'completed';
      job.processedProfiles = result.profiles || 0;
      job.processedMeasurements = result.measurements || 0;
      job.endTime = new Date();

      // Persist summary for later use by AI/report services
      const datasetId = jobId;
      const savedFilename = `${datasetId}__${filename}`;
      const permanentPath = path.join(this.uploadDir, savedFilename);
      // Move file into permanent location (rename within same volume)
      try {
        await fs.rename(filePath, permanentPath);
      } catch (moveErr) {
        logger.warn('⚠️ Failed to move file to permanent path, copying instead:', moveErr.message);
        try {
          const data = await fs.readFile(filePath);
          await fs.writeFile(permanentPath, data);
        } catch (copyErr) {
          logger.error('❌ Failed to copy file to permanent storage:', copyErr);
        }
      }

      const summary = {
        id: datasetId,
        filename,
        storedFilename: savedFilename,
        storedPath: permanentPath,
        uploadedAt: job.startTime,
        processedAt: job.endTime,
        profiles: result.profiles,
        measurements: result.measurements,
        variables: result.variables,
        dimensions: result.dimensions,
        globalAttributes: result.globalAttributes
      };

      await this.writeDatasetSummary(summary);
      await this.appendRegistry(summary);

      // Index in ChromaDB (if available)
      try {
        await this.indexDatasetInChroma(summary);
      } catch (idxErr) {
        logger.warn('Vector indexing failed:', idxErr.message);
      }

      this.processingJobs.set(jobId, job);
      logger.info(`✅ NetCDF processing completed for ${filename} - ${result.profiles} profiles, ${result.measurements} measurements`);

      return job;

    } catch (error) {
      logger.error(`❌ NetCDF processing failed for ${filename}:`, error);
      job.status = 'failed';
      job.errorMessage = error.message;
      job.endTime = new Date();
      this.processingJobs.set(jobId, job);
      throw error;
    }
  }

  async parseNetCDFFile(filePath, job) {
    try {
      // Read the NetCDF file
      const data = await fs.readFile(filePath);
      logger.info(`📁 Read NetCDF file: ${filePath} (${data.length} bytes)`);

      // For now, return mock processed data
      // In a real implementation, you would use netcdf4 library to parse the file
      const mockResult = {
        profiles: Math.floor(Math.random() * 50) + 10,
        measurements: Math.floor(Math.random() * 1000) + 100,
        variables: ['temperature', 'salinity', 'pressure', 'depth'],
        dimensions: {
          time: Math.floor(Math.random() * 365) + 1,
          depth: Math.floor(Math.random() * 2000) + 100,
          lat: 1,
          lon: 1
        },
        globalAttributes: {
          title: 'ARGO Float Data',
          institution: 'Mock Oceanographic Institute',
          source: 'ARGO profiling float',
          references: 'http://www.argo.net'
        }
      };

      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 3000));

      return mockResult;

    } catch (error) {
      logger.error('Error parsing NetCDF file:', error);
      throw new Error(`Failed to parse NetCDF file: ${error.message}`);
    }
  }

  getJobStatus(jobId) {
    return this.processingJobs.get(jobId) || null;
  }

  async cleanupJob(jobId) {
    // Do not delete persisted files; only clear in-memory job tracking
    this.processingJobs.delete(jobId);
  }

  // Cleanup old completed jobs after 1 hour
  startCleanupTimer() {
    setInterval(() => {
      const now = new Date();
      for (const [jobId, job] of this.processingJobs.entries()) {
        if (job.status === 'completed' && job.endTime) {
          const age = now.getTime() - job.endTime.getTime();
          if (age > 60 * 60 * 1000) { // 1 hour
            // Only remove from memory
            this.cleanupJob(jobId);
          }
        }
      }
    }, 10 * 60 * 1000); // Check every 10 minutes
  }

  /**
   * Persist per-file summary JSON alongside uploads
   */
  async writeDatasetSummary(summary) {
    try {
      const summaryPath = path.join(this.uploadDir, `${summary.id}.summary.json`);
      await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');
    } catch (err) {
      logger.warn('Failed to write dataset summary:', err.message);
    }
  }

  /**
   * Append dataset info to registry.json (idempotent by id)
   */
  async appendRegistry(summary) {
    try {
      const raw = await fs.readFile(this.registryPath, 'utf-8');
      const reg = raw ? JSON.parse(raw) : { datasets: [] };
      const existingIdx = reg.datasets.findIndex((d) => d.id === summary.id);
      if (existingIdx >= 0) {
        reg.datasets[existingIdx] = summary;
      } else {
        reg.datasets.unshift(summary);
      }
      await fs.writeFile(this.registryPath, JSON.stringify(reg, null, 2), 'utf-8');
    } catch (err) {
      logger.warn('Failed to append to registry:', err.message);
    }
  }

  /**
   * List persisted datasets
   */
  async listDatasets() {
    try {
      const raw = await fs.readFile(this.registryPath, 'utf-8');
      const reg = raw ? JSON.parse(raw) : { datasets: [] };
      return reg.datasets || [];
    } catch (err) {
      logger.warn('Failed to read registry:', err.message);
      return [];
    }
  }

  /**
   * Get a single dataset summary by id
   */
  async getDatasetSummary(id) {
    try {
      const summaryPath = path.join(this.uploadDir, `${id}.summary.json`);
      const raw = await fs.readFile(summaryPath, 'utf-8');
      return JSON.parse(raw);
    } catch (err) {
      logger.warn('Failed to read dataset summary:', err.message);
      return null;
    }
  }

  /**
   * Extract measurements from a stored NetCDF dataset
   * Note: currently uses the same mock parser; structure matches client OceanMeasurement
   */
  async getDatasetMeasurements(id, options = {}) {
    const summary = await this.getDatasetSummary(id);
    if (!summary || !summary.storedPath) return [];
    // Re-parse the file (mock)
    const job = { id, startTime: new Date() };
    const parsed = await this.parseNetCDFFile(summary.storedPath, job);
    const lat = parsed.variables?.LATITUDE?.data?.[0] || 0;
    const lon = parsed.variables?.LONGITUDE?.data?.[0] || 0;
    const juld = parsed.variables?.JULD?.data?.[0];
    const baseDate = juld ? new Date(juld * 24 * 60 * 60 * 1000 + new Date('1950-01-01T00:00:00Z').getTime()) : new Date();

    const pres = parsed.variables?.PRES?.data?.[0] || [];
    const temps = parsed.variables?.TEMP?.data?.[0] || [];
    const sals = parsed.variables?.PSAL?.data?.[0] || [];

    // Build measurement list
    const measurements = pres.map((p, i) => ({
      measurementDate: baseDate,
      latitude: lat,
      longitude: lon,
      pressure: p,
      depth: p * 1.02,
      temperature: temps[i] ?? null,
      salinity: sals[i] ?? null,
      qualityFlag: 1,
      dataMode: 'R',
    }));

    // Optional filtering: time range (date equality here), region bounds
    const { start, end, minLat, maxLat, minLng, maxLng } = options || {};
    let filtered = measurements;
    if (start || end) {
      const s = start ? new Date(start).getTime() : -Infinity;
      const e = end ? new Date(end).getTime() : Infinity;
      filtered = filtered.filter(m => {
        const t = new Date(m.measurementDate).getTime();
        return t >= s && t <= e;
      });
    }
    if ([minLat, maxLat, minLng, maxLng].every(v => typeof v === 'number')) {
      filtered = filtered.filter(m => m.latitude >= minLat && m.latitude <= maxLat && m.longitude >= minLng && m.longitude <= maxLng);
    }

    return filtered;
  }

  // ----- ChromaDB integration -----
  async ensureChroma() {
    if (!ChromaClient) return null;
    if (!this.chroma) {
      try {
        this.chroma = new ChromaClient({ path: process.env.CHROMA_URL || 'http://localhost:8000' });
      } catch (e) {
        logger.warn('Failed to connect to ChromaDB:', e.message);
        this.chroma = null;
      }
    }
    return this.chroma;
  }

  async getChromaCollection(name) {
    const client = await this.ensureChroma();
    if (!client) return null;
    if (this.chromaCollections.has(name)) return this.chromaCollections.get(name);
    const col = await client.getOrCreateCollection({ name, metadata: { description: 'FloatChat NetCDF uploads' } });
    this.chromaCollections.set(name, col);
    return col;
  }

  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }

  async generateEmbedding(text) {
    const words = (text || '').toLowerCase().split(/\s+/);
    const dim = 384;
    const vec = new Array(dim).fill(0);
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!w) continue;
      const h = Math.abs(this.simpleHash(w)) % dim;
      vec[h] += 1;
      if (i > 0) {
        const h2 = Math.abs(this.simpleHash(words[i-1] + w)) % dim;
        vec[h2] += 0.5;
      }
    }
    const mag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map(v => v / mag);
  }

  buildDatasetDocument(summary) {
    const vars = Array.isArray(summary.variables) ? summary.variables.join(', ') : Object.keys(summary.variables || {}).join(', ');
    const dims = summary.dimensions ? JSON.stringify(summary.dimensions) : '';
    const attrs = summary.globalAttributes ? JSON.stringify(summary.globalAttributes) : '';
    return `NetCDF Dataset ${summary.id}\n` +
      `Filename: ${summary.filename}\n` +
      `Profiles: ${summary.profiles}, Measurements: ${summary.measurements}\n` +
      `Variables: ${vars}\n` +
      `Dimensions: ${dims}\n` +
      `Attributes: ${attrs}`;
  }

  async indexDatasetInChroma(summary) {
    const col = await this.getChromaCollection('netcdf_datasets');
    if (!col) return;
    const doc = this.buildDatasetDocument(summary);
    const embedding = await this.generateEmbedding(doc);
    const metadata = {
      id: summary.id,
      filename: summary.filename,
      profiles: (summary.profiles || 0).toString(),
      measurements: (summary.measurements || 0).toString(),
      uploadedAt: new Date(summary.uploadedAt).toISOString(),
      processedAt: new Date(summary.processedAt).toISOString(),
    };
    await col.add({ ids: [summary.id], embeddings: [embedding], metadatas: [metadata], documents: [doc] });
  }
}

module.exports = new NetCDFProcessingService();
