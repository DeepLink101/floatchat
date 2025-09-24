import React, { useState } from 'react';
import { Upload, Download, Settings, Filter, RefreshCw, Zap, Database, BarChart3, Map, Globe, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { NetCDFUploadZone } from '@/components/NetCDFUploadZone';

interface DashboardHeaderProps {
  title: string;
  subtitle?: string;
  onRefresh: () => void;
  onExport?: () => void;
  isLoading?: boolean;
  connectionStatus: 'connected' | 'disconnected' | 'connecting';
  dataStats?: {
    totalFloats: number;
    activeFloats: number;
    lastUpdated: Date;
    dataPoints: number;
  };
  onFilterChange?: (filters: DashboardFilters) => void;
  currentFilters?: DashboardFilters;
}

export interface DashboardFilters {
  dateRange: {
    start: Date;
    end: Date;
  };
  dataQuality: 'all' | 'good' | 'probably_good' | 'bad';
  parameters: string[];
  geographicRegion?: string;
  floatType?: string;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  title,
  subtitle,
  onRefresh,
  onExport,
  isLoading = false,
  connectionStatus,
  dataStats,
  onFilterChange,
  currentFilters
}) => {
  const navigate = useNavigate();
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false);

  const getConnectionStatusColor = (status: string) => {
    switch (status) {
      case 'connected':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'connecting':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'disconnected':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const handleUploadComplete = (result: any) => {
    console.log('Upload completed:', result);
    setUploadDialogOpen(false);
    // Optionally trigger a refresh to show new data
    setTimeout(() => onRefresh(), 2000);
  };

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Title and Status */}
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center gap-2">
              <Globe className="h-6 w-6 text-blue-500" />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h1>
            </div>
            <Badge className={getConnectionStatusColor(connectionStatus)}>
              <div className="flex items-center gap-1">
                {connectionStatus === 'connected' && <Zap className="h-3 w-3" />}
                {connectionStatus === 'connecting' && <RefreshCw className="h-3 w-3 animate-spin" />}
                {connectionStatus === 'disconnected' && <div className="h-3 w-3 rounded-full bg-current" />}
                <span className="capitalize">{connectionStatus}</span>
              </div>
            </Badge>
          </div>
          {subtitle && (
            <p className="text-gray-600 dark:text-gray-400">{subtitle}</p>
          )}

          {/* Data Stats */}
          {dataStats && (
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-600 dark:text-gray-400">
              <div className="flex items-center gap-1">
                <Database className="h-4 w-4" />
                <span>{dataStats.totalFloats.toLocaleString()} Total Floats</span>
              </div>
              <div className="flex items-center gap-1">
                <Activity className="h-4 w-4" />
                <span>{dataStats.activeFloats.toLocaleString()} Active</span>
              </div>
              <div className="flex items-center gap-1">
                <BarChart3 className="h-4 w-4" />
                <span>{dataStats.dataPoints.toLocaleString()} Data Points</span>
              </div>
              <div className="text-xs">
                Last updated: {dataStats.lastUpdated.toLocaleString()}
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {/* NetCDF Upload Button */}
          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Upload NetCDF
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Upload NetCDF Data</DialogTitle>
                <DialogDescription>
                  Upload your ARGO NetCDF files to integrate them into the dashboard.
                  Files will be processed automatically and added to the search index.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4">
                <NetCDFUploadZone
                  onUploadComplete={handleUploadComplete}
                  onProgress={() => {}}
                  maxFileSize={100}
                  acceptedFormats={['.nc', '.nc4', '.cdf']}
                />
              </div>
            </DialogContent>
          </Dialog>

          {/* Advanced Filters */}
          <Dialog open={filtersDialogOpen} onOpenChange={setFiltersDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filters
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Advanced Filters</DialogTitle>
                <DialogDescription>
                  Filter dashboard data by date range, quality, parameters, and geographic regions.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Advanced filtering will be implemented in the next update.
                </p>
                <Button onClick={() => setFiltersDialogOpen(false)} className="w-full">
                  Close
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Refresh Button */}
          <Button
            variant="outline"
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {/* Export Dropdown */}
          {onExport && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2">
                  <Download className="h-4 w-4" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Export Data</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onExport()}>
                  <Download className="h-4 w-4 mr-2" />
                  CSV Format
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onExport()}>
                  <Download className="h-4 w-4 mr-2" />
                  JSON Format
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onExport()}>
                  <Download className="h-4 w-4 mr-2" />
                  NetCDF Format
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Settings */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <Settings className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Dashboard Settings</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <Settings className="h-4 w-4 mr-2" />
                General Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/upload-netcdf')}>
                <Upload className="h-4 w-4 mr-2" />
                NetCDF Upload
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <Map className="h-4 w-4 mr-2" />
                Map Settings
              </DropdownMenuItem>
              <DropdownMenuItem>
                <BarChart3 className="h-4 w-4 mr-2" />
                Chart Preferences
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
};
