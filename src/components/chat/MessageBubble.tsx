import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Info,
  Copy,
  MapPin,
  Calculator,
  Target,
  User,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Bot,
  BarChart3,
  Download,
  Zap,
  Table,
  ChevronUp,
  ChevronDown,
  Lightbulb,
  Expand,
  ExternalLink,
  Search,
  Clock,
  Globe
} from 'lucide-react';
import styles from './MessageBubble.module.css';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '@/components/theme-provider';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter, AreaChart, Area, BarChart, Bar } from 'recharts';
import { ChatMessage } from '@/types';
import { motion } from 'framer-motion';

interface MessageBubbleProps {
  message: ChatMessage;
  isLast?: boolean;
  onRegenerate?: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isLast = false,
  onRegenerate
}) => {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [expandedChart, setExpandedChart] = useState<string | null>(null);
  const [showDataTable, setShowDataTable] = useState(false);
  const { theme } = useTheme();
  
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  };

  const handleFeedback = (type: 'up' | 'down') => {
    setFeedback(type);
    // Here you could send feedback to your analytics service
  };

  const renderCodeBlock = ({ node, inline, className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || '');
    const language = match ? match[1] : '';
    
    if (!inline && match) {
      return (
        <div className="relative group">
          <div className="flex items-center justify-between bg-slate-800 dark:bg-slate-900 px-4 py-2 rounded-t-lg">
            <span className="text-sm text-slate-300 font-medium">
              {language.toUpperCase()}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigator.clipboard.writeText(String(children))}
              className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-300 hover:text-white"
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>
          <SyntaxHighlighter
            style={theme === 'dark' ? oneDark : oneLight}
            language={language}
            PreTag="div"
            className="rounded-t-none"
            {...props}
          >
            {String(children).replace(/\n$/, '')}
          </SyntaxHighlighter>
        </div>
      );
    }
    
    return (
      <code 
        className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-sm font-mono"
        {...props}
      >
        {children}
      </code>
    );
  };

  const renderMetadata = () => {
    if (!message.metadata) return null;

    const { floatIds, coordinates, visualizationType } = message.metadata;

    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {floatIds && floatIds.length > 0 && (
          <div className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full text-xs">
            <MapPin className="h-3 w-3 mr-1" />
            {floatIds.length} float{floatIds.length > 1 ? 's' : ''}
          </div>
        )}
        
        {coordinates && (
          <div className="inline-flex items-center px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs">
            <MapPin className="h-3 w-3 mr-1" />
            {coordinates[0].toFixed(2)}°, {coordinates[1].toFixed(2)}°
          </div>
        )}
        
        {visualizationType && (
          <div className="inline-flex items-center px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-xs">
            <BarChart3 className="h-3 w-3 mr-1" />
            {visualizationType}
          </div>
        )}
      </div>
    );
  };

  const renderChart = () => {
    if (!message.metadata?.chartData) {
      console.log('📊 No chart data in message metadata');
      return null;
    }

    const chartData = message.metadata.chartData;
    console.log('📊 Chart data received:', chartData);

    // Handle both single chart and multiple charts
    const charts = Array.isArray(chartData) ? chartData : [chartData];
    console.log(`📊 Rendering ${charts.length} chart(s)`);

    if (charts.length === 0) {
      console.log('📊 No charts to render (empty array)');
      return null;
    }

    return (
      <div className="mt-4 space-y-6">
        {charts.map((chart, index) => {
          console.log(`📊 Rendering chart ${index + 1}:`, chart.title, chart.type);
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              {renderSingleChart(chart, index)}
            </motion.div>
          );
        })}
      </div>
    );
  };

  const renderAnalyticsResults = () => {
    if (!message.metadata?.isAnalyticsResponse || !message.metadata?.analysisResult) return null;

    const analysis = message.metadata.analysisResult;
    
    return (
      <div className="mt-4 space-y-3">
        {/* Statistical Summary */}
        {analysis.statistics && (
          <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
            <div className="flex items-center mb-2">
              <Calculator className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
              <h4 className="font-medium text-blue-900 dark:text-blue-100">Statistical Summary</h4>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-blue-700 dark:text-blue-300">Count:</span>
                <span className="font-medium">{analysis.statistics.count.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-700 dark:text-blue-300">Mean:</span>
                <span className="font-medium">{analysis.statistics.mean.toFixed(2)}°C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-700 dark:text-blue-300">Std Dev:</span>
                <span className="font-medium">{analysis.statistics.standardDeviation.toFixed(2)}°C</span>
              </div>
              <div className="flex justify-between">
                <span className="text-blue-700 dark:text-blue-300">Range:</span>
                <span className="font-medium">{analysis.statistics.minimum.toFixed(1)} - {analysis.statistics.maximum.toFixed(1)}°C</span>
              </div>
            </div>
          </div>
        )}

        {/* Statistical Tests */}
        {analysis.tests && analysis.tests.length > 0 && (
          <div className="bg-purple-50 dark:bg-purple-950/30 rounded-lg p-3 border border-purple-200 dark:border-purple-800">
            <div className="flex items-center mb-2">
              <Zap className="w-4 h-4 mr-2 text-purple-600 dark:text-purple-400" />
              <h4 className="font-medium text-purple-900 dark:text-purple-100">Statistical Tests</h4>
            </div>
            {analysis.tests.map((test, index) => (
              <div key={index} className="mb-2 last:mb-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{test.testName}</span>
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    test.result === 'significant' 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300'
                  }`}>
                    {test.result === 'significant' ? 'Significant' : 'Not Significant'}
                  </span>
                </div>
                <div className="text-xs text-purple-700 dark:text-purple-300 mt-1">
                  p = {test.pValue.toFixed(4)} | {test.interpretation}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recommendations */}
        {analysis.recommendations && analysis.recommendations.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 border border-amber-200 dark:border-amber-800">
            <div className="flex items-center mb-2">
              <Target className="w-4 h-4 mr-2 text-amber-600 dark:text-amber-400" />
              <h4 className="font-medium text-amber-900 dark:text-amber-100">Recommendations</h4>
            </div>
            <ul className="text-sm space-y-1">
              {analysis.recommendations.map((rec, index) => (
                <li key={index} className="text-amber-700 dark:text-amber-300">• {rec}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const renderInteractiveDataTable = () => {
    if (!message.metadata?.analysisResult?.statistics) return null;

    const stats = message.metadata.analysisResult.statistics;
    const tableData = [
      { metric: 'Count', value: stats.count.toLocaleString(), description: 'Number of data points' },
      { metric: 'Mean', value: `${stats.mean.toFixed(3)}°C`, description: 'Average temperature' },
      { metric: 'Median', value: `${stats.median.toFixed(3)}°C`, description: 'Middle value' },
      { metric: 'Std Dev', value: `${stats.standardDeviation.toFixed(3)}°C`, description: 'Data spread' },
      { metric: 'Min', value: `${stats.minimum.toFixed(1)}°C`, description: 'Minimum value' },
      { metric: 'Max', value: `${stats.maximum.toFixed(1)}°C`, description: 'Maximum value' },
      { metric: 'Q1', value: `${stats.quartiles[0].toFixed(2)}°C`, description: '25th percentile' },
      { metric: 'Q3', value: `${stats.quartiles[2].toFixed(2)}°C`, description: '75th percentile' }
    ];

    return (
      <div className="mt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center">
            <Table className="w-4 h-4 mr-2 text-indigo-600 dark:text-indigo-400" />
            <h4 className="font-medium text-indigo-900 dark:text-indigo-100">Statistical Summary Table</h4>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDataTable(!showDataTable)}
            className="h-6 px-2 text-xs"
          >
            {showDataTable ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {showDataTable ? 'Hide' : 'Show'} Table
          </Button>
        </div>
        
        {showDataTable && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-slate-700 dark:text-slate-300">Metric</th>
                    <th className="px-4 py-2 text-left font-medium text-slate-700 dark:text-slate-300">Value</th>
                    <th className="px-4 py-2 text-left font-medium text-slate-700 dark:text-slate-300">Description</th>
                  </tr>
                </thead>
                <tbody>
                  {tableData.map((row, index) => (
                    <tr key={index} className="border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100">{row.metric}</td>
                      <td className="px-4 py-2 text-slate-700 dark:text-slate-300 font-mono">{row.value}</td>
                      <td className="px-4 py-2 text-slate-500 dark:text-slate-400 text-xs">{row.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Interactive statistical summary</span>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs">
                  <Download className="w-3 h-3 mr-1" />
                  Export CSV
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    );
  };

  const renderQuickActions = () => {
    if (!message.metadata?.quickActions || message.metadata.quickActions.length === 0) return null;

    return (
      <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
        <div className="flex items-center mb-2">
          <Zap className="h-4 w-4 text-blue-500 mr-2" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Quick Actions</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {message.metadata.quickActions.map((action: any, index: number) => (
            <Button
              key={index}
              variant="outline"
              size="sm"
              onClick={() => {
                // Dispatch custom event for quick action
                const event = new CustomEvent('quickActionClick', {
                  detail: { query: action.query }
                });
                window.dispatchEvent(event);
              }}
              className="text-xs h-7 px-2 bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600"
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    );
  };

  /**
   * Render sources section (Perplexity-style)
   */
  const renderSources = () => {
    const sources = (message.metadata as any)?.sources;
    if (!sources || sources.length === 0) return null;

    return (
      <div className="mt-4 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
        <div className="flex items-center mb-3">
          <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400 mr-2" />
          <span className="text-sm font-semibold text-blue-800 dark:text-blue-200">Sources</span>
          <span className="ml-2 text-xs text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-800/50 px-2 py-0.5 rounded-full">
            {sources.length}
          </span>
        </div>
        <div className="space-y-2">
          {sources.map((source: any, index: number) => (
            <div key={index} className="flex items-start space-x-3 p-2 bg-white/60 dark:bg-slate-800/60 rounded-md border border-blue-100 dark:border-blue-700/50">
              <div className="flex-shrink-0 w-6 h-6 bg-blue-100 dark:bg-blue-800 rounded-full flex items-center justify-center">
                <span className="text-xs font-medium text-blue-600 dark:text-blue-300">{source.id}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {source.title}
                  </h4>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-shrink-0 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
                    aria-label={`Open ${source.title} in new tab`}
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  {source.snippet}
                </p>
                <div className="flex items-center mt-2 space-x-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center">
                    <Clock className="h-3 w-3 mr-1" />
                    {new Date(source.publishedDate).toLocaleDateString()}
                  </span>
                  <span>{source.source}</span>
                  <span className="flex items-center">
                    <span className="w-2 h-2 bg-green-400 rounded-full mr-1"></span>
                    {Math.round(source.relevanceScore * 100)}% relevant
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  /**
   * Render follow-up questions (Perplexity-style)
   */
  const renderFollowUpQuestions = () => {
    const followUpQuestions = (message.metadata as any)?.followUpQuestions;
    if (!followUpQuestions || followUpQuestions.length === 0) return null;

    return (
      <div className="mt-4 p-3 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
        <div className="flex items-center mb-3">
          <Lightbulb className="h-4 w-4 text-purple-600 dark:text-purple-400 mr-2" />
          <span className="text-sm font-semibold text-purple-800 dark:text-purple-200">Follow-up Questions</span>
        </div>
        <div className="space-y-2">
          {followUpQuestions.map((question: string, index: number) => (
            <button
              key={index}
              onClick={() => {
                // Dispatch custom event for follow-up question
                const event = new CustomEvent('quickActionClick', {
                  detail: { query: question }
                });
                window.dispatchEvent(event);
              }}
              className="w-full text-left p-3 bg-white/60 dark:bg-slate-800/60 rounded-md border border-purple-100 dark:border-purple-700/50 hover:bg-white dark:hover:bg-slate-800 hover:border-purple-200 dark:hover:border-purple-600 transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100">
                  {question}
                </span>
                <Search className="h-3 w-3 text-purple-400 group-hover:text-purple-600 dark:group-hover:text-purple-300 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderLineChart = (data: any[], xAxis: string, yAxis: string, _xAxisLabel?: string, yAxisLabel?: string) => (
    <LineChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        stroke="#6b7280"
      />
      <YAxis
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Legend />
      <Line
        type="monotone"
        dataKey={yAxis}
        stroke="#3b82f6"
        strokeWidth={2}
        dot={{ fill: '#3b82f6', strokeWidth: 2, r: 3 }}
      />
    </LineChart>
  );

  const renderAreaChart = (data: any[], xAxis: string, yAxis: string, _xAxisLabel?: string, yAxisLabel?: string) => (
    <AreaChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        stroke="#6b7280"
      />
      <YAxis
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Legend />
      <Area
        type="monotone"
        dataKey={yAxis}
        stroke="#06b6d4"
        fill="rgba(6, 182, 212, 0.3)"
        strokeWidth={2}
      />
    </AreaChart>
  );

  const renderScatterChart = (data: any[], xAxis: string, yAxis: string, xAxisLabel?: string, yAxisLabel?: string) => (
    <ScatterChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        label={{ value: xAxisLabel, position: 'insideBottom', offset: -10 }}
        stroke="#6b7280"
      />
      <YAxis
        dataKey={yAxis}
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Scatter
        dataKey={yAxis}
        fill="#10b981"
        stroke="#059669"
        strokeWidth={1}
      />
    </ScatterChart>
  );

  const renderBarChart = (data: any[], xAxis: string, yAxis: string, _xAxisLabel?: string, yAxisLabel?: string) => (
    <BarChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        stroke="#6b7280"
      />
      <YAxis
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Legend />
      <Bar dataKey={yAxis} fill="#8b5cf6" />
    </BarChart>
  );

  const renderHistogram = (data: any[], xAxis: string, yAxis: string, xAxisLabel?: string, yAxisLabel?: string) => (
    <BarChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        label={{ value: xAxisLabel, position: 'insideBottom', offset: -10 }}
        stroke="#6b7280"
      />
      <YAxis
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
        formatter={(value, _name) => [`${value}`, 'Frequency']}
        labelFormatter={(label) => `Temperature: ${label}°C`}
      />
      <Bar 
        dataKey={yAxis} 
        fill="#3b82f6" 
        fillOpacity={0.7}
        stroke="#1e40af"
        strokeWidth={1}
      />
    </BarChart>
  );

  const renderComparisonChart = (data: any[], xAxis: string, _yAxis: string, _xAxisLabel?: string, yAxisLabel?: string) => (
    <LineChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        stroke="#6b7280"
      />
      <YAxis
        tick={{ fontSize: 12 }}
        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft' }}
        stroke="#6b7280"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Legend />
      <Line
        type="monotone"
        dataKey="temperature"
        stroke="#3b82f6"
        strokeWidth={2}
        dot={{ fill: '#3b82f6', strokeWidth: 2, r: 3 }}
        name="Temperature (°C)"
      />
      <Line
        type="monotone"
        dataKey="salinity"
        stroke="#06b6d4"
        strokeWidth={2}
        dot={{ fill: '#06b6d4', strokeWidth: 2, r: 3 }}
        name="Salinity (PSU)"
      />
      <Line
        type="monotone"
        dataKey="depth"
        stroke="#10b981"
        strokeWidth={2}
        dot={{ fill: '#10b981', strokeWidth: 2, r: 3 }}
        name="Depth (m)"
      />
    </LineChart>
  );

  const renderCombinedChart = (data: any[], xAxis: string, _yAxis: string, _xAxisLabel?: string, _yAxisLabel?: string) => (
    <LineChart data={data} width={600} height={300}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e0e7ff" />
      <XAxis
        dataKey={xAxis}
        tick={{ fontSize: 12 }}
        stroke="#6b7280"
      />
      <YAxis
        yAxisId="temp"
        orientation="left"
        tick={{ fontSize: 12 }}
        label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft' }}
        stroke="#3b82f6"
      />
      <YAxis
        yAxisId="salinity"
        orientation="right"
        tick={{ fontSize: 12 }}
        label={{ value: 'Salinity (PSU)', angle: 90, position: 'insideRight' }}
        stroke="#06b6d4"
      />
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '8px'
        }}
      />
      <Legend />
      <Line
        yAxisId="temp"
        type="monotone"
        dataKey="temperature"
        stroke="#3b82f6"
        strokeWidth={2}
        dot={{ fill: '#3b82f6', strokeWidth: 2, r: 3 }}
        name="Temperature (°C)"
      />
      <Line
        yAxisId="salinity"
        type="monotone"
        dataKey="salinity"
        stroke="#06b6d4"
        strokeWidth={2}
        dot={{ fill: '#06b6d4', strokeWidth: 2, r: 3 }}
        name="Salinity (PSU)"
      />
    </LineChart>
  );

  const renderSingleChart = (chartData: any, index: number) => {
    const chartId = `chart_${index}`;
    const isExpanded = expandedChart === chartId;
    const chartContainerClass = `${styles.chartContainer} ${isExpanded ? styles.expanded : ''}`;
    const { type, title, data, xAxis, yAxis, xAxisLabel, yAxisLabel, metadata } = chartData;

    // Check if data is available
    if (!data || data.length === 0) {
      return (
        <div className="text-center text-gray-500 dark:text-gray-400 p-8">
          <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium">📊 Chart data not available</p>
          <p className="text-xs mt-1">No measurements found for this chart type</p>
        </div>
      );
    }

    return (
      <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Chart Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                {title}
              </h3>
              <div className="flex items-center space-x-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                <span>{metadata?.dataPoints || data.length} data points</span>
                {metadata?.dateRange && <span>• {metadata.dateRange}</span>}
                {metadata?.correlationCoefficient && (
                  <span>• r = {metadata.correlationCoefficient.toFixed(3)}</span>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpandedChart(isExpanded ? null : chartId)}
              className="h-8 px-2"
            >
              <Expand className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2"
            >
              <Download className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Chart Content */}
        <div className="p-4">
          <div className={chartContainerClass}>
            {type === 'line' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderLineChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'area' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderAreaChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'scatter' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderScatterChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'bar' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderBarChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'histogram' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderHistogram(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'comparison' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderComparisonChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
            {type === 'combined' && (
              <ResponsiveContainer width="100%" height="100%">
                {renderCombinedChart(data, xAxis, yAxis, xAxisLabel, yAxisLabel)}
              </ResponsiveContainer>
            )}
          </div>

          {/* Statistical Insights */}
          {metadata && (
            <div className={styles.statisticalInsights}>
              <div className={styles.insightsHeader}>
                <Info className="w-4 h-4 text-blue-500" />
                <span className={styles.insightsTitle}>Statistical Insights</span>
              </div>
              <div className={styles.insightsGrid}>
                {metadata.avgTemperature && (
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span className="text-slate-600 dark:text-slate-400">Avg Temp: <span className="font-medium text-slate-900 dark:text-slate-100">{metadata.avgTemperature.toFixed(1)}°C</span></span>
                  </div>
                )}
                {metadata.avgSalinity && (
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="text-slate-600 dark:text-slate-400">Avg Salinity: <span className="font-medium text-slate-900 dark:text-slate-100">{metadata.avgSalinity.toFixed(1)} PSU</span></span>
                  </div>
                )}
                {metadata.pValue && (
                  <div className="flex items-center space-x-2">
                    <div className={`w-2 h-2 rounded-full ${metadata.pValue < 0.05 ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
                    <span className="text-slate-600 dark:text-slate-400">p-value: <span className="font-medium text-slate-900 dark:text-slate-100">{metadata.pValue.toFixed(4)}</span></span>
                  </div>
                )}
                {metadata.statisticalSummary && (
                  <div className="col-span-full flex items-center space-x-2">
                    <Calculator className="w-3 h-3 text-indigo-500" />
                    <span className="text-slate-600 dark:text-slate-400">n={metadata.statisticalSummary.count}, μ={metadata.statisticalSummary.mean.toFixed(2)}, σ={metadata.statisticalSummary.standardDeviation.toFixed(2)}</span>
                  </div>
                )}
              </div>
              {metadata.note && (
                <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950/30 rounded text-xs text-blue-700 dark:text-blue-300">
                  <strong>Note:</strong> {metadata.note}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "flex w-full",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <style>{`
        .chart-container {
          width: 100%;
          --chart-height: 300px;
        }
        .chart-container.expanded {
          --chart-height: 400px;
        }
        .chart-container > div {
          height: var(--chart-height, 300px);
        }
      `}</style>
      <div className={cn(
        "flex max-w-[85%] group",
        isUser ? "flex-row-reverse" : "flex-row"
      )}>
        {/* Avatar */}
        <div className={cn(
          "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-md",
          isUser 
            ? "bg-gradient-to-br from-blue-500 to-purple-600 ml-3" 
            : "bg-gradient-to-br from-emerald-500 to-teal-600 mr-3",
          isUser ? "order-2" : "order-1"
        )}>
          {isUser ? (
            <User className="h-4 w-4 text-white" />
          ) : (
            <Bot className="h-4 w-4 text-white" />
          )}
        </div>

        {/* Message Content */}
        <div className={cn(
          "flex flex-col",
          isUser ? "items-end order-1" : "items-start order-2"
        )}>
          {/* Message Bubble */}
          <div className={cn(
            "relative px-4 py-3 rounded-2xl shadow-sm border backdrop-blur-sm",
            isUser
              ? "bg-gradient-to-br from-blue-500 to-purple-600 text-white border-blue-200 dark:border-blue-800 rounded-br-md"
              : "bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700 rounded-bl-md"
          )}>
            {/* Message Content */}
            <div className="prose prose-sm max-w-none dark:prose-invert">
              {isAssistant ? (
                <ReactMarkdown
                  components={{
                    code: renderCodeBlock,
                    pre: ({ children }) => <div>{children}</div>,
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              ) : (
                <p className="mb-0 whitespace-pre-wrap">{message.content}</p>
              )}
            </div>

            {/* Chart Content */}
            {isAssistant && renderChart()}

            {/* Analytics Results */}
            {isAssistant && renderAnalyticsResults()}

            {/* Interactive Data Table */}
            {isAssistant && renderInteractiveDataTable()}

            {/* Quick Actions */}
            {isAssistant && renderQuickActions()}

            {/* Sources (Perplexity-style) */}
            {isAssistant && renderSources()}

            {/* Follow-up Questions (Perplexity-style) */}
            {isAssistant && renderFollowUpQuestions()}

            {/* Metadata */}
            {renderMetadata()}
          </div>

          {/* Message Actions */}
          <div className={cn(
            "flex items-center mt-2 space-x-1 opacity-0 group-hover:opacity-100 transition-opacity",
            isUser ? "flex-row-reverse" : "flex-row"
          )}>
            {/* Processing Time Badge */}
            <div className="flex items-center text-xs text-slate-500 dark:text-slate-400 px-2">
              <span className="text-xs mr-1">🕐</span>
              {formatDate(message.timestamp)}
              {message.metadata?.processingTime && (
                <span className="ml-2 px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-xs">
                  {(message.metadata.processingTime / 1000).toFixed(1)}s
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-7 w-7 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <Copy className="h-3 w-3" />
              </Button>

              {isAssistant && onRegenerate && isLast && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRegenerate}
                  className="h-7 w-7 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <RefreshCw className="h-3 w-3" />
                </Button>
              )}

              {isAssistant && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleFeedback('up')}
                    className={cn(
                      "h-7 w-7 p-0 transition-colors",
                      feedback === 'up'
                        ? "text-green-600 dark:text-green-400"
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                  >
                    <ThumbsUp className="h-3 w-3" />
                  </Button>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleFeedback('down')}
                    className={cn(
                      "h-7 w-7 p-0 transition-colors",
                      feedback === 'down'
                        ? "text-red-600 dark:text-red-400"
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                  >
                    <ThumbsDown className="h-3 w-3" />
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Copy Feedback */}
          {copied && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mt-1 text-xs text-green-600 dark:text-green-400"
            >
              Copied to clipboard!
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
