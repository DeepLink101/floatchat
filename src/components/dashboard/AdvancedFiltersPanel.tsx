import React, { useState, useEffect } from 'react';
import { Calendar, Filter, X, Check, MapPin, Thermometer, Droplets, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { DateRange } from 'react-day-picker';

export interface AdvancedFilters {
  dateRange: DateRange | undefined;
  dataQuality: string[];
  parameters: string[];
  geographicRegions: string[];
  floatTypes: string[];
  depthRange: [number, number];
  temperatureRange: [number, number];
  salinityRange: [number, number];
  pressureRange: [number, number];
}

interface AdvancedFiltersPanelProps {
  filters: AdvancedFilters;
  onFiltersChange: (filters: AdvancedFilters) => void;
  onApply: () => void;
  onReset: () => void;
  isLoading?: boolean;
}

const DATA_QUALITY_OPTIONS = [
  { value: 'good', label: 'Good (QC=1)', description: 'High quality data' },
  { value: 'probably_good', label: 'Probably Good (QC=2)', description: 'Acceptable quality data' },
  { value: 'bad', label: 'Bad (QC=3-9)', description: 'Poor quality data' }
];

const PARAMETER_OPTIONS = [
  { value: 'temperature', label: 'Temperature', icon: Thermometer, unit: '°C' },
  { value: 'salinity', label: 'Salinity', icon: Droplets, unit: 'PSU' },
  { value: 'pressure', label: 'Pressure', icon: Activity, unit: 'dbar' },
  { value: 'oxygen', label: 'Dissolved Oxygen', icon: Activity, unit: 'μmol/kg' },
  { value: 'chlorophyll', label: 'Chlorophyll-a', icon: Activity, unit: 'mg/m³' },
  { value: 'nitrate', label: 'Nitrate', icon: Activity, unit: 'μmol/kg' }
];

const GEOGRAPHIC_REGIONS = [
  { value: 'north_atlantic', label: 'North Atlantic' },
  { value: 'south_atlantic', label: 'South Atlantic' },
  { value: 'north_pacific', label: 'North Pacific' },
  { value: 'south_pacific', label: 'South Pacific' },
  { value: 'indian_ocean', label: 'Indian Ocean' },
  { value: 'southern_ocean', label: 'Southern Ocean' },
  { value: 'arctic_ocean', label: 'Arctic Ocean' }
];

const FLOAT_TYPES = [
  { value: 'arvor', label: 'ARVOR' },
  { value: 'provor', label: 'PROVOR' },
  { value: 'solo', label: 'SOLO' },
  { value: 'apex', label: 'APEX' },
  { value: 'navis', label: 'NAVIS' }
];

export const AdvancedFiltersPanel: React.FC<AdvancedFiltersPanelProps> = ({
  filters,
  onFiltersChange,
  onApply,
  onReset,
  isLoading = false
}) => {
  const [activeSection, setActiveSection] = useState<string>('temporal');

  const updateFilters = (updates: Partial<AdvancedFilters>) => {
    onFiltersChange({ ...filters, ...updates });
  };

  const handleDateRangeChange = (dateRange: DateRange | undefined) => {
    updateFilters({ dateRange });
  };

  const handleQualityToggle = (quality: string, checked: boolean) => {
    const newQuality = checked
      ? [...filters.dataQuality, quality]
      : filters.dataQuality.filter(q => q !== quality);
    updateFilters({ dataQuality: newQuality });
  };

  const handleParameterToggle = (parameter: string, checked: boolean) => {
    const newParameters = checked
      ? [...filters.parameters, parameter]
      : filters.parameters.filter(p => p !== parameter);
    updateFilters({ parameters: newParameters });
  };

  const handleRegionToggle = (region: string, checked: boolean) => {
    const newRegions = checked
      ? [...filters.geographicRegions, region]
      : filters.geographicRegions.filter(r => r !== region);
    updateFilters({ geographicRegions: newRegions });
  };

  const handleFloatTypeToggle = (floatType: string, checked: boolean) => {
    const newTypes = checked
      ? [...filters.floatTypes, floatType]
      : filters.floatTypes.filter(t => t !== floatType);
    updateFilters({ floatTypes: newTypes });
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (filters.dateRange?.from && filters.dateRange?.to) count++;
    if (filters.dataQuality.length > 0) count++;
    if (filters.parameters.length > 0) count++;
    if (filters.geographicRegions.length > 0) count++;
    if (filters.floatTypes.length > 0) count++;
    return count;
  };

  return (
    <div className="space-y-6">
      {/* Filter Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Filter className="h-5 w-5" />
          <h3 className="text-lg font-medium">Advanced Filters</h3>
          {getActiveFilterCount() > 0 && (
            <Badge variant="secondary">
              {getActiveFilterCount()} active
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onReset}>
            <X className="h-4 w-4 mr-1" />
            Reset
          </Button>
          <Button onClick={onApply} disabled={isLoading}>
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Applying...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4" />
                Apply Filters
              </div>
            )}
          </Button>
        </div>
      </div>

      {/* Filter Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Temporal Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Temporal Filters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm font-medium">Date Range</Label>
              <DatePickerWithRange
                date={filters.dateRange}
                onDateChange={handleDateRangeChange}
                className="mt-2"
              />
            </div>
          </CardContent>
        </Card>

        {/* Data Quality Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Check className="h-5 w-5" />
              Data Quality
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {DATA_QUALITY_OPTIONS.map((option) => (
                <div key={option.value} className="flex items-start space-x-2">
                  <Checkbox
                    id={`quality-${option.value}`}
                    checked={filters.dataQuality.includes(option.value)}
                    onCheckedChange={(checked) =>
                      handleQualityToggle(option.value, checked as boolean)
                    }
                  />
                  <div className="grid gap-1.5 leading-none">
                    <Label
                      htmlFor={`quality-${option.value}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      {option.label}
                    </Label>
                    <p className="text-xs text-gray-500">
                      {option.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Parameters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Parameters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3">
              {PARAMETER_OPTIONS.map((param) => (
                <div key={param.value} className="flex items-center space-x-2">
                  <Checkbox
                    id={`param-${param.value}`}
                    checked={filters.parameters.includes(param.value)}
                    onCheckedChange={(checked) =>
                      handleParameterToggle(param.value, checked as boolean)
                    }
                  />
                  <div className="flex items-center gap-2">
                    <param.icon className="h-4 w-4" />
                    <Label htmlFor={`param-${param.value}`} className="text-sm">
                      {param.label}
                    </Label>
                    <Badge variant="outline" className="text-xs">
                      {param.unit}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Geographic & Float Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Geographic & Platform
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm font-medium mb-2 block">Ocean Regions</Label>
              <div className="grid grid-cols-2 gap-2">
                {GEOGRAPHIC_REGIONS.map((region) => (
                  <div key={region.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`region-${region.value}`}
                      checked={filters.geographicRegions.includes(region.value)}
                      onCheckedChange={(checked) =>
                        handleRegionToggle(region.value, checked as boolean)
                      }
                    />
                    <Label htmlFor={`region-${region.value}`} className="text-xs">
                      {region.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Float Types</Label>
              <div className="grid grid-cols-2 gap-2">
                {FLOAT_TYPES.map((type) => (
                  <div key={type.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`float-${type.value}`}
                      checked={filters.floatTypes.includes(type.value)}
                      onCheckedChange={(checked) =>
                        handleFloatTypeToggle(type.value, checked as boolean)
                      }
                    />
                    <Label htmlFor={`float-${type.value}`} className="text-xs">
                      {type.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Filters Summary */}
      {getActiveFilterCount() > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Active Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {filters.dateRange?.from && filters.dateRange?.to && (
                <Badge variant="secondary">
                  Date: {filters.dateRange.from.toLocaleDateString()} - {filters.dateRange.to.toLocaleDateString()}
                </Badge>
              )}
              {filters.dataQuality.map(quality => (
                <Badge key={quality} variant="secondary">
                  Quality: {DATA_QUALITY_OPTIONS.find(q => q.value === quality)?.label}
                </Badge>
              ))}
              {filters.parameters.map(param => (
                <Badge key={param} variant="secondary">
                  {PARAMETER_OPTIONS.find(p => p.value === param)?.label}
                </Badge>
              ))}
              {filters.geographicRegions.map(region => (
                <Badge key={region} variant="secondary">
                  {GEOGRAPHIC_REGIONS.find(r => r.value === region)?.label}
                </Badge>
              ))}
              {filters.floatTypes.map(type => (
                <Badge key={type} variant="secondary">
                  {FLOAT_TYPES.find(t => t.value === type)?.label}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
