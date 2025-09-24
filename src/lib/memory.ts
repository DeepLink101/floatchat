/**
 * Memory Management Service
 * Provides in-memory storage and retrieval for application data
 */

export interface MemoryItem {
  id: string;
  key: string;
  value: any;
  timestamp: Date;
  ttl?: number; // Time to live in milliseconds
  metadata?: Record<string, any>;
}

export interface MemoryOptions {
  maxSize?: number;
  defaultTTL?: number;
  cleanupInterval?: number;
}

export class MemoryService {
  private storage: Map<string, MemoryItem> = new Map();
  private maxSize: number;
  private defaultTTL: number;
  private cleanupInterval: number;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(options: MemoryOptions = {}) {
    this.maxSize = options.maxSize || 1000;
    this.defaultTTL = options.defaultTTL || 3600000; // 1 hour default
    this.cleanupInterval = options.cleanupInterval || 300000; // 5 minutes

    // Start cleanup timer
    this.startCleanup();
  }

  /**
   * Store an item in memory
   */
  set(key: string, value: any, ttl?: number, metadata?: Record<string, any>): void {
    const id = this.generateId();
    const item: MemoryItem = {
      id,
      key,
      value,
      timestamp: new Date(),
      ttl: ttl || this.defaultTTL,
      metadata
    };

    // Remove oldest items if at capacity
    if (this.storage.size >= this.maxSize) {
      this.evictOldest();
    }

    this.storage.set(key, item);
  }

  /**
   * Retrieve an item from memory
   */
  get<T = any>(key: string): T | null {
    const item = this.storage.get(key);
    
    if (!item) {
      return null;
    }

    // Check if item has expired
    if (this.isExpired(item)) {
      this.storage.delete(key);
      return null;
    }

    return item.value as T;
  }

  /**
   * Check if a key exists in memory
   */
  has(key: string): boolean {
    const item = this.storage.get(key);
    
    if (!item) {
      return false;
    }

    if (this.isExpired(item)) {
      this.storage.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Delete an item from memory
   */
  delete(key: string): boolean {
    return this.storage.delete(key);
  }

  /**
   * Clear all items from memory
   */
  clear(): void {
    this.storage.clear();
  }

  /**
   * Get all keys in memory
   */
  keys(): string[] {
    this.cleanup(); // Clean expired items first
    return Array.from(this.storage.keys());
  }

  /**
   * Get memory statistics
   */
  getStats() {
    let expiredCount = 0;
    let totalSize = 0;

    for (const item of this.storage.values()) {
      if (this.isExpired(item)) {
        expiredCount++;
      }
      totalSize += this.estimateSize(item.value);
    }

    return {
      totalItems: this.storage.size,
      expiredItems: expiredCount,
      activeItems: this.storage.size - expiredCount,
      estimatedSize: totalSize,
      maxSize: this.maxSize,
      utilizationPercent: (this.storage.size / this.maxSize) * 100
    };
  }

  /**
   * Get items by pattern
   */
  getByPattern(pattern: RegExp): Array<{ key: string; value: any; metadata?: Record<string, any> }> {
    const results: Array<{ key: string; value: any; metadata?: Record<string, any> }> = [];
    
    for (const [key, item] of this.storage.entries()) {
      if (pattern.test(key) && !this.isExpired(item)) {
        results.push({
          key,
          value: item.value,
          metadata: item.metadata
        });
      }
    }

    return results;
  }

  /**
   * Update TTL for an existing item
   */
  updateTTL(key: string, ttl: number): boolean {
    const item = this.storage.get(key);
    
    if (!item || this.isExpired(item)) {
      return false;
    }

    item.ttl = ttl;
    item.timestamp = new Date(); // Reset timestamp
    return true;
  }

  /**
   * Get item with metadata
   */
  getWithMetadata(key: string): { value: any; metadata?: Record<string, any>; timestamp: Date } | null {
    const item = this.storage.get(key);
    
    if (!item || this.isExpired(item)) {
      return null;
    }

    return {
      value: item.value,
      metadata: item.metadata,
      timestamp: item.timestamp
    };
  }

  /**
   * Batch operations
   */
  setMany(items: Array<{ key: string; value: any; ttl?: number; metadata?: Record<string, any> }>): void {
    for (const item of items) {
      this.set(item.key, item.value, item.ttl, item.metadata);
    }
  }

  getMany<T = any>(keys: string[]): Array<{ key: string; value: T | null }> {
    return keys.map(key => ({
      key,
      value: this.get<T>(key)
    }));
  }

  deleteMany(keys: string[]): number {
    let deletedCount = 0;
    for (const key of keys) {
      if (this.delete(key)) {
        deletedCount++;
      }
    }
    return deletedCount;
  }

  /**
   * Private helper methods
   */
  private generateId(): string {
    return `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private isExpired(item: MemoryItem): boolean {
    if (!item.ttl) {
      return false;
    }
    
    const now = Date.now();
    const itemTime = item.timestamp.getTime();
    return (now - itemTime) > item.ttl;
  }

  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, item] of this.storage.entries()) {
      if (item.timestamp.getTime() < oldestTime) {
        oldestTime = item.timestamp.getTime();
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.storage.delete(oldestKey);
    }
  }

  private cleanup(): void {
    const expiredKeys: string[] = [];
    
    for (const [key, item] of this.storage.entries()) {
      if (this.isExpired(item)) {
        expiredKeys.push(key);
      }
    }

    for (const key of expiredKeys) {
      this.storage.delete(key);
    }
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.cleanupInterval);
  }

  private estimateSize(value: any): number {
    try {
      return JSON.stringify(value).length * 2; // Rough estimate in bytes
    } catch {
      return 0;
    }
  }

  /**
   * Destroy the memory service
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.storage.clear();
  }
}

// Create default memory service instance
export const memoryService = new MemoryService({
  maxSize: 1000,
  defaultTTL: 3600000, // 1 hour
  cleanupInterval: 300000 // 5 minutes
});

// Export convenience functions
export const setMemory = (key: string, value: any, ttl?: number, metadata?: Record<string, any>) => {
  memoryService.set(key, value, ttl, metadata);
};

export const getMemory = <T = any>(key: string): T | null => {
  return memoryService.get<T>(key);
};

export const hasMemory = (key: string): boolean => {
  return memoryService.has(key);
};

export const deleteMemory = (key: string): boolean => {
  return memoryService.delete(key);
};

export const clearMemory = (): void => {
  memoryService.clear();
};

export const getMemoryStats = () => {
  return memoryService.getStats();
};

// Memory categories for different types of data
export const MemoryCategories = {
  NETCDF_CACHE: 'netcdf_cache',
  ARGO_DATA: 'argo_data',
  USER_SESSIONS: 'user_sessions',
  API_RESPONSES: 'api_responses',
  CHART_DATA: 'chart_data',
  SEARCH_RESULTS: 'search_results',
  TEMP_DATA: 'temp_data'
} as const;

export type MemoryCategory = typeof MemoryCategories[keyof typeof MemoryCategories];

// Helper functions for categorized memory
export const setCategorizedMemory = (category: MemoryCategory, key: string, value: any, ttl?: number) => {
  const fullKey = `${category}:${key}`;
  memoryService.set(fullKey, value, ttl, { category });
};

export const getCategorizedMemory = <T = any>(category: MemoryCategory, key: string): T | null => {
  const fullKey = `${category}:${key}`;
  return memoryService.get<T>(fullKey);
};

export const clearCategorizedMemory = (category: MemoryCategory): number => {
  const pattern = new RegExp(`^${category}:`);
  const items = memoryService.getByPattern(pattern);
  return memoryService.deleteMany(items.map(item => item.key));
};

// Alias for create_memory (used by netcdfIngestionService)
export const create_memory = setMemory;

export default memoryService;
