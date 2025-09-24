import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, SkipBack, SkipForward, Calendar, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TimelineSliderProps {
  className?: string;
  startDate?: Date;
  endDate?: Date;
  currentDate?: Date;
  onDateChange?: (date: Date) => void;
  onPlayPause?: (isPlaying: boolean) => void;
  isPlaying?: boolean;
  step?: number; // hours
}

export const TimelineSlider: React.FC<TimelineSliderProps> = ({
  className,
  startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
  endDate = new Date(),
  currentDate = new Date(),
  onDateChange,
  onPlayPause,
  isPlaying = false,
  step = 6, // 6 hours
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [localCurrentDate, setLocalCurrentDate] = useState(currentDate);

  const totalDuration = endDate.getTime() - startDate.getTime();
  const currentPosition = ((localCurrentDate.getTime() - startDate.getTime()) / totalDuration) * 100;

  const handleSliderChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(event.target.value);
    const newDate = new Date(startDate.getTime() + (totalDuration * value / 100));
    setLocalCurrentDate(newDate);
    onDateChange?.(newDate);
  }, [startDate, totalDuration, onDateChange]);

  const handlePlayPause = () => {
    onPlayPause?.(!isPlaying);
  };

  const handleSkipBack = () => {
    const newDate = new Date(localCurrentDate.getTime() - step * 60 * 60 * 1000);
    if (newDate >= startDate) {
      setLocalCurrentDate(newDate);
      onDateChange?.(newDate);
    }
  };

  const handleSkipForward = () => {
    const newDate = new Date(localCurrentDate.getTime() + step * 60 * 60 * 1000);
    if (newDate <= endDate) {
      setLocalCurrentDate(newDate);
      onDateChange?.(newDate);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTimeMarkers = () => {
    const markers = [];
    const markerCount = 5;
    for (let i = 0; i <= markerCount; i++) {
      const position = (i / markerCount) * 100;
      const date = new Date(startDate.getTime() + (totalDuration * i / markerCount));
      markers.push({ position, date });
    }
    return markers;
  };

  return (
    <div className={cn(
      'relative w-full p-6 rounded-2xl overflow-hidden',
      'bg-gradient-to-br from-slate-500/20 to-gray-500/20',
      'border border-white/20 shadow-lg backdrop-blur-xl',
      'transition-all duration-300 hover:shadow-2xl',
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
          <Clock className="h-5 w-5" />
          <h3 className="font-semibold">Timeline</h3>
        </div>
        <div className="flex items-center space-x-1 text-sm text-slate-600 dark:text-slate-400">
          <Calendar className="h-4 w-4" />
          <span>{formatDate(localCurrentDate)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center space-x-4 mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkipBack}
          className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <SkipBack className="h-4 w-4" />
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={handlePlayPause}
          className={cn(
            'w-12 h-12 rounded-full transition-all duration-200',
            isPlaying 
              ? 'bg-red-500 hover:bg-red-600 text-white' 
              : 'bg-green-500 hover:bg-green-600 text-white'
          )}
        >
          {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkipForward}
          className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <SkipForward className="h-4 w-4" />
        </Button>
      </div>

      {/* Timeline Slider */}
      <div className="relative">
        {/* Time Markers */}
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          {getTimeMarkers().map((marker, index) => (
            <span key={index} className="text-center">
              {marker.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          ))}
        </div>

        {/* Slider Track */}
        <div className="relative h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          {/* Progress Fill */}
          <motion.div
            className="absolute left-0 top-0 h-full bg-gradient-to-r from-blue-500 to-purple-600 rounded-full"
            style={{ width: `${currentPosition}%` }}
            transition={{ duration: 0.2 }}
          />
          
          {/* Slider Input */}
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={currentPosition}
            onChange={handleSliderChange}
            onMouseDown={() => setIsDragging(true)}
            onMouseUp={() => setIsDragging(false)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Timeline position slider"
          />
          
          {/* Slider Thumb */}
          <motion.div
            className={cn(
              'absolute top-1/2 w-4 h-4 bg-white border-2 border-blue-500 rounded-full shadow-lg transform -translate-y-1/2 -translate-x-1/2',
              isDragging && 'scale-125'
            )}
            style={{ left: `${currentPosition}%` }}
            transition={{ duration: 0.2 }}
          />
        </div>

        {/* Time Range Display */}
        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mt-2">
          <span>{formatDate(startDate)}</span>
          <span>{formatDate(endDate)}</span>
        </div>
      </div>

      {/* Playback Speed */}
      <div className="flex items-center justify-center mt-4 space-x-2">
        <span className="text-xs text-slate-600 dark:text-slate-400">Speed:</span>
        <div className="flex space-x-1">
          {[0.5, 1, 2, 4].map((speed) => (
            <Button
              key={speed}
              variant="ghost"
              size="sm"
              className="text-xs px-2 py-1 h-6"
            >
              {speed}x
            </Button>
          ))}
        </div>
      </div>

      {/* Decorative Elements */}
      <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tr from-blue-500/20 to-transparent blur-2xl opacity-50"></div>
      
      {/* Playing Indicator */}
      {isPlaying && (
        <motion.div
          className="absolute top-4 right-4 w-3 h-3 bg-red-500 rounded-full"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}
    </div>
  );
};
