import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, MapPin, Activity, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ArgoFloat } from '@/types';

interface SearchComponentProps {
  className?: string;
  onFloatSelect?: (float: ArgoFloat) => void;
  onSearch?: (query: string) => void;
  searchResults?: ArgoFloat[];
  isSearching?: boolean;
}

export const SearchComponent: React.FC<SearchComponentProps> = ({
  className,
  onFloatSelect,
  onSearch,
  searchResults = [],
  isSearching = false
}) => {
  const [query, setQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  const handleSearch = useCallback((searchQuery: string) => {
    setQuery(searchQuery);
    if (onSearch) {
      onSearch(searchQuery);
    }
  }, [onSearch]);

  const handleClear = () => {
    setQuery('');
    setIsExpanded(false);
    if (onSearch) {
      onSearch('');
    }
  };

  const handleFloatClick = (float: ArgoFloat) => {
    if (onFloatSelect) {
      onFloatSelect(float);
    }
    setIsExpanded(false);
  };

  return (
    <div className={cn('relative', className)}>
      {/* Search Input */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-slate-400" />
        </div>
        <input
          type="text"
          placeholder="Search ARGO floats by WMO, location, or region..."
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          onFocus={() => setIsExpanded(true)}
          className="w-full pl-10 pr-10 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {query && (
          <button
            onClick={handleClear}
            title="Clear search"
            aria-label="Clear search"
            className="absolute inset-y-0 right-0 pr-3 flex items-center"
          >
            <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
          </button>
        )}
      </div>

      {/* Search Results Dropdown */}
      <AnimatePresence>
        {isExpanded && (query.length > 0 || searchResults.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto"
          >
            {isSearching ? (
              <div className="p-4 text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto"></div>
                <p className="text-sm text-slate-500 mt-2">Searching ARGO floats...</p>
              </div>
            ) : searchResults.length > 0 ? (
              <div className="p-2">
                <div className="text-xs text-slate-500 px-2 py-1 mb-2">
                  Found {searchResults.length} ARGO float{searchResults.length !== 1 ? 's' : ''}
                </div>
                {searchResults.slice(0, 10).map((float) => (
                  <motion.div
                    key={float.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-3 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer transition-colors"
                    onClick={() => handleFloatClick(float)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <Activity className="h-4 w-4 text-blue-500" />
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            Float {float.wmo}
                          </span>
                          <Badge 
                            variant={float.status === 'active' ? 'default' : 'secondary'}
                            className="text-xs"
                          >
                            {float.status}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-4 mt-1 text-sm text-slate-500">
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-3 w-3" />
                            <span>{float.latitude.toFixed(2)}°, {float.longitude.toFixed(2)}°</span>
                          </div>
                          {float.region && (
                            <span className="text-xs bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                              {float.region}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-400">
                        <div className="flex items-center space-x-1">
                          <Calendar className="h-3 w-3" />
                          <span>{new Date(float.lastUpdate).toLocaleDateString()}</span>
                        </div>
                        {float.cycleNumber && (
                          <div className="mt-1">Cycle {float.cycleNumber}</div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
                {searchResults.length > 10 && (
                  <div className="text-center p-2 text-xs text-slate-500">
                    Showing first 10 results. Refine search for more specific results.
                  </div>
                )}
              </div>
            ) : query.length > 0 ? (
              <div className="p-4 text-center">
                <Search className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-500">No ARGO floats found for "{query}"</p>
                <p className="text-xs text-slate-400 mt-1">
                  Try searching by WMO number, coordinates, or region name
                </p>
              </div>
            ) : (
              <div className="p-4 text-center">
                <Search className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-500">Start typing to search ARGO floats</p>
                <p className="text-xs text-slate-400 mt-1">
                  Search by WMO number, location, or region
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Click outside to close */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsExpanded(false)}
        />
      )}
    </div>
  );
};
