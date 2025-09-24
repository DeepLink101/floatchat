const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const path = require('path');
const http = require('http');
const { WebSocketServer } = require('ws');

// Load environment variables from parent directory
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Import database
const pg = require('pg');
const { Pool } = pg;
const redis = require('redis');

// Import middleware (needed early for logging)
const { logger } = require('./utils/logger');

// Import existing routes
const floatRoutes = require('./routes/floats');
const dataRoutes = require('./routes/data');
const aiRoutes = require('./routes/ai');
const authRoutes = require('./routes/auth');
const reportsRoutes = require('./routes/reports');
const uploadsRoutes = require('./routes/uploads');

// Import new oceanographic services (with error handling)
let UnifiedOceanService, OceanApiService, WebSocketService;
try {
  UnifiedOceanService = require('./services/unifiedOceanService');
  OceanApiService = require('./services/oceanApiService');
  WebSocketService = require('./services/webSocketService');
} catch (error) {
  logger.warn('⚠️ Some oceanographic services failed to load:', error.message);
}

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server for WebSocket support
const server = http.createServer(app);

// Handle port already in use error
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    logger.error(`❌ Port ${PORT} is already in use. Please stop other processes using this port.`);
    logger.info('💡 Try running: netstat -ano | findstr :5000');
    logger.info('💡 Then: taskkill /F /PID <PID>');
    process.exit(1);
  } else {
    logger.error('❌ Server error:', error);
    process.exit(1);
  }
});

// Initialize WebSocket server
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  logger.info('WebSocket client connected');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      logger.info('WebSocket message received:', data);

      // Handle different message types
      switch (data.type) {
        case 'ping':
          ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
          break;
        case 'subscribe':
          // Handle subscription requests
          ws.send(JSON.stringify({
            type: 'subscribed',
            data: { message: 'Subscribed successfully' },
            timestamp: new Date().toISOString()
          }));
          break;
        default:
          ws.send(JSON.stringify({
            type: 'echo',
            data: data,
            timestamp: new Date().toISOString()
          }));
      }
    } catch (error) {
      logger.error('WebSocket message error:', error);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format',
        timestamp: new Date().toISOString()
      }));
    }
  });

  ws.on('close', () => {
    logger.info('WebSocket client disconnected');
  });

  ws.on('error', (error) => {
    logger.error('WebSocket error:', error);
  });

  // Send welcome message
  ws.send(JSON.stringify({
    type: 'welcome',
    message: 'Connected to FloatChat WebSocket server',
    timestamp: new Date().toISOString()
  }));
});

// Initialize database connections
let dbPool = null;
let redisClient = null;
let unifiedOceanService = null;
let oceanApiService = null;
let webSocketService = null;

/**
 * Initialize database and services
 */
async function initializeServices() {
  try {
    // Initialize PostgreSQL connection with fallback options
    const dbConfig = {
      max: parseInt(process.env.DATABASE_POOL_MAX) || 20,
      min: parseInt(process.env.DATABASE_POOL_MIN) || 2,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000, // Increased timeout
      ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
    };

    // Try DATABASE_URL first (PostgreSQL), then fallback to individual params
    if (process.env.DATABASE_URL) {
      logger.info('🔗 Attempting to connect to PostgreSQL database...');
      dbConfig.connectionString = process.env.DATABASE_URL;
    } else {
      logger.info('🔗 Using individual database parameters...');
      dbConfig.host = process.env.POSTGRES_HOST || 'localhost';
      dbConfig.port = process.env.POSTGRES_PORT || 5432;
      dbConfig.database = process.env.POSTGRES_DB || 'floatchat';
      dbConfig.user = process.env.POSTGRES_USER || 'floatchat_user';
      dbConfig.password = process.env.POSTGRES_PASSWORD || 'floatchat_db_password_2024';
    }

    dbPool = new Pool(dbConfig);

    // Test database connection with timeout
    const connectionTest = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Database connection timeout after 15 seconds'));
      }, 15000);

      dbPool.query('SELECT NOW()')
        .then(result => {
          clearTimeout(timeout);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeout);
          reject(error);
        });
    });

    await connectionTest;
    logger.info('✅ PostgreSQL connected successfully');

    // Initialize Redis connection (optional)
    try {
      redisClient = redis.createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        socket: {
          connectTimeout: 5000,
          reconnectStrategy: (retries) => {
            logger.log(`⚠️ Redis connection attempt ${retries}/5...`);
            if (retries > 5) {
              logger.error('❌ Max Redis retries reached. Continuing without Redis.');
              return new Error('Max retries reached');
            }
            return Math.min(retries * 1000, 5000);
          }
        }
      });

      redisClient.on('error', (err) => {
        logger.warn('⚠️ Redis connection error (continuing without Redis):', err.message);
      });

      redisClient.on('connect', () => {
        logger.info('✅ Redis connected successfully');
      });

      redisClient.on('reconnecting', () => {
        logger.log('🔄 Reconnecting to Redis...');
      });

      await redisClient.connect();
    } catch (error) {
      logger.warn('⚠️ Redis connection failed, continuing without Redis:', error.message);
      redisClient = null;
    }

    // Initialize unified ocean service (optional)
    if (UnifiedOceanService) {
      try {
        unifiedOceanService = new UnifiedOceanService(dbPool, redisClient);
        await unifiedOceanService.initialize();
        logger.info('✅ Unified Ocean Service initialized');
      } catch (error) {
        logger.warn('⚠️ Unified Ocean Service failed to initialize, continuing without it:', error.message);
        unifiedOceanService = null;
      }
    } else {
      logger.warn('⚠️ UnifiedOceanService class not loaded, skipping initialization');
    }

    // Initialize ocean API service (optional)
    if (OceanApiService && unifiedOceanService) {
      try {
        oceanApiService = new OceanApiService(dbPool, redisClient);
        app.use('/api/ocean', oceanApiService.getApp());
        logger.info('✅ Ocean API Service initialized');
      } catch (error) {
        logger.warn('⚠️ Ocean API Service failed to initialize, continuing without it:', error.message);
        oceanApiService = null;
      }
    } else {
      logger.warn('⚠️ Skipping Ocean API Service (dependencies not available)');
    }

    // Initialize WebSocket service (optional)
    if (WebSocketService) {
      try {
        webSocketService = new WebSocketService(server, unifiedOceanService, wss);
        logger.info('✅ WebSocket Service initialized');
      } catch (error) {
        logger.warn('⚠️ WebSocket Service failed to initialize, continuing without it:', error.message);
        webSocketService = null;
      }
    } else {
      logger.warn('⚠️ WebSocketService class not loaded, skipping initialization');
    }

  } catch (error) {
    logger.error('❌ Failed to initialize services:', error.message);
    
    // Don't exit process - continue with limited functionality
    if (error.message.includes('ENOTFOUND') || error.message.includes('getaddrinfo')) {
      logger.warn('🔌 Database connection failed - likely network/DNS issue');
      logger.warn('🔧 Server will continue with limited functionality (no database features)');
      logger.warn('💡 Check your internet connection and Supabase credentials');
      
      // Set database pool to null so routes can handle gracefully
      dbPool = null;
    } else {
      logger.warn('⚠️ Some services failed to initialize, continuing with available services');
    }
  }
}

// Security middleware
app.use(helmet({
  crossOriginEmbedderPolicy: false
}));

// CORS configuration - allow all origins in development
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl requests, Postman)
    if (!origin) return callback(null, true);
    
    // In development, allow all origins
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    
    // In production, only allow specific origins
    const allowedOrigins = [
      process.env.CORS_ORIGIN || 'http://localhost:3000',
      'http://localhost:3000',
      'http://127.0.0.1:3000'
    ];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
  preflightContinue: false,
  optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
// Explicitly handle preflight for all routes
app.options('*', cors(corsOptions));

// Extra safety: in development, always set CORS headers
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept, Origin, X-Requested-With');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });
}

// Body parsing middleware with error handling
app.use(express.json({ 
  limit: '50mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: '50mb' 
}));

// Add request timeout middleware
app.use((req, res, next) => {
  req.setTimeout(300000); // 5 minutes
  res.setTimeout(300000); // 5 minutes
  next();
});

// Logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Health check endpoint
function healthPayload() {
  return {
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      database: dbPool ? 'connected' : 'disconnected',
      redis: redisClient && redisClient.isOpen ? 'connected' : 'disconnected',
      websocket: webSocketService ? 'active' : 'inactive'
    }
  };
}

app.get('/health', (req, res) => {
  logger.info('Health check hit at /health');
  res.json(healthPayload());
});

// Redundant health endpoints for environments expecting alternative paths
app.get('/healthz', (req, res) => {
  logger.info('Health check hit at /healthz');
  res.json(healthPayload());
});
app.get('/api/health', (req, res) => {
  logger.info('Health check hit at /api/health');
  res.json(healthPayload());
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'FloatChat Oceanographic Data Server',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: '/health',
      argo_data: '/api/data/argo/index',
      floats: '/api/floats',
      ai: '/api/ai',
      websocket: 'ws://localhost:5000/ws'
    }
  });
});

// API routes
app.use('/api/floats', floatRoutes);
app.use('/api/data', dataRoutes);
// Temporary compatibility for accidental double /api/api/data paths from frontend
app.use('/api/api/data', dataRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/uploads', uploadsRoutes);

// Serve persisted reports as static files for stable URLs
app.use('/reports', express.static(path.join(__dirname, 'reports')));

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../dist')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../dist/index.html'));
  });
}

// Import and use error handling middleware
const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Graceful shutdown function
async function gracefulShutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully...`);

  try {
    // Close WebSocket connections
    if (webSocketService) {
      webSocketService.shutdown();
    }

    // Close database connections
    if (dbPool) {
      await dbPool.end();
      logger.info('PostgreSQL connection closed');
    }

    if (redisClient && redisClient.isOpen) {
      await redisClient.quit();
      logger.info('Redis connection closed');
    }

    // Close HTTP server
    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
}

// Start server after initializing services
async function startServer() {
  try {
    await initializeServices();

    // Try to start server on the specified port
    server.listen(PORT, () => {
      logger.info(`🌊 FloatChat Oceanographic Data Server running on port ${PORT}`);
      logger.info(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`🔗 Health check: http://localhost:${PORT}/health`);
      logger.info(`🌐 WebSocket endpoint: ws://localhost:${PORT}/ws`);
      logger.info(`📡 Ocean API: http://localhost:${PORT}/api/ocean`);
      logger.info(`🎯 Total data sources integrated: 11`);
      logger.info(`💾 Database: ${dbPool ? 'PostgreSQL (Connected)' : 'PostgreSQL (Unavailable)'}`);
      logger.info(`⚡ Cache: ${redisClient && redisClient.isOpen ? 'Redis (Connected)' : 'Redis (Unavailable)'}`);
      logger.info(`🔄 Real-time: WebSocket streaming`);
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    // Don't exit - let the error handler deal with port conflicts
  }
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});

// Start the server
startServer();

module.exports = app;
