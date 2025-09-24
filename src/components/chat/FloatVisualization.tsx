import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter, AreaChart, Area, BarChart, Bar } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Download, TrendingUp, TrendingDown, Activity, MapPin, Thermometer, Droplets } from 'lucide-react';

interface FloatVisualizationProps {
  data: any;
  onDownload: (format: string) => void;
}

export const FloatVisualization: React.FC<FloatVisualizationProps> = ({ data, onDownload }) => {
  const { float, lifecycle, statistics, trends, anomalies, seasonalPatterns } = data;

  // Prepare data for charts
  const temperatureData = trends.temperatureTrend.map((item: any, index: number) => ({
    date: item.date.toLocaleDateString(),
    temperature: item.temperature,
    depth: item.depth,
    index
  }));

  const salinityData = trends.salinityTrend.map((item: any, index: number) => ({
    date: item.date.toLocaleDateString(),
    salinity: item.salinity,
    depth: item.depth,
    index
  }));

  const trajectoryData = trends.geographicTrajectory.map((item: any, index: number) => ({
    longitude: item.longitude,
    latitude: item.latitude,
    date: item.date.toLocaleDateString(),
    index
  }));

  const seasonalData = seasonalPatterns.map((pattern: any) => ({
    season: pattern.season,
    temperature: pattern.averageTemperature,
    salinity: pattern.averageSalinity,
    measurements: pattern.measurementCount
  }));

  const depthProfileData = trends.temperatureTrend
    .filter((item: any) => item.temperature && item.depth)
    .map((item: any) => ({
      depth: -item.depth, // Negative for proper depth visualization
      temperature: item.temperature
    }))
    .sort((a, b) => b.depth - a.depth); // Sort by depth

  return (
    <div className="space-y-6 p-4 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">ARGO Float {float.wmo} Analysis</h2>
          <p className="text-gray-600">Comprehensive lifecycle visualization and statistics</p>
        </div>
        <div className="flex space-x-2">
          <Button onClick={() => onDownload('csv')} size="sm" variant="outline">
            <Download className="h-4 w-4 mr-2" />
            CSV
          </Button>
          <Button onClick={() => onDownload('excel')} size="sm" variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Excel
          </Button>
          <Button onClick={() => onDownload('pdf')} size="sm" variant="outline">
            <Download className="h-4 w-4 mr-2" />
            PDF
          </Button>
          <Button onClick={() => onDownload('netcdf')} size="sm" variant="default">
            <Download className="h-4 w-4 mr-2" />
            NetCDF
          </Button>
        </div>
      </div>

      {/* Key Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white/80 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Activity className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Operational Days</p>
                <p className="text-2xl font-bold text-blue-600">{lifecycle.activeDays}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Thermometer className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-sm text-gray-600">Avg Temperature</p>
                <p className="text-2xl font-bold text-red-500">{statistics.averageTemperature.toFixed(1)}°C</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Droplets className="h-5 w-5 text-cyan-600" />
              <div>
                <p className="text-sm text-gray-600">Avg Salinity</p>
                <p className="text-2xl font-bold text-cyan-600">{statistics.averageSalinity.toFixed(1)} PSU</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur">
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <MapPin className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Regions</p>
                <p className="text-2xl font-bold text-green-600">{lifecycle.regions.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Temperature Trend Chart */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-red-500" />
            <span>Temperature Trend Over Time</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={temperatureData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
              <XAxis 
                dataKey="index" 
                tickFormatter={(value) => temperatureData[value]?.date || ''}
                stroke="#6b7280"
              />
              <YAxis stroke="#6b7280" />
              <Tooltip 
                labelFormatter={(value) => `Date: ${temperatureData[value]?.date}`}
                formatter={(value: any, name: string) => [
                  `${value?.toFixed(2)}°C`,
                  'Temperature'
                ]}
                contentStyle={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="temperature" 
                stroke="#ef4444" 
                strokeWidth={2}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: '#ef4444', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Salinity Trend Chart */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingDown className="h-5 w-5 text-cyan-600" />
            <span>Salinity Trend Over Time</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={salinityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
              <XAxis 
                dataKey="index"
                tickFormatter={(value) => salinityData[value]?.date || ''}
                stroke="#6b7280"
              />
              <YAxis stroke="#6b7280" />
              <Tooltip 
                labelFormatter={(value) => `Date: ${salinityData[value]?.date}`}
                formatter={(value: any, name: string) => [
                  `${value?.toFixed(2)} PSU`,
                  'Salinity'
                ]}
                contentStyle={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey="salinity" 
                stroke="#06b6d4" 
                fill="rgba(6, 182, 212, 0.3)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Geographic Trajectory */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <MapPin className="h-5 w-5 text-green-600" />
            <span>Geographic Trajectory</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart data={trajectoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
              <XAxis 
                dataKey="longitude" 
                domain={['dataMin - 1', 'dataMax + 1']}
                label={{ value: 'Longitude', position: 'insideBottom', offset: -10 }}
                stroke="#6b7280"
              />
              <YAxis 
                dataKey="latitude" 
                domain={['dataMin - 1', 'dataMax + 1']}
                label={{ value: 'Latitude', angle: -90, position: 'insideLeft' }}
                stroke="#6b7280"
              />
              <Tooltip 
                formatter={(value: any, name: string) => [
                  name === 'latitude' ? `${value?.toFixed(3)}°N` : `${value?.toFixed(3)}°E`,
                  name === 'latitude' ? 'Latitude' : 'Longitude'
                ]}
                contentStyle={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
              />
              <Scatter 
                dataKey="latitude" 
                fill="#10b981"
                stroke="#059669"
                strokeWidth={1}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Depth Profile */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5 text-purple-600" />
            <span>Temperature-Depth Profile</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={400}>
            <ScatterChart data={depthProfileData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
              <XAxis 
                dataKey="temperature"
                label={{ value: 'Temperature (°C)', position: 'insideBottom', offset: -10 }}
                stroke="#6b7280"
              />
              <YAxis 
                dataKey="depth"
                label={{ value: 'Depth (m)', angle: -90, position: 'insideLeft' }}
                stroke="#6b7280"
              />
              <Tooltip 
                formatter={(value: any, name: string) => [
                  name === 'temperature' ? `${value?.toFixed(2)}°C` : `${Math.abs(value)?.toFixed(1)}m`,
                  name === 'temperature' ? 'Temperature' : 'Depth'
                ]}
                contentStyle={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
              />
              <Scatter 
                dataKey="temperature" 
                fill="#8b5cf6"
                stroke="#7c3aed"
                strokeWidth={1}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Seasonal Patterns */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5 text-orange-600" />
            <span>Seasonal Patterns</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={seasonalData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
              <XAxis dataKey="season" stroke="#6b7280" />
              <YAxis stroke="#6b7280" />
              <Tooltip 
                formatter={(value: any, name: string) => [
                  name === 'temperature' ? `${value?.toFixed(1)}°C` : 
                  name === 'salinity' ? `${value?.toFixed(1)} PSU` : value,
                  name === 'temperature' ? 'Temperature' : 
                  name === 'salinity' ? 'Salinity' : 'Measurements'
                ]}
                contentStyle={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Bar dataKey="temperature" fill="#f59e0b" name="Temperature (°C)" />
              <Bar dataKey="salinity" fill="#06b6d4" name="Salinity (PSU)" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Anomalies Section */}
      {anomalies.length > 0 && (
        <Card className="bg-white/90 backdrop-blur border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-orange-700">
              <Activity className="h-5 w-5" />
              <span>Detected Anomalies ({anomalies.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {anomalies.slice(0, 6).map((anomaly: any, index: number) => (
                <div key={index} className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline" className="text-orange-700 border-orange-300">
                      {anomaly.type}
                    </Badge>
                    <span className="text-sm text-gray-600">
                      {new Date(anomaly.date).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm">
                    <span className="font-medium">Value:</span> {anomaly.value.toFixed(2)}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Expected:</span> {anomaly.expected.toFixed(2)}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Deviation:</span> {anomaly.deviation.toFixed(1)}σ
                  </p>
                </div>
              ))}
            </div>
            {anomalies.length > 6 && (
              <p className="text-sm text-gray-600 mt-4">
                ... and {anomalies.length - 6} more anomalies detected
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Summary Statistics */}
      <Card className="bg-white/90 backdrop-blur">
        <CardHeader>
          <CardTitle>Summary Statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <h4 className="font-semibold text-gray-700 mb-2">Operational Metrics</h4>
              <div className="space-y-1 text-sm">
                <p><span className="font-medium">Total Measurements:</span> {statistics.totalMeasurements}</p>
                <p><span className="font-medium">Data Quality:</span> {statistics.dataQuality.toFixed(1)}%</p>
                <p><span className="font-medium">Measurement Frequency:</span> {statistics.measurementFrequency.toFixed(2)}/day</p>
              </div>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-700 mb-2">Environmental Ranges</h4>
              <div className="space-y-1 text-sm">
                <p><span className="font-medium">Temperature:</span> {lifecycle.temperatureRange.min.toFixed(1)}°C to {lifecycle.temperatureRange.max.toFixed(1)}°C</p>
                <p><span className="font-medium">Salinity:</span> {lifecycle.salinityRange.min.toFixed(1)} to {lifecycle.salinityRange.max.toFixed(1)} PSU</p>
                <p><span className="font-medium">Depth:</span> {lifecycle.depthRange.min.toFixed(1)} to {lifecycle.depthRange.max.toFixed(1)} m</p>
              </div>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-700 mb-2">Geographic Coverage</h4>
              <div className="space-y-1 text-sm">
                <p><span className="font-medium">Regions Visited:</span> {lifecycle.regions.length}</p>
                <p><span className="font-medium">Deployment:</span> {lifecycle.deploymentDate.toLocaleDateString()}</p>
                <p><span className="font-medium">Last Active:</span> {lifecycle.lastActiveDate.toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
