import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface MetricsGridProps {
  children: React.ReactNode;
  className?: string;
}

export const MetricsGrid: React.FC<MetricsGridProps> = ({ children, className }) => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6',
        className
      )}
    >
      {children}
    </motion.div>
  );
};

interface MetricCardProps {
  children: React.ReactNode;
  className?: string;
  gridSpan?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({ children, className, gridSpan = 1 }) => {
  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.4, ease: 'easeOut' }
    },
  };

  return (
    <motion.div
      variants={cardVariants}
      className={cn(`col-span-1 sm:col-span-1 lg:col-span-${gridSpan}`, className)}
    >
      <div className="relative w-full h-full p-6 rounded-2xl overflow-hidden \
                      bg-white/60 dark:bg-slate-800/60 \
                      border border-slate-200/80 dark:border-slate-700/80 \
                      shadow-lg backdrop-blur-xl group \
                      transition-all duration-300 hover:shadow-2xl hover:-translate-y-1">
        {children}
      </div>
    </motion.div>
  );
};
