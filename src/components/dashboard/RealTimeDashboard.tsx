import React, { useState, useEffect, useCallback } from 'react';
import { Wifi, WifiOff, Zap, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';

interface RealTimeUpdate {
  id: string;
  type: 'float_update' | 'new_data' | 'quality_change' | 'system_alert';
  timestamp: Date;
  data: any;
  message: string;
  severity: 'info' | 'warning' | 'error' | 'success';
}

interface RealTimeStatus {
  connected: boolean;
  lastUpdate: Date | null;
  updateCount: number;
  connectionQuality: 'excellent' | 'good' | 'fair' | 'poor';
  latency: number;
  subscribedTopics: string[];
}

interface RealTimeDashboardProps {
  status: RealTimeStatus;
  recentUpdates: RealTimeUpdate[];
  onToggleConnection: (enabled: boolean) => void;
  onRefreshConnection: () => void;
  onSubscribeTopic: (topic: string) => void;
  onUnsubscribeTopic: (topic: string) => void;
  isLoading?: boolean;
}

const AVAILABLE_TOPICS = [
  { id: 'float_positions', label: 'Float Positions', description: 'Real-time position updates' },
  { id: 'new_measurements', label: 'New Measurements', description: 'Latest sensor data' },
  { id: 'quality_alerts', label: 'Quality Alerts', description: 'Data quality notifications' },
  { id: 'system_status', label: 'System Status', description: 'Platform health updates' },
  { id: 'indian_ocean', label: 'Indian Ocean', description: 'Regional updates' },
  { id: 'global_ocean', label: 'Global Ocean', description: 'Worldwide updates' }
];

export const RealTimeDashboard: React.FC<RealTimeDashboardProps> = ({
  status,
  recentUpdates,
  onToggleConnection,
  onRefreshConnection,
  onSubscribeTopic,
  onUnsubscribeTopic,
  isLoading = false
}) => {
  const [autoScroll, setAutoScroll] = useState(true);

  const getConnectionIcon = () => {
    if (!status.connected) return <WifiOff className="h-5 w-5 text-red-500" />;
    switch (status.connectionQuality) {
      case 'excellent': return <Wifi className="h-5 w-5 text-green-500" />;
      case 'good': return <Wifi className="h-5 w-5 text-blue-500" />;
      case 'fair': return <Wifi className="h-5 w-5 text-yellow-500" />;
      case 'poor': return <Wifi className="h-5 w-5 text-orange-500" />;
      default: return <WifiOff className="h-5 w-5 text-red-500" />;
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'warning': return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'error': return <AlertCircle className="h-4 w-4 text-red-500" />;
      default: return <AlertCircle className="h-4 w-4 text-blue-500" />;
    }
  };

  const getSeverityBadge = (severity: string) => {
    const colors = {
      success: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      warning: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      error: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
      info: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
    };
    return colors[severity as keyof typeof colors] || colors.info;
  };

  const formatTimestamp = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (seconds < 60) return `${seconds}s ago`;
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return timestamp.toLocaleDateString();
  };

  const handleTopicToggle = (topicId: string, enabled: boolean) => {
    if (enabled) {
      onSubscribeTopic(topicId);
    } else {
      onUnsubscribeTopic(topicId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Status Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {getConnectionIcon()}
              <div>
                <h3 className="text-lg font-semibold">Real-Time Updates</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Live data streaming and system monitoring
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <Badge
                className={status.connected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}
              >
                {status.connected ? 'Connected' : 'Disconnected'}
              </Badge>

              <div className="flex items-center space-x-2">
                <Switch
                  id="realtime-toggle"
                  checked={status.connected}
                  onCheckedChange={onToggleConnection}
                  disabled={isLoading}
                />
                <Label htmlFor="realtime-toggle" className="text-sm">
                  {status.connected ? 'Disable' : 'Enable'}
                </Label>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={onRefreshConnection}
                disabled={isLoading || !status.connected}
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {status.updateCount.toLocaleString()}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Updates Received</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {status.latency}ms
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Avg Latency</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {status.subscribedTopics.length}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Active Topics</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {status.lastUpdate ? formatTimestamp(status.lastUpdate) : 'Never'}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Last Update</div>
            </div>
          </div>

          {/* Connection Quality Indicator */}
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-2">
              <span>Connection Quality</span>
              <span className="capitalize">{status.connectionQuality}</span>
            </div>
            <Progress
              value={
                status.connectionQuality === 'excellent' ? 100 :
                status.connectionQuality === 'good' ? 75 :
                status.connectionQuality === 'fair' ? 50 : 25
              }
              className="h-2"
            />
          </div>
        </CardContent>
      </Card>

      {/* Topic Subscriptions */}
      <Card>
        <CardHeader>
          <CardTitle>Topic Subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {AVAILABLE_TOPICS.map((topic) => (
              <div key={topic.id} className="flex items-start space-x-3 p-3 border rounded-lg">
                <Switch
                  id={`topic-${topic.id}`}
                  checked={status.subscribedTopics.includes(topic.id)}
                  onCheckedChange={(checked) => handleTopicToggle(topic.id, checked)}
                  disabled={!status.connected}
                />
                <div className="flex-1">
                  <Label htmlFor={`topic-${topic.id}`} className="text-sm font-medium cursor-pointer">
                    {topic.label}
                  </Label>
                  <p className="text-xs text-gray-500 mt-1">{topic.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Updates Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Recent Updates</span>
            <div className="flex items-center space-x-2">
              <Switch
                id="auto-scroll"
                checked={autoScroll}
                onCheckedChange={setAutoScroll}
              />
              <Label htmlFor="auto-scroll" className="text-sm">Auto-scroll</Label>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {recentUpdates.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Zap className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No recent updates</p>
                <p className="text-sm">Connect and subscribe to topics to see live updates</p>
              </div>
            ) : (
              recentUpdates.map((update) => (
                <div key={update.id} className="flex items-start space-x-3 p-3 border rounded-lg bg-gray-50 dark:bg-gray-800">
                  <div className="flex-shrink-0 mt-0.5">
                    {getSeverityIcon(update.severity)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <Badge className={getSeverityBadge(update.severity)}>
                        {update.type.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        {formatTimestamp(update.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm mt-1">{update.message}</p>
                    {update.data && (
                      <details className="mt-2">
                        <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                          View details
                        </summary>
                        <pre className="text-xs bg-gray-100 dark:bg-gray-700 p-2 mt-1 rounded overflow-x-auto">
                          {JSON.stringify(update.data, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
