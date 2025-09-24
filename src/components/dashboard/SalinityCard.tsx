import React from 'react';
import { motion } from 'framer-motion';
import { Droplets } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SalinityCardProps {
  className?: string;
  salinity?: number;
  salinityLevel?: 'low' | 'normal' | 'high';
}

export const SalinityCard: React.FC<SalinityCardProps> = ({
  className,
  salinity = 34.2,
  salinityLevel = 'normal',
}) => {
  const getLevelProperties = (level: 'low' | 'normal' | 'high') => {
    switch (level) {
      case 'low':
        return { color: 'text-blue-600 dark:text-blue-400', label: 'Low Salinity' };
      case 'normal':
        return { color: 'text-green-600 dark:text-green-400', label: 'Normal Salinity' };
      case 'high':
        return { color: 'text-yellow-600 dark:text-yellow-400', label: 'High Salinity' };
    }
  };

  const levelProps = getLevelProperties(salinityLevel);

  return (
    <div className={cn(
      'relative w-full h-full p-6 rounded-2xl overflow-hidden',
      'bg-gradient-to-br from-blue-500/20 to-purple-500/20',
      'border border-white/20 shadow-lg backdrop-blur-xl group',
      'transition-all duration-300 hover:shadow-2xl hover:-translate-y-1',
      className
    )}>
      {/* Card Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
          <Droplets className="h-5 w-5" />
          <h3 className="font-semibold">Salinity</h3>
        </div>
      </div>

      {/* Main Metric */}
      <div className="mb-4 text-center">
        <p className="text-5xl font-bold text-slate-900 dark:text-white tracking-tight">
          {salinity.toFixed(1)}
          <span className="text-2xl font-medium text-slate-500 dark:text-slate-400 ml-1">PSU</span>
        </p>
        <p className={cn('text-sm font-medium mt-1', levelProps.color)}>
          {levelProps.label}
        </p>
      </div>

      {/* Visual Indicator */}
      <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-blue-400 to-purple-500 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${(salinity / 40) * 100}%` }} // Assuming max salinity of 40 PSU
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </div>

      {/* Decorative Gradient */}
      <div className="absolute -bottom-1/4 -left-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-blue-500/30 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
    </div>
  );
};
