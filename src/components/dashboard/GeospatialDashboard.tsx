/**
 * Geospatial Visualization Dashboard
 * Interactive maps and visualizations using Plotly and Leaflet
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Map, 
  BarChart3, 
  LineChart, 
  Globe, 
  Layers, 
  Filter,
  Download,
  RefreshCw,
  MapPin,
  Activity,
  TrendingUp
} from 'lucide-react';
import Plot from 'react-plotly.js';
import { MapContainer, TileLayer, CircleMarker, Popup, LayersControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface GeospatialData {
  floats: {
    wmo: string;
    latitude: number;
    longitude: number;
    temperature: number;
    salinity: number;
    depth: number;
    date: string;
    region: string;
    status: 'active' | 'inactive';
  }[];
  gridData: {
    lat: number[];
    lng: number[];
    temperature: number[][];
    salinity: number[][];
  };
  timeSeriesData: {
    dates: string[];
    regions: Record<string, {
      temperature: number[];
      salinity: number[];
      count: number[];
    }>;
  };
}

interface DashboardProps {
  className?: string;
}

export const GeospatialDashboard: React.FC<DashboardProps> = ({ className }) => {
  const [data, setData] = useState<GeospatialData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedParameter, setSelectedParameter] = useState<string>('temperature');
  // Map view defaults
  const mapCenter: [number, number] = [20, 0];
  const mapZoom = 3;
  const [activeLayer, setActiveLayer] = useState<string>('floats');

  // Load geospatial data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Generate mock geospatial data for demonstration
      const mockData = generateMockGeospatialData();
      setData(mockData);
    } catch (error) {
      console.error('Failed to load geospatial data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter data by region
  const filteredData = data ? {
    ...data,
    floats: selectedRegion === 'all' 
      ? data.floats 
      : data.floats.filter(f => f.region === selectedRegion)
  } : null;

  // Get unique regions
  const regions = data ? ['all', ...Array.from(new Set(data.floats.map(f => f.region)))] : [];

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Geospatial Dashboard</h2>
          <p className="text-muted-foreground">
            Interactive oceanographic data visualization and analysis
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Visualization Controls
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Region:</label>
              <select
                aria-label="Region selection"
                value={selectedRegion} 
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="px-3 py-1 border rounded-md text-sm"
              >
                {regions.map(region => (
                  <option key={region} value={region}>
                    {region === 'all' ? 'All Regions' : region}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Parameter:</label>
              <select
                aria-label="Parameter selection"
                value={selectedParameter} 
                onChange={(e) => setSelectedParameter(e.target.value)}
                className="px-3 py-1 border rounded-md text-sm"
              >
                <option value="temperature">Temperature</option>
                <option value="salinity">Salinity</option>
                <option value="depth">Depth</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Layer:</label>
              <select
                aria-label="Layer selection"
                value={activeLayer} 
                onChange={(e) => setActiveLayer(e.target.value)}
                className="px-3 py-1 border rounded-md text-sm"
              >
                <option value="floats">ARGO Floats</option>
                <option value="temperature">Temperature Grid</option>
                <option value="salinity">Salinity Grid</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      {filteredData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Active Floats</p>
                  <p className="text-2xl font-bold">
                    {filteredData.floats.filter(f => f.status === 'active').length}
                  </p>
                </div>
                <Activity className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Avg Temperature</p>
                  <p className="text-2xl font-bold">
                    {(filteredData.floats.reduce((sum, f) => sum + f.temperature, 0) / filteredData.floats.length).toFixed(1)}°C
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Avg Salinity</p>
                  <p className="text-2xl font-bold">
                    {(filteredData.floats.reduce((sum, f) => sum + f.salinity, 0) / filteredData.floats.length).toFixed(1)} PSU
                  </p>
                </div>
                <BarChart3 className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Coverage Area</p>
                  <p className="text-2xl font-bold">
                    {regions.length - 1} Regions
                  </p>
                </div>
                <Globe className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Visualization Tabs */}
      <Tabs defaultValue="map" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="map" className="flex items-center gap-2">
            <Map className="h-4 w-4" />
            Interactive Map
          </TabsTrigger>
          <TabsTrigger value="heatmap" className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            Heatmap
          </TabsTrigger>
          <TabsTrigger value="timeseries" className="flex items-center gap-2">
            <LineChart className="h-4 w-4" />
            Time Series
          </TabsTrigger>
          <TabsTrigger value="analysis" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Analysis
          </TabsTrigger>
        </TabsList>

        {/* Interactive Map */}
        <TabsContent value="map">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                ARGO Float Locations - {selectedRegion === 'all' ? 'Global View' : selectedRegion}
              </CardTitle>
              <CardDescription>
                Interactive map showing ARGO float positions colored by {selectedParameter}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[600px] w-full border rounded-lg overflow-hidden">
                {filteredData && (
                  <MapContainer
                    center={mapCenter}
                    zoom={mapZoom}
                    style={{ height: '100%', width: '100%' }}
                  >
                    <LayersControl position="topright">
                      <LayersControl.BaseLayer checked name="OpenStreetMap">
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                      </LayersControl.BaseLayer>
                      <LayersControl.BaseLayer name="Satellite">
                        <TileLayer
                          attribution='&copy; <a href="https://www.esri.com/">Esri</a>'
                          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                        />
                      </LayersControl.BaseLayer>
                    </LayersControl>

                    {filteredData.floats.map((float, index) => {
                      const value = float[selectedParameter as keyof typeof float] as number;
                      const color = getColorForValue(value, selectedParameter);
                      
                      return (
                        <CircleMarker
                          key={`${float.wmo}-${index}`}
                          center={[float.latitude, float.longitude]}
                          radius={8}
                          fillColor={color}
                          color={float.status === 'active' ? '#000' : '#666'}
                          weight={2}
                          opacity={0.8}
                          fillOpacity={0.7}
                        >
                          <Popup>
                            <div className="p-2">
                              <h3 className="font-semibold">Float {float.wmo}</h3>
                              <p className="text-sm text-gray-600">{float.region}</p>
                              <div className="mt-2 space-y-1 text-sm">
                                <div>Temperature: {float.temperature.toFixed(1)}°C</div>
                                <div>Salinity: {float.salinity.toFixed(1)} PSU</div>
                                <div>Depth: {float.depth.toFixed(0)}m</div>
                                <div>Date: {float.date}</div>
                                <Badge variant={float.status === 'active' ? 'default' : 'secondary'}>
                                  {float.status}
                                </Badge>
                              </div>
                            </div>
                          </Popup>
                        </CircleMarker>
                      );
                    })}
                  </MapContainer>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Heatmap */}
        <TabsContent value="heatmap">
          <Card>
            <CardHeader>
              <CardTitle>Parameter Heatmap - {selectedParameter}</CardTitle>
              <CardDescription>
                Gridded visualization of {selectedParameter} distribution
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredData && (
                <Plot
                  data={[
                    {
                      z: selectedParameter === 'temperature' 
                        ? filteredData.gridData.temperature 
                        : filteredData.gridData.salinity,
                      x: filteredData.gridData.lng,
                      y: filteredData.gridData.lat,
                      type: 'heatmap',
                      colorscale: selectedParameter === 'temperature' ? 'RdYlBu_r' : 'Viridis',
                      showscale: true,
                      colorbar: {
                        title: { text: selectedParameter === 'temperature' ? 'Temperature (°C)' : 'Salinity (PSU)' }
                      }
                    }
                  ]}
                  layout={{
                    title: { text: `${selectedParameter} Distribution` },
                    xaxis: { title: 'Longitude' },
                    yaxis: { title: 'Latitude' },
                    height: 500,
                    margin: { t: 50, r: 50, b: 50, l: 50 }
                  }}
                  config={{ responsive: true }}
                  className="w-full"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Time Series */}
        <TabsContent value="timeseries">
          <Card>
            <CardHeader>
              <CardTitle>Time Series Analysis</CardTitle>
              <CardDescription>
                Temporal trends of {selectedParameter} across different regions
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data && (
                <Plot
                  data={Object.entries(data.timeSeriesData.regions).map(([region, regionData]) => ({
                    x: data.timeSeriesData.dates,
                    y: selectedParameter === 'temperature' 
                      ? regionData.temperature 
                      : regionData.salinity,
                    type: 'scatter',
                    mode: 'lines+markers',
                    name: region,
                    line: { width: 2 }
                  }))}
                  layout={{
                    title: { text: `${selectedParameter} Trends Over Time` },
                    xaxis: { title: 'Date' },
                    yaxis: { 
                      title: selectedParameter === 'temperature' ? 'Temperature (°C)' : 'Salinity (PSU)'
                    },
                    height: 400,
                    margin: { t: 50, r: 50, b: 50, l: 50 },
                    showlegend: true
                  }}
                  config={{ responsive: true }}
                  className="w-full"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analysis */}
        <TabsContent value="analysis">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Regional Comparison */}
            <Card>
              <CardHeader>
                <CardTitle>Regional Comparison</CardTitle>
                <CardDescription>
                  Average {selectedParameter} by region
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredData && (
                  <Plot
                    data={[
                      {
                        x: regions.filter(r => r !== 'all'),
                        y: regions.filter(r => r !== 'all').map(region => {
  const regionFloats = data!.floats.filter(f => f.region === region);
                          const sum = regionFloats.reduce((acc, f) => {
                            const value = f[selectedParameter as keyof typeof f];
                            return acc + (typeof value === 'number' ? value : parseFloat(value as string) || 0);
                          }, 0);
                          return sum / regionFloats.length;
                        }),
                        type: 'bar',
                        marker: { color: 'rgba(55, 128, 191, 0.7)' }
                      }
                    ]}
                    layout={{
                      title: { text: `Average ${selectedParameter} by Region` },
                      xaxis: { title: 'Region' },
                      yaxis: { 
                        title: selectedParameter === 'temperature' ? 'Temperature (°C)' : 'Salinity (PSU)'
                      },
                      height: 300,
                      margin: { t: 50, r: 50, b: 100, l: 50 }
                    }}
                    config={{ responsive: true }}
                    className="w-full"
                  />
                )}
              </CardContent>
            </Card>

            {/* Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Parameter Distribution</CardTitle>
                <CardDescription>
                  Histogram of {selectedParameter} values
                </CardDescription>
              </CardHeader>
              <CardContent>
                {filteredData && (
                  <Plot
                    data={[
                      {
                        x: filteredData.floats.map(f => f[selectedParameter as keyof typeof f] as number),
                        type: 'histogram',
                      xbins: { start: 0, end: 40, size: 2 },
                      marker: { color: 'rgba(255, 100, 102, 0.7)' }
                      }
                    ]}
                    layout={{
                      title: { text: `${selectedParameter} Distribution` },
                      xaxis: { 
                        title: selectedParameter === 'temperature' ? 'Temperature (°C)' : 'Salinity (PSU)'
                      },
                      yaxis: { title: 'Frequency' },
                      height: 300,
                      margin: { t: 50, r: 50, b: 50, l: 50 }
                    }}
                    config={{ responsive: true }}
                    className="w-full"
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

// Helper function to generate mock geospatial data
function generateMockGeospatialData(): GeospatialData {
  const regions = ['Arabian Sea', 'Bay of Bengal', 'Central Indian Ocean', 'Southern Indian Ocean'];
  const floats = [];
  
  // Generate mock float data
  for (let i = 0; i < 50; i++) {
    const region = regions[Math.floor(Math.random() * regions.length)];
    let lat, lng;
    
    // Set coordinates based on region
    switch (region) {
      case 'Arabian Sea':
        lat = 10 + Math.random() * 15;
        lng = 50 + Math.random() * 25;
        break;
      case 'Bay of Bengal':
        lat = 5 + Math.random() * 20;
        lng = 80 + Math.random() * 20;
        break;
      case 'Central Indian Ocean':
        lat = -10 + Math.random() * 20;
        lng = 60 + Math.random() * 30;
        break;
      default:
        lat = -40 + Math.random() * 20;
        lng = 40 + Math.random() * 80;
    }
    
    floats.push({
      wmo: `59${6000 + i}`,
      latitude: lat,
      longitude: lng,
      temperature: 15 + Math.random() * 15,
      salinity: 34 + Math.random() * 3,
      depth: Math.random() * 2000,
      date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      region,
      status: (Math.random() > 0.2 ? 'active' : 'inactive') as 'active' | 'inactive'
    });
  }
  
  // Generate grid data
  const latRange = Array.from({ length: 20 }, (_, i) => -40 + i * 4);
  const lngRange = Array.from({ length: 25 }, (_, i) => 20 + i * 4);
  const temperatureGrid = latRange.map((_lat) => 
    lngRange.map((_lng) => 25 - Math.abs(-20) / 2 + Math.random() * 5)
  );
  const salinityGrid = latRange.map((_lat) => 
    lngRange.map((_lng) => 35 + Math.random() * 2)
  );
  
  // Generate time series data
  const dates = Array.from({ length: 30 }, (_, i) => 
    new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  
  const timeSeriesData = {
    dates,
    regions: regions.reduce((acc, region) => {
      acc[region] = {
        temperature: dates.map(() => 20 + Math.random() * 10),
        salinity: dates.map(() => 34 + Math.random() * 2),
        count: dates.map(() => Math.floor(Math.random() * 20) + 5)
      };
      return acc;
    }, {} as Record<string, any>)
  };
  
  return {
    floats,
    gridData: {
      lat: latRange,
      lng: lngRange,
      temperature: temperatureGrid,
      salinity: salinityGrid
    },
    timeSeriesData
  };
}

// Helper function to get color for parameter value
function getColorForValue(value: number, parameter: string): string {
  if (parameter === 'temperature') {
    // Temperature color scale (blue to red)
    const normalized = Math.max(0, Math.min(1, (value - 10) / 20));
    const r = Math.floor(255 * normalized);
    const b = Math.floor(255 * (1 - normalized));
    return `rgb(${r}, 100, ${b})`;
  } else if (parameter === 'salinity') {
    // Salinity color scale (green to yellow)
    const normalized = Math.max(0, Math.min(1, (value - 33) / 4));
    const g = Math.floor(255 * normalized);
    return `rgb(0, ${g}, 100)`;
  } else {
    // Depth color scale (light to dark blue)
    const normalized = Math.max(0, Math.min(1, value / 2000));
    const intensity = Math.floor(255 * (1 - normalized));
    return `rgb(0, 100, ${intensity})`;
  }
}
