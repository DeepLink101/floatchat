// Performance monitoring and Web Vitals integration
import React from 'react';
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

interface PerformanceMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private apiEndpoint = '/api/analytics/performance';

  constructor() {
    this.initializeWebVitals();
    this.setupPerformanceObserver();
  }

  /**
   * Initialize Web Vitals monitoring
   */
  private initializeWebVitals() {
    // Cumulative Layout Shift
    getCLS((metric) => {
      this.recordMetric({
        name: 'CLS',
        value: metric.value,
        rating: metric.rating,
        timestamp: Date.now()
      });
    });

    // First Input Delay
    getFID((metric) => {
      this.recordMetric({
        name: 'FID',
        value: metric.value,
        rating: metric.rating,
        timestamp: Date.now()
      });
    });

    // First Contentful Paint
    getFCP((metric) => {
      this.recordMetric({
        name: 'FCP',
        value: metric.value,
        rating: metric.rating,
        timestamp: Date.now()
      });
    });

    // Largest Contentful Paint
    getLCP((metric) => {
      this.recordMetric({
        name: 'LCP',
        value: metric.value,
        rating: metric.rating,
        timestamp: Date.now()
      });
    });

    // Time to First Byte
    getTTFB((metric) => {
      this.recordMetric({
        name: 'TTFB',
        value: metric.value,
        rating: metric.rating,
        timestamp: Date.now()
      });
    });
  }

  /**
   * Setup Performance Observer for additional metrics
   */
  private setupPerformanceObserver() {
    if ('PerformanceObserver' in window) {
      // Navigation timing
      const navObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'navigation') {
            const navEntry = entry as PerformanceNavigationTiming;
            this.recordNavigationMetrics(navEntry);
          }
        }
      });
      navObserver.observe({ entryTypes: ['navigation'] });

      // Resource timing
      const resourceObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'resource') {
            this.recordResourceMetric(entry as PerformanceResourceTiming);
          }
        }
      });
      resourceObserver.observe({ entryTypes: ['resource'] });

      // Long tasks
      const longTaskObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.recordMetric({
            name: 'Long Task',
            value: entry.duration,
            rating: entry.duration > 50 ? 'poor' : 'good',
            timestamp: Date.now()
          });
        }
      });
      longTaskObserver.observe({ entryTypes: ['longtask'] });
    }
  }

  /**
   * Record navigation metrics
   */
  private recordNavigationMetrics(entry: PerformanceNavigationTiming) {
    const metrics = [
      {
        name: 'DNS Lookup',
        value: entry.domainLookupEnd - entry.domainLookupStart,
      },
      {
        name: 'TCP Connection',
        value: entry.connectEnd - entry.connectStart,
      },
      {
        name: 'Request Time',
        value: entry.responseStart - entry.requestStart,
      },
      {
        name: 'Response Time',
        value: entry.responseEnd - entry.responseStart,
      },
      {
        name: 'DOM Processing',
        value: entry.domComplete - entry.domLoading,
      },
    ];

    metrics.forEach(metric => {
      this.recordMetric({
        ...metric,
        rating: this.getRating(metric.name, metric.value),
        timestamp: Date.now()
      });
    });
  }

  /**
   * Record resource loading metrics
   */
  private recordResourceMetric(entry: PerformanceResourceTiming) {
    const duration = entry.responseEnd - entry.startTime;
    
    // Only track significant resources
    if (duration > 100) {
      this.recordMetric({
        name: `Resource: ${this.getResourceType(entry.name)}`,
        value: duration,
        rating: this.getRating('resource', duration),
        timestamp: Date.now()
      });
    }
  }

  /**
   * Get resource type from URL
   */
  private getResourceType(url: string): string {
    if (url.includes('.js')) return 'JavaScript';
    if (url.includes('.css')) return 'CSS';
    if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) return 'Image';
    if (url.includes('/api/')) return 'API';
    return 'Other';
  }

  /**
   * Get performance rating
   */
  private getRating(metricName: string, value: number): 'good' | 'needs-improvement' | 'poor' {
    const thresholds: Record<string, [number, number]> = {
      'DNS Lookup': [50, 200],
      'TCP Connection': [100, 300],
      'Request Time': [200, 500],
      'Response Time': [100, 300],
      'DOM Processing': [500, 1500],
      'resource': [200, 1000],
    };

    const [good, poor] = thresholds[metricName] || [100, 300];
    
    if (value <= good) return 'good';
    if (value <= poor) return 'needs-improvement';
    return 'poor';
  }

  /**
   * Record performance metric
   */
  private recordMetric(metric: PerformanceMetric) {
    this.metrics.push(metric);
    
    // Send to analytics if poor performance detected
    if (metric.rating === 'poor') {
      this.sendMetricToAnalytics(metric);
    }

    // Keep only last 100 metrics
    if (this.metrics.length > 100) {
      this.metrics = this.metrics.slice(-100);
    }
  }

  /**
   * Send metric to analytics endpoint
   */
  private async sendMetricToAnalytics(metric: PerformanceMetric) {
    try {
      await fetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...metric,
          userAgent: navigator.userAgent,
          url: window.location.href,
          timestamp: Date.now(),
        }),
      });
    } catch (error) {
      console.warn('Failed to send performance metric:', error);
    }
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary() {
    const summary = {
      totalMetrics: this.metrics.length,
      goodMetrics: this.metrics.filter(m => m.rating === 'good').length,
      needsImprovementMetrics: this.metrics.filter(m => m.rating === 'needs-improvement').length,
      poorMetrics: this.metrics.filter(m => m.rating === 'poor').length,
      averageValues: {} as Record<string, number>,
    };

    // Calculate averages for each metric type
    const metricGroups = this.metrics.reduce((groups, metric) => {
      if (!groups[metric.name]) groups[metric.name] = [];
      groups[metric.name].push(metric.value);
      return groups;
    }, {} as Record<string, number[]>);

    Object.entries(metricGroups).forEach(([name, values]) => {
      summary.averageValues[name] = values.reduce((a, b) => a + b, 0) / values.length;
    });

    return summary;
  }

  /**
   * Monitor component performance
   */
  measureComponentRender<T>(componentName: string, renderFn: () => T): T {
    const startTime = performance.now();
    const result = renderFn();
    const endTime = performance.now();
    
    this.recordMetric({
      name: `Component: ${componentName}`,
      value: endTime - startTime,
      rating: this.getRating('component', endTime - startTime),
      timestamp: Date.now()
    });

    return result;
  }

  /**
   * Monitor API call performance
   */
  async measureApiCall<T>(apiName: string, apiCall: () => Promise<T>): Promise<T> {
    const startTime = performance.now();
    
    try {
      const result = await apiCall();
      const endTime = performance.now();
      
      this.recordMetric({
        name: `API: ${apiName}`,
        value: endTime - startTime,
        rating: this.getRating('api', endTime - startTime),
        timestamp: Date.now()
      });

      return result;
    } catch (error) {
      const endTime = performance.now();
      
      this.recordMetric({
        name: `API Error: ${apiName}`,
        value: endTime - startTime,
        rating: 'poor',
        timestamp: Date.now()
      });

      throw error;
    }
  }
}

// Create singleton instance
export const performanceMonitor = new PerformanceMonitor();

// React hook for performance monitoring
export const usePerformanceMonitor = () => {
  const measureRender = function<T>(componentName: string, renderFn: () => T): T {
    return performanceMonitor.measureComponentRender(componentName, renderFn);
  };

  const measureApi = async function<T>(apiName: string, apiCall: () => Promise<T>): Promise<T> {
    return performanceMonitor.measureApiCall(apiName, apiCall);
  };

  const getSummary = () => {
    return performanceMonitor.getPerformanceSummary();
  };

  return {
    measureRender,
    measureApi,
    getSummary,
  };
};

// Image lazy loading utility
export class ImageOptimizer {
  private observer: IntersectionObserver | null = null;
  private imageCache = new Map<string, HTMLImageElement>();

  constructor() {
    this.setupIntersectionObserver();
  }

  private setupIntersectionObserver() {
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const img = entry.target as HTMLImageElement;
              this.loadImage(img);
              this.observer?.unobserve(img);
            }
          });
        },
        {
          rootMargin: '50px 0px',
          threshold: 0.01,
        }
      );
    }
  }

  /**
   * Setup lazy loading for an image
   */
  setupLazyLoading(img: HTMLImageElement, src: string) {
    if (this.observer) {
      img.dataset.src = src;
      img.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"%3E%3C/svg%3E';
      this.observer.observe(img);
    } else {
      // Fallback for browsers without IntersectionObserver
      img.src = src;
    }
  }

  /**
   * Load image with caching
   */
  private async loadImage(img: HTMLImageElement) {
    const src = img.dataset.src;
    if (!src) return;

    try {
      // Check cache first
      if (this.imageCache.has(src)) {
        const cachedImg = this.imageCache.get(src)!;
        img.src = cachedImg.src;
        return;
      }

      // Load and cache image
      const newImg = new Image();
      newImg.onload = () => {
        img.src = newImg.src;
        this.imageCache.set(src, newImg);
      };
      newImg.onerror = () => {
        img.src = '/images/placeholder.png'; // Fallback image
      };
      newImg.src = src;

    } catch (error) {
      console.warn('Failed to load image:', src, error);
      img.src = '/images/placeholder.png';
    }
  }

  /**
   * Preload critical images
   */
  preloadImages(urls: string[]) {
    urls.forEach(url => {
      if (!this.imageCache.has(url)) {
        const img = new Image();
        img.onload = () => this.imageCache.set(url, img);
        img.src = url;
      }
    });
  }

  /**
   * Clear image cache
   */
  clearCache() {
    this.imageCache.clear();
  }
}

// Create singleton instance
export const imageOptimizer = new ImageOptimizer();

// React component for optimized images
export const OptimizedImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  lazy?: boolean;
}> = ({ src, alt, className, lazy = true }) => {
  const imgRef = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    if (imgRef.current && lazy) {
      imageOptimizer.setupLazyLoading(imgRef.current, src);
    }
  }, [src, lazy]);

  return (
    <img
      ref={imgRef}
      src={lazy ? undefined : src}
      alt={alt}
      className={className}
      loading={lazy ? 'lazy' : 'eager'}
    />
  );
};
