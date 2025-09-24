import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  MapPin, 
  Thermometer, 
  Droplets, 
  Navigation, 
  BarChart3, 
  TrendingUp,
  Globe,
  Calendar,
  Search,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuickAction {
  id: string;
  title: string;
  description: string;
  query: string;
  icon: React.ElementType;
  color: string;
  gradient: string;
}

interface QuickActionsProps {
  onActionClick: (query: string) => void;
  className?: string;
}

const quickActions: QuickAction[] = [
  {
    id: 'temp-profiles',
    title: 'Temperature Profiles',
    description: 'Show temperature profiles near specific coordinates',
    query: 'Show me temperature profiles near 35.2°N, 139.7°E (Tokyo Bay area)',
    icon: Thermometer,
    color: 'text-red-600',
    gradient: 'from-red-500 to-orange-500'
  },
  {
    id: 'find-floats',
    title: 'Find ARGO Floats',
    description: 'Locate active ARGO floats in ocean regions',
    query: 'Find all active ARGO floats in the Indian Ocean',
    icon: Navigation,
    color: 'text-blue-600',
    gradient: 'from-blue-500 to-cyan-500'
  },
  {
    id: 'temp-trends',
    title: 'Temperature Trends',
    description: 'Analyze temperature changes over time',
    query: 'Show temperature trends for the last 30 days in the Pacific Ocean',
    icon: TrendingUp,
    color: 'text-green-600',
    gradient: 'from-green-500 to-emerald-500'
  },
  {
    id: 'salinity-data',
    title: 'Salinity Analysis',
    description: 'Examine salinity levels and patterns',
    query: 'Compare salinity levels between the Atlantic and Pacific oceans',
    icon: Droplets,
    color: 'text-purple-600',
    gradient: 'from-purple-500 to-violet-500'
  },
  {
    id: 'statistical-analysis',
    title: 'Statistical Analysis',
    description: 'Perform comprehensive statistical analysis',
    query: 'What is the average temperature in the Pacific Ocean? Show me the distribution and statistics.',
    icon: BarChart3,
    color: 'text-indigo-600',
    gradient: 'from-indigo-500 to-blue-500'
  },
  {
    id: 'global-overview',
    title: 'Global Overview',
    description: 'View worldwide oceanographic conditions',
    query: 'Give me a global overview of current ocean conditions',
    icon: Globe,
    color: 'text-teal-600',
    gradient: 'from-teal-500 to-cyan-500'
  }
];

const additionalQueries = [
  'Is there a significant temperature trend in the North Atlantic over the last decade?',
  'What is the correlation between temperature and salinity in the Indian Ocean?',
  'Show me the distribution of temperature measurements with a histogram',
  'Compare average salinity between El Niño and La Niña years',
  'Analyze seasonal patterns in mixed layer depth',
  'Detect marine heatwave events using statistical analysis'
];

export const QuickActions: React.FC<QuickActionsProps> = ({ 
  onActionClick, 
  className 
}) => {
  const handleActionClick = (query: string) => {
    onActionClick(query);
  };

  return (
    <div className={cn("space-y-6", className)}>
      {/* Main Quick Actions */}
      <div>
        <div className="flex items-center space-x-2 mb-4">
          <Zap className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Quick Actions
          </h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((action, index) => (
            <motion.div
              key={action.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <Button
                variant="ghost"
                onClick={() => handleActionClick(action.query)}
                className="h-auto p-0 w-full group"
              >
                <div className="w-full p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:shadow-lg transition-all duration-200 group-hover:border-slate-300 dark:group-hover:border-slate-600 group-hover:-translate-y-1">
                  {/* Icon */}
                  <div className={cn(
                    "inline-flex p-3 rounded-lg mb-3 bg-gradient-to-br shadow-sm",
                    action.gradient
                  )}>
                    <action.icon className="h-6 w-6 text-white" />
                  </div>
                  
                  {/* Content */}
                  <div className="text-left">
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {action.title}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {action.description}
                    </p>
                  </div>
                </div>
              </Button>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Additional Query Suggestions */}
      <div>
        <div className="flex items-center space-x-2 mb-4">
          <Search className="h-5 w-5 text-slate-600" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Try asking about...
          </h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {additionalQueries.map((query, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
            >
              <Button
                variant="ghost"
                onClick={() => handleActionClick(query)}
                className="w-full justify-start p-4 h-auto text-left bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 transition-all duration-200 group"
              >
                <div className="flex items-start space-x-3">
                  <div className="p-1.5 bg-gradient-to-br from-slate-400 to-slate-500 rounded-md mt-0.5">
                    <MessageSquare className="h-3 w-3 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100 transition-colors">
                      "{query}"
                    </p>
                  </div>
                </div>
              </Button>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Tips */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 1.2 }}
        className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4"
      >
        <div className="flex items-start space-x-3">
          <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Analytics Pro Tips
            </h4>
            <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
              <li>• Ask statistical questions naturally: "What's the average temperature?"</li>
              <li>• Request comparisons: "Compare salinity between Atlantic and Pacific"</li>
              <li>• I'll automatically generate charts, tables, and statistical summaries</li>
              <li>• Use follow-up buttons in my responses for deeper analysis</li>
            </ul>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// Import MessageSquare for the additional queries
import { MessageSquare } from 'lucide-react';
