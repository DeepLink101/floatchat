import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { historicalArgoService } from '@/services/historicalArgoService';

interface DateTimeContextType {
  selectedDate: Date;
  setSelectedDate: (date: Date) => void;
  isLiveMode: boolean;
  setIsLiveMode: (isLive: boolean) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  playbackSpeed: number;
  setPlaybackSpeed: (speed: number) => void;
  historicalData: any | null;
  isLoadingHistoricalData: boolean;
  refreshData: () => void;
}

const DateTimeContext = createContext<DateTimeContextType | undefined>(undefined);

interface DateTimeProviderProps {
  children: ReactNode;
}

export const DateTimeProvider: React.FC<DateTimeProviderProps> = ({ children }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isLiveMode, setIsLiveMode] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [historicalData, setHistoricalData] = useState<any>(null);
  const [isLoadingHistoricalData, setIsLoadingHistoricalData] = useState(false);

  // Function to load historical data
  const loadHistoricalData = async (date: Date) => {
    setIsLoadingHistoricalData(true);
    try {
      console.log(`📅 Loading historical data for ${date.toDateString()}`);
      
      // Use historical service to get data
      const data = await historicalArgoService.getDataForDate(date);
      setHistoricalData(data);
      console.log(`✅ Historical data loaded: ${data.floats.length} floats, ${data.measurements.length} measurements`);
      
      // Trigger dashboard update
      window.dispatchEvent(new CustomEvent('historicalDataLoaded', { 
        detail: { date, data } 
      }));
      
    } catch (error) {
      console.error('❌ Error loading historical data:', error);
      setHistoricalData(null);
    } finally {
      setIsLoadingHistoricalData(false);
    }
  };

  // Load historical data when date changes (and not in live mode)
  useEffect(() => {
    if (!isLiveMode) {
      loadHistoricalData(selectedDate);
    } else {
      setHistoricalData(null);
    }
  }, [selectedDate, isLiveMode]);

  // Auto-play functionality
  useEffect(() => {
    if (isPlaying && !isLiveMode) {
      const interval = setInterval(() => {
        setSelectedDate(prevDate => {
          const newDate = new Date(prevDate);
          newDate.setDate(newDate.getDate() + 1); // Advance by 1 day
          
          // Stop if we reach current date
          if (newDate >= new Date()) {
            setIsPlaying(false);
            setIsLiveMode(true);
            return new Date();
          }
          
          return newDate;
        });
      }, 1000 / playbackSpeed); // Speed controls how fast we advance

      return () => clearInterval(interval);
    }
  }, [isPlaying, isLiveMode, playbackSpeed]);

  const refreshData = () => {
    if (isLiveMode) {
      setSelectedDate(new Date());
    } else {
      const loadHistoricalData = async () => {
        setIsLoadingHistoricalData(true);
        try {
          console.log(`📅 Loading historical data for ${selectedDate.toDateString()}`);
          
          // Use historical service to get data
          const data = await historicalArgoService.getDataForDate(selectedDate);
          setHistoricalData(data);
          console.log(`✅ Historical data loaded: ${data.floats.length} floats, ${data.measurements.length} measurements`);
          
          // Trigger dashboard update
          window.dispatchEvent(new CustomEvent('historicalDataLoaded', { 
            detail: { date: selectedDate, data } 
          }));
          
        } catch (error) {
          console.error('❌ Error loading historical data:', error);
          setHistoricalData(null);
        } finally {
          setIsLoadingHistoricalData(false);
        }
      };

      loadHistoricalData();
    }
  };

  const handleSetIsLiveMode = (isLive: boolean) => {
    setIsLiveMode(isLive);
    if (isLive) {
      setSelectedDate(new Date());
      setIsPlaying(false);
    }
  };

  const value: DateTimeContextType = {
    selectedDate,
    setSelectedDate,
    isLiveMode,
    setIsLiveMode: handleSetIsLiveMode,
    isPlaying,
    setIsPlaying,
    playbackSpeed,
    setPlaybackSpeed,
    historicalData,
    isLoadingHistoricalData,
    refreshData
  };

  return (
    <DateTimeContext.Provider value={value}>
      {children}
    </DateTimeContext.Provider>
  );
};

export const useDateTime = (): DateTimeContextType => {
  const context = useContext(DateTimeContext);
  if (context === undefined) {
    throw new Error('useDateTime must be used within a DateTimeProvider');
  }
  return context;
};

// Hook for components that need historical ARGO data
export const useHistoricalArgoData = () => {
  const { historicalData, isLoadingHistoricalData, isLiveMode, selectedDate } = useDateTime();
  
  return {
    data: historicalData,
    isLoading: isLoadingHistoricalData,
    isHistorical: !isLiveMode,
    selectedDate,
    hasData: historicalData !== null
  };
};
