import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { ApiResponse, ArgoFloat, OceanProfile, ChatMessage, ChatSession } from '@/types';

// Create axios instance with base configuration
// Normalize base so that it always ends with exactly one '/api'
const rawBase = (import.meta as any).env?.VITE_API_URL as string | undefined;
let normalizedBase = rawBase ? rawBase.replace(/\/$/, '') : 'http://localhost:5000';
if (!normalizedBase) {
  normalizedBase = 'http://localhost:5000';
}
// If base already ends with '/api', keep it; otherwise append '/api'
if (!/\/api$/.test(normalizedBase)) {
  normalizedBase = `${normalizedBase}/api`;
}

const api: AxiosInstance = axios.create({
  baseURL: normalizedBase,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('floatchat_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('floatchat_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Float API endpoints
export const floatApi = {
  // Get all floats with filtering and pagination
  getFloats: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    wmo?: string;
    minLat?: number;
    maxLat?: number;
    minLng?: number;
    maxLng?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<ArgoFloat[]>> => {
    const response = await api.get('/floats', { params });
    return response.data;
  },

  // Get specific float by ID or WMO
  getFloat: async (identifier: string): Promise<ApiResponse<ArgoFloat>> => {
    const response = await api.get(`/floats/${identifier}`);
    return response.data;
  },

  // Get float statistics
  getFloatStats: async (id: string): Promise<ApiResponse<any>> => {
    const response = await api.get(`/floats/${id}/stats`);
    return response.data;
  },

  // Create new float
  createFloat: async (floatData: Partial<ArgoFloat>): Promise<ApiResponse<ArgoFloat>> => {
    const response = await api.post('/floats', floatData);
    return response.data;
  },

  // Update float
  updateFloat: async (id: string, updates: Partial<ArgoFloat>): Promise<ApiResponse<ArgoFloat>> => {
    const response = await api.put(`/floats/${id}`, updates);
    return response.data;
  },

  // Delete float
  deleteFloat: async (id: string): Promise<ApiResponse<void>> => {
    const response = await api.delete(`/floats/${id}`);
    return response.data;
  },
};

// Data API endpoints
export const dataApi = {
  // Get measurements with advanced filtering
  getMeasurements: async (params?: {
    page?: number;
    limit?: number;
    floatId?: string;
    parameter?: string;
    minDepth?: number;
    maxDepth?: number;
    minLat?: number;
    maxLat?: number;
    minLng?: number;
    maxLng?: number;
    startDate?: string;
    endDate?: string;
    qualityFlag?: number;
  }): Promise<ApiResponse<any[]>> => {
    const response = await api.get('/data/measurements', { params });
    return response.data;
  },

  // Get aggregated statistics
  getStatistics: async (params?: {
    parameter?: string;
    aggregation?: string;
    minLat?: number;
    maxLat?: number;
    minLng?: number;
    maxLng?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<any[]>> => {
    const response = await api.get('/data/statistics', { params });
    return response.data;
  },

  // Get specific profile
  getProfile: async (profileId: string): Promise<ApiResponse<OceanProfile>> => {
    const response = await api.get(`/data/profiles/${profileId}`);
    return response.data;
  },

  // Export data
  exportData: async (params: {
    format: 'csv' | 'json' | 'netcdf';
    floatId?: string;
    parameter?: string;
    startDate?: string;
    endDate?: string;
    maxRecords?: number;
  }): Promise<Blob> => {
    const response = await api.get('/data/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  // Start real-time data stream
  createDataStream: (params?: {
    floatId?: string;
    parameter?: string;
  }): EventSource => {
    const url = new URL('/data/stream', api.defaults.baseURL);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value) url.searchParams.append(key, value.toString());
      });
    }
    return new EventSource(url.toString());
  },
};

// AI API endpoints
export const aiApi = {
  // Send chat message
  sendMessage: async (data: {
    message: string;
    sessionId?: string;
    context?: any;
  }): Promise<ApiResponse<{
    message: string;
    sessionId: string;
    metadata?: any;
  }>> => {
    const response = await api.post('/ai/chat', data);
    return response.data;
  },

  // Send Groq chat message (server proxies to Groq using GROQ_API_KEY)
  sendGroqMessage: async (data: {
    message?: string;
    messages?: { role: 'system' | 'user' | 'assistant'; content: string }[];
    model?: string;
    temperature?: number;
    max_tokens?: number;
  }): Promise<ApiResponse<{ response: string; model: string; usage?: any }>> => {
    const response = await api.post('/ai/groq/chat', data);
    return response.data;
  },

  // Generate embeddings
  generateEmbeddings: async (data: {
    text: string;
    cacheKey?: string;
  }): Promise<ApiResponse<{
    embedding: number[];
    cached: boolean;
  }>> => {
    const response = await api.post('/ai/embeddings', data);
    return response.data;
  },

  // Analyze data with AI
  analyzeData: async (data: {
    dataType: string;
    parameters: string[];
    spatialBounds?: any;
    temporalRange?: any;
    analysisType?: string;
  }): Promise<ApiResponse<{
    analysis: string;
    dataPoints: number;
    parameters: string[];
    analysisType: string;
    metadata: any;
  }>> => {
    const response = await api.post('/ai/analyze', data);
    return response.data;
  },

  // Get chat session
  getSession: async (sessionId: string): Promise<ApiResponse<ChatSession>> => {
    const response = await api.get(`/ai/sessions/${sessionId}`);
    return response.data;
  },

  // Generate insights
  generateInsights: async (data: {
    floatId?: string;
    timeRange?: string;
  }): Promise<ApiResponse<{
    insights: string[];
    recommendations: string[];
  }>> => {
    const response = await api.post('/ai/insights', data);
    return response.data;
  },
};

// Auth API endpoints
export const authApi = {
  // Register new user
  register: async (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    organization?: string;
  }): Promise<ApiResponse<{
    user: any;
    token: string;
  }>> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  // Login user
  login: async (data: {
    email: string;
    password: string;
  }): Promise<ApiResponse<{
    user: any;
    token: string;
  }>> => {
    const response = await api.post('/auth/login', data);
    return response.data;
  },

  // Refresh token
  refreshToken: async (): Promise<ApiResponse<{
    token: string;
  }>> => {
    const response = await api.post('/auth/refresh');
    return response.data;
  },

  // Logout
  logout: async (): Promise<ApiResponse<void>> => {
    const response = await api.post('/auth/logout');
    return response.data;
  },

  // Get user profile
  getProfile: async (): Promise<ApiResponse<any>> => {
    const response = await api.get('/auth/profile');
    return response.data;
  },

  // Update profile
  updateProfile: async (data: {
    firstName?: string;
    lastName?: string;
    organization?: string;
  }): Promise<ApiResponse<any>> => {
    const response = await api.put('/auth/profile', data);
    return response.data;
  },

  // Change password
  changePassword: async (data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiResponse<void>> => {
    const response = await api.put('/auth/password', data);
    return response.data;
  },

  // Forgot password
  forgotPassword: async (data: {
    email: string;
  }): Promise<ApiResponse<void>> => {
    const response = await api.post('/auth/forgot-password', data);
    return response.data;
  },
};

// Utility functions
export const apiUtils = {
  // Check if API is healthy
  healthCheck: async (): Promise<boolean> => {
    try {
      const response = await axios.get(`${api.defaults.baseURL?.replace('/api', '')}/health`);
      return response.status === 200;
    } catch {
      return false;
    }
  },

  // Upload file
  uploadFile: async (file: File, endpoint: string): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post(endpoint, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Download file
  downloadFile: async (url: string, filename: string): Promise<void> => {
    const response = await api.get(url, {
      responseType: 'blob',
    });

    const blob = new Blob([response.data]);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },
};

export default api;
