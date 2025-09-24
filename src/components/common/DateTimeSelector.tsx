import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Clock, Play, Pause, SkipBack, SkipForward, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface DateTimeSelectorProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  isLiveMode: boolean;
  onLiveModeChange: (isLive: boolean) => void;
  className?: string;
  isPlaying?: boolean;
  onPlayPause?: (playing: boolean) => void;
  playbackSpeed?: number;
  onSpeedChange?: (speed: number) => void;
}

export const DateTimeSelector: React.FC<DateTimeSelectorProps> = ({
  selectedDate,
  onDateChange,
  isLiveMode,
  onLiveModeChange,
  className,
  isPlaying = false,
  onPlayPause,
  playbackSpeed = 1,
  onSpeedChange
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleQuickDate = (daysOffset: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + daysOffset);
    onDateChange(newDate);
    onLiveModeChange(false);
  };

  const handleGoToLive = () => {
    onDateChange(new Date());
    onLiveModeChange(true);
    setIsDropdownOpen(false);
  };

  const handleDateInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = new Date(e.target.value);
    if (!isNaN(newDate.getTime())) {
      // Preserve the current time when changing date
      const currentTime = selectedDate;
      newDate.setHours(currentTime.getHours(), currentTime.getMinutes());
      onDateChange(newDate);
      onLiveModeChange(false);
    }
  };

  const handleTimeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const timeValue = e.target.value;
    const [hours, minutes] = timeValue.split(':').map(Number);
    
    if (!isNaN(hours) && !isNaN(minutes)) {
      const newDate = new Date(selectedDate);
      newDate.setHours(hours, minutes);
      onDateChange(newDate);
      onLiveModeChange(false);
    }
  };

  const formatDateDisplay = (date: Date) => {
    if (isLiveMode) {
      return 'Live Data';
    }
    
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  const getDataStatus = () => {
    if (isLiveMode) {
      return { status: 'live', label: 'Live', color: 'bg-green-500' };
    }
    
    const now = new Date();
    const diffHours = (now.getTime() - selectedDate.getTime()) / (1000 * 60 * 60);
    
    if (diffHours < 24) {
      return { status: 'recent', label: 'Recent', color: 'bg-blue-500' };
    } else if (diffHours < 24 * 7) {
      return { status: 'weekly', label: 'This Week', color: 'bg-yellow-500' };
    } else if (diffHours < 24 * 30) {
      return { status: 'monthly', label: 'This Month', color: 'bg-orange-500' };
    } else {
      return { status: 'historical', label: 'Historical', color: 'bg-purple-500' };
    }
  };

  const dataStatus = getDataStatus();

  return (
    <div className={cn('relative', className)}>
      {/* Compact Date/Time Display and Controls */}
      <div className="flex items-center space-x-2 px-3 py-1 bg-background border border-border rounded-md h-10">
        {/* Live/Historical Toggle */}
        <Button
          variant={isLiveMode ? "default" : "outline"}
          size="sm"
          onClick={() => onLiveModeChange(!isLiveMode)}
          className="flex items-center space-x-1 h-8"
        >
          <div className={cn('w-2 h-2 rounded-full', isLiveMode ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground')} />
          <span className="text-xs">{isLiveMode ? 'Live' : 'Historical'}</span>
        </Button>

        {/* Date Display */}
        <div className="flex items-center space-x-1">
          <Calendar className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs font-medium min-w-[80px]">
            {formatDateDisplay(selectedDate)}
          </span>
        </div>

        {/* Status Badge */}
        <Badge variant="secondary" className="text-xs h-5">
          {dataStatus.label}
        </Badge>

        {/* Dropdown Toggle */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="h-8 w-8 p-0"
          title="Date & Time Options"
        >
          {isDropdownOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </Button>
      </div>

      {/* Enhanced Dropdown Menu - Rendered as Portal */}
      {isDropdownOpen && createPortal(
        <>
          {/* Overlay to close dropdown when clicking outside */}
          <div 
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[99998]" 
            onClick={() => setIsDropdownOpen(false)}
          />
          
          {/* Dropdown Content */}
          <div className="fixed top-20 left-1/2 transform -translate-x-1/2 w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-2xl z-[99999] p-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Date & Time Selection</h3>
              <Button variant="ghost" size="sm" onClick={() => setIsDropdownOpen(false)}>
                ✕
              </Button>
            </div>

            {/* Data Mode Section */}
            <div className="mb-6">
              <label className="text-sm font-medium mb-3 block text-gray-700 dark:text-gray-300">Data Mode</label>
              <div className="flex space-x-2">
                <Button
                  variant={isLiveMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => onLiveModeChange(true)}
                  className="flex-1 flex items-center justify-center space-x-2"
                >
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  <span>Live Data</span>
                </Button>
                <Button
                  variant={!isLiveMode ? "default" : "outline"}
                  size="sm"
                  onClick={() => onLiveModeChange(false)}
                  className="flex-1 flex items-center justify-center space-x-2"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Historical</span>
                </Button>
              </div>
            </div>

            {/* Date & Time Editing Section */}
            {!isLiveMode && (
              <div className="mb-6">
                <label className="text-sm font-medium mb-3 block text-gray-700 dark:text-gray-300">Select Date & Time</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Date</label>
                    <input
                      type="date"
                      value={selectedDate.toISOString().split('T')[0]}
                      onChange={handleDateInputChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      max={new Date().toISOString().split('T')[0]}
                      min="2000-01-01"
                      title="Select date"
                      aria-label="Select date"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Time (UTC)</label>
                    <input
                      type="time"
                      value={selectedDate.toTimeString().slice(0, 5)}
                      onChange={handleTimeInputChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      title="Select time"
                      aria-label="Select time in UTC"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Quick Selection */}
            <div className="mb-6">
              <label className="text-sm font-medium mb-3 block text-gray-700 dark:text-gray-300">Quick Selection</label>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" onClick={handleGoToLive}>
                  <RotateCcw className="h-3 w-3 mr-2" />
                  Live Data
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleQuickDate(0)} disabled={isLiveMode}>
                  Today
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleQuickDate(-1)} disabled={isLiveMode}>
                  Yesterday
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleQuickDate(-7)} disabled={isLiveMode}>
                  1 Week Ago
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleQuickDate(-30)} disabled={isLiveMode}>
                  1 Month Ago
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleQuickDate(-365)} disabled={isLiveMode}>
                  1 Year Ago
                </Button>
              </div>
            </div>

            {/* Navigation Controls */}
            {!isLiveMode && (
              <div className="mb-6">
                <label className="text-sm font-medium mb-3 block text-gray-700 dark:text-gray-300">Navigation & Playback</label>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Button variant="outline" size="sm" onClick={() => handleQuickDate(-1)} title="Previous Day">
                      <SkipBack className="h-4 w-4" />
                    </Button>
                    
                    {onPlayPause && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onPlayPause(!isPlaying)}
                        className={cn(isPlaying && "bg-accent")}
                        title={isPlaying ? "Pause" : "Play"}
                      >
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>
                    )}
                    
                    <Button variant="outline" size="sm" onClick={() => handleQuickDate(1)} title="Next Day">
                      <SkipForward className="h-4 w-4" />
                    </Button>
                  </div>

                  {onSpeedChange && (
                    <div className="flex items-center space-x-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400">Speed:</span>
                      <select
                        value={playbackSpeed}
                        onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                        className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        title="Playback speed"
                        aria-label="Select playback speed"
                      >
                        <option value={0.5}>0.5x</option>
                        <option value={1}>1x</option>
                        <option value={2}>2x</option>
                        <option value={5}>5x</option>
                        <option value={10}>10x</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Current Selection Display */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Current Selection:</span>
                <div className="text-right">
                  <div className="text-sm font-mono text-gray-900 dark:text-white">
                    {selectedDate.toLocaleDateString('en-US', { 
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {selectedDate.toLocaleTimeString('en-US', { 
                      hour: '2-digit', 
                      minute: '2-digit',
                      hour12: false,
                      timeZoneName: 'short'
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};
