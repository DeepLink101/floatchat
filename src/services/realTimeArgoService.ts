import { ArgoFloat, OceanMeasurement, LiveDataUpdate, DataStreamConfig } from '@/types';
import { argoDataService } from './argoDataService';

/**
 * Real-time ARGO Data Streaming Service
 * Provides live updates from ARGO floats worldwide
 */
export class RealTimeArgoService {
  private websocket: WebSocket | null = null;
  private eventSource: EventSource | null = null;
  private updateInterval: NodeJS.Timeout | null = null;
  private subscribers: Map<string, (data: LiveDataUpdate) => void> = new Map();
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second

  private config: DataStreamConfig = {
    updateInterval: 30, // 30 seconds default
    qualityFilter: [1, 2], // Good and probably good quality
    parameters: ['temperature', 'salinity', 'pressure']
  };

  /**
   * Initialize real-time data streaming
   */
  async initialize(config?: Partial<DataStreamConfig>): Promise<void> {
    if (config) {
      this.config = { ...this.config, ...config };
    }

    try {
      // Try WebSocket connection first
      await this.connectWebSocket();
    } catch (error) {
      console.warn('WebSocket connection failed, falling back to polling:', error);
      // Fallback to polling if WebSocket fails
      this.startPolling();
    }
  }

  /**
   * Connect to WebSocket for real-time updates
   */
  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = this.getWebSocketUrl();
        this.websocket = new WebSocket(wsUrl);

        this.websocket.onopen = () => {
          console.log('WebSocket connected for real-time ARGO data');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          
          // Send configuration
          this.websocket?.send(JSON.stringify({
            type: 'configure',
            config: this.config
          }));
          
          resolve();
        };

        this.websocket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.handleRealtimeUpdate(data);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };

        this.websocket.onclose = () => {
          console.log('WebSocket connection closed');
          this.isConnected = false;
          this.attemptReconnect();
        };

        this.websocket.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnected = false;
          reject(error);
        };

        // Timeout after 10 seconds
        setTimeout(() => {
          if (!this.isConnected) {
            reject(new Error('WebSocket connection timeout'));
          }
        }, 10000);

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Get WebSocket URL based on environment
   */
  private getWebSocketUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = import.meta.env.VITE_WS_URL || `${protocol}//${window.location.host}`;
    return host.replace('/api/argo/realtime', ''); // Remove the extra path and use base WebSocket URL
  }

  /**
   * Attempt to reconnect WebSocket
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('Max reconnection attempts reached, switching to polling');
      this.startPolling();
      return;
    }

    this.reconnectAttempts++;
    console.log(`Attempting to reconnect WebSocket (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    setTimeout(async () => {
      try {
        await this.connectWebSocket();
      } catch (error) {
        console.error('Reconnection failed:', error);
        this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000); // Max 30 seconds
      }
    }, this.reconnectDelay);
  }

  /**
   * Start polling for updates (fallback method)
   */
  private startPolling(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    console.log('Starting polling for ARGO data updates');
    
    this.updateInterval = setInterval(async () => {
      try {
        await this.pollForUpdates();
      } catch (error) {
        console.error('Error during polling:', error);
      }
    }, (this.config.updateInterval || 30) * 1000);

    // Initial poll
    this.pollForUpdates();
  }

  /**
   * Poll for data updates
   */
  private async pollForUpdates(): Promise<void> {
    try {
      // Get recent float updates
      const floats = await argoDataService.getAllActiveFloats();
      const recentFloats = floats.filter(float => {
        const updateTime = new Date(float.lastUpdate).getTime();
        const now = Date.now();
        const timeDiff = now - updateTime;
        return timeDiff < (this.config.updateInterval || 30) * 1000 * 2; // Within 2x update interval
      });

      // Notify subscribers of updates
      for (const float of recentFloats) {
        const update: LiveDataUpdate = {
          type: 'float_position',
          floatWmo: float.wmo,
          timestamp: new Date(),
          data: float,
          source: 'polling'
        };
        this.notifySubscribers(update);
      }

      // Simulate some new measurements
      if (recentFloats.length > 0) {
        const randomFloat = recentFloats[Math.floor(Math.random() * recentFloats.length)];
        const measurements = await argoDataService.getFloatMeasurements(randomFloat.wmo);
        
        if (measurements.length > 0) {
          const recentMeasurement = measurements[0]; // Most recent
          const update: LiveDataUpdate = {
            type: 'measurement',
            floatWmo: randomFloat.wmo,
            timestamp: new Date(),
            data: recentMeasurement,
            source: 'polling'
          };
          this.notifySubscribers(update);
        }
      }

    } catch (error) {
      console.error('Error polling for updates:', error);
    }
  }

  /**
   * Handle real-time update from WebSocket
   */
  private handleRealtimeUpdate(data: any): void {
    try {
      const update: LiveDataUpdate = {
        type: data.type || 'measurement',
        floatWmo: data.floatWmo || data.wmo,
        timestamp: new Date(data.timestamp || Date.now()),
        data: data.payload || data.data,
        source: 'websocket',
        qualityFlag: data.qualityFlag
      };

      this.notifySubscribers(update);
    } catch (error) {
      console.error('Error handling real-time update:', error);
    }
  }

  /**
   * Subscribe to real-time updates
   */
  subscribe(id: string, callback: (data: LiveDataUpdate) => void): void {
    this.subscribers.set(id, callback);
  }

  /**
   * Unsubscribe from real-time updates
   */
  unsubscribe(id: string): void {
    this.subscribers.delete(id);
  }

  /**
   * Notify all subscribers of an update
   */
  private notifySubscribers(update: LiveDataUpdate): void {
    this.subscribers.forEach((callback, id) => {
      try {
        callback(update);
      } catch (error) {
        console.error(`Error notifying subscriber ${id}:`, error);
      }
    });
  }

  /**
   * Get live statistics
   */
  async getLiveStatistics(): Promise<{
    connectedFloats: number;
    recentUpdates: number;
    dataQuality: number;
    connectionStatus: string;
  }> {
    const floats = await argoDataService.getAllActiveFloats();
    const activeFloats = floats.filter(f => f.status === 'active');
    
    // Calculate recent updates (last hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentUpdates = activeFloats.filter(f => 
      new Date(f.lastUpdate).getTime() > oneHourAgo
    ).length;

    // Calculate average data quality
    const qualitySum = activeFloats.reduce((sum, float) => {
      // Assume quality based on recency and status
      const recency = Date.now() - new Date(float.lastUpdate).getTime();
      const qualityScore = recency < 24 * 60 * 60 * 1000 ? 0.9 : 0.7; // Recent = high quality
      return sum + qualityScore;
    }, 0);
    
    const avgQuality = activeFloats.length > 0 ? qualitySum / activeFloats.length : 0;

    return {
      connectedFloats: activeFloats.length,
      recentUpdates,
      dataQuality: Math.round(avgQuality * 100),
      connectionStatus: this.isConnected ? 'connected' : 'polling'
    };
  }

  /**
   * Get floats by region with real-time filtering
   */
  async getFloatsByRegionRealtime(bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  }): Promise<ArgoFloat[]> {
    const floats = await argoDataService.getFloatsByRegion(bounds);
    
    // Filter for recently active floats
    const recentThreshold = Date.now() - 7 * 24 * 60 * 60 * 1000; // 7 days
    return floats.filter(float => 
      new Date(float.lastUpdate).getTime() > recentThreshold
    );
  }

  /**
   * Stream measurements for a specific float
   */
  async streamFloatMeasurements(wmo: string): Promise<AsyncGenerator<OceanMeasurement, void, unknown>> {
    const self = this;
    
    return (async function* () {
      let lastMeasurementTime = 0;
      
      while (true) {
        try {
          const measurements = await argoDataService.getFloatMeasurements(wmo);
          
          // Filter for new measurements
          const newMeasurements = measurements.filter(m => 
            new Date(m.measurementDate).getTime() > lastMeasurementTime
          );
          
          for (const measurement of newMeasurements) {
            yield measurement;
            lastMeasurementTime = Math.max(
              lastMeasurementTime, 
              new Date(measurement.measurementDate).getTime()
            );
          }
          
          // Wait before next check
          await new Promise(resolve => 
            setTimeout(resolve, (self.config.updateInterval || 30) * 1000)
          );
          
        } catch (error) {
          console.error('Error streaming measurements:', error);
          await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds on error
        }
      }
    })();
  }

  /**
   * Update streaming configuration
   */
  updateConfig(newConfig: Partial<DataStreamConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Send updated config to WebSocket if connected
    if (this.websocket && this.isConnected) {
      this.websocket.send(JSON.stringify({
        type: 'configure',
        config: this.config
      }));
    }
    
    // Restart polling with new interval if using polling
    if (!this.isConnected && this.updateInterval) {
      this.startPolling();
    }
  }

  /**
   * Disconnect and cleanup
   */
  disconnect(): void {
    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
    
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    
    this.subscribers.clear();
    this.isConnected = false;
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): {
    connected: boolean;
    method: 'websocket' | 'polling' | 'disconnected';
    reconnectAttempts: number;
    subscriberCount: number;
  } {
    return {
      connected: this.isConnected,
      method: this.websocket && this.isConnected ? 'websocket' : 
              this.updateInterval ? 'polling' : 'disconnected',
      reconnectAttempts: this.reconnectAttempts,
      subscriberCount: this.subscribers.size
    };
  }
}

// Export singleton instance
export const realTimeArgoService = new RealTimeArgoService();
