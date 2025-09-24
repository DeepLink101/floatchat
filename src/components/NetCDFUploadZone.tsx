import React, { useState, useCallback, useRef } from 'react';
import { Upload, File, X, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { Button, Progress, Alert, AlertDescription, Badge } from '@/components/ui';

interface NetCDFUploadZoneProps {
  onUploadComplete: (result: NetCDFProcessingResult) => void;
  onProgress: (progress: number) => void;
  maxFileSize?: number; // in MB
  acceptedFormats?: string[];
}

interface NetCDFProcessingResult {
  jobId: string;
  status: 'success' | 'failed' | 'processing';
  filename: string;
  fileSize: number;
  processedProfiles: number;
  processedMeasurements: number;
  errorMessage?: string;
}

interface UploadState {
  status: 'idle' | 'uploading' | 'processing' | 'completed' | 'failed';
  progress: number;
  file?: File;
  errorMessage?: string;
  jobId?: string;
}

export const NetCDFUploadZone: React.FC<NetCDFUploadZoneProps> = ({
  onUploadComplete,
  onProgress,
  maxFileSize = 100,
  acceptedFormats = ['.nc', '.nc4', '.cdf']
}) => {
  const [uploadState, setUploadState] = useState<UploadState>({
    status: 'idle',
    progress: 0
  });
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    // Check file size
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxFileSize) {
      return `File size (${fileSizeMB.toFixed(2)}MB) exceeds maximum limit of ${maxFileSize}MB`;
    }

    // Check file extension
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    if (!acceptedFormats.some(format => fileExtension === format.toLowerCase())) {
      return `Invalid file type. Accepted formats: ${acceptedFormats.join(', ')}`;
    }

    return null;
  };

  const uploadFile = async (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      setUploadState({
        status: 'failed',
        progress: 0,
        file,
        errorMessage: validationError
      });
      return;
    }

    setUploadState({
      status: 'uploading',
      progress: 0,
      file
    });

    try {
      const formData = new FormData();
      formData.append('netcdfFile', file);

      const response = await fetch('/api/data/upload-netcdf', {
        method: 'POST',
        body: formData,
        headers: {
          // Don't set Content-Type, let browser set it with boundary
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Upload failed');
      }

      const result = await response.json();
      const jobId = result.jobId;

      setUploadState(prev => ({
        ...prev,
        status: 'processing',
        progress: 10,
        jobId
      }));

      // Poll for processing status
      pollProcessingStatus(jobId);

    } catch (error) {
      console.error('Upload error:', error);
      setUploadState({
        status: 'failed',
        progress: 0,
        file,
        errorMessage: (error as Error).message
      });
    }
  };

  const pollProcessingStatus = async (jobId: string) => {
    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/data/upload-status/${jobId}`);
        if (!response.ok) {
          throw new Error('Failed to get status');
        }

        const data = await response.json();
        const job = data.job;

        setUploadState(prev => ({
          ...prev,
          progress: job.progress || 0
        }));

        onProgress(job.progress || 0);

        if (job.status === 'completed') {
          clearInterval(pollInterval);
          const result: NetCDFProcessingResult = {
            jobId,
            status: 'success',
            filename: job.filename,
            fileSize: job.fileSize,
            processedProfiles: job.processedProfiles || 0,
            processedMeasurements: job.processedMeasurements || 0
          };

          setUploadState(prev => ({
            ...prev,
            status: 'completed',
            progress: 100
          }));

          onUploadComplete(result);

        } else if (job.status === 'failed') {
          clearInterval(pollInterval);
          setUploadState(prev => ({
            ...prev,
            status: 'failed',
            errorMessage: job.errorMessage || 'Processing failed'
          }));
        }

      } catch (error) {
        console.error('Status poll error:', error);
        clearInterval(pollInterval);
        setUploadState(prev => ({
          ...prev,
          status: 'failed',
          errorMessage: 'Failed to check processing status'
        }));
      }
    }, 2000); // Poll every 2 seconds

    // Stop polling after 10 minutes
    setTimeout(() => {
      clearInterval(pollInterval);
      if (uploadState.status === 'processing') {
        setUploadState(prev => ({
          ...prev,
          status: 'failed',
          errorMessage: 'Processing timed out'
        }));
      }
    }, 10 * 60 * 1000);
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      uploadFile(files[0]);
    }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      uploadFile(files[0]);
    }
  }, []);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const resetUpload = () => {
    setUploadState({
      status: 'idle',
      progress: 0
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getStatusIcon = () => {
    switch (uploadState.status) {
      case 'uploading':
      case 'processing':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'failed':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Upload className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusMessage = () => {
    switch (uploadState.status) {
      case 'idle':
        return 'Drop your NetCDF file here or click to browse';
      case 'uploading':
        return `Uploading ${uploadState.file?.name}...`;
      case 'processing':
        return 'Processing NetCDF data...';
      case 'completed':
        return `Successfully processed ${uploadState.file?.name}`;
      case 'failed':
        return uploadState.errorMessage || 'Upload failed';
      default:
        return '';
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragOver
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
            : uploadState.status === 'failed'
            ? 'border-red-300 bg-red-50 dark:bg-red-950'
            : uploadState.status === 'completed'
            ? 'border-green-300 bg-green-50 dark:bg-green-950'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={uploadState.status === 'idle' ? handleClick : undefined}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept={acceptedFormats.join(',')}
          onChange={handleFileSelect}
          aria-label="Upload NetCDF file"
        />

        <div className="flex flex-col items-center space-y-4">
          {getStatusIcon()}

          <div className="space-y-2">
            <h3 className="text-lg font-medium">
              {uploadState.status === 'idle' ? 'Upload NetCDF File' : 'Processing'}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {getStatusMessage()}
            </p>
          </div>

          {uploadState.file && (
            <Badge variant="secondary" className="flex items-center space-x-2">
              <File className="h-3 w-3" />
              <span>{uploadState.file.name}</span>
              <span className="text-xs">
                ({(uploadState.file.size / (1024 * 1024)).toFixed(2)} MB)
              </span>
            </Badge>
          )}

          {(uploadState.status === 'uploading' || uploadState.status === 'processing') && (
            <div className="w-full max-w-xs">
              <Progress value={uploadState.progress} className="w-full" />
              <p className="text-xs text-gray-500 mt-1">{uploadState.progress}% complete</p>
            </div>
          )}

          {uploadState.status === 'failed' && (
            <Alert className="max-w-md">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{uploadState.errorMessage}</AlertDescription>
            </Alert>
          )}

          {uploadState.status !== 'idle' && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetUpload}
              className="mt-4"
            >
              <X className="h-4 w-4 mr-2" />
              Upload Another File
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 text-xs text-gray-500 text-center">
        <p>Supported formats: {acceptedFormats.join(', ')}</p>
        <p>Maximum file size: {maxFileSize}MB</p>
      </div>
    </div>
  );
};

export default NetCDFUploadZone;
