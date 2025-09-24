import React, { useState } from 'react';
import { BarChart3, Layers, Thermometer, Droplets } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ProfileData {
  depth: number;
  temperature: number;
  salinity: number;
}

interface ProfileChartProps {
  className?: string;
  data?: ProfileData[];
  activeParameter?: 'temperature' | 'salinity' | 'both';
}

const mockProfileData: ProfileData[] = [
  { depth: 0, temperature: 18.5, salinity: 34.2 },
  { depth: 10, temperature: 18.3, salinity: 34.3 },
  { depth: 20, temperature: 18.0, salinity: 34.4 },
  { depth: 50, temperature: 17.2, salinity: 34.6 },
  { depth: 100, temperature: 15.8, salinity: 34.8 },
  { depth: 200, temperature: 12.5, salinity: 35.0 },
  { depth: 500, temperature: 8.2, salinity: 35.2 },
  { depth: 1000, temperature: 4.1, salinity: 35.1 },
  { depth: 2000, temperature: 2.3, salinity: 34.9 },
];

export const ProfileChart: React.FC<ProfileChartProps> = ({
  className,
  data = mockProfileData,
  activeParameter = 'both',
}) => {
  const [selectedParameter, setSelectedParameter] = useState<'temperature' | 'salinity' | 'both'>(activeParameter);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg p-3 shadow-lg">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{`Depth: ${label}m`}</p>
          {payload.map((entry: any, index: number) => {
            const colorClass = entry.color === '#ef4444' ? 'text-red-500' :
                              entry.color === '#3b82f6' ? 'text-blue-500' : 'text-gray-500';
            return (
              <p
                key={index}
                className={`text-sm ${colorClass}`}
              >
                {entry.name}: {entry.value.toFixed(1)}{entry.name === 'Temperature' ? '°C' : ' PSU'}
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };

  return (
    <div className={cn(
      'relative w-full h-full p-6 rounded-2xl overflow-hidden',
      'bg-gradient-to-br from-indigo-500/20 to-purple-500/20',
      'border border-white/20 shadow-lg backdrop-blur-xl group',
      'transition-all duration-300 hover:shadow-2xl hover:-translate-y-1',
      className
    )}>
      {/* Card Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
          <Layers className="h-5 w-5" />
          <h3 className="font-semibold">Depth Profile</h3>
        </div>
        <BarChart3 className="h-5 w-5 text-slate-600 dark:text-slate-400" />
      </div>

      {/* Parameter Selection */}
      <div className="flex space-x-2 mb-4">
        <Button
          variant={selectedParameter === 'temperature' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setSelectedParameter('temperature')}
          className="text-xs"
        >
          <Thermometer className="h-3 w-3 mr-1" />
          Temp
        </Button>
        <Button
          variant={selectedParameter === 'salinity' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setSelectedParameter('salinity')}
          className="text-xs"
        >
          <Droplets className="h-3 w-3 mr-1" />
          Salinity
        </Button>
        <Button
          variant={selectedParameter === 'both' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setSelectedParameter('both')}
          className="text-xs"
        >
          Both
        </Button>
      </div>

      {/* Chart */}
      <div className="h-64 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <XAxis 
              dataKey="depth" 
              type="number"
              domain={['dataMin', 'dataMax']}
              tick={{ fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis 
              reversed
              tick={{ fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              label={{ value: 'Depth (m)', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            
            {(selectedParameter === 'temperature' || selectedParameter === 'both') && (
              <Line
                type="monotone"
                dataKey="temperature"
                stroke="#ef4444"
                strokeWidth={2}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                name="Temperature"
              />
            )}
            
            {(selectedParameter === 'salinity' || selectedParameter === 'both') && (
              <Line
                type="monotone"
                dataKey="salinity"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                name="Salinity"
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div className="text-center">
          <p className="text-slate-600 dark:text-slate-400">Surface Temp</p>
          <p className="font-semibold text-slate-900 dark:text-white">
            {data[0]?.temperature.toFixed(1)}°C
          </p>
        </div>
        <div className="text-center">
          <p className="text-slate-600 dark:text-slate-400">Max Depth</p>
          <p className="font-semibold text-slate-900 dark:text-white">
            {Math.max(...data.map(d => d.depth))}m
          </p>
        </div>
      </div>

      {/* Decorative Gradient */}
      <div className="absolute -bottom-1/4 -left-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-indigo-500/30 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
    </div>
  );
};
