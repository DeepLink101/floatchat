import { useQuery, useMutation, useQueryClient } from 'react-query';
import { floatApi } from '@/services/api';
import { ArgoFloat, ApiResponse } from '@/types';
import { useToast } from './use-toast';

// Query keys
const QUERY_KEYS = {
  floats: 'floats',
  float: 'float',
  floatStats: 'floatStats',
} as const;

// Hook for fetching floats with filtering and pagination
export const useFloats = (params?: {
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
}) => {
  return useQuery(
    [QUERY_KEYS.floats, params],
    () => floatApi.getFloats(params),
    {
      keepPreviousData: true,
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
    }
  );
};

// Hook for fetching a specific float
export const useFloat = (identifier: string, enabled: boolean = true) => {
  return useQuery(
    [QUERY_KEYS.float, identifier],
    () => floatApi.getFloat(identifier),
    {
      enabled: enabled && !!identifier,
      staleTime: 10 * 60 * 1000, // 10 minutes
      cacheTime: 30 * 60 * 1000, // 30 minutes
    }
  );
};

// Hook for fetching float statistics
export const useFloatStats = (id: string, enabled: boolean = true) => {
  return useQuery(
    [QUERY_KEYS.floatStats, id],
    () => floatApi.getFloatStats(id),
    {
      enabled: enabled && !!id,
      staleTime: 15 * 60 * 1000, // 15 minutes
      cacheTime: 60 * 60 * 1000, // 1 hour
    }
  );
};

// Hook for creating a new float
export const useCreateFloat = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation(
    (floatData: Partial<ArgoFloat>) => floatApi.createFloat(floatData),
    {
      onSuccess: (data) => {
        // Invalidate and refetch floats list
        queryClient.invalidateQueries([QUERY_KEYS.floats]);
        
        toast({
          title: 'Success',
          description: `Float ${data.data.wmo} created successfully`,
        });
      },
      onError: (error: any) => {
        toast({
          title: 'Error',
          description: error.response?.data?.message || 'Failed to create float',
          variant: 'destructive',
        });
      },
    }
  );
};

// Hook for updating a float
export const useUpdateFloat = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation(
    ({ id, updates }: { id: string; updates: Partial<ArgoFloat> }) =>
      floatApi.updateFloat(id, updates),
    {
      onSuccess: (data, variables) => {
        // Update the specific float in cache
        queryClient.setQueryData(
          [QUERY_KEYS.float, variables.id],
          (oldData: ApiResponse<ArgoFloat> | undefined) => {
            if (oldData) {
              return {
                ...oldData,
                data: data.data,
              };
            }
            return data;
          }
        );

        // Invalidate related queries
        queryClient.invalidateQueries([QUERY_KEYS.floats]);
        queryClient.invalidateQueries([QUERY_KEYS.floatStats, variables.id]);

        toast({
          title: 'Success',
          description: `Float ${data.data.wmo} updated successfully`,
        });
      },
      onError: (error: any) => {
        toast({
          title: 'Error',
          description: error.response?.data?.message || 'Failed to update float',
          variant: 'destructive',
        });
      },
    }
  );
};

// Hook for deleting a float
export const useDeleteFloat = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation(
    (id: string) => floatApi.deleteFloat(id),
    {
      onSuccess: (_, id) => {
        // Remove from cache
        queryClient.removeQueries([QUERY_KEYS.float, id]);
        queryClient.removeQueries([QUERY_KEYS.floatStats, id]);
        
        // Invalidate floats list
        queryClient.invalidateQueries([QUERY_KEYS.floats]);

        toast({
          title: 'Success',
          description: 'Float deleted successfully',
        });
      },
      onError: (error: any) => {
        toast({
          title: 'Error',
          description: error.response?.data?.message || 'Failed to delete float',
          variant: 'destructive',
        });
      },
    }
  );
};

// Hook for real-time float updates
export const useFloatUpdates = (floatId?: string) => {
  const queryClient = useQueryClient();

  const startListening = () => {
    if (!floatId) return;

    // In a real implementation, this would connect to WebSocket or SSE
    const interval = setInterval(() => {
      // Refetch float data periodically
      queryClient.invalidateQueries([QUERY_KEYS.float, floatId]);
      queryClient.invalidateQueries([QUERY_KEYS.floatStats, floatId]);
    }, 30000); // Every 30 seconds

    return () => clearInterval(interval);
  };

  return { startListening };
};

// Hook for bulk operations on floats
export const useBulkFloatOperations = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateMultipleFloats = useMutation(
    async (operations: Array<{ id: string; updates: Partial<ArgoFloat> }>) => {
      const results = await Promise.allSettled(
        operations.map(({ id, updates }) => floatApi.updateFloat(id, updates))
      );
      return results;
    },
    {
      onSuccess: (results) => {
        const successful = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;

        queryClient.invalidateQueries([QUERY_KEYS.floats]);

        toast({
          title: 'Bulk Update Complete',
          description: `${successful} floats updated successfully${failed > 0 ? `, ${failed} failed` : ''}`,
        });
      },
      onError: () => {
        toast({
          title: 'Error',
          description: 'Bulk update failed',
          variant: 'destructive',
        });
      },
    }
  );

  return { updateMultipleFloats };
};

// Hook for float search and filtering
export const useFloatSearch = () => {
  const queryClient = useQueryClient();

  const searchFloats = async (searchTerm: string) => {
    // Search in cached data first
    const cachedData = queryClient.getQueriesData([QUERY_KEYS.floats]);
    
    if (cachedData.length > 0) {
      const allFloats = cachedData.flatMap(([, data]) => 
        (data as ApiResponse<ArgoFloat[]>)?.data || []
      );
      
      return allFloats.filter(float =>
        float.wmo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        float.platform?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // If no cached data, fetch with search parameters
    const result = await floatApi.getFloats({ wmo: searchTerm });
    return result.data;
  };

  return { searchFloats };
};

// Hook for float data export
export const useFloatExport = () => {
  const { toast } = useToast();

  const exportFloats = useMutation(
    async (params: {
      floatIds: string[];
      format: 'csv' | 'json';
      includeProfiles?: boolean;
    }) => {
      // This would call a specialized export endpoint
      // For now, we'll use the existing data export
      const { floatIds, format } = params;
      
      // Export data for each float
      const exportPromises = floatIds.map(async (floatId) => {
        const floatData = await floatApi.getFloat(floatId);
        return floatData.data;
      });

      const floats = await Promise.all(exportPromises);
      
      // Convert to desired format
      if (format === 'csv') {
        const csv = convertFloatsToCSV(floats);
        downloadCSV(csv, 'floats_export.csv');
      } else {
        const json = JSON.stringify(floats, null, 2);
        downloadJSON(json, 'floats_export.json');
      }

      return floats;
    },
    {
      onSuccess: (data) => {
        toast({
          title: 'Export Complete',
          description: `${data.length} floats exported successfully`,
        });
      },
      onError: () => {
        toast({
          title: 'Export Failed',
          description: 'Failed to export float data',
          variant: 'destructive',
        });
      },
    }
  );

  return { exportFloats };
};

// Utility functions
const convertFloatsToCSV = (floats: ArgoFloat[]): string => {
  const headers = ['WMO', 'Platform', 'Latitude', 'Longitude', 'Status', 'Deployment Date'];
  const rows = floats.map(float => [
    float.wmo,
    float.platform || '',
    float.latitude?.toString() || '',
    float.longitude?.toString() || '',
    float.status,
    float.date || ''
  ]);

  return [headers, ...rows].map(row => row.join(',')).join('\n');
};

const downloadCSV = (csv: string, filename: string) => {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

const downloadJSON = (json: string, filename: string) => {
  const blob = new Blob([json], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
