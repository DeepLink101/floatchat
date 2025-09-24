// WebSocket service for real-time data updates
import { useAppStore } from '@/store/useAppStore';

export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: string;
}

export interface FloatUpdate {
  floatId: string;
  wmo: string;
  latitude: number;
  longitude: number;
  status: string;
  lastUpdate: string;
}

export interface DataUpdate {
  profileId: string;
  floatId: string;
  measurements: any[];
  timestamp: string;
}

export interface SystemNotification {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  timestamp: string;
}

class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 5000;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private candidateUrls: string[] = [];
  private lastTriedIndex = 0;
  
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  
  constructor() {
    this.connect();
  }

  private connect() {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.isConnecting = true;
    
    try {
      // Build candidate WebSocket URLs once per page load
      if (this.candidateUrls.length === 0) {
        const env = (import.meta as any).env || {};
        const envWs: string | undefined = env.VITE_WS_URL;
        const envApi: string | undefined = env.VITE_API_URL;
        const protoFrom = (p: string) => (p === 'https:' ? 'wss:' : 'ws:');
        const add = (url?: string | null) => { if (url && !this.candidateUrls.includes(url)) this.candidateUrls.push(url); };

        // 1) Explicit WS URL
        add(envWs);

        // 2) Derived from API URL
        if (envApi) {
          try {
            const u = new URL(envApi);
            add(`${protoFrom(u.protocol)}//${u.host}/ws`);
          } catch {}
        }

        // 3) Same host with port 5000 only (no scanning)
        const host = window.location.hostname || 'localhost';
        const pageProto = window.location.protocol;
        const wsProto = protoFrom(pageProto);
        add(`${wsProto}//${host}:5000/ws`);

        // 4) As a last resort, hardcoded localhost:5000
        add('ws://localhost:5000/ws');

        console.log('🌐 WS candidates:', this.candidateUrls);
      }

      // Pick next candidate (round-robin on reconnects)
      const idx = this.lastTriedIndex % this.candidateUrls.length;
      const wsUrl = this.candidateUrls[idx];
      this.lastTriedIndex++;

      console.log('🌐 Attempting WebSocket connection to:', wsUrl);
      console.log('🌐 Environment variables:', {
        VITE_WS_URL: (import.meta as any).env?.VITE_WS_URL,
        VITE_API_URL: (import.meta as any).env?.VITE_API_URL
      });
      console.log('🌐 Current location:', window.location.href);
      console.log('🌐 Candidate index:', idx, 'of', this.candidateUrls.length);
      
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = this.handleOpen.bind(this);
      this.ws.onmessage = this.handleMessage.bind(this);
      this.ws.onclose = this.handleClose.bind(this);
      this.ws.onerror = this.handleError.bind(this);
      
    } catch (error) {
      console.error('WebSocket connection failed:', error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private handleOpen() {
    console.log('WebSocket connected');
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    
    // Start heartbeat
    this.startHeartbeat();
    
    // Authenticate if token is available
    const token = localStorage.getItem('floatchat_token');
    if (token) {
      this.send('auth', { token });
    }
    
    // Notify listeners
    this.emit('connection', { status: 'connected' });
  }

  private handleMessage(event: MessageEvent) {
    try {
      const message: WebSocketMessage = JSON.parse(event.data);
      this.processMessage(message);
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  }

  private handleClose(event: CloseEvent) {
    console.log('WebSocket disconnected:', event.code, event.reason);
    this.isConnecting = false;
    
    // Stop heartbeat
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    
    // Notify listeners
    this.emit('connection', { status: 'disconnected' });
    
    // Attempt to reconnect if not a normal closure
    if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
      this.scheduleReconnect();
    }
  }

  private handleError(error: Event) {
    const errorDetails = {
      type: error.type,
      timestamp: new Date().toISOString(),
      wsUrl: (import.meta as any).env?.VITE_WS_URL || ((): string => {
        const envApi: string | undefined = (import.meta as any).env?.VITE_API_URL;
        try {
          if (envApi) {
            const u = new URL(envApi);
            return `${u.protocol === 'https:' ? 'wss:' : 'ws:'}//${u.host}/ws`;
          }
        } catch {}
        const host = window.location.hostname || 'localhost';
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${proto}//${host}:5000/ws`;
      })(),
      readyState: this.ws?.readyState,
      reconnectAttempts: this.reconnectAttempts
    };
    
    console.error('WebSocket error:', errorDetails);
    console.warn('🔌 WebSocket connection failed - check if backend server is running');
    console.log('💡 Make sure the backend server is running on http://localhost:5000');
    
    this.isConnecting = false;
    this.emit('connection', { status: 'error', error: errorDetails });
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('❌ Reconnection failed: Max reconnection attempts reached');
      console.warn('🔌 WebSocket connection permanently failed - backend server may be down');
      this.emit('connection', { status: 'failed', message: 'Max reconnection attempts reached' });
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`🔄 Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
    
    setTimeout(() => {
      console.log(`🔌 Attempting WebSocket reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      this.connect();
    }, delay);
  }

  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send('ping', {});
      }
    }, 30000); // Send ping every 30 seconds
  }

  private processMessage(message: WebSocketMessage) {
    const { type, data } = message;
    
    switch (type) {
      case 'float_update':
        this.handleFloatUpdate(data as FloatUpdate);
        break;
      case 'data_update':
        this.handleDataUpdate(data as DataUpdate);
        break;
      case 'notification':
        this.handleNotification(data as SystemNotification);
        break;
      case 'pong':
        // Heartbeat response
        break;
      default:
        console.log('Unknown message type:', type);
    }
    
    // Emit to specific listeners
    this.emit(type, data);
  }

  private handleFloatUpdate(update: FloatUpdate) {
    // Update store with new float data
    const store = useAppStore.getState();
    
    // Add activity log
    store.addActivity({
      type: 'float_update',
      message: `Float ${update.wmo} updated position`,
      data: update,
    });
    
    // Emit to listeners
    this.emit('floatUpdate', update);
  }

  private handleDataUpdate(update: DataUpdate) {
    const store = useAppStore.getState();
    
    // Add activity log
    store.addActivity({
      type: 'data_update',
      message: `New data received from float ${update.floatId}`,
      data: update,
    });
    
    // Emit to listeners
    this.emit('dataUpdate', update);
  }

  private handleNotification(notification: SystemNotification) {
    const store = useAppStore.getState();
    
    // Add activity log
    store.addActivity({
      type: 'notification',
      message: notification.message,
      data: notification,
    });
    
    // Emit to listeners
    this.emit('notification', notification);
  }

  public send(type: string, data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const message: WebSocketMessage = {
        type,
        data,
        timestamp: new Date().toISOString(),
      };
      
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected, cannot send message');
    }
  }

  public subscribe(event: string, callback: (data: any) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    
    this.listeners.get(event)!.add(callback);
    
    // Return unsubscribe function
    return () => {
      const eventListeners = this.listeners.get(event);
      if (eventListeners) {
        eventListeners.delete(callback);
        if (eventListeners.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  private emit(event: string, data: any) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in WebSocket event listener:', error);
        }
      });
    }
  }

  public subscribeToFloatUpdates(floatIds: string[], callback: (update: FloatUpdate) => void) {
    // Subscribe to float updates
    const unsubscribe = this.subscribe('floatUpdate', (update: FloatUpdate) => {
      if (floatIds.includes(update.floatId)) {
        callback(update);
      }
    });
    
    // Send subscription message to server
    this.send('subscribe_floats', { floatIds });
    
    return () => {
      unsubscribe();
      this.send('unsubscribe_floats', { floatIds });
    };
  }

  public subscribeToDataUpdates(callback: (update: DataUpdate) => void) {
    return this.subscribe('dataUpdate', callback);
  }

  public subscribeToNotifications(callback: (notification: SystemNotification) => void) {
    return this.subscribe('notification', callback);
  }

  public getConnectionStatus(): 'connecting' | 'connected' | 'disconnected' | 'error' {
    if (!this.ws) return 'disconnected';
    
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
      case WebSocket.CLOSED:
        return 'disconnected';
      default:
        return 'error';
    }
  }

  public disconnect() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    
    this.listeners.clear();
  }

  public reconnect() {
    this.disconnect();
    this.reconnectAttempts = 0;
    this.connect();
  }
}

// Create singleton instance
export const websocketService = new WebSocketService();

import React from 'react';

// React hooks for WebSocket functionality
export const useWebSocket = () => {
  const [connectionStatus, setConnectionStatus] = React.useState(
    websocketService.getConnectionStatus()
  );

  React.useEffect(() => {
    const unsubscribe = websocketService.subscribe('connection', (data) => {
      setConnectionStatus(data.status);
    });

    return unsubscribe;
  }, []);

  return {
    connectionStatus,
    send: websocketService.send.bind(websocketService),
    subscribe: websocketService.subscribe.bind(websocketService),
    disconnect: websocketService.disconnect.bind(websocketService),
    reconnect: websocketService.reconnect.bind(websocketService),
  };
};

export const useFloatUpdates = (floatIds: string[]) => {
  const [updates, setUpdates] = React.useState<FloatUpdate[]>([]);

  React.useEffect(() => {
    if (floatIds.length === 0) return;

    const unsubscribe = websocketService.subscribeToFloatUpdates(
      floatIds,
      (update) => {
        setUpdates(prev => [update, ...prev.slice(0, 99)]); // Keep last 100 updates
      }
    );

    return unsubscribe;
  }, [floatIds]);

  return updates;
};

export const useDataUpdates = () => {
  const [updates, setUpdates] = React.useState<DataUpdate[]>([]);

  React.useEffect(() => {
    const unsubscribe = websocketService.subscribeToDataUpdates((update) => {
      setUpdates(prev => [update, ...prev.slice(0, 99)]); // Keep last 100 updates
    });

    return unsubscribe;
  }, []);

  return updates;
};

export const useNotifications = () => {
  const [notifications, setNotifications] = React.useState<SystemNotification[]>([]);

  React.useEffect(() => {
    const unsubscribe = websocketService.subscribeToNotifications((notification) => {
      setNotifications(prev => [notification, ...prev.slice(0, 49)]); // Keep last 50 notifications
    });

    return unsubscribe;
  }, []);

  const markAsRead = (notificationId: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
    );
  };

  const clearAll = () => {
    setNotifications([]);
  };

  return {
    notifications,
    markAsRead,
    clearAll,
  };
};

export default websocketService;
