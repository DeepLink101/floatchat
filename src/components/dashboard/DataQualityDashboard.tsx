import React, { useState, useEffect } from 'react';
import { CheckCircle, AlertTriangle, XCircle, TrendingUp, TrendingDown, Minus, Database, Activity, MapPin } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface QualityMetrics {
  overall: {
    score: number; // 0-100
    grade: 'A' | 'B' | 'C' | 'D' | 'F';
    trend: 'up' | 'down' | 'stable';
  };
  completeness: {
    totalRecords: number;
    completeRecords: number;
    missingDataPercentage: number;
    byParameter: Array<{
      parameter: string;
      completeness: number;
      missingCount: number;
    }>;
  };
  quality: {
    byFlag: Array<{
      flag: number;
      count: number;
      percentage: number;
      description: string;
    }>;
    temporalDistribution: Array<{
      period: string;
      avgQuality: number;
      recordCount: number;
    }>;
  };
  spatial: {
    coverage: Array<{
      region: string;
      coverage: number;
      floatCount: number;
    }>;
    gaps: Array<{
      lat: number;
      lon: number;
      radius: number;
      description: string;
    }>;
  };
  temporal: {
    freshness: {
      newestData: Date;
      oldestData: Date;
      avgAge: number; // hours
      stalePercentage: number;
    };
    gaps: Array<{
      start: Date;
      end: Date;
      duration: number; // hours
      affectedFloats: number;
    }>;
  };
}

interface DataQualityDashboardProps {
  metrics: QualityMetrics;
  isLoading?: boolean;
  onRefresh?: () => void;
  onDrillDown?: (type: string, filter: any) => void;
}

export const DataQualityDashboard: React.FC<DataQualityDashboardProps> = ({
  metrics,
  isLoading = false,
  onRefresh,
  onDrillDown
}) => {
  const [selectedView, setSelectedView] = useState<'overview' | 'completeness' | 'quality' | 'spatial' | 'temporal'>('overview');

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'text-green-600 bg-green-100 dark:bg-green-900';
      case 'B': return 'text-blue-600 bg-blue-100 dark:bg-blue-900';
      case 'C': return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900';
      case 'D': return 'text-orange-600 bg-orange-100 dark:bg-orange-900';
      case 'F': return 'text-red-600 bg-red-100 dark:bg-red-900';
      default: return 'text-gray-600 bg-gray-100 dark:bg-gray-900';
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-red-500" />;
      case 'stable': return <Minus className="h-4 w-4 text-gray-500" />;
      default: return null;
    }
  };

  const getCompletenessColor = (percentage: number) => {
    if (percentage >= 95) return 'text-green-600';
    if (percentage >= 85) return 'text-yellow-600';
    return 'text-red-600';
  };

  const renderOverview = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Overall Quality Score */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Overall Quality</h3>
            {getTrendIcon(metrics.overall.trend)}
          </div>
          <div className="flex items-center space-x-3">
            <div className={`text-3xl font-bold px-3 py-1 rounded-lg ${getGradeColor(metrics.overall.grade)}`}>
              {metrics.overall.grade}
            </div>
            <div>
              <div className="text-2xl font-bold">{metrics.overall.score}%</div>
              <div className="text-xs text-gray-500">Quality Score</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Completeness */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Data Completeness</h3>
            <Database className="h-5 w-5 text-blue-500" />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Complete Records</span>
              <span>{((1 - metrics.completeness.missingDataPercentage / 100) * 100).toFixed(1)}%</span>
            </div>
            <Progress
              value={100 - metrics.completeness.missingDataPercentage}
              className="h-2"
            />
            <div className="text-xs text-gray-500">
              {metrics.completeness.completeRecords.toLocaleString()} of {metrics.completeness.totalRecords.toLocaleString()} complete
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Freshness */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Data Freshness</h3>
            <Activity className="h-5 w-5 text-green-500" />
          </div>
          <div className="space-y-2">
            <div className="text-2xl font-bold">{metrics.temporal.freshness.avgAge.toFixed(1)}h</div>
            <div className="text-xs text-gray-500">Average Age</div>
            <div className="text-xs">
              <span className={metrics.temporal.freshness.stalePercentage > 10 ? 'text-red-600' : 'text-green-600'}>
                {metrics.temporal.freshness.stalePercentage.toFixed(1)}% stale
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Spatial Coverage */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">Spatial Coverage</h3>
            <MapPin className="h-5 w-5 text-purple-500" />
          </div>
          <div className="space-y-2">
            <div className="text-2xl font-bold">
              {metrics.spatial.coverage.reduce((sum, region) => sum + region.coverage, 0) / metrics.spatial.coverage.length}%
            </div>
            <div className="text-xs text-gray-500">Average Coverage</div>
            <div className="text-xs">
              {metrics.spatial.gaps.length} coverage gaps identified
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderCompleteness = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Parameter Completeness</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {metrics.completeness.byParameter.map((param, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">{param.parameter}</span>
                    <span className={`font-bold ${getCompletenessColor(param.completeness)}`}>
                      {param.completeness.toFixed(1)}%
                    </span>
                  </div>
                  <Progress value={param.completeness} className="h-2" />
                  <div className="text-xs text-gray-500 mt-1">
                    {param.missingCount.toLocaleString()} missing values
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderQuality = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Quality Flag Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {metrics.quality.byFlag.map((flag, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center space-x-3">
                  <Badge variant={flag.flag <= 2 ? "default" : "secondary"}>
                    QC={flag.flag}
                  </Badge>
                  <div>
                    <div className="font-medium">{flag.description}</div>
                    <div className="text-sm text-gray-500">
                      {flag.count.toLocaleString()} records ({flag.percentage.toFixed(1)}%)
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  {flag.flag <= 2 ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : flag.flag <= 4 ? (
                    <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Data Quality Dashboard</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Monitor data completeness, quality, and coverage metrics
          </p>
        </div>

        <div className="flex gap-2">
          <Select value={selectedView} onValueChange={(value: any) => setSelectedView(value)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select view" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overview">Overview</SelectItem>
              <SelectItem value="completeness">Completeness</SelectItem>
              <SelectItem value="quality">Quality Flags</SelectItem>
              <SelectItem value="spatial">Spatial Coverage</SelectItem>
              <SelectItem value="temporal">Temporal Gaps</SelectItem>
            </SelectContent>
          </Select>

          {onRefresh && (
            <Button variant="outline" onClick={onRefresh}>
              Refresh
            </Button>
          )}
        </div>
      </div>

      {/* Content based on selected view */}
      {selectedView === 'overview' && renderOverview()}
      {selectedView === 'completeness' && renderCompleteness()}
      {selectedView === 'quality' && renderQuality()}

      {/* Spatial Coverage View */}
      {selectedView === 'spatial' && (
        <Card>
          <CardHeader>
            <CardTitle>Spatial Coverage Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {metrics.spatial.coverage.map((region, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <div className="font-medium">{region.region}</div>
                    <div className="text-sm text-gray-500">
                      {region.floatCount} floats
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold">{region.coverage.toFixed(1)}%</div>
                    <Progress value={region.coverage} className="w-24 h-2 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Temporal Gaps View */}
      {selectedView === 'temporal' && (
        <Card>
          <CardHeader>
            <CardTitle>Temporal Data Gaps</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {metrics.temporal.gaps.slice(0, 10).map((gap, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <div className="font-medium">
                      {gap.start.toLocaleDateString()} - {gap.end.toLocaleDateString()}
                    </div>
                    <div className="text-sm text-gray-500">
                      Duration: {gap.duration.toFixed(1)} hours
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold">{gap.affectedFloats}</div>
                    <div className="text-sm text-gray-500">affected floats</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
