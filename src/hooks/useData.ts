import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useState, useCallback, useEffect, useRef } from 'react';
import { dataApi } from '@/services/api';
import { DataFilter, TimeSeriesData, ChartDataPoint } from '@/types';
import { useToast } from './use-toast';

// Query keys
const QUERY_KEYS = {
  measurements: 'measurements',
  statistics: 'statistics',
  profile: 'profile',
  dataStream: 'dataStream',
} as const;

// Hook for fetching measurements with advanced filtering
export const useMeasurements = (params?: {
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
}) => {
  return useQuery(
    [QUERY_KEYS.measurements, params],
    () => dataApi.getMeasurements(params),
    {
      keepPreviousData: true,
      staleTime: 2 * 60 * 1000, // 2 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
    }
  );
};

// Hook for fetching aggregated statistics
export const useStatistics = (params?: {
  parameter?: string;
  aggregation?: string;
  minLat?: number;
  maxLat?: number;
  minLng?: number;
  maxLng?: number;
  startDate?: string;
  endDate?: string;
}) => {
  return useQuery(
    [QUERY_KEYS.statistics, params],
    () => dataApi.getStatistics(params),
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 30 * 60 * 1000, // 30 minutes
      refetchOnWindowFocus: false,
    }
  );
};

// Hook for fetching a specific profile
export const useProfile = (profileId: string, enabled: boolean = true) => {
  return useQuery(
    [QUERY_KEYS.profile, profileId],
    () => dataApi.getProfile(profileId),
    {
      enabled: enabled && !!profileId,
      staleTime: 15 * 60 * 1000, // 15 minutes
      cacheTime: 60 * 60 * 1000, // 1 hour
    }
  );
};

// Hook for data export functionality
export const useDataExport = () => {
  const { toast } = useToast();

  const exportData = useMutation(
    (params: {
      format: 'csv' | 'json' | 'netcdf';
      floatId?: string;
      parameter?: string;
      startDate?: string;
      endDate?: string;
      maxRecords?: number;
    }) => dataApi.exportData(params),
    {
      onSuccess: (blob, variables) => {
        // Create download link
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ocean_data_${Date.now()}.${variables.format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        toast({
          title: 'Export Complete',
          description: `Data exported successfully as ${variables.format.toUpperCase()}`,
        });
      },
      onError: (error: any) => {
        toast({
          title: 'Export Failed',
          description: error.response?.data?.message || 'Failed to export data',
          variant: 'destructive',
        });
      },
    }
  );

  return { exportData };
};

// Hook for real-time data streaming
export const useDataStream = (params?: {
  floatId?: string;
  parameter?: string;
}) => {
  const [streamData, setStreamData] = useState<any[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const startStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    try {
      const eventSource = dataApi.createDataStream(params);
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        setIsConnected(true);
        setError(null);
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'data') {
            setStreamData(prev => [...prev, ...data.measurements]);
          } else if (data.type === 'error') {
            setError(data.message);
          }
        } catch (err) {
          console.error('Failed to parse stream data:', err);
        }
      };

      eventSource.onerror = () => {
        setIsConnected(false);
        setError('Connection lost');
      };

    } catch (err) {
      setError('Failed to start stream');
    }
  }, [params]);

  const stopStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const clearStreamData = useCallback(() => {
    setStreamData([]);
  }, []);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  return {
    streamData,
    isConnected,
    error,
    startStream,
    stopStream,
    clearStreamData,
  };
};

// Hook for data filtering and search
export const useDataFilter = () => {
  const [filters, setFilters] = useState<DataFilter>({
    dateRange: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      end: new Date(),
    },
    parameters: ['temperature', 'salinity'],
  });

  const updateFilter = useCallback((key: keyof DataFilter, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        end: new Date(),
      },
      parameters: ['temperature', 'salinity'],
    });
  }, []);

  const applyFilters = useCallback((baseParams: any) => {
    const filteredParams = { ...baseParams };

    if (filters.dateRange) {
      filteredParams.startDate = filters.dateRange.start.toISOString();
      filteredParams.endDate = filters.dateRange.end.toISOString();
    }

    if (filters.bounds) {
      filteredParams.minLat = filters.bounds.south;
      filteredParams.maxLat = filters.bounds.north;
      filteredParams.minLng = filters.bounds.west;
      filteredParams.maxLng = filters.bounds.east;
    }

    if (filters.parameters && filters.parameters.length > 0) {
      filteredParams.parameter = filters.parameters[0]; // API typically accepts one parameter
    }

    if (filters.floatTypes && filters.floatTypes.length > 0) {
      filteredParams.floatType = filters.floatTypes[0];
    }

    if (filters.dataQuality && filters.dataQuality.length > 0) {
      filteredParams.qualityFlag = filters.dataQuality.includes('A') ? 1 : 2;
    }

    return filteredParams;
  }, [filters]);

  return {
    filters,
    updateFilter,
    resetFilters,
    applyFilters,
  };
};

// Hook for data visualization helpers
export const useDataVisualization = () => {
  const processTimeSeriesData = useCallback((
    data: any[],
    parameter: string
  ): TimeSeriesData[] => {
    return data
      .filter(item => item[parameter] !== null && item[parameter] !== undefined)
      .map(item => ({
        timestamp: new Date(item.profile_date || item.date),
        value: item[parameter],
        parameter,
        unit: getParameterUnit(parameter),
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, []);

  const processDepthProfileData = useCallback((
    measurements: any[]
  ): ChartDataPoint[] => {
    return measurements
      .filter(m => m.depth !== null && m.temperature !== null)
      .map(m => ({
        x: m.temperature,
        y: -m.depth, // Negative for depth (y-axis goes down)
        label: `${m.temperature}°C at ${m.depth}m`,
      }))
      .sort((a, b) => b.y - a.y); // Sort by depth (deepest first)
  }, []);

  const processScatterPlotData = useCallback((
    data: any[],
    xParameter: string,
    yParameter: string
  ): ChartDataPoint[] => {
    return data
      .filter(item => 
        item[xParameter] !== null && 
        item[yParameter] !== null
      )
      .map(item => ({
        x: item[xParameter],
        y: item[yParameter],
        label: `${xParameter}: ${item[xParameter]}, ${yParameter}: ${item[yParameter]}`,
      }));
  }, []);

  const calculateStatistics = useCallback((values: number[]) => {
    if (values.length === 0) return null;

    const sorted = [...values].sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    
    const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    return {
      count: values.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean,
      median: sorted[Math.floor(sorted.length / 2)],
      stdDev,
      q25: sorted[Math.floor(sorted.length * 0.25)],
      q75: sorted[Math.floor(sorted.length * 0.75)],
    };
  }, []);

  return {
    processTimeSeriesData,
    processDepthProfileData,
    processScatterPlotData,
    calculateStatistics,
  };
};

// Hook for data quality assessment
export const useDataQuality = () => {
  const assessQuality = useCallback((measurements: any[]) => {
    const qualityAssessment = {
      totalMeasurements: measurements.length,
      goodQuality: 0,
      questionableQuality: 0,
      badQuality: 0,
      missingData: 0,
      qualityScore: 0,
    };

    measurements.forEach(measurement => {
      const qcFlags = [
        measurement.temperature_qc,
        measurement.salinity_qc,
        measurement.pressure_qc,
      ].filter(flag => flag !== undefined);

      if (qcFlags.length === 0) {
        qualityAssessment.missingData++;
        return;
      }

      const maxQC = Math.max(...qcFlags.map(flag => parseInt(flag) || 9));

      if (maxQC <= 1) {
        qualityAssessment.goodQuality++;
      } else if (maxQC <= 2) {
        qualityAssessment.questionableQuality++;
      } else {
        qualityAssessment.badQuality++;
      }
    });

    // Calculate overall quality score (0-100)
    qualityAssessment.qualityScore = Math.round(
      (qualityAssessment.goodQuality / qualityAssessment.totalMeasurements) * 100
    );

    return qualityAssessment;
  }, []);

  const getQualityColor = useCallback((qualityScore: number) => {
    if (qualityScore >= 90) return 'green';
    if (qualityScore >= 70) return 'yellow';
    if (qualityScore >= 50) return 'orange';
    return 'red';
  }, []);

  const getQualityLabel = useCallback((qualityScore: number) => {
    if (qualityScore >= 90) return 'Excellent';
    if (qualityScore >= 70) return 'Good';
    if (qualityScore >= 50) return 'Fair';
    return 'Poor';
  }, []);

  return {
    assessQuality,
    getQualityColor,
    getQualityLabel,
  };
};

// Hook for data comparison
export const useDataComparison = () => {
  const compareProfiles = useCallback((
    profile1: any,
    profile2: any,
    parameter: string
  ) => {
    const measurements1 = profile1.measurements || [];
    const measurements2 = profile2.measurements || [];

    // Find common depth levels
    const depths1 = measurements1.map((m: any) => m.depth);
    const depths2 = measurements2.map((m: any) => m.depth);
    const commonDepths = depths1.filter((depth: number) => 
      depths2.some((d: number) => Math.abs(d - depth) < 5) // 5m tolerance
    );

    const comparison = commonDepths.map(depth => {
      const m1 = measurements1.find((m: any) => Math.abs(m.depth - depth) < 5);
      const m2 = measurements2.find((m: any) => Math.abs(m.depth - depth) < 5);

      return {
        depth,
        value1: m1?.[parameter],
        value2: m2?.[parameter],
        difference: m1?.[parameter] && m2?.[parameter] 
          ? m1[parameter] - m2[parameter] 
          : null,
      };
    });

    return comparison.filter(c => c.value1 !== null && c.value2 !== null);
  }, []);

  const compareTimeSeriesData = useCallback((
    data1: TimeSeriesData[],
    data2: TimeSeriesData[]
  ) => {
    // Align data by timestamp (with some tolerance)
    const aligned = data1.map(d1 => {
      const d2 = data2.find(d => 
        Math.abs(d.timestamp.getTime() - d1.timestamp.getTime()) < 24 * 60 * 60 * 1000 // 1 day tolerance
      );

      return {
        timestamp: d1.timestamp,
        value1: d1.value,
        value2: d2?.value || null,
        difference: d2 ? d1.value - d2.value : null,
      };
    });

    return aligned.filter(a => a.value2 !== null);
  }, []);

  return {
    compareProfiles,
    compareTimeSeriesData,
  };
};

// Utility function to get parameter units
const getParameterUnit = (parameter: string): string => {
  const units: Record<string, string> = {
    temperature: '°C',
    salinity: 'PSU',
    pressure: 'dbar',
    depth: 'm',
    oxygen_saturation: '%',
    ph: '',
    nitrate: 'μmol/kg',
    chlorophyll: 'mg/m³',
  };

  return units[parameter] || '';
};
