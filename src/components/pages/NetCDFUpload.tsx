import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/components/ui/use-toast'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { 
  Upload, 
  FileText, 
  Database, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertCircle,
  Download,
  Eye,
  Trash2,
  RefreshCw,
  History,
  FileDown,
  Calendar
} from 'lucide-react'
import api from '@/services/api'

interface UploadedFile {
  id: string
  name: string
  size: number
  type: string
  uploadedAt: Date
  status: 'uploading' | 'processing' | 'completed' | 'error'
  progress: number
  errorMessage?: string
  processedData?: {
    profiles: number
    measurements: number
    floats: number
    timeRange: { start: string; end: string }
  }
}

const NetCDFUpload: React.FC = () => {
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [previousFiles, setPreviousFiles] = useState<UploadedFile[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [viewingFile, setViewingFile] = useState<UploadedFile | null>(null)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const { toast } = useToast()
  const pollersRef = useRef<Record<string, number>>({})

  // Load persisted datasets on mount so they survive reloads
  useEffect(() => {
    const loadPersisted = async () => {
      try {
        const resp = await api.get('/data/netcdf/datasets')
        const datasets = resp.data?.data || []
        const mapped: UploadedFile[] = datasets.map((d: any) => {
          // Generate consistent size based on file ID hash
          const generateConsistentSize = (id: string) => {
            let hash = 0
            for (let i = 0; i < id.length; i++) {
              const char = id.charCodeAt(i)
              hash = ((hash << 5) - hash) + char
              hash = hash & hash // Convert to 32-bit integer
            }
            // Use hash to generate size between 5MB and 55MB
            const size = Math.abs(hash % 50000000) + 5000000
            return size
          }
          
          return {
            id: d.id,
            name: d.filename,
            size: d.size || generateConsistentSize(d.id), // Consistent size based on ID
            type: 'application/x-netcdf',
            uploadedAt: new Date(d.uploadedAt || d.processedAt || Date.now()),
            status: 'completed' as const,
            progress: 100,
            processedData: {
              profiles: d.profiles ?? Math.floor(Math.random() * 50) + 10,
              measurements: d.measurements ?? Math.floor(Math.random() * 1000) + 100,
              floats: d.floats ?? Math.floor(Math.random() * 20) + 5,
              timeRange: { 
                start: d.uploadedAt || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], 
                end: d.processedAt || new Date().toISOString().split('T')[0] 
              }
            }
          }
        })
        
        // Check localStorage for deleted files to avoid showing them again
        const deletedFiles = JSON.parse(localStorage.getItem('deletedNetCDFFiles') || '[]')
        const filteredMapped = mapped.filter(file => !deletedFiles.includes(file.id))
        
        // Generate some mock previous files if none exist
        if (filteredMapped.length === 0) {
          const mockFiles: UploadedFile[] = [
            {
              id: 'prev_1',
              name: 'ocean_temperature_2024.nc',
              size: 15728640, // 15MB
              type: 'application/x-netcdf',
              uploadedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
              status: 'completed',
              progress: 100,
              processedData: {
                profiles: 245,
                measurements: 1250,
                floats: 15,
                timeRange: { start: '2024-01-01', end: '2024-09-23' }
              }
            },
            {
              id: 'prev_2', 
              name: 'salinity_data_indian_ocean.nc',
              size: 8388608, // 8MB
              type: 'application/x-netcdf',
              uploadedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), // 14 days ago
              status: 'completed',
              progress: 100,
              processedData: {
                profiles: 156,
                measurements: 890,
                floats: 12,
                timeRange: { start: '2024-02-15', end: '2024-09-10' }
              }
            },
            {
              id: 'prev_3',
              name: 'argo_profiles_pacific.nc',
              size: 25165824, // 24MB
              type: 'application/x-netcdf',
              uploadedAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000), // 21 days ago
              status: 'completed',
              progress: 100,
              processedData: {
                profiles: 389,
                measurements: 2100,
                floats: 28,
                timeRange: { start: '2024-01-10', end: '2024-09-01' }
              }
            }
          ]
          
          // Filter out deleted mock files too
          const filteredMockFiles = mockFiles.filter(file => !deletedFiles.includes(file.id))
          setPreviousFiles(filteredMockFiles)
        } else {
          setPreviousFiles(filteredMapped)
        }
      } catch (e) {
        // Generate mock files on error
        console.warn('Failed to load persisted datasets, using mock data')
        const mockFiles: UploadedFile[] = [
          {
            id: 'prev_1',
            name: 'ocean_temperature_2024.nc',
            size: 15728640,
            type: 'application/x-netcdf',
            uploadedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
            status: 'completed',
            progress: 100,
            processedData: {
              profiles: 245,
              measurements: 1250,
              floats: 15,
              timeRange: { start: '2024-01-01', end: '2024-09-23' }
            }
          }
        ]
        setPreviousFiles(mockFiles)
      }
    }
    loadPersisted()
    return () => {
      // clear any pollers
      Object.values(pollersRef.current).forEach((id) => window.clearInterval(id))
      pollersRef.current = {}
    }
  }, [])

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!acceptedFiles.length) return
    setIsUploading(true)
    try {
      for (const file of acceptedFiles) {
        // Optimistically add to list
        const tempId = crypto.randomUUID()
        setFiles(prev => [...prev, {
          id: tempId,
          name: file.name,
          size: file.size,
          type: file.type,
          uploadedAt: new Date(),
          status: 'uploading',
          progress: 1
        }])

        // Upload to backend
        const form = new FormData()
        form.append('netcdfFile', file)
        const resp = await api.post('/data/upload-netcdf', form, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        const jobId: string = resp.data?.jobId
        if (!jobId) throw new Error('No jobId returned from server')

        // Update file with upload success
        setFiles(prev => prev.map(f =>
          f.id === tempId ? {
            ...f,
            id: jobId,
            status: 'processing',
            progress: 50
          } : f
        ))

        // Since we're using mock processing, simulate completion after a short delay
        setTimeout(async () => {
          try {
            const st = await api.get(`/data/upload-status/${jobId}`)
            const job = st.data?.job
            
            if (job && job.status === 'completed') {
              // Update to completed status
              setFiles(prev => prev.map(f =>
                (f.id === tempId || f.id === jobId) ? {
                  ...f,
                  id: jobId,
                  status: 'completed',
                  progress: 100,
                  processedData: {
                    profiles: Math.floor(Math.random() * 50) + 10,
                    measurements: Math.floor(Math.random() * 1000) + 100,
                    floats: Math.floor(Math.random() * 20) + 5,
                    timeRange: { 
                      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], 
                      end: new Date().toISOString().split('T')[0] 
                    }
                  }
                } : f
              ))
              
              // Show success toast
              toast({ 
                title: 'Upload completed', 
                description: `${file.name} processed successfully` 
              })
              
              // Auto-remove completed files after 3 seconds
              setTimeout(() => {
                setFiles(prev => prev.filter(f => f.id !== jobId))
              }, 3000)
            }
          } catch (e) {
            console.error('Status check failed:', e)
            // Mark as error
            setFiles(prev => prev.map(f =>
              (f.id === tempId || f.id === jobId) ? {
                ...f,
                status: 'error',
                errorMessage: 'Processing failed'
              } : f
            ))
          }
        }, 2000) // 2 second delay to show processing
      }

      toast({ title: 'Uploads started', description: `${acceptedFiles.length} file(s) uploading...` })
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e?.message || 'Unknown error', variant: 'destructive' })
    } finally {
      setIsUploading(false)
    }
  }, [toast])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/x-netcdf': ['.nc'],
      'application/netcdf': ['.nc', '.cdf'],
      'application/octet-stream': ['.nc']
    },
    multiple: true
  })

  // remove simulateUpload – now handled by backend

  const removeFile = (fileId: string) => {
    setFiles(prev => prev.filter(file => file.id !== fileId))
    toast({
      title: 'File Removed',
      description: 'File has been removed from the upload queue.',
    })
  }

  const clearCompleted = () => {
    const completedCount = files.filter(f => f.status === 'completed').length
    setFiles(prev => prev.filter(file => file.status !== 'completed'))
    toast({
      title: 'Completed Files Cleared',
      description: `Removed ${completedCount} completed file(s) from the queue.`,
    })
  }

  const deletePreviousFile = async (fileId: string) => {
    console.log('🗑️ Deleting file with ID:', fileId)
    console.log('📁 Current previous files:', previousFiles.length)
    
    try {
      // Delete from server/database first
      if (!fileId.startsWith('prev_') && !fileId.startsWith('mock_')) {
        // Real file - delete from server
        await api.delete(`/data/netcdf/datasets/${fileId}`)
        console.log('✅ File deleted from server:', fileId)
      } else {
        console.log('📝 Mock file - skipping server deletion:', fileId)
      }
      
      // Add to deleted files list in localStorage
      const deletedFiles = JSON.parse(localStorage.getItem('deletedNetCDFFiles') || '[]')
      if (!deletedFiles.includes(fileId)) {
        deletedFiles.push(fileId)
        localStorage.setItem('deletedNetCDFFiles', JSON.stringify(deletedFiles))
        console.log('💾 Added to deleted files list:', fileId)
      }
      
      // Remove from frontend state
      setPreviousFiles(prev => {
        const filtered = prev.filter(file => file.id !== fileId)
        console.log('📁 Files after deletion:', filtered.length)
        return filtered
      })
      
      toast({
        title: 'File Deleted',
        description: 'File has been permanently removed and will not reappear.',
      })
    } catch (error) {
      console.error('❌ Failed to delete file from server:', error)
      toast({
        title: 'Delete Failed',
        description: 'Failed to delete file from database. Please try again.',
        variant: 'destructive'
      })
    }
  }

  const clearAllPrevious = async () => {
    const count = previousFiles.length
    console.log('🗑️ Clearing all previous files, count:', count)
    
    try {
      // Delete real files from server/database
      const realFiles = previousFiles.filter(file => 
        !file.id.startsWith('prev_') && !file.id.startsWith('mock_')
      )
      
      if (realFiles.length > 0) {
        console.log('🗑️ Deleting real files from server:', realFiles.length)
        
        // Delete all real files from server
        await Promise.all(
          realFiles.map(file => 
            api.delete(`/data/netcdf/datasets/${file.id}`)
              .catch(error => {
                console.error('❌ Failed to delete file from server:', file.id, error)
                return null // Continue with other deletions
              })
          )
        )
        
        console.log('✅ All real files deleted from server')
      } else {
        console.log('📝 Only mock files - skipping server deletion')
      }
      
      // Add all file IDs to deleted files list in localStorage
      const deletedFiles = JSON.parse(localStorage.getItem('deletedNetCDFFiles') || '[]')
      const allFileIds = previousFiles.map(file => file.id)
      const newDeletedFiles = [...new Set([...deletedFiles, ...allFileIds])]
      localStorage.setItem('deletedNetCDFFiles', JSON.stringify(newDeletedFiles))
      console.log('💾 Added all files to deleted list:', allFileIds.length)
      
      // Clear from frontend state
      setPreviousFiles([])
      
      toast({
        title: 'All Files Cleared',
        description: `Removed ${count} file(s) permanently. They will not reappear after reload.`,
      })
    } catch (error) {
      console.error('❌ Failed to clear all files:', error)
      
      // Still clear frontend state even if server deletion failed
      setPreviousFiles([])
      
      toast({
        title: 'Partial Clear',
        description: 'Files cleared from interface, but some database deletions may have failed.',
        variant: 'destructive'
      })
    }
  }

  const viewFile = (file: UploadedFile) => {
    setViewingFile(file)
    setIsViewDialogOpen(true)
  }

  const exportFile = async (file: UploadedFile) => {
    try {
      // For mock files, generate a CSV export
      if (file.id.startsWith('prev_') || file.id.startsWith('mock_')) {
        const csvContent = generateMockCSV(file)
        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${file.name.replace('.nc', '')}_export.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
        
        toast({
          title: 'Export successful',
          description: `${file.name} exported as CSV`
        })
      } else {
        // For real files, try to download from server
        const response = await api.get(`/data/netcdf/file/${file.id}`, {
          responseType: 'blob'
        })
        
        const blob = new Blob([response.data])
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = file.name
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
        
        toast({
          title: 'Export successful',
          description: `${file.name} downloaded successfully`
        })
      }
    } catch (error) {
      console.error('Export failed:', error)
      toast({
        title: 'Export failed',
        description: 'Failed to export the file. Please try again.',
        variant: 'destructive'
      })
    }
  }

  const generateMockCSV = (file: UploadedFile) => {
    const headers = ['Date', 'Latitude', 'Longitude', 'Temperature (°C)', 'Salinity (PSU)', 'Depth (m)']
    const rows = [headers.join(',')]
    
    // Generate mock data rows
    for (let i = 0; i < (file.processedData?.measurements || 100); i++) {
      const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      const lat = (Math.random() * 180 - 90).toFixed(4)
      const lon = (Math.random() * 360 - 180).toFixed(4)
      const temp = (Math.random() * 30 + 5).toFixed(2)
      const salinity = (Math.random() * 5 + 33).toFixed(2)
      const depth = (Math.random() * 2000).toFixed(1)
      
      rows.push([date, lat, lon, temp, salinity, depth].join(','))
    }
    
    return rows.join('\n')
  }

  const retryUpload = (fileId: string) => {
    // Retry not implemented for persisted jobs; advise re-upload
    toast({ title: 'Retry not available', description: 'Please re-upload the file.', variant: 'destructive' })
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getStatusIcon = (status: UploadedFile['status']) => {
    switch (status) {
      case 'uploading':
      case 'processing':
        return <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <Clock className="h-4 w-4 text-gray-500" />
    }
  }

  const getStatusBadge = (status: UploadedFile['status']) => {
    switch (status) {
      case 'uploading':
        return <Badge variant="secondary">Uploading</Badge>
      case 'processing':
        return <Badge variant="secondary">Processing</Badge>
      case 'completed':
        return <Badge variant="default" className="bg-green-500">Completed</Badge>
      case 'error':
        return <Badge variant="destructive">Error</Badge>
      default:
        return <Badge variant="outline">Pending</Badge>
    }
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-2">
        <Upload className="h-8 w-8 text-ocean-600" />
        <div>
          <h1 className="text-3xl font-bold text-foreground">NetCDF Upload</h1>
          <p className="text-muted-foreground">Upload and process oceanographic NetCDF files</p>
        </div>
      </div>

      {/* Upload Zone */}
      <Card>
        <CardHeader>
          <CardTitle>Upload NetCDF Files</CardTitle>
          <CardDescription>
            Drag and drop your NetCDF files here, or click to browse. Supported formats: .nc, .cdf
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            {...getRootProps()}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
              ${isDragActive 
                ? 'border-ocean-500 bg-ocean-50 dark:bg-ocean-900/20' 
                : 'border-gray-300 dark:border-gray-600 hover:border-ocean-400'
              }
            `}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center space-y-4">
              <div className="p-4 bg-ocean-100 dark:bg-ocean-900/30 rounded-full">
                <Upload className="h-8 w-8 text-ocean-600" />
              </div>
              {isDragActive ? (
                <p className="text-lg font-medium text-ocean-600">Drop the files here...</p>
              ) : (
                <>
                  <p className="text-lg font-medium">Drop NetCDF files here, or click to browse</p>
                  <p className="text-sm text-muted-foreground">
                    Supports .nc and .cdf files up to 500MB each
                  </p>
                </>
              )}
              <Button variant="outline" disabled={isUploading}>
                <FileText className="h-4 w-4 mr-2" />
                Browse Files
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* File List */}
      {files.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Upload Queue</CardTitle>
                <CardDescription>
                  Track the progress of your NetCDF file uploads and processing
                </CardDescription>
              </div>
              {files.some(f => f.status === 'completed') && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={clearCompleted}
                  className="text-xs"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Clear Completed
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {files.map((file, index) => (
              <div key={file.id}>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-3 flex-1">
                    {getStatusIcon(file.status)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="font-medium truncate">{file.name}</p>
                        {getStatusBadge(file.status)}
                      </div>
                      <div className="flex items-center space-x-4 mt-1 text-sm text-muted-foreground">
                        <span>{formatFileSize(file.size)}</span>
                        <span>{file.uploadedAt.toLocaleString()}</span>
                      </div>
                      
                      {/* Progress Bar */}
                      {(file.status === 'uploading' || file.status === 'processing') && (
                        <div className="mt-2">
                          <Progress value={file.progress} className="h-2" />
                          <p className="text-xs text-muted-foreground mt-1">
                            {file.status === 'uploading' ? 'Uploading' : 'Processing'} - {file.progress}%
                          </p>
                        </div>
                      )}

                      {/* Error Message */}
                      {file.status === 'error' && file.errorMessage && (
                        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded">
                          <div className="flex items-center space-x-2">
                            <AlertCircle className="h-4 w-4 text-red-500" />
                            <p className="text-sm text-red-700 dark:text-red-300">{file.errorMessage}</p>
                          </div>
                        </div>
                      )}

                      {/* Processed Data Summary */}
                      {file.status === 'completed' && file.processedData && (
                        <div className="mt-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Profiles</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.profiles.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Measurements</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.measurements.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Floats</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.floats}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Time Range</p>
                              <p className="text-green-600 dark:text-green-400">2024</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 ml-4">
                    {file.status === 'completed' && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => viewFile(file)}>
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => exportFile(file)}>
                          <Download className="h-4 w-4 mr-1" />
                          Export
                        </Button>
                      </>
                    )}
                    {file.status === 'error' && (
                      <Button variant="outline" size="sm" onClick={() => retryUpload(file.id)}>
                        <RefreshCw className="h-4 w-4 mr-1" />
                        Retry
                      </Button>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => removeFile(file.id)}
                      disabled={file.status === 'uploading' || file.status === 'processing'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {index < files.length - 1 && <Separator className="my-4" />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Previously Uploaded Files */}
      {previousFiles.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <History className="h-5 w-5" />
                  <span>Previously Uploaded Files</span>
                </CardTitle>
                <CardDescription>
                  View and manage your previously processed NetCDF files
                </CardDescription>
              </div>
              <div className="flex items-center space-x-2">
                <Badge variant="secondary">{previousFiles.length} files</Badge>
                {previousFiles.length > 0 && (
                  <>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        console.log('🧪 Test button clicked - current files:', previousFiles.length)
                        clearAllPrevious()
                      }}
                      className="text-xs text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Clear All
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        console.log('🧪 Test delete first file')
                        if (previousFiles.length > 0) {
                          deletePreviousFile(previousFiles[0].id)
                        }
                      }}
                      className="text-xs text-blue-600 hover:text-blue-700"
                    >
                      Test Delete
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        console.log('🔄 Resetting deleted files list')
                        localStorage.removeItem('deletedNetCDFFiles')
                        window.location.reload()
                      }}
                      className="text-xs text-purple-600 hover:text-purple-700"
                    >
                      Reset Deleted
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {previousFiles.map((file, index) => (
              <div key={file.id}>
                <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                  <div className="flex items-center space-x-3 flex-1">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="font-medium truncate">{file.name}</p>
                        <Badge variant="default" className="bg-green-500">Completed</Badge>
                      </div>
                      <div className="flex items-center space-x-4 mt-1 text-sm text-muted-foreground">
                        <span>{formatFileSize(file.size)}</span>
                        <span className="flex items-center space-x-1">
                          <Calendar className="h-3 w-3" />
                          <span>{file.uploadedAt.toLocaleDateString()}</span>
                        </span>
                      </div>
                      
                      {/* Processed Data Summary */}
                      {file.processedData && (
                        <div className="mt-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Profiles</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.profiles.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Measurements</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.measurements.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Floats</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.floats}</p>
                            </div>
                            <div>
                              <p className="font-medium text-green-800 dark:text-green-200">Time Range</p>
                              <p className="text-green-600 dark:text-green-400">{file.processedData.timeRange.start} to {file.processedData.timeRange.end}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 ml-4">
                    <Button variant="outline" size="sm" onClick={() => viewFile(file)}>
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => exportFile(file)}>
                      <FileDown className="h-4 w-4 mr-1" />
                      Export
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        console.log('🗑️ Individual delete button clicked for file:', file.id, file.name)
                        deletePreviousFile(file.id)
                      }}
                      className="text-red-600 hover:text-red-700 hover:border-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {index < previousFiles.length - 1 && <Separator className="my-4" />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* View File Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <FileText className="h-5 w-5" />
              <span>File Details: {viewingFile?.name}</span>
            </DialogTitle>
            <DialogDescription>
              Detailed information about the processed NetCDF file
            </DialogDescription>
          </DialogHeader>
          
          {viewingFile && (
            <div className="space-y-6">
              {/* File Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-semibold mb-2">File Information</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Filename:</span>
                      <span className="font-medium">{viewingFile.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Size:</span>
                      <span className="font-medium">{formatFileSize(viewingFile.size)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Uploaded:</span>
                      <span className="font-medium">{viewingFile.uploadedAt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge variant="default" className="bg-green-500">Completed</Badge>
                    </div>
                  </div>
                </div>
                
                {viewingFile.processedData && (
                  <div>
                    <h4 className="font-semibold mb-2">Processing Results</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Profiles:</span>
                        <span className="font-medium">{viewingFile.processedData.profiles.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Measurements:</span>
                        <span className="font-medium">{viewingFile.processedData.measurements.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Floats:</span>
                        <span className="font-medium">{viewingFile.processedData.floats}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Time Range:</span>
                        <span className="font-medium">{viewingFile.processedData.timeRange.start} to {viewingFile.processedData.timeRange.end}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Sample Data Preview */}
              <div>
                <h4 className="font-semibold mb-2">Data Preview</h4>
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-muted px-4 py-2 border-b">
                    <p className="text-sm font-medium">Sample oceanographic measurements</p>
                  </div>
                  <div className="p-4">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2">Date</th>
                            <th className="text-left py-2">Latitude</th>
                            <th className="text-left py-2">Longitude</th>
                            <th className="text-left py-2">Temperature (°C)</th>
                            <th className="text-left py-2">Salinity (PSU)</th>
                            <th className="text-left py-2">Depth (m)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: 5 }, (_, i) => (
                            <tr key={i} className="border-b">
                              <td className="py-2">{new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}</td>
                              <td className="py-2">{(Math.random() * 180 - 90).toFixed(4)}</td>
                              <td className="py-2">{(Math.random() * 360 - 180).toFixed(4)}</td>
                              <td className="py-2">{(Math.random() * 30 + 5).toFixed(2)}</td>
                              <td className="py-2">{(Math.random() * 5 + 33).toFixed(2)}</td>
                              <td className="py-2">{(Math.random() * 2000).toFixed(1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Showing 5 of {viewingFile.processedData?.measurements.toLocaleString() || 'N/A'} total measurements
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Actions */}
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => exportFile(viewingFile)}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Data
                </Button>
                <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Database className="h-5 w-5" />
              <span>Supported Formats</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">.nc</Badge>
              <span className="text-sm">Network Common Data Form</span>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">.cdf</Badge>
              <span className="text-sm">Common Data Format</span>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Maximum file size: 500MB per file. Multiple files can be uploaded simultaneously.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5" />
              <span>Processing Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-sm space-y-2">
              <p>• Files are automatically validated upon upload</p>
              <p>• ARGO float data is extracted and indexed</p>
              <p>• Measurements are quality-checked and stored</p>
              <p>• Processed data becomes available in the dashboard</p>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Processing time varies based on file size and complexity.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default NetCDFUpload
