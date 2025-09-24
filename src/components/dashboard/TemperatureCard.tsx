import React from 'react';
import { motion } from 'framer-motion';
import { Thermometer, TrendingUp, TrendingDown } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';

interface TemperatureCardProps {
  className?: string;
  temperature?: number;
  trend?: number;
  historicalData?: { time: string; temp: number }[];
}

const mockData = [
  { time: '00:00', temp: 18.2 },
  { time: '03:00', temp: 18.1 },
  { time: '06:00', temp: 18.0 },
  { time: '09:00', temp: 18.3 },
  { time: '12:00', temp: 18.5 },
  { time: '15:00', temp: 18.6 },
  { time: '18:00', temp: 18.4 },
  { time: '21:00', temp: 18.3 },
];

export const TemperatureCard: React.FC<TemperatureCardProps> = ({
  className,
  temperature = 18.5,
  trend = 0.2,
  historicalData = mockData,
}) => {
  const isTrendingUp = trend >= 0;

  return (
    <div className={cn(
      'relative w-full h-full p-6 rounded-2xl overflow-hidden',
      'bg-gradient-to-br from-red-500/20 to-orange-500/20',
      'border border-white/20 shadow-lg backdrop-blur-xl group',
      'transition-all duration-300 hover:shadow-2xl hover:-translate-y-1',
      className
    )}>
      {/* Card Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
          <Thermometer className="h-5 w-5" />
          <h3 className="font-semibold">Sea Temperature</h3>
        </div>
        <div className={cn(
          'flex items-center text-sm font-medium',
          isTrendingUp ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
        )}>
          {isTrendingUp ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          <span className="ml-1">{Math.abs(trend)}°</span>
        </div>
      </div>

      {/* Main Metric */}
      <div className="mb-4">
        <p className="text-5xl font-bold text-slate-900 dark:text-white tracking-tight">
          {temperature.toFixed(1)}°C
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">Surface Average</p>
      </div>

      {/* Trend Graph */}
      <div className="h-24 -mx-6 -mb-6">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={historicalData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
            <Tooltip
              contentStyle={{
                background: 'rgba(255, 255, 255, 0.8)',
                border: '1px solid rgba(200, 200, 200, 0.5)',
                borderRadius: '10px',
                backdropFilter: 'blur(5px)',
              }}
              labelStyle={{ fontWeight: 'bold' }}
              formatter={(value: number) => [`${value}°C`, 'Temperature']}
            />
            <Line
              type="monotone"
              dataKey="temp"
              stroke="#ef4444"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 6, fill: '#ef4444' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Decorative Gradient */}
      <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-red-500/30 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
    </div>
  );
};
