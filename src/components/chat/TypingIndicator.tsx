import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TypingIndicatorProps {
  className?: string;
  variant?: 'default' | 'compact';
  etaSecondsRemaining?: number | null; // Remaining ETA in seconds
  progressPercent?: number | null; // 0..1 progress estimate
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ 
  className,
  variant = 'default',
  etaSecondsRemaining = null,
  progressPercent = null,
}) => {
  const dotVariants = {
    initial: { y: 0 },
    animate: { y: -8 },
  };

  const dotTransition = {
    duration: 0.6,
    repeat: Infinity,
    repeatType: "reverse" as const,
    ease: "easeInOut",
  };

  const etaLabel = (seconds: number | null) => {
    if (seconds == null || !isFinite(seconds)) return null;
    const s = Math.max(0, Math.round(seconds));
    const mm = Math.floor(s / 60).toString().padStart(2, '0');
    const ss = (s % 60).toString().padStart(2, '0');
    return `${mm}:${ss}`;
  };

  if (variant === 'compact') {
    return (
      <div className={cn("flex items-center space-x-2", className)}>
        <div className="flex space-x-1">
          {[0, 1, 2].map((index) => (
            <motion.div
              key={index}
              className="w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full"
              variants={dotVariants}
              initial="initial"
              animate="animate"
              transition={{
                ...dotTransition,
                delay: index * 0.2,
              }}
            />
          ))}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          AI is thinking{etaSecondsRemaining != null ? ` • ETA ${etaLabel(etaSecondsRemaining)}` : '...'}
        </span>
      </div>
    );
  }

  return (
    <div className={cn("flex w-full justify-start", className)}>
      <div className="flex max-w-[85%]">
        {/* Avatar */}
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md mr-3">
          <Bot className="h-4 w-4 text-white" />
        </div>

        {/* Typing Bubble */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm backdrop-blur-sm">
          <div className="flex items-center space-x-3">
            {/* Animated Dots */}
            <div className="flex space-x-1">
              {[0, 1, 2].map((index) => (
                <motion.div
                  key={index}
                  className="w-2 h-2 bg-slate-400 dark:bg-slate-500 rounded-full"
                  variants={dotVariants}
                  initial="initial"
                  animate="animate"
                  transition={{
                    ...dotTransition,
                    delay: index * 0.2,
                  }}
                />
              ))}
            </div>

            {/* Thinking Text */}
            <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-400">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              >
                <Sparkles className="h-3 w-3" />
              </motion.div>
              <span className="text-sm">
                AI is analyzing ocean data{etaSecondsRemaining != null ? ` • ETA ${etaLabel(etaSecondsRemaining)}` : '...'}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-2 w-full bg-slate-100 dark:bg-slate-700 rounded-full h-1 overflow-hidden">
            {progressPercent == null ? (
              <motion.div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              />
            ) : (
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full transition-[width] duration-200 ease-in-out"
                style={{ width: `${Math.min(100, Math.max(0, progressPercent * 100))}%` }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Alternative typing indicators for different contexts
export const SimpleTypingIndicator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("flex items-center space-x-2", className)}>
    <div className="flex space-x-1">
      {[0, 1, 2].map((index) => (
        <motion.div
          key={index}
          className="w-2 h-2 bg-blue-500 rounded-full"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.5, 1, 0.5],
          }}
          transition={{
            duration: 1,
            repeat: Infinity,
            delay: index * 0.2,
          }}
        />
      ))}
    </div>
    <span className="text-sm text-slate-600 dark:text-slate-400">
      Typing...
    </span>
  </div>
);

export const PulseTypingIndicator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("flex items-center space-x-3", className)}>
    <motion.div
      className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center"
      animate={{
        scale: [1, 1.1, 1],
      }}
      transition={{
        duration: 1.5,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      <Bot className="h-4 w-4 text-white" />
    </motion.div>
    
    <div className="flex flex-col">
      <div className="flex space-x-1 mb-1">
        {[0, 1, 2, 3].map((index) => (
          <motion.div
            key={index}
            className="w-1 h-4 bg-gradient-to-t from-blue-500 to-purple-600 rounded-full"
            animate={{
              scaleY: [0.3, 1, 0.3],
            }}
            transition={{
              duration: 1,
              repeat: Infinity,
              delay: index * 0.1,
            }}
          />
        ))}
      </div>
      <span className="text-xs text-slate-500 dark:text-slate-400">
        Processing your request...
      </span>
    </div>
  </div>
);

export const WaveTypingIndicator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("flex items-center justify-center space-x-1", className)}>
    {[0, 1, 2, 3, 4].map((index) => (
      <motion.div
        key={index}
        className="w-1 bg-gradient-to-t from-blue-400 to-blue-600 rounded-full"
        animate={{
          height: ["8px", "24px", "8px"],
        }}
        transition={{
          duration: 1.2,
          repeat: Infinity,
          delay: index * 0.1,
          ease: "easeInOut",
        }}
      />
    ))}
  </div>
);
