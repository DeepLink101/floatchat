import React, { useState, useEffect } from 'react';
import { CheckCircle, Clock, AlertCircle, Loader2, FileText, Database, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface ProcessingStatusProps {
  jobId: string;
  onClose?: () => void;
}

interface JobStatus {
  id: string;
  filename: string;
  fileSize: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
  processedProfiles?: number;
  processedMeasurements?: number;
}

const ProcessingStatus: React.FC<ProcessingStatusProps> = ({ jobId, onClose }) => {
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await fetch(`/api/data/upload-status/${jobId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch job status');
        }
        const data = await response.json();
        setJobStatus(data.job);
        setError(null);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    };

    fetchStatus();

    // Poll for updates if job is still processing
    const interval = setInterval(() => {
      if (jobStatus?.status === 'processing' || jobStatus?.status === 'pending') {
        fetchStatus();
      } else {
        clearInterval(interval);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [jobId, jobStatus?.status]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'failed':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      case 'processing':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'pending':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'failed':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'processing':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const getProcessingSteps = (progress: number) => {
    const steps = [
      { name: 'File Upload', icon: FileText, threshold: 10 },
      { name: 'NetCDF Parsing', icon: FileText, threshold: 30 },
      { name: 'Database Storage', icon: Database, threshold: 60 },
      { name: 'Vector Indexing', icon: Search, threshold: 90 },
      { name: 'Search Index Update', icon: Search, threshold: 100 }
    ];

    return steps.map((step, index) => ({
      ...step,
      completed: progress >= step.threshold,
      active: progress >= (steps[index - 1]?.threshold || 0) && progress < step.threshold
    }));
  };

  if (loading) {
    return (
      <Card className="w-full max-w-2xl">
        <CardContent className="p-6">
          <div className="flex items-center justify-center space-x-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading processing status...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !jobStatus) {
    return (
      <Card className="w-full max-w-2xl">
        <CardContent className="p-6">
          <div className="flex items-center space-x-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            <span>{error || 'Failed to load job status'}</span>
          </div>
          {onClose && (
            <Button variant="outline" onClick={onClose} className="mt-4">
              Close
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const processingSteps = getProcessingSteps(jobStatus.progress);

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center space-x-2">
            {getStatusIcon(jobStatus.status)}
            <span>Processing: {jobStatus.filename}</span>
          </span>
          <Badge className={getStatusColor(jobStatus.status)}>
            {jobStatus.status.charAt(0).toUpperCase() + jobStatus.status.slice(1)}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Progress</span>
            <span>{jobStatus.progress}%</span>
          </div>
          <Progress value={jobStatus.progress} className="w-full" />
        </div>

        {/* Processing Steps */}
        {(jobStatus.status === 'processing' || jobStatus.status === 'completed') && (
          <div className="space-y-3">
            <h4 className="font-medium">Processing Steps</h4>
            <div className="space-y-2">
              {processingSteps.map((step, index) => (
                <div key={index} className="flex items-center space-x-3">
                  <div className={`p-1 rounded-full ${
                    step.completed
                      ? 'bg-green-100 dark:bg-green-900'
                      : step.active
                      ? 'bg-blue-100 dark:bg-blue-900'
                      : 'bg-gray-100 dark:bg-gray-900'
                  }`}>
                    <step.icon className={`h-3 w-3 ${
                      step.completed
                        ? 'text-green-600 dark:text-green-400'
                        : step.active
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-gray-400'
                    }`} />
                  </div>
                  <span className={`text-sm ${
                    step.completed
                      ? 'text-green-700 dark:text-green-300'
                      : step.active
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-gray-500'
                  }`}>
                    {step.name}
                  </span>
                  {step.completed && (
                    <CheckCircle className="h-3 w-3 text-green-500 ml-auto" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Job Details */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-medium">File Size:</span>
            <p>{(jobStatus.fileSize / (1024 * 1024)).toFixed(2)} MB</p>
          </div>
          <div>
            <span className="font-medium">Started:</span>
            <p>{new Date(jobStatus.createdAt).toLocaleString()}</p>
          </div>
          {jobStatus.completedAt && (
            <div>
              <span className="font-medium">Completed:</span>
              <p>{new Date(jobStatus.completedAt).toLocaleString()}</p>
            </div>
          )}
          {jobStatus.processedProfiles !== undefined && (
            <div>
              <span className="font-medium">Profiles:</span>
              <p>{jobStatus.processedProfiles.toLocaleString()}</p>
            </div>
          )}
          {jobStatus.processedMeasurements !== undefined && (
            <div>
              <span className="font-medium">Measurements:</span>
              <p>{jobStatus.processedMeasurements.toLocaleString()}</p>
            </div>
          )}
        </div>

        {/* Error Message */}
        {jobStatus.errorMessage && (
          <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 text-red-500" />
              <span className="font-medium text-red-800 dark:text-red-200">Error</span>
            </div>
            <p className="text-red-700 dark:text-red-300 text-sm mt-1">
              {jobStatus.errorMessage}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-2">
          {onClose && (
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          )}
          {jobStatus.status === 'completed' && (
            <Button>
              View Results
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ProcessingStatus;
