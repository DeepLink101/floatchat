const WebSocket = require('ws');
const { logger } = require('../utils/logger');

/**
 * WebSocket Service for Real-time Oceanographic Data Streaming
 * Provides live updates for ARGO floats, measurements, and environmental data
 */
class WebSocketService {
  constructor(server, unifiedOceanService, existingWss = null) {
    this.wss = existingWss; // Use existing WebSocket server if provided
    this.server = server;
    this.unifiedService = unifiedOceanService;
    this.clients = new Map(); // clientId -> { ws, subscriptions, lastActivity }
    this.subscriptions = new Map(); // subscriptionId -> { clients, dataSource, filters }

    this.heartbeatInterval = null;
    this.updateInterval = null;

    this.initialize();
  }

  /**
   * Initialize WebSocket service (use existing server or create new one)
   */
  initialize() {
    if (!this.wss) {
      // Create new WebSocket server only if none provided
      this.wss = new WebSocket.Server({
        server: this.server,
        path: '/ws/ocean',
        perMessageDeflate: false
      });
    }

    // Add our connection handler to the existing server
    this.wss.on('connection', this.handleConnection.bind(this));
    this.wss.on('error', (error) => {
      logger.error('WebSocket server error:', error);
    });

    // Start heartbeat to detect stale connections
    this.startHeartbeat();

    // Start periodic data updates
    this.startPeriodicUpdates();

    logger.info('WebSocket service initialized');
  }

  /**
   * Handle new WebSocket connection
   */
  handleConnection(ws, req) {
    const clientId = this.generateClientId();
    const clientInfo = {
      ws,
      subscriptions: new Set(),
      lastActivity: Date.now(),
      connectedAt: Date.now(),
      userAgent: req.headers['user-agent'] || 'Unknown'
    };

    this.clients.set(clientId, clientInfo);

    logger.info(`WebSocket client connected: ${clientId}`);

    // Send welcome message
    this.sendToClient(clientId, {
      type: 'welcome',
      clientId,
      message: 'Connected to FloatChat Ocean Data Stream',
      timestamp: new Date().toISOString()
    });

    // Handle client messages
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleClientMessage(clientId, message);
      } catch (error) {
        logger.warn(`Invalid message from client ${clientId}:`, error.message);
        this.sendToClient(clientId, {
          type: 'error',
          message: 'Invalid message format',
          timestamp: new Date().toISOString()
        });
      }
    });

    // Handle client disconnect
    ws.on('close', () => {
      this.handleClientDisconnect(clientId);
    });

    // Handle connection errors
    ws.on('error', (error) => {
      logger.error(`WebSocket error for client ${clientId}:`, error);
      this.handleClientDisconnect(clientId);
    });

    // Handle pong responses for heartbeat
    ws.on('pong', () => {
      clientInfo.lastActivity = Date.now();
    });
  }

  /**
   * Handle messages from clients
   */
  handleClientMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    client.lastActivity = Date.now();

    switch (message.type) {
      case 'subscribe':
        this.handleSubscribe(clientId, message);
        break;
      case 'unsubscribe':
        this.handleUnsubscribe(clientId, message);
        break;
      case 'ping':
        this.sendToClient(clientId, { type: 'pong', timestamp: new Date().toISOString() });
        break;
      case 'status':
        this.sendClientStatus(clientId);
        break;
      default:
        this.sendToClient(clientId, {
          type: 'error',
          message: `Unknown message type: ${message.type}`,
          timestamp: new Date().toISOString()
        });
    }
  }

  /**
   * Handle subscription requests
   */
  handleSubscribe(clientId, message) {
    const { subscriptionId, dataSource, filters = {}, updateInterval = 30000 } = message;

    if (!subscriptionId || !dataSource) {
      this.sendToClient(clientId, {
        type: 'error',
        message: 'subscriptionId and dataSource are required',
        timestamp: new Date().toISOString()
      });
      return;
    }

    const client = this.clients.get(clientId);
    if (!client) return;

    // Create or update subscription
    let subscription = this.subscriptions.get(subscriptionId);
    if (!subscription) {
      subscription = {
        id: subscriptionId,
        dataSource,
        filters,
        clients: new Set(),
        updateInterval,
        lastUpdate: 0,
        active: true
      };
      this.subscriptions.set(subscriptionId, subscription);
    }

    // Add client to subscription
    subscription.clients.add(clientId);
    client.subscriptions.add(subscriptionId);

    logger.info(`Client ${clientId} subscribed to ${dataSource} (${subscriptionId})`);

    // Send confirmation
    this.sendToClient(clientId, {
      type: 'subscribed',
      subscriptionId,
      dataSource,
      filters,
      timestamp: new Date().toISOString()
    });

    // Send initial data if available
    this.sendInitialData(clientId, subscriptionId, dataSource, filters);
  }

  /**
   * Handle unsubscription requests
   */
  handleUnsubscribe(clientId, message) {
    const { subscriptionId } = message;

    if (!subscriptionId) {
      this.sendToClient(clientId, {
        type: 'error',
        message: 'subscriptionId is required',
        timestamp: new Date().toISOString()
      });
      return;
    }

    const client = this.clients.get(clientId);
    const subscription = this.subscriptions.get(subscriptionId);

    if (client && subscription) {
      subscription.clients.delete(clientId);
      client.subscriptions.delete(subscriptionId);

      // Remove subscription if no clients left
      if (subscription.clients.size === 0) {
        this.subscriptions.delete(subscriptionId);
      }

      logger.info(`Client ${clientId} unsubscribed from ${subscriptionId}`);

      this.sendToClient(clientId, {
        type: 'unsubscribed',
        subscriptionId,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Send initial data for new subscriptions
   */
  async sendInitialData(clientId, subscriptionId, dataSource, filters) {
    try {
      let initialData = null;

      switch (dataSource) {
        case 'argo_floats':
          initialData = await this.getInitialArgoFloats(filters);
          break;
        case 'argo_measurements':
          initialData = await this.getInitialMeasurements(filters);
          break;
        case 'marine_weather':
          initialData = await this.getInitialWeather(filters);
          break;
        case 'fishing_activity':
          initialData = await this.getInitialFishingActivity(filters);
          break;
        case 'satellite_data':
          initialData = await this.getInitialSatelliteData(filters);
          break;
        default:
          logger.warn(`Unknown data source for initial data: ${dataSource}`);
      }

      if (initialData) {
        this.sendToClient(clientId, {
          type: 'initial_data',
          subscriptionId,
          dataSource,
          data: initialData,
          timestamp: new Date().toISOString()
        });
      }

    } catch (error) {
      logger.error(`Failed to send initial data for ${dataSource}:`, error);
      this.sendToClient(clientId, {
        type: 'error',
        subscriptionId,
        message: `Failed to load initial data for ${dataSource}`,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Get initial ARGO floats data
   */
  async getInitialArgoFloats(filters) {
    const floats = await this.unifiedService.liveArgoService.getAllFloats(filters);
    return floats.slice(0, 50); // Limit initial data
  }

  /**
   * Get initial measurements data
   */
  async getInitialMeasurements(filters) {
    // Get recent measurements from database
    const result = await this.unifiedService.db.query(`
      SELECT * FROM live_measurements
      WHERE measurement_date > NOW() - INTERVAL '1 hour'
      ORDER BY measurement_date DESC
      LIMIT 100
    `);
    return result.rows;
  }

  /**
   * Get initial weather data
   */
  async getInitialWeather(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM marine_weather
      WHERE timestamp > NOW() - INTERVAL '6 hours'
      ORDER BY timestamp DESC
      LIMIT 20
    `);
    return result.rows;
  }

  /**
   * Get initial fishing activity data
   */
  async getInitialFishingActivity(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM fishing_activity
      WHERE timestamp > NOW() - INTERVAL '24 hours'
      ORDER BY timestamp DESC
      LIMIT 50
    `);
    return result.rows;
  }

  /**
   * Get initial satellite data
   */
  async getInitialSatelliteData(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM satellite_data
      WHERE time_start > NOW() - INTERVAL '7 days'
      ORDER BY time_start DESC
      LIMIT 20
    `);
    return result.rows;
  }

  /**
   * Send data update to subscribed clients
   */
  broadcastToSubscription(subscriptionId, data) {
    const subscription = this.subscriptions.get(subscriptionId);
    if (!subscription) return;

    const message = {
      type: 'data_update',
      subscriptionId,
      dataSource: subscription.dataSource,
      data,
      timestamp: new Date().toISOString()
    };

    for (const clientId of subscription.clients) {
      this.sendToClient(clientId, message);
    }
  }

  /**
   * Send message to specific client
   */
  sendToClient(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client || client.ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      client.ws.send(JSON.stringify(message));
      return true;
    } catch (error) {
      logger.error(`Failed to send message to client ${clientId}:`, error);
      return false;
    }
  }

  /**
   * Send client status information
   */
  sendClientStatus(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const status = {
      type: 'status',
      clientId,
      connectedAt: new Date(client.connectedAt).toISOString(),
      lastActivity: new Date(client.lastActivity).toISOString(),
      subscriptions: Array.from(client.subscriptions),
      uptime: Date.now() - client.connectedAt
    };

    this.sendToClient(clientId, status);
  }

  /**
   * Handle client disconnection
   */
  handleClientDisconnect(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;

    logger.info(`WebSocket client disconnected: ${clientId}`);

    // Remove client from all subscriptions
    for (const subscriptionId of client.subscriptions) {
      const subscription = this.subscriptions.get(subscriptionId);
      if (subscription) {
        subscription.clients.delete(clientId);

        // Remove subscription if no clients left
        if (subscription.clients.size === 0) {
          this.subscriptions.delete(subscriptionId);
        }
      }
    }

    // Remove client
    this.clients.delete(clientId);
  }

  /**
   * Start heartbeat to detect stale connections
   */
  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      const timeout = 60000; // 1 minute timeout

      for (const [clientId, client] of this.clients) {
        if (now - client.lastActivity > timeout) {
          logger.warn(`Client ${clientId} timed out, disconnecting`);
          client.ws.terminate();
          this.handleClientDisconnect(clientId);
        } else {
          // Send ping to active clients
          client.ws.ping();
        }
      }
    }, 30000); // Check every 30 seconds
  }

  /**
   * Start periodic data updates for subscriptions
   */
  startPeriodicUpdates() {
    this.updateInterval = setInterval(async () => {
      try {
        await this.sendPeriodicUpdates();
      } catch (error) {
        logger.error('Error in periodic updates:', error);
      }
    }, 30000); // Update every 30 seconds
  }

  /**
   * Send periodic updates to subscribed clients
   */
  async sendPeriodicUpdates() {
    for (const [subscriptionId, subscription] of this.subscriptions) {
      if (!subscription.active) continue;

      const now = Date.now();
      if (now - subscription.lastUpdate < subscription.updateInterval) continue;

      try {
        let updateData = null;

        switch (subscription.dataSource) {
          case 'argo_floats':
            updateData = await this.getArgoFloatsUpdate(subscription.filters);
            break;
          case 'argo_measurements':
            updateData = await this.getMeasurementsUpdate(subscription.filters);
            break;
          case 'marine_weather':
            updateData = await this.getWeatherUpdate(subscription.filters);
            break;
          case 'fishing_activity':
            updateData = await this.getFishingUpdate(subscription.filters);
            break;
          case 'satellite_data':
            updateData = await this.getSatelliteUpdate(subscription.filters);
            break;
        }

        if (updateData && updateData.length > 0) {
          this.broadcastToSubscription(subscriptionId, updateData);
          subscription.lastUpdate = now;
        }

      } catch (error) {
        logger.error(`Failed to get update for subscription ${subscriptionId}:`, error);
      }
    }
  }

  /**
   * Get ARGO floats updates (recent changes)
   */
  async getArgoFloatsUpdate(filters) {
    const floats = await this.unifiedService.liveArgoService.getAllFloats({
      ...filters,
      limit: 10
    });

    // Return only recently updated floats
    return floats.filter(float => {
      const updateTime = new Date(float.last_update || float.lastUpdate).getTime();
      return Date.now() - updateTime < 300000; // Last 5 minutes
    });
  }

  /**
   * Get measurements updates
   */
  async getMeasurementsUpdate(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM live_measurements
      WHERE created_at > NOW() - INTERVAL '5 minutes'
      ORDER BY created_at DESC
      LIMIT 20
    `);
    return result.rows;
  }

  /**
   * Get weather updates
   */
  async getWeatherUpdate(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM marine_weather
      WHERE timestamp > NOW() - INTERVAL '1 hour'
      ORDER BY timestamp DESC
      LIMIT 10
    `);
    return result.rows;
  }

  /**
   * Get fishing activity updates
   */
  async getFishingUpdate(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM fishing_activity
      WHERE timestamp > NOW() - INTERVAL '30 minutes'
      ORDER BY timestamp DESC
      LIMIT 15
    `);
    return result.rows;
  }

  /**
   * Get satellite data updates
   */
  async getSatelliteUpdate(filters) {
    const result = await this.unifiedService.db.query(`
      SELECT * FROM satellite_data
      WHERE created_at > NOW() - INTERVAL '1 hour'
      ORDER BY created_at DESC
      LIMIT 5
    `);
    return result.rows;
  }

  /**
   * Broadcast system-wide updates
   */
  broadcastSystemUpdate(updateType, data) {
    const message = {
      type: 'system_update',
      updateType,
      data,
      timestamp: new Date().toISOString()
    };

    for (const [clientId, client] of this.clients) {
      this.sendToClient(clientId, message);
    }
  }

  /**
   * Get connection statistics
   */
  getStats() {
    return {
      totalClients: this.clients.size,
      totalSubscriptions: this.subscriptions.size,
      activeSubscriptions: Array.from(this.subscriptions.values()).filter(s => s.active).length,
      clientsByDataSource: this.getClientsByDataSource()
    };
  }

  /**
   * Get client distribution by data source
   */
  getClientsByDataSource() {
    const distribution = {};

    for (const subscription of this.subscriptions.values()) {
      const source = subscription.dataSource;
      distribution[source] = (distribution[source] || 0) + subscription.clients.size;
    }

    return distribution;
  }

  /**
   * Generate unique client ID
   */
  generateClientId() {
    return `ws_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Shutdown the WebSocket service
   */
  shutdown() {
    logger.info('Shutting down WebSocket service...');

    // Close all client connections
    for (const [clientId, client] of this.clients) {
      client.ws.close(1000, 'Server shutdown');
    }

    // Clear intervals
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    // Close WebSocket server
    if (this.wss) {
      this.wss.close();
    }

    this.clients.clear();
    this.subscriptions.clear();

    logger.info('WebSocket service shut down');
  }
}

module.exports = WebSocketService;
