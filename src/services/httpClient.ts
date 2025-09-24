/**
 * HTTP Client with retry logic and error handling for ARGO data services
 */

interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
}

interface RequestConfig {
  timeout?: number;
  headers?: Record<string, string>;
  retry?: Partial<RetryConfig>;
  method?: string;
  body?: BodyInit | null;
}

export class HttpClient {
  private defaultRetryConfig: RetryConfig = {
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffFactor: 2
  };

  private defaultTimeout = 30000; // 30 seconds

  /**
   * Make HTTP request with retry logic
   */
  async request<T>(
    url: string, 
    config: RequestConfig = {}
  ): Promise<T> {
    const retryConfig = { ...this.defaultRetryConfig, ...config.retry };
    let lastError: Error = new Error('Unknown error');

    for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(), 
          config.timeout || this.defaultTimeout
        );

        const response = await fetch(url, {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'FloatChat/1.0',
            ...config.headers
          },
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
          return await response.json();
        } else {
          return await response.text() as T;
        }

      } catch (error) {
        lastError = error as Error;
        
        // Don't retry on certain errors
        if (this.isNonRetryableError(error as Error)) {
          throw error;
        }

        // Don't retry on last attempt
        if (attempt === retryConfig.maxRetries) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
          retryConfig.baseDelay * Math.pow(retryConfig.backoffFactor, attempt),
          retryConfig.maxDelay
        );

        console.warn(`Request failed (attempt ${attempt + 1}/${retryConfig.maxRetries + 1}), retrying in ${delay}ms:`, error);
        await this.sleep(delay);
      }
    }

    throw new Error(`Request failed after ${retryConfig.maxRetries + 1} attempts: ${lastError.message}`);
  }

  /**
   * GET request
   */
  async get<T>(url: string, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, config);
  }

  /**
   * POST request
   */
  async post<T>(url: string, data: any, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, {
      ...config,
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'application/json',
        ...config?.headers
      }
    });
  }

  /**
   * Check if error should not be retried
   */
  private isNonRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();
    
    // Don't retry client errors (4xx)
    if (message.includes('http 4')) {
      return true;
    }

    // Don't retry abort errors
    if (message.includes('abort')) {
      return true;
    }

    return false;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
export const httpClient = new HttpClient();
