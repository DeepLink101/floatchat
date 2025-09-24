import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, LayerGroup, CircleMarker, Polyline } from 'react-leaflet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Activity,
  AlertCircle,
  Cloud,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Thermometer,
  TrendingUp,
  Waves,
  Wifi
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArgoFloat, OceanMeasurement, LiveDataUpdate } from '@/types';
import { argoDataService } from '@/services/argoDataService';

interface LiveArgoMapProps {
  className?: string;
}

interface AnimatedLayerControlProps {
  layers: any[];
  selectedLayer: string;
  onLayerChange: (layerId: string) => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  onCollapse?: () => void;
}

// Animated Layer Control Component
const AnimatedLayerControl: React.FC<AnimatedLayerControlProps> = ({
  layers,
  selectedLayer,
  onLayerChange,
  isPlaying,
  onPlayPause,
  onReset,
  onCollapse
}) => {
  return (
    <Card className="glass animate-in slide-in-from-right-2 duration-500">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <div className="flex items-center">
            <Waves className="mr-2 h-4 w-4" />
            Animated Layers
          </div>
          <div className="flex space-x-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={onCollapse}
              aria-label="Collapse"
              title="Collapse"
            >
              −
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={onPlayPause}
            >
              {isPlaying ? '⏸️' : '▶️'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={onReset}
            >
              ↻
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
        {layers.map((layer) => {
          const isSelected = selectedLayer === layer.id;
          return (
            <Button
              key={layer.id}
              variant={isSelected ? "default" : "ghost"}
              size="sm"
              className={`w-full justify-start transition-all duration-300 ${
                isSelected ? 'shadow-lg scale-105' : 'hover:scale-102'
              }`}
              onClick={() => onLayerChange(layer.id)}
            >
              <layer.icon
                className={`mr-2 h-4 w-4 transition-all duration-300 ${
                  isSelected ? 'animate-bounce' : ''
                }`}
                style={{
                  color: layer.color,
                  filter: isSelected ? 'brightness(1.2) drop-shadow(0 0 4px rgba(59, 130, 246, 0.5))' : 'none'
                }}
              />
              <span className={`${isSelected ? 'font-semibold' : ''}`}>
                {layer.name}
              </span>
              {isSelected && (
                <div className="ml-auto w-2 h-2 bg-current rounded-full animate-ping" />
              )}
            </Button>
          );
        })}
      </CardContent>
    </Card>
  );
};

// Main enhanced map component with MSN Weather-style animations
const LiveArgoMap: React.FC<LiveArgoMapProps> = ({ className = '' }) => {
  const [floats, setFloats] = useState<ArgoFloat[]>([]);
  const [selectedFloat, setSelectedFloat] = useState<ArgoFloat | null>(null);
  const [selectedLayer, setSelectedLayer] = useState('floats');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [liveStats, setLiveStats] = useState<any>(null);
  const recentUpdates = useState<LiveDataUpdate[]>([])[0];
  const [floatMeasurements, setFloatMeasurements] = useState<Record<string, OceanMeasurement[]>>({});
  const [showTrajectories, setShowTrajectories] = useState(false);
  const [isAnimating, setIsAnimating] = useState(true);
  const [showAnimatedPanel, setShowAnimatedPanel] = useState(true);
  const mapRef = useRef<any>(null);

  // Enhanced layer definitions with animation properties
  const layers = [
    {
      id: 'floats',
      name: 'ARGO Floats',
      icon: Navigation,
      color: '#3b82f6',
      animation: 'pulse',
      description: 'Live ARGO float positions with real-time updates'
    },
    {
      id: 'temperature',
      name: 'Sea Surface Temperature',
      icon: Thermometer,
      color: '#ef4444',
      animation: 'wave',
      description: 'Animated temperature visualization with gradient overlays'
    },
    {
      id: 'salinity',
      name: 'Salinity',
      icon: Waves,
      color: '#06b6d4',
      animation: 'flow',
      description: 'Dynamic salinity patterns with fluid animations'
    },
    {
      id: 'pressure',
      name: 'Ocean Pressure',
      icon: Activity,
      color: '#8b5cf6',
      animation: 'depth',
      description: 'Pressure gradients with 3D depth visualization'
    },
    {
      id: 'trajectories',
      name: 'Float Trajectories',
      icon: TrendingUp,
      color: '#f59e0b',
      animation: 'trail',
      description: 'Historical float paths with smooth animations'
    }
  ];

  // Load initial data
  useEffect(() => {
    loadFloatData();
    loadLiveStatistics();

    const statsInterval = setInterval(loadLiveStatistics, 120000);
    return () => clearInterval(statsInterval);
  }, []);

  const loadFloatData = async () => {
    try {
      setIsLoading(true);
      // Fetch ALL floats globally (unfiltered) to plot everything on map
      const floatData = await argoDataService.getAllFloatsRaw();
      setFloats(floatData);
      await loadMeasurementsForVisualization(floatData);
    } catch (error) {
      console.error('Error loading float data:', error);
    } finally {
      setTimeout(() => setIsLoading(false), 800);
    }
  };

  const loadMeasurementsForVisualization = async (floats: ArgoFloat[]) => {
    const measurementPromises = floats.slice(0, 20).map(async (float) => {
      try {
        const measurements = await argoDataService.getFloatMeasurements(float.wmo);
        return { wmo: float.wmo, measurements };
      } catch (error) {
        return { wmo: float.wmo, measurements: [] };
      }
    });

    const results = await Promise.all(measurementPromises);
    const measurementsMap: Record<string, OceanMeasurement[]> = {};

    results.forEach(({ wmo, measurements }) => {
      measurementsMap[wmo] = measurements;
    });

    setFloatMeasurements(measurementsMap);
  };

  const loadLiveStatistics = async () => {
    try {
      // Mock live stats for now
      setLiveStats({
        connectedFloats: floats.length,
        recentUpdates: recentUpdates.length,
        dataQuality: 85,
        connectionStatus: 'connected'
      });
    } catch (error) {
      console.error('Error loading live statistics:', error);
    }
  };

  const handleLayerChange = (layerId: string) => {
    setSelectedLayer(layerId);
    if (layerId === 'trajectories') {
      setShowTrajectories(!showTrajectories);
    }
  };

  const toggleAnimation = () => {
    setIsAnimating(!isAnimating);
  };

  const resetView = () => {
    if (mapRef.current) {
      mapRef.current.setView([20, 0], 3);
    }
  };

  const handleSearch = () => {
    if (searchQuery.includes(',')) {
      const [lat, lng] = searchQuery.split(',').map(coord => parseFloat(coord.trim()));
      if (!isNaN(lat) && !isNaN(lng) && mapRef.current) {
        mapRef.current.setView([lat, lng], 8);
      }
    } else if (searchQuery.match(/^\d{7}$/)) {
      const float = floats.find(f => f.wmo === searchQuery);
      if (float && mapRef.current) {
        mapRef.current.setView([float.latitude, float.longitude], 10);
        setSelectedFloat(float);
      }
    }
  };

  const getRecentDataCount = (): number => {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    return floats.filter(f => new Date(f.lastUpdate).getTime() > oneDayAgo).length;
  };

  const getTempColorCategory = (temp: number): string => {
    if (temp > 25) return 'hot';
    if (temp > 20) return 'warm';
    if (temp > 15) return 'moderate';
    if (temp > 10) return 'cool';
    return 'cold';
  };

  return (
    <div className={`h-full w-full flex flex-row ${className}`}>
      <style>{`
        .data-quality-gradient {
          background: linear-gradient(90deg, #ef4444 0%, #f59e0b 25%, #eab308 50%, #22c55e 75%, #3b82f6 100%);
        }
        .temp-display[data-temp-color="hot"] { color: #ef4444; }
        .temp-display[data-temp-color="warm"] { color: #f59e0b; }
        .temp-display[data-temp-color="moderate"] { color: #eab308; }
        .temp-display[data-temp-color="cool"] { color: #22c55e; }
      `}</style>
      
      {/* Map Container - Takes remaining space */}
      <div className="flex-1 relative">
        <MapContainer
          center={[20, 0]}
          zoom={3}
          style={{ 
            height: '100%',
            width: '100%',
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 0,
            background: selectedLayer === 'satellite' ?
              'linear-gradient(135deg, #1e3a8a 0%, #3730a3 50%, #581c87 100%)' :
              'transparent'
          }}
          zoomControl={false}
          ref={mapRef}
          doubleClickZoom={true}
          dragging={true}
        >
          {/* Base Tile Layer */}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            opacity={selectedLayer === 'satellite' ? 0.3 : 1}
            className={isAnimating ? 'animate-in fade-in duration-1000' : ''}
          />

          {/* ARGO Float Markers with Enhanced Animations */}
          {selectedLayer === 'floats' && (
            <LayerGroup>
              {floats.map((float) => {
                const isRecent = Date.now() - new Date(float.lastUpdate).getTime() < 24 * 60 * 60 * 1000;

                return (
                  <Marker
                    key={float.wmo}
                    position={[float.latitude, float.longitude]}
                    icon={createFloatIcon(float.status, isRecent)}
                    eventHandlers={{
                      click: () => setSelectedFloat(float),
                    }}
                  >
                    <Popup className="animate-in slide-in-from-bottom-2 duration-300">
                      <div className="p-3 min-w-[280px]">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-semibold text-ocean-600 flex items-center">
                            <Navigation className="mr-2 h-4 w-4" />
                            Float {float.wmo}
                          </h3>
                          <Badge
                            variant={float.status === 'active' ? 'default' : 'secondary'}
                            className={isRecent ? 'animate-pulse' : ''}
                          >
                            {float.status}
                          </Badge>
                        </div>

                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span>Platform:</span>
                            <span className="font-medium">{float.platformType || 'Unknown'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Cycle:</span>
                            <span className="font-medium">{float.cycleNumber || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Last Update:</span>
                            <span className="font-medium">
                              {new Date(float.lastUpdate).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <Button
                          size="sm"
                          variant="ocean"
                          className="w-full mt-3 animate-in slide-in-from-bottom-1 duration-500"
                          onClick={() => setSelectedFloat(float)}
                        >
                          <Activity className="mr-2 h-4 w-4" />
                          View Live Data
                        </Button>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </LayerGroup>
          )}

          {/* Temperature Visualization with Animations */}
          {selectedLayer === 'temperature' && (
            <LayerGroup>
              {floats.map((float) => {
                const measurements = floatMeasurements[float.wmo];
                if (!measurements || measurements.length === 0) return null;

                const latestTemp = measurements[0]?.temperature;
                if (!latestTemp) return null;

                const color = latestTemp > 25 ? '#ef4444' :
                             latestTemp > 20 ? '#f59e0b' :
                             latestTemp > 15 ? '#eab308' :
                             latestTemp > 10 ? '#22c55e' : '#3b82f6';

                return (
                  <CircleMarker
                    key={`temp-${float.wmo}`}
                    center={[float.latitude, float.longitude]}
                    radius={isAnimating ? 10 + Math.sin(Date.now() * 0.001) * 2 : 8}
                    fillColor={color}
                    color={color}
                    weight={2}
                    opacity={0.8}
                    fillOpacity={0.7}
                  >
                    <Popup>
                      <div className="text-center p-3">
                        <div className="font-semibold flex items-center justify-center mb-2">
                          <Thermometer className="mr-2 h-5 w-5 text-red-500 animate-pulse" />
                          Float {float.wmo}
                        </div>
                        <div className="text-2xl font-bold mb-2 drop-shadow-lg temp-display"
                             data-temp-color={getTempColorCategory(latestTemp)}>
                          {latestTemp.toFixed(1)}°C
                        </div>
                        <div className="text-sm text-gray-600">
                          Depth: {measurements[0]?.depth || 'N/A'}m
                        </div>
                        <div className="mt-2 text-xs text-gray-500">
                          {new Date(measurements[0]?.measurementDate).toLocaleString()}
                        </div>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </LayerGroup>
          )}

          {/* Float Trajectories with Smooth Animations */}
          {selectedLayer === 'trajectories' && showTrajectories && selectedFloat && floatMeasurements[selectedFloat.wmo] && (
            <Polyline
              positions={floatMeasurements[selectedFloat.wmo].map(m => [m.latitude, m.longitude])}
              color="#f59e0b"
              weight={4}
              opacity={0.8}
              className={isAnimating ? 'animate-in draw-line duration-2000' : ''}
              pathOptions={{
                dashArray: isAnimating ? '20, 20' : 'none',
                lineCap: 'round',
                lineJoin: 'round'
              }}
            />
          )}
        </MapContainer>

        {/* Loading Overlay with Smooth Animation */}
        {isLoading && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-[2000] animate-in fade-in duration-300">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-ocean-500 mx-auto mb-4"></div>
              <p className="text-ocean-600 font-medium">Loading Ocean Data...</p>
            </div>
          </div>
        )}

        {/* Enhanced Map Controls */}
        <div className="absolute top-4 left-4 z-[1000] space-y-2">
          {/* Search Control */}
          <Card className="glass animate-in slide-in-from-left-2 duration-500">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center">
                <Search className="mr-2 h-4 w-4" />
                Ocean Search
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="relative">
                <Input
                  placeholder="WMO number, coordinates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="w-64 transition-all duration-300 focus:scale-105"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:scale-110 transition-transform duration-200"
                  onClick={handleSearch}
                >
                  <Search className="h-3 w-3" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Connection Status with Animation */}
          <Card className="glass animate-in slide-in-from-left-2 duration-500 delay-100">
            <CardContent className="p-3">
              <div className="flex items-center space-x-2">
                <Wifi className="h-4 w-4 text-green-500 animate-pulse" />
                <span className="text-sm font-medium">🌊 Live Ocean</span>
                {liveStats && (
                  <Badge variant="outline" className="text-xs animate-in zoom-in duration-300">
                    {liveStats.connectedFloats} floats
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Enhanced Animated Layer Controls (Collapsible) */}
        <div className="absolute top-4 right-4 z-[1000]">
          {showAnimatedPanel ? (
            <AnimatedLayerControl
              layers={layers}
              selectedLayer={selectedLayer}
              onLayerChange={handleLayerChange}
              isPlaying={isAnimating}
              onPlayPause={toggleAnimation}
              onReset={resetView}
              onCollapse={() => setShowAnimatedPanel(false)}
            />
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="glass"
              onClick={() => setShowAnimatedPanel(true)}
              title="Show Animated Layers"
              aria-label="Show Animated Layers"
            >
              <Waves className="mr-2 h-4 w-4" /> Layers
            </Button>
          )}
        </div>

        {/* Enhanced Bottom Controls */}
        <div className="absolute bottom-4 left-4 z-[1000] flex space-x-2">
          <Button
            variant="outline"
            className="glass animate-in slide-in-from-bottom-2 duration-500 hover:scale-105 transition-all"
            onClick={loadFloatData}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Ocean
          </Button>
        </div>
      </div>

        {/* Enhanced Side Panel */}
        <div className="w-80 bg-background border-l border-border p-4 space-y-4 overflow-y-auto animate-in slide-in-from-right-2 duration-700 flex-shrink-0">
          <h2 className="text-lg font-semibold mb-4 flex items-center">
            <Cloud className="mr-2 h-5 w-5 text-ocean-500" />
            Ocean Dashboard
          </h2>

        {/* Enhanced Live Statistics */}
        {liveStats && (
          <Card className="animate-in fade-in duration-500 delay-200">
            <CardHeader>
              <CardTitle className="text-sm flex items-center">
                <Activity className="mr-2 h-4 w-4 text-green-500 animate-pulse" />
                Live Ocean Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Active Floats</span>
                <div className="flex items-center space-x-2">
                  <span className="font-medium">{liveStats.connectedFloats}</span>
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
                </div>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Recent Updates</span>
                <span className="font-medium text-blue-600">{liveStats.recentUpdates}</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Data Quality</span>
                  <span className="font-medium">{liveStats.dataQuality}%</span>
                </div>
                <Progress
                  value={liveStats.dataQuality}
                  className="h-2 data-quality-gradient"
                  style={{
                    background: `linear-gradient(90deg, #ef4444 0%, #f59e0b 25%, #eab308 50%, #22c55e 75%, #3b82f6 100%)`
                  }}
                />
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Connection</span>
                <Badge
                  variant={liveStats.connectionStatus === 'connected' ? 'default' : 'secondary'}
                  className={liveStats.connectionStatus === 'connected' ? 'animate-pulse' : ''}
                >
                  {liveStats.connectionStatus}
                </Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Enhanced Recent Updates */}
        <Card className="animate-in fade-in duration-500 delay-300">
          <CardHeader>
            <CardTitle className="text-sm flex items-center justify-between">
              <div className="flex items-center">
                <TrendingUp className="mr-2 h-4 w-4 text-orange-500" />
                Ocean Activity
              </div>
              <Badge variant="outline" className="text-xs">
                {recentUpdates.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {recentUpdates.length > 0 ? (
                recentUpdates.map((update, index) => (
                  <div
                    key={index}
                    className={`flex items-center space-x-2 p-2 bg-muted/50 rounded text-xs animate-in slide-in-from-left duration-300 animation-delay-${index * 50}`}
                  >
                    <div className="flex-shrink-0">
                      {update.type === 'float_position' ? (
                        <MapPin className="h-3 w-3 text-blue-500 animate-bounce" />
                      ) : update.type === 'measurement' ? (
                        <Thermometer className="h-3 w-3 text-red-500 animate-pulse" />
                      ) : (
                        <AlertCircle className="h-3 w-3 text-yellow-500 animate-ping" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">Float {update.floatWmo}</div>
                      <div className="text-muted-foreground">
                        {update.type.replace('_', ' ')} • {new Date(update.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-muted-foreground py-4">
                  <Waves className="h-8 w-8 mx-auto mb-2 opacity-50 animate-pulse" />
                  No recent ocean activity
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Enhanced Selected Float Panel */}
        {selectedFloat && (
          <Card className="animate-in zoom-in duration-500">
            <CardHeader>
              <CardTitle className="text-sm flex items-center">
                <Navigation className="mr-2 h-4 w-4 text-ocean-500 animate-pulse" />
                Selected Float
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-green-500 animate-ping"></div>
                  <span className="font-medium">Float {selectedFloat.wmo}</span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <Badge
                      variant={selectedFloat.status === 'active' ? 'default' : 'secondary'}
                      className="animate-in zoom-in duration-300"
                    >
                      {selectedFloat.status}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform:</span>
                    <span>{selectedFloat.platformType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cycle:</span>
                    <span>{selectedFloat.cycleNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Region:</span>
                    <span>{selectedFloat.region || 'Unknown'}</span>
                  </div>
                </div>

                {floatMeasurements[selectedFloat.wmo] && (
                  <div className="pt-2 border-t animate-in slide-in-from-bottom duration-500">
                    <div className="text-xs text-muted-foreground mb-2 flex items-center">
                      <Activity className="mr-1 h-3 w-3" />
                      Latest Measurements
                    </div>
                    <div className="space-y-1 text-xs">
                      {floatMeasurements[selectedFloat.wmo].slice(0, 3).map((measurement, index) => (
                        <div
                          key={index}
                          className={`flex justify-between animate-in slide-in-from-left duration-300 animation-delay-${index * 100}`}
                        >
                          <span>{measurement.depth}m:</span>
                          <span>
                            {measurement.temperature?.toFixed(1)}°C,
                            {measurement.salinity?.toFixed(1)} PSU
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Ocean Health Overview */}
        <Card className="animate-in fade-in duration-500 delay-500">
          <CardHeader>
            <CardTitle className="text-sm flex items-center">
              <Cloud className="mr-2 h-4 w-4 text-blue-500" />
              Ocean Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Total Floats</span>
              <span className="font-medium">{floats.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Active Network</span>
              <span className="font-medium text-green-600">
                {floats.filter(f => f.status === 'active').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Fresh Data</span>
              <span className="font-medium text-blue-600">{getRecentDataCount()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Data Sources</span>
              <span className="font-medium">{new Set(floats.map(f => f.source)).size}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// Fix Leaflet default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom icons for different float statuses
const createFloatIcon = (status: string, hasRecentData: boolean) => {
  const color = status === 'active' ? (hasRecentData ? '#10b981' : '#f59e0b') : '#ef4444';
  const size = hasRecentData ? 12 : 8;

  return L.divIcon({
    className: 'custom-float-marker animate-in zoom-in duration-500',
    html: `<div style="
      background-color: ${color};
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3), 0 0 0 4px rgba(${color === '#10b981' ? '16, 185, 129' : color === '#f59e0b' ? '245, 158, 11' : '239, 68, 68'}, 0.3);
      ${hasRecentData ? 'animation: floatPulse 3s infinite ease-in-out;' : ''}
      transition: all 0.3s ease;
    "></div>
    <style>
      @keyframes floatPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.3); opacity: 0.7; }
      }
      .custom-float-marker:hover div {
        transform: scale(1.2);
        box-shadow: 0 4px 8px rgba(0,0,0,0.4), 0 0 0 8px rgba(${color === '#10b981' ? '16, 185, 129' : color === '#f59e0b' ? '245, 158, 11' : '239, 68, 68'}, 0.2);
      }
    </style>`,
    iconSize: [size + 8, size + 8],
    iconAnchor: [size / 2 + 4, size / 2 + 4]
  });
};

export default LiveArgoMap;
