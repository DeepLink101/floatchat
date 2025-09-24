import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, Wind, Waves } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HeroSectionProps {
  className?: string;
  location?: string;
  temperature?: number;
  waveHeight?: number;
  windSpeed?: number;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  className,
  location = 'North Atlantic Ocean',
  temperature = 18.5,
  waveHeight = 2.3,
  windSpeed = 15.2,
}) => {
  const containerVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: 'easeOut' },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -10 },
    visible: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.5, ease: 'easeOut' }
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        'relative w-full p-8 rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white',
        className
      )}
    >
      {/* Background decorative elements */}
      <div className="absolute inset-0 bg-[url('/ocean-waves-bg.png')] bg-cover bg-center opacity-20"></div>
      <div className="absolute inset-0 bg-black/20"></div>

      <div className="relative z-10 flex flex-col md:flex-row justify-between items-start">
        {/* Left Side: Location and Metrics */}
        <div className="flex-1">
          <motion.div variants={itemVariants} className="flex items-center space-x-2 mb-4">
            <MapPin className="h-6 w-6" />
            <h1 className="text-2xl font-bold tracking-tight">{location}</h1>
          </motion.div>

          <motion.div variants={itemVariants} transition={{delay: 0.1}} className="mb-8">
            <p className="text-7xl font-extrabold tracking-tighter">{temperature.toFixed(1)}°C</p>
            <p className="text-lg text-blue-200">Sea Surface Temperature</p>
          </motion.div>

          <motion.div 
            variants={itemVariants} 
            transition={{delay: 0.2}}
            className="flex items-center space-x-8 text-lg"
          >
            <div className="flex items-center space-x-2">
              <Waves className="h-5 w-5" />
              <span>{waveHeight.toFixed(1)} m</span>
            </div>
            <div className="flex items-center space-x-2">
              <Wind className="h-5 w-5" />
              <span>{windSpeed.toFixed(1)} km/h</span>
            </div>
          </motion.div>
        </div>

        {/* Right Side: Mini-map and Actions */}
        <motion.div 
          variants={itemVariants} 
          transition={{delay: 0.3}}
          className="w-full md:w-1/3 mt-8 md:mt-0 flex flex-col items-end"
        >
          <div className="w-full h-48 bg-white/20 rounded-2xl backdrop-blur-md border border-white/30 mb-4">
            {/* Placeholder for React Leaflet Mini-Map */}
            <div className="flex items-center justify-center h-full text-blue-200">
              <p>Interactive Map View</p>
            </div>
          </div>
          <Button 
            variant="outline"
            className="bg-transparent border-white text-white hover:bg-white/20"
          >
            View Full Map
          </Button>
        </motion.div>
      </div>
    </motion.div>
  );
};
