import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { argoDataService } from '@/services/argoDataService';
import { ArgoFloat, OceanMeasurement } from '@/types/argo';
import { cn } from '@/lib/utils';
import { Activity, Globe, Thermometer, Droplets, RefreshCw, MapPin, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MetricsGrid, MetricCard } from './MetricsGrid';
import { TemperatureCard } from './TemperatureCard';
import { SalinityCard } from './SalinityCard';
import { CurrentsCard } from './CurrentsCard';
import { ProfileChart } from './ProfileChart';
import { oceanCurrentsService } from '@/services/oceanCurrentsService';
import { oceanWavesService } from '@/services/oceanWavesService';

interface OceanDashboardProps {
  className?: string;
}

interface DashboardData {
  temperature: number;
  salinity: number;
  currentSpeed: number;
  currentDirection: number;
  waveHeight: number;
  windSpeed: number;
  lastUpdated: Date;
  totalFloats: number;
  activeFloats: number;
  recentUpdates: number;
  dataQuality: number;
  selectedRegion: string;
  regionFloats: ArgoFloat[];
  recentMeasurements: OceanMeasurement[];
  liveStats: any | null;
  dataPoints: number;
}

export function OceanDashboard({ className = '' }: OceanDashboardProps) {
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    temperature: 18.5,
    salinity: 34.2,
    currentSpeed: 1.2,
    currentDirection: 45,
    waveHeight: 2.3,
    windSpeed: 15.2,
    lastUpdated: new Date(),
    totalFloats: 0,
    activeFloats: 0,
    recentUpdates: 0,
    dataQuality: 85,
    selectedRegion: 'Global',
    regionFloats: [],
    recentMeasurements: [],
    liveStats: null,
    dataPoints: 0,
  });

  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting');
  const [selectedOcean, setSelectedOcean] = useState<string>('Global');

  // Build a live depth profile from recent measurements (aggregate by depth)
  const profileData = (() => {
    const map = new Map<number, { tSum: number; sSum: number; n: number }>();
    for (const m of dashboardData.recentMeasurements) {
      if ((m.temperature == null && m.salinity == null) || m.depth == null) continue;
      const depth = Math.max(0, Math.round(m.depth / 10) * 10); // bin to 10m
      const entry = map.get(depth) || { tSum: 0, sSum: 0, n: 0 };
      if (typeof m.temperature === 'number') entry.tSum += m.temperature;
      if (typeof m.salinity === 'number') entry.sSum += m.salinity as number;
      entry.n += 1;
      map.set(depth, entry);
    }
    const rows = Array.from(map.entries())
      .map(([depth, v]) => ({
        depth,
        temperature: v.n ? v.tSum / v.n : 0,
        salinity: v.n ? v.sSum / v.n : 0,
      }))
      .sort((a, b) => a.depth - b.depth);
    return rows;
  })();

  // Load historical dashboard data
  const loadHistoricalDashboardData = useCallback((data: any) => {
    console.log('📊 Loading historical dashboard data:', data);
    if (data && data.measurements) {
      const measurements = data.measurements;
      const avgTemp = measurements.reduce((sum: number, m: any) => sum + (m.temperature || 0), 0) / measurements.length || 18.5;
      const avgSalinity = measurements.reduce((sum: number, m: any) => sum + (m.salinity || 0), 0) / measurements.length || 34.2;

      setDashboardData(prev => ({
        ...prev,
        temperature: avgTemp,
        salinity: avgSalinity,
        lastUpdated: new Date(),
        dataPoints: measurements.length,
        recentMeasurements: measurements.slice(-10),
      }));
    }
  }, []);

  // Handle historical data loaded event
  const handleHistoricalDataLoaded = useCallback((event: CustomEvent) => {
    const { date, data } = event.detail;
    console.log(`📊 Dashboard: Historical data received for ${date.toDateString()}`);
    loadHistoricalDashboardData(data);
  }, [loadHistoricalDashboardData]);

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    try {
      // Load fresh data for selected ocean

      // Fetch active floats
      const allFloats = await argoDataService.getAllActiveFloats();

      // Filter floats by selected ocean basin
      const inRange = (lat: number, lng: number) => {
        const lon = ((lng + 540) % 360) - 180; // normalize to [-180, 180]
        switch (selectedOcean) {
          case 'Atlantic':
            return lat >= -60 && lat <= 70 && lon >= -70 && lon <= 20;
          case 'Pacific':
            // Pacific spans two longitude windows
            return lat >= -60 && lat <= 60 && ((lon >= 120 && lon <= 180) || (lon >= -180 && lon <= -70));
          case 'Indian':
            return lat >= -60 && lat <= 30 && lon >= 20 && lon <= 120;
          case 'Southern':
            return lat <= -50; // Antarctic Circumpolar region approx
          case 'Arctic':
            return lat >= 66; // Arctic circle approx
          case 'Global':
          default:
            return true;
        }
      };

      const basinFloats = allFloats.filter(f => inRange(f.latitude, f.longitude));

      // Sample a handful of floats for measurement summaries to avoid heavy load
      const sample = basinFloats.slice(0, 5);
      const measurementArrays = await Promise.all(
        sample.map(async (f) => {
          try {
            return await argoDataService.getFloatMeasurements(f.wmo);
          } catch (e) {
            console.warn('Measurement fetch failed for', f.wmo, e);
            return [] as OceanMeasurement[];
          }
        })
      );
      const measurements = measurementArrays.flat();

      // Compute averages from real data
      const tempValues = measurements.map(m => m.temperature).filter((v): v is number => v !== null && v !== undefined);
      const salValues = measurements.map(m => m.salinity).filter((v): v is number => v !== null && v !== undefined);
      const avgTemp = tempValues.length ? tempValues.reduce((a, b) => a + b, 0) / tempValues.length : dashboardData.temperature;
      const avgSal = salValues.length ? salValues.reduce((a, b) => a + b, 0) / salValues.length : dashboardData.salinity;

      // Quality score from qualityFlag distribution
      const qualityScore = (() => {
        if (!measurements.length) return dashboardData.dataQuality;
        const goodish = measurements.filter(m => [1, 2].includes(m.qualityFlag ?? 9)).length;
        return Math.round((goodish / measurements.length) * 100);
      })();

      // Compute a representative location (centroid) for current fetch
      const defaultCentroid = () => {
        switch (selectedOcean) {
          case 'Atlantic': return { lat: 0, lon: -30 };
          case 'Pacific': return { lat: 0, lon: -150 };
          case 'Indian': return { lat: -10, lon: 80 };
          case 'Southern': return { lat: -60, lon: 0 };
          case 'Arctic': return { lat: 75, lon: 0 };
          default: return { lat: 0, lon: 0 };
        }
      };
      let centroid = defaultCentroid();
      if (basinFloats.length) {
        const lat = basinFloats.reduce((s, f) => s + f.latitude, 0) / basinFloats.length;
        const lon = basinFloats.reduce((s, f) => s + f.longitude, 0) / basinFloats.length;
        centroid = { lat, lon };
      }

      // Try to fetch live ocean surface current for basin centroid
      try {
        const current = await oceanCurrentsService.getSurfaceCurrent(centroid.lat, centroid.lon);
        if (current) {
          setDashboardData(prev => ({
            ...prev,
            currentSpeed: Number(current.speed.toFixed(2)),
            currentDirection: Math.round(current.direction),
            lastUpdated: new Date(),
          }));
        }
      } catch {}

      // Try to fetch live wave height for basin centroid
      try {
        const wave = await oceanWavesService.getSignificantWaveHeight(centroid.lat, centroid.lon);
        if (wave) {
          setDashboardData(prev => ({
            ...prev,
            waveHeight: Number(wave.height.toFixed(1)),
            lastUpdated: new Date(),
          }));
        }
      } catch {}

      setDashboardData(prev => ({
        ...prev,
        totalFloats: basinFloats.length,
        activeFloats: basinFloats.filter(f => f.status === 'active').length,
        recentUpdates: measurements.length,
        lastUpdated: new Date(),
        dataPoints: measurements.length,
        regionFloats: basinFloats,
        recentMeasurements: measurements.slice(0, 12),
        temperature: avgTemp,
        salinity: avgSal,
        dataQuality: qualityScore,
        selectedRegion: selectedOcean,
      }));

      setConnectionStatus('connected');
    } catch (error) {
      console.error('Failed to refresh dashboard data:', error);
      setConnectionStatus('disconnected');
    }
  }, [selectedOcean, dashboardData.temperature, dashboardData.salinity, dashboardData.dataQuality]);

  // Initialize dashboard and re-run when ocean changes
  useEffect(() => {
    handleRefresh();
  }, [handleRefresh, selectedOcean]);

  // Periodically refresh live currents and waves for selected ocean
  useEffect(() => {
    let timer: number | undefined
    const tick = async () => {
      try {
        const allFloats = await argoDataService.getAllActiveFloats();
        // same centroid as above
        const normalizeLon = (lng: number) => ((lng + 540) % 360) - 180;
        const inRange = (lat: number, lng: number) => {
          const lon = normalizeLon(lng);
          switch (selectedOcean) {
            case 'Atlantic':
              return lat >= -60 && lat <= 70 && lon >= -70 && lon <= 20;
            case 'Pacific':
              return lat >= -60 && lat <= 60 && ((lon >= 120 && lon <= 180) || (lon >= -180 && lon <= -70));
            case 'Indian':
              return lat >= -60 && lat <= 30 && lon >= 20 && lon <= 120;
            case 'Southern':
              return lat <= -50;
            case 'Arctic':
              return lat >= 66;
            default:
              return true;
          }
        };
        const basinFloats = allFloats.filter(f => inRange(f.latitude, f.longitude));
        const def = (() => {
          switch (selectedOcean) {
            case 'Atlantic': return { lat: 0, lon: -30 };
            case 'Pacific': return { lat: 0, lon: -150 };
            case 'Indian': return { lat: -10, lon: 80 };
            case 'Southern': return { lat: -60, lon: 0 };
            case 'Arctic': return { lat: 75, lon: 0 };
            default: return { lat: 0, lon: 0 };
          }
        })();
        let lat = def.lat, lon = def.lon;
        if (basinFloats.length) {
          lat = basinFloats.reduce((s, f) => s + f.latitude, 0) / basinFloats.length;
          lon = basinFloats.reduce((s, f) => s + f.longitude, 0) / basinFloats.length;
        }
        const current = await oceanCurrentsService.getSurfaceCurrent(lat, lon);
          if (current) {
            setDashboardData(prev => ({
              ...prev,
              currentSpeed: Number(current.speed.toFixed(2)),
              currentDirection: Math.round(current.direction),
            }));
          }
          const wave = await oceanWavesService.getSignificantWaveHeight(lat, lon);
          if (wave) {
            setDashboardData(prev => ({
              ...prev,
              waveHeight: Number(wave.height.toFixed(1)),
            }));
          }
        
      } catch {}
      timer = window.setTimeout(tick, 60000); // 60 seconds
    };
    tick();
    return () => { if (timer) window.clearTimeout(timer); };
  }, [selectedOcean]);

  // Refresh when tab regains focus to feel more live
  useEffect(() => {
    const onFocus = () => {
      handleRefresh();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [handleRefresh]);

  // Listen for historical data events
  useEffect(() => {
    window.addEventListener('historicalDataLoaded', handleHistoricalDataLoaded as EventListener);
    return () => {
      window.removeEventListener('historicalDataLoaded', handleHistoricalDataLoaded as EventListener);
    };
  }, [handleHistoricalDataLoaded]);

  // Search removed for cleaner header; ocean selector added instead

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn('min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900 p-6', className)}
    >
      {/* Header Controls (identical layout) */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Global ARGO Dashboard</h1>
          <div className="flex items-center space-x-4 mt-1">
            <p className="text-slate-600 dark:text-slate-400">
              Global Ocean • Last updated: {dashboardData.lastUpdated.toLocaleTimeString()}
            </p>
            <Badge variant="outline" className="text-xs">
              <Globe className="h-3 w-3 mr-1" />
              {dashboardData.totalFloats} Global Floats
            </Badge>
            <Badge variant="outline" className="text-xs">
              <Activity className="h-3 w-3 mr-1" />
              {dashboardData.activeFloats} Active
            </Badge>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Ocean Selector */}
          <div className="flex items-center space-x-2 px-3 py-1 rounded-lg bg-white/50 dark:bg-slate-800/50 border">
            <MapPin className="h-4 w-4 text-slate-500" />
            <select
              title="Select Ocean"
              aria-label="Select Ocean"
              value={selectedOcean}
              onChange={(e) => setSelectedOcean(e.target.value)}
              className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-300 border-none outline-none"
            >
              <option value="Global">Global</option>
              <option value="Atlantic">Atlantic Ocean</option>
              <option value="Pacific">Pacific Ocean</option>
              <option value="Indian">Indian Ocean</option>
              <option value="Southern">Southern Ocean</option>
              <option value="Arctic">Arctic Ocean</option>
            </select>
          </div>

          <div className={cn(
            'flex items-center space-x-2 px-3 py-1 rounded-full text-sm',
            connectionStatus === 'connected'
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
              : connectionStatus === 'connecting'
              ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
          )}>
            <div className={cn(
              'w-2 h-2 rounded-full',
              connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' :
              connectionStatus === 'connecting' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'
            )} />
            <span>{connectionStatus === 'connected' ? 'Live Global ARGO Data' : connectionStatus === 'connecting' ? 'Connecting...' : 'Offline'}</span>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            className="text-slate-600 dark:text-slate-400"
          >
            <RefreshCw className={cn('h-4 w-4', connectionStatus === 'connecting' && 'animate-spin')} />
          </Button>
          {/* Download removed */}
        </div>
      </div>

      {/* Metrics Grid - identical styling */}
      <MetricsGrid className="mb-8">
        <MetricCard>
          <TemperatureCard temperature={dashboardData.temperature} trend={0.0} />
        </MetricCard>
        <MetricCard>
          <SalinityCard salinity={dashboardData.salinity} salinityLevel="normal" />
        </MetricCard>
        <MetricCard>
          <CurrentsCard
            speed={dashboardData.currentSpeed}
            direction={dashboardData.currentDirection}
            intensity={
              dashboardData.currentSpeed < 0.5
                ? 'low'
                : dashboardData.currentSpeed < 1.5
                ? 'moderate'
                : 'strong'
            }
          />
        </MetricCard>
        <MetricCard>
          <div className="relative w-full h-full p-6 rounded-2xl overflow-hidden bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-white/20 shadow-lg backdrop-blur-xl group transition-all duration-300 hover:shadow-2xl hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
                <Maximize2 className="h-5 w-5" />
                <h3 className="font-semibold">Wave Height</h3>
              </div>
            </div>
            <div className="mb-4">
              <p className="text-5xl font-bold text-slate-900 dark:text-white tracking-tight">
                {dashboardData.waveHeight.toFixed(1)}
                <span className="text-2xl font-medium text-slate-500 dark:text-slate-400 ml-1">m</span>
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">Significant Wave Height</p>
            </div>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full"
                style={{ width: `${Math.min(100, (dashboardData.waveHeight / 5) * 100)}%` }}
              />
            </div>
            <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-cyan-500/30 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
          </div>
        </MetricCard>
      </MetricsGrid>

      {/* Recent Measurements + Depth Profile (identical grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Recent Global Measurements */}
        <div className="lg:col-span-2 lg:row-start-1 lg:col-start-1">
          <MetricCard>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Recent Global Measurements</h3>
                <Badge variant="outline" className="text-xs">
                  <Activity className="h-3 w-3 mr-1" />
                  Live Global Data
                </Badge>
              </div>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {dashboardData.recentMeasurements.length > 0 ? (
                  dashboardData.recentMeasurements.slice(0, 6).map((measurement, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-blue-500 rounded-full" />
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">Float {measurement.floatWmo}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{measurement.depth}m depth</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center space-x-2 text-sm">
                          <span className="flex items-center"><Thermometer className="h-3 w-3 mr-1 text-red-500" />{measurement.temperature?.toFixed(1) || '--'}°C</span>
                          <span className="flex items-center"><Droplets className="h-3 w-3 mr-1 text-blue-500" />{measurement.salinity?.toFixed(1) || '--'} PSU</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{new Date(measurement.measurementDate).toLocaleTimeString()}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                    <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Loading global measurements...</p>
                  </div>
                )}
              </div>
            </div>
          </MetricCard>
        </div>

        {/* Depth Profile */}
        <div className="lg:col-span-2 lg:row-start-1 lg:col-start-3">
          <MetricCard>
            <ProfileChart data={profileData && profileData.length ? profileData as any : undefined} />
          </MetricCard>
        </div>

        {/* Global Network (moved up, positioned below Recent) */}
        <div className="lg:col-span-2 lg:row-start-2 lg:col-start-1">
          <MetricCard>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Global Network</h3>
                <Badge variant="outline" className="text-xs">Global</Badge>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span>Active Floats</span><span className="font-semibold text-green-600">{dashboardData.activeFloats}</span></div>
                <div className="flex justify-between"><span>Total in Network</span><span className="font-semibold">{dashboardData.totalFloats}</span></div>
                <div className="flex justify-between"><span>Fresh Data (24h)</span><span className="font-semibold text-blue-600">{dashboardData.recentUpdates}</span></div>
              </div>
            </div>
          </MetricCard>
        </div>
      </div>
    </motion.div>
  );
}
