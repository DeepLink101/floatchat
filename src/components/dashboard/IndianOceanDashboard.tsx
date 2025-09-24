import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, Activity, Globe, Thermometer, Droplets, MapPin, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MetricsGrid, MetricCard } from './MetricsGrid';
import { TemperatureCard } from './TemperatureCard';
import { SalinityCard } from './SalinityCard';
import { CurrentsCard } from './CurrentsCard';
import { ProfileChart } from './ProfileChart';
import { argoDataService } from '@/services/argoDataService';
import { oceanCurrentsService } from '@/services/oceanCurrentsService';
import { oceanWavesService } from '@/services/oceanWavesService';
import { indianOceanArgoService } from '@/services/indianOceanArgoService';
import { ArgoFloat, OceanMeasurement } from '@/types/argo';
import { cn } from '@/lib/utils';

interface IndianOceanDashboardProps {
  className?: string;
}

interface IndianOceanData {
  temperature: number;
  salinity: number;
  currentSpeed: number;
  currentDirection: number;
  waveHeight: number;
  windSpeed: number;
  lastUpdated: Date;
  // Indian Ocean specific data
  totalFloats: number;
  activeFloats: number;
  recentUpdates: number;
  dataQuality: number;
  selectedRegion: string;
  regionFloats: any[];
  recentMeasurements: any[];
  coverageByRegion: Record<string, number>;
}

export const IndianOceanDashboard: React.FC<IndianOceanDashboardProps> = ({ className }) => {
  const [dashboardData, setDashboardData] = useState<IndianOceanData>({
    temperature: 26.5,
    salinity: 34.8,
    currentSpeed: 1.5,
    currentDirection: 45,
    waveHeight: 2.1,
    windSpeed: 18.2,
    lastUpdated: new Date(),
    totalFloats: 0,
    activeFloats: 0,
    recentUpdates: 0,
    dataQuality: 0,
    selectedRegion: 'Arabian Sea',
    regionFloats: [],
    recentMeasurements: [],
    coverageByRegion: {}
  });

  const [selectedLocation, setSelectedLocation] = useState({
    lat: 15.0, lng: 65.0, name: 'Arabian Sea'
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting');
  // Search removed to simplify header
  // Timeline removed; date selection is now part of the report generation flow

  // For now, we don't use caching in this component
  const isUsingCache = false;

  // Build a live depth profile from recent measurements (aggregate by depth)
  const profileData = (() => {
    const map = new Map<number, { tSum: number; sSum: number; n: number }>();
    for (const m of dashboardData.recentMeasurements || []) {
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

  // Load Indian Ocean data
  const loadIndianOceanData = useCallback(async () => {
    try {
      setConnectionStatus('connecting');
      console.log(`🇮🇳 Loading Indian Ocean ARGO data for ${selectedLocation.name}...`);

      // Get Indian Ocean floats
      const indianOceanFloats = await indianOceanArgoService.getAllIndianOceanFloats();
      console.log(`📊 Found ${indianOceanFloats.length} Indian Ocean floats`);

      // Filter floats by selected region (simple geographic filtering)
      const regionFloats = indianOceanFloats.filter((float: ArgoFloat) => {
        const region = selectedLocation.name;
        if (region === 'Arabian Sea') {
          return float.latitude >= 10 && float.latitude <= 25 && float.longitude >= 50 && float.longitude <= 80;
        } else if (region === 'Bay of Bengal') {
          return float.latitude >= 5 && float.latitude <= 25 && float.longitude >= 80 && float.longitude <= 100;
        } else if (region === 'Equatorial Indian Ocean') {
          return float.latitude >= -10 && float.latitude <= 10 && float.longitude >= 60 && float.longitude <= 100;
        }
        return true; // Default to all floats
      });
      console.log(`📍 Found ${regionFloats.length} floats in ${selectedLocation.name}`);

      // Get recent measurements
      let recentMeasurements: OceanMeasurement[] = [];
      const sampleFloats = regionFloats.slice(0, 3);

      for (const float of sampleFloats) {
        try {
          const measurements = await argoDataService.getFloatMeasurements(float.wmo);
          if (measurements.length > 0) {
            recentMeasurements.push(...measurements.slice(0, 5));
          }
        } catch (error) {
          console.warn(`❌ Error getting measurements for float ${float.wmo}:`, error);
        }
      }

      // Calculate averages from real data
      const tempMeasurements = recentMeasurements.filter(m => m.temperature !== null && m.temperature !== undefined);
      const salinityMeasurements = recentMeasurements.filter(m => m.salinity !== null && m.salinity !== undefined);

      const avgTemp = tempMeasurements.length > 0
        ? tempMeasurements.reduce((sum, m) => sum + m.temperature!, 0) / tempMeasurements.length
        : 26.5; // Default for Indian Ocean

      const avgSalinity = salinityMeasurements.length > 0
        ? salinityMeasurements.reduce((sum, m) => sum + m.salinity!, 0) / salinityMeasurements.length
        : 34.8; // Default for Indian Ocean

      setDashboardData(prev => ({
        ...prev,
        totalFloats: indianOceanFloats.length,
        activeFloats: indianOceanFloats.filter(f => f.status === 'active').length,
        recentUpdates: recentMeasurements.length,
        dataQuality: Math.round(Math.min(95, Math.max(70, 75 + (regionFloats.length / Math.max(1, indianOceanFloats.length / 10)) * 20))),
        regionFloats: regionFloats,
        recentMeasurements: recentMeasurements.slice(0, 10),
        temperature: avgTemp,
        salinity: avgSalinity,
        lastUpdated: new Date()
      }));

      // Fetch live surface current for the selected location
      try {
        const current = await oceanCurrentsService.getSurfaceCurrent(selectedLocation.lat, selectedLocation.lng);
        if (current) {
          setDashboardData(prev => ({
            ...prev,
            currentSpeed: Number(current.speed.toFixed(2)),
            currentDirection: Math.round(current.direction),
          }));
        }
      } catch (e) {
        // ignore, keep previous current values
      }

      // Fetch live wave height for the selected location
      try {
        const wave = await oceanWavesService.getSignificantWaveHeight(selectedLocation.lat, selectedLocation.lng);
        if (wave) {
          setDashboardData(prev => ({
            ...prev,
            waveHeight: Number(wave.height.toFixed(1)),
          }));
        }
      } catch (e) {
        // ignore, keep previous wave value
      }

      setConnectionStatus('connected');
      console.log(`✅ Indian Ocean dashboard data loaded for ${selectedLocation.name}`);

    } catch (error) {
      console.error('Error loading Indian Ocean data:', error);
      setConnectionStatus('disconnected');
    }
  }, [selectedLocation]);

  // Load data on component mount and location change
  useEffect(() => {
    loadIndianOceanData();
  }, [loadIndianOceanData]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadIndianOceanData();
    } catch (error) {
      console.error('Error refreshing Indian Ocean dashboard:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Handle location change
  const handleLocationChange = useCallback((newLocation: { lat: number; lng: number; name: string }) => {
    console.log('🌍 Changing location to:', newLocation.name);
    setSelectedLocation(newLocation);
    // Reload data for new location will happen via useEffect
  }, []);

  // Timeline handlers removed

  // Search removed

  // Periodically refresh live currents and waves for selected location
  useEffect(() => {
    let timer: number | undefined
    const tick = async () => {
      try {
        const current = await oceanCurrentsService.getSurfaceCurrent(selectedLocation.lat, selectedLocation.lng);
        if (current) {
          setDashboardData(prev => ({
            ...prev,
            currentSpeed: Number(current.speed.toFixed(2)),
            currentDirection: Math.round(current.direction),
          }));
        }
        const wave = await oceanWavesService.getSignificantWaveHeight(selectedLocation.lat, selectedLocation.lng);
        if (wave) {
          setDashboardData(prev => ({
            ...prev,
            waveHeight: Number(wave.height.toFixed(1)),
          }));
        }
      } catch {}
      // schedule next
      timer = window.setTimeout(tick, 300000); // 5 minutes
    }
    tick();
    return () => {
      if (timer) window.clearTimeout(timer);
    }
  }, [selectedLocation.lat, selectedLocation.lng]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={`min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-900 p-6 ${className || ''}`}
    >
      {/* Header Controls */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            {isUsingCache ? 'Indian Ocean Dashboard (Cached)' : 'Indian Ocean ARGO Dashboard'}
          </h1>
          <div className="flex items-center space-x-4 mt-1">
            <p className="text-slate-600 dark:text-slate-400">
              {selectedLocation.name} • Last updated: {dashboardData.lastUpdated instanceof Date ? dashboardData.lastUpdated.toLocaleTimeString() : new Date(dashboardData.lastUpdated).toLocaleTimeString()}
              {isUsingCache && ' • Using cached Indian Ocean data'}
            </p>
            <Badge variant="outline" className="text-xs">
              <Globe className="h-3 w-3 mr-1" />
              {dashboardData.totalFloats} Indian Ocean Floats
            </Badge>
            <Badge variant="outline" className="text-xs">
              <Activity className="h-3 w-3 mr-1" />
              {dashboardData.activeFloats} Active
            </Badge>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Location Selector */}
          <div className="flex items-center space-x-2 px-3 py-1 rounded-lg bg-white/50 dark:bg-slate-800/50 border">
            <MapPin className="h-4 w-4 text-slate-500" />
            <select
              title="Select Indian Ocean Region"
              aria-label="Select Indian Ocean Region"
              value={`${selectedLocation.lat.toFixed(1)},${selectedLocation.lng.toFixed(1)}`}
              onChange={(e) => {
                console.log('🔄 Location selector changed to:', e.target.value);
                const [lat, lng] = e.target.value.split(',').map(Number);
                const locations = {
                  '15.0,65.0': 'Arabian Sea',
                  '15.0,85.0': 'Bay of Bengal',
                  '10.0,95.0': 'Andaman Sea',
                  '10.0,75.0': 'Laccadive Sea',
                  '5.0,60.0': 'Somali Basin',
                  '-15.0,70.0': 'Mascarene Basin',
                  '-20.0,80.0': 'Central Indian Basin',
                  '-25.0,90.0': 'Wharton Basin'
                };
                const name = locations[e.target.value as keyof typeof locations] || 'Custom Location';
                console.log('📍 Parsed location:', { lat, lng, name });
                handleLocationChange({ lat, lng, name });
              }}
              className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-300 border-none outline-none"
            >
              <option value="15.0,65.0">Arabian Sea</option>
              <option value="15.0,85.0">Bay of Bengal</option>
              <option value="10.0,95.0">Andaman Sea</option>
              <option value="10.0,75.0">Laccadive Sea</option>
              <option value="5.0,60.0">Somali Basin</option>
              <option value="-15.0,70.0">Mascarene Basin</option>
              <option value="-20.0,80.0">Central Indian Basin</option>
              <option value="-25.0,90.0">Wharton Basin</option>
            </select>
          </div>

          {/* Connection Status */}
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
            <span>
              {connectionStatus === 'connected' ? (isUsingCache ? 'Cached Indian Ocean Data' : 'Live Indian Ocean ARGO Data') :
               connectionStatus === 'connecting' ? 'Connecting...' : 'Offline'}
            </span>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="text-slate-600 dark:text-slate-400"
          >
            <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
          </Button>

          {/* Download removed */}
        </div>
      </div>

      

      {/* Main Metrics Grid */}
      <MetricsGrid className="mb-8">
        {/* Temperature Card */}
        <MetricCard>
          <TemperatureCard
            temperature={dashboardData.temperature}
            trend={0.2}
          />
        </MetricCard>

        {/* Salinity Card */}
        <MetricCard>
          <SalinityCard
            salinity={dashboardData.salinity}
            salinityLevel="normal"
          />
        </MetricCard>

        {/* Currents Card */}
        <MetricCard>
          <CurrentsCard
            speed={dashboardData.currentSpeed}
            direction={dashboardData.currentDirection}
            intensity="moderate"
          />
        </MetricCard>

        {/* Wave Height Card */}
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
              <motion.div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${(dashboardData.waveHeight / 5) * 100}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </div>
            <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-cyan-500/30 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
          </div>
        </MetricCard>
      </MetricsGrid>

      {/* Live Indian Ocean ARGO Data Section */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        {/* Recent Measurements */}
        <div className="lg:col-span-2 lg:row-start-1 lg:col-start-1">
          <MetricCard>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Recent Indian Ocean Measurements
                </h3>
                <Badge variant="outline" className="text-xs">
                  <Activity className="h-3 w-3 mr-1" />
                  {isUsingCache ? 'Cached Indian Ocean Data' : 'Live Indian Ocean Data'}
                </Badge>
              </div>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {dashboardData.recentMeasurements.length > 0 ? (
                  dashboardData.recentMeasurements.slice(0, 6).map((measurement, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            Float {measurement.floatWmo}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {measurement.depth}m depth
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center space-x-2 text-sm">
                          <span className="flex items-center">
                            <Thermometer className="h-3 w-3 mr-1 text-red-500" />
                            {measurement.temperature?.toFixed(1) || '--'}°C
                          </span>
                          <span className="flex items-center">
                            <Droplets className="h-3 w-3 mr-1 text-blue-500" />
                            {measurement.salinity?.toFixed(1) || '--'} PSU
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {new Date(measurement.measurementDate).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                    <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>{isUsingCache ? 'Cached Indian Ocean data available' : 'Loading Indian Ocean measurements...'}</p>
                  </div>
                )}
              </div>
            </div>
          </MetricCard>
        </div>

        {/* Profile Chart */}
        <div className="lg:col-span-2 lg:row-start-1 lg:col-start-3">
          <MetricCard>
            <ProfileChart data={profileData && profileData.length ? profileData as any : undefined} />
          </MetricCard>
        </div>
        {/* Regional Floats (moved up, positioned below Recent) */}
        <div className="lg:col-span-2 lg:row-start-2 lg:col-start-1">
          <MetricCard>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Regional Floats
                </h3>
                <Badge variant="outline" className="text-xs">
                  {selectedLocation.name}
                </Badge>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Active Floats</span>
                  <span className="font-semibold text-green-600">{dashboardData.regionFloats.filter(f => f.status === 'active').length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Total in Region</span>
                  <span className="font-semibold">{dashboardData.regionFloats.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Data Coverage</span>
                  <span className="font-semibold text-blue-600">
                    {dashboardData.regionFloats.length > 0 ?
                      Math.round((dashboardData.regionFloats.filter(f => f.status === 'active').length / dashboardData.regionFloats.length) * 100) : 0}%
                  </span>
                </div>
                <div className="pt-3 border-t">
                  <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                    {dashboardData.regionFloats.slice(0, 3).map((float, index) => (
                      <div key={index} className="flex justify-between">
                        <span>Float {float.wmo}</span>
                        <span className={float.status === 'active' ? 'text-green-600' : 'text-red-600'}>
                          {float.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </MetricCard>
        </div>
      </div>

      

      {/* Footer */}
      <div className="text-center mt-12">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Indian Ocean ARGO Dashboard • Real-time oceanographic data visualization
        </p>
      </div>
    </motion.div>
  );
};

export default IndianOceanDashboard;
