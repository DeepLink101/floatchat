import React from 'react';
import { motion } from 'framer-motion';
import { Navigation, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CurrentsCardProps {
  className?: string;
  speed?: number;
  direction?: number; // degrees from north
  intensity?: 'low' | 'moderate' | 'strong';
}

export const CurrentsCard: React.FC<CurrentsCardProps> = ({
  className,
  speed = 1.2,
  direction = 45,
  intensity = 'moderate',
}) => {
  const getIntensityProperties = (level: 'low' | 'moderate' | 'strong') => {
    switch (level) {
      case 'low':
        return { 
          color: 'text-green-600 dark:text-green-400', 
          label: 'Light Current',
          bgGradient: 'from-green-500/20 to-emerald-500/20'
        };
      case 'moderate':
        return { 
          color: 'text-yellow-600 dark:text-yellow-400', 
          label: 'Moderate Current',
          bgGradient: 'from-yellow-500/20 to-orange-500/20'
        };
      case 'strong':
        return { 
          color: 'text-red-600 dark:text-red-400', 
          label: 'Strong Current',
          bgGradient: 'from-red-500/20 to-pink-500/20'
        };
    }
  };

  const intensityProps = getIntensityProperties(intensity);

  const getDirectionLabel = (degrees: number) => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
  };

  return (
    <div className={cn(
      'relative w-full h-full p-6 rounded-2xl overflow-hidden',
      `bg-gradient-to-br ${intensityProps.bgGradient}`,
      'border border-white/20 shadow-lg backdrop-blur-xl group',
      'transition-all duration-300 hover:shadow-2xl hover:-translate-y-1',
      className
    )}>
      {/* Card Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
          <Navigation className="h-5 w-5" />
          <h3 className="font-semibold">Ocean Currents</h3>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex items-center justify-between">
        {/* Speed and Direction */}
        <div>
          <p className="text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
            {speed.toFixed(1)}
            <span className="text-lg font-medium text-slate-500 dark:text-slate-400 ml-1">m/s</span>
          </p>
          <p className={cn('text-sm font-medium mt-1', intensityProps.color)}>
            {intensityProps.label}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Direction: {getDirectionLabel(direction)} ({direction}°)
          </p>
        </div>

        {/* Directional Arrow */}
        <div className="relative">
          <motion.div
            className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center"
            animate={{ rotate: direction }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          >
            <ArrowUp className="h-8 w-8 text-slate-700 dark:text-slate-300" />
          </motion.div>
          
          {/* Compass Points */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-20 h-20 relative">
              {['N', 'E', 'S', 'W'].map((point, index) => (
                <div
                  key={point}
                  className={cn(
                    'absolute text-xs font-medium text-slate-500 dark:text-slate-400',
                    index === 0 && '-top-6 left-1/2 transform -translate-x-1/2',
                    index === 1 && 'right-0 top-1/2 transform translate-x-6 -translate-y-1/2',
                    index === 2 && '-bottom-6 left-1/2 transform -translate-x-1/2',
                    index === 3 && 'left-0 top-1/2 transform -translate-x-6 -translate-y-1/2'
                  )}
                >
                  {point}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Speed Indicator Bar */}
      <div className="mt-4 w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <motion.div
          className={cn(
            'h-full rounded-full',
            intensity === 'low' && 'bg-gradient-to-r from-green-400 to-emerald-500',
            intensity === 'moderate' && 'bg-gradient-to-r from-yellow-400 to-orange-500',
            intensity === 'strong' && 'bg-gradient-to-r from-red-400 to-pink-500'
          )}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min((speed / 3) * 100, 100)}%` }} // Assuming max speed of 3 m/s
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </div>

      {/* Decorative Gradient */}
      <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-current/20 to-transparent blur-2xl opacity-50 group-hover:opacity-80 transition-opacity"></div>
    </div>
  );
};
