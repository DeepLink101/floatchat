import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Search,
  Filter,
  Download,
  RefreshCw,
  MapPin,
  Activity,
  Eye
} from 'lucide-react'
import { argoDataService } from '@/services/argoDataService'
import { ArgoFloat } from '@/types'
import { useToast } from '@/hooks/use-toast'

export default function DataExplorer() {
  const [argoFloats, setArgoFloats] = useState<ArgoFloat[]>([])
  const [filteredFloats, setFilteredFloats] = useState<ArgoFloat[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRegion, setSelectedRegion] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  // Load ARGO data
  const loadArgoData = async () => {
    setIsLoading(true)
    try {
      const floats = await argoDataService.getAllActiveFloats()
      setArgoFloats(floats)
      setFilteredFloats(floats)
    } catch (error) {
      console.error('Error loading ARGO data:', error)
      toast({
        title: 'Data Loading Error',
        description: 'Failed to load ARGO float data',
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Filter data based on search and region
  useEffect(() => {
    let filtered = argoFloats

    // Filter by search term (WMO number)
    if (searchTerm) {
      filtered = filtered.filter((float: ArgoFloat) =>
        float.wmo.toString().includes(searchTerm) ||
        float.platformType.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (float.region && float.region.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    // Filter by region
    if (selectedRegion) {
      filtered = filtered.filter((float: ArgoFloat) =>
        float.region && float.region.toLowerCase().includes(selectedRegion.toLowerCase())
      )
    }

    setFilteredFloats(filtered)
  }, [argoFloats, searchTerm, selectedRegion])

  // Get unique regions
  const regions = [...new Set(argoFloats.map(f => f.region).filter(Boolean))]

  // Export data
  const exportData = () => {
    const csvContent = [
      ['WMO', 'Platform Type', 'Region', 'Latitude', 'Longitude', 'Last Update', 'Status'].join(','),
      ...filteredFloats.map(float => [
        float.wmo,
        float.platformType,
        float.region || '',
        float.latitude.toFixed(4),
        float.longitude.toFixed(4),
        new Date(float.lastUpdate).toISOString(),
        float.status
      ].join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'argo-floats.csv'
    a.click()
    window.URL.revokeObjectURL(url)

    toast({
      title: 'Export Complete',
      description: `Exported ${filteredFloats.length} ARGO float records`
    })
  }

  useEffect(() => {
    loadArgoData()
  }, [])

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">ARGO Data Explorer</h1>
          <p className="text-muted-foreground">
            Explore and analyze real ARGO float data from global ocean monitoring
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={loadArgoData} disabled={isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={exportData} variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Data Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Search by WMO/Platform/Region</label>
              <Input
                aria-label="Search for ARGO floats by WMO number, platform type, or region"
                placeholder="Enter WMO number, platform type, or region..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Region</label>
              <select
                aria-label="Select region to filter ARGO floats"
                className="w-full px-3 py-2 border border-input bg-background rounded-md"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
              >
                <option value="">All Regions</option>
                {regions.map(region => (
                  <option key={region} value={region}>{region}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={() => {
                  setSearchTerm('')
                  setSelectedRegion('')
                }}
                variant="outline"
                className="w-full"
              >
                Clear Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Floats</p>
                <p className="text-2xl font-bold">{argoFloats.length}</p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Floats</p>
                <p className="text-2xl font-bold text-green-600">
                  {argoFloats.filter(f => f.status === 'active').length}
                </p>
              </div>
              <Activity className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Regions</p>
                <p className="text-2xl font-bold text-purple-600">{regions.length}</p>
              </div>
              <MapPin className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Filtered Results</p>
                <p className="text-2xl font-bold text-orange-600">{filteredFloats.length}</p>
              </div>
              <Search className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle>ARGO Float Data</CardTitle>
          <CardDescription>
            Showing {filteredFloats.length} of {argoFloats.length} active ARGO floats
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading ARGO data...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium">WMO</th>
                    <th className="text-left p-3 font-medium">Platform</th>
                    <th className="text-left p-3 font-medium">Region</th>
                    <th className="text-left p-3 font-medium">Coordinates</th>
                    <th className="text-left p-3 font-medium">Last Update</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-left p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFloats.slice(0, 100).map((float) => (
                    <tr key={float.wmo} className="border-b hover:bg-muted/50">
                      <td className="p-3 font-mono">{float.wmo}</td>
                      <td className="p-3">{float.platformType}</td>
                      <td className="p-3">{float.region || 'Unknown'}</td>
                      <td className="p-3 font-mono">
                        {float.latitude.toFixed(2)}°, {float.longitude.toFixed(2)}°
                      </td>
                      <td className="p-3">
                        {new Date(float.lastUpdate).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <Badge variant={float.status === 'active' ? 'default' : 'secondary'}>
                          {float.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Button size="sm" variant="ghost">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredFloats.length === 0 && !isLoading && (
                <div className="text-center py-8 text-muted-foreground">
                  No ARGO floats found matching your criteria
                </div>
              )}

              {filteredFloats.length > 100 && (
                <div className="text-center py-4 text-sm text-muted-foreground">
                  Showing first 100 results. Export to see all data.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
