import React, { useEffect, useState } from 'react'
import { AnalyticsDashboard } from '@/components/dashboard/AnalyticsDashboard'
import { argoDataService } from '@/services/argoDataService'

interface AnalyticsData {
  totalFloats: number;
  activeFloats: number;
  dataPoints: number;
  regions: Array<{ name: string; count: number; percentage: number }>;
  temporalTrends: Array<{ date: string; measurements: number; floats: number }>;
  parameterStats: Array<{ parameter: string; count: number; avgQuality: number }>;
  qualityDistribution: Array<{ quality: string; count: number; color: string }>;
  systemHealth: {
    databaseStatus: 'healthy' | 'warning' | 'error';
    apiLatency: number;
    dataFreshness: number;
    errorRate: number;
  };
}

const Analytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d')

  const [isLoading, setIsLoading] = useState<boolean>(true)

  // Provide safe default analytics data to avoid runtime errors
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>(() => ({
    totalFloats: 0,
    activeFloats: 0,
    dataPoints: 0,
    regions: [],
    temporalTrends: [],
    parameterStats: [],
    qualityDistribution: [
      { quality: 'Good', count: 0, color: '#22c55e' },
      { quality: 'Probably Good', count: 0, color: '#84cc16' },
      { quality: 'Questionable', count: 0, color: '#f59e0b' },
      { quality: 'Bad', count: 0, color: '#ef4444' },
    ],
    systemHealth: {
      databaseStatus: 'healthy' as const,
      apiLatency: 0,
      dataFreshness: 0,
      errorRate: 0,
    },
  }))

  // Load real statistics from ARGO data service
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        setIsLoading(true)
        const stats = await argoDataService.getArgoStatistics()

        if (cancelled) return

        // Map regions
        const regions = Object.entries(stats.globalCoverage).map(([name, count]) => ({
          name,
          count,
          percentage: stats.totalFloats > 0 ? Math.round((count / stats.totalFloats) * 100) : 0,
        }))

        // Simple temporal trend placeholder using recentMeasurements mapped across buckets
        const temporalTrends = Array.from({ length: timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 30 : 12 })
          .map((_, i) => ({
            date: `${i + 1}`,
            measurements: Math.round(stats.recentMeasurements /  (timeRange === '1y' ? 12 : (timeRange === '7d' ? 7 : 30))),
            floats: Math.round(stats.activeFloats /  (timeRange === '1y' ? 12 : (timeRange === '7d' ? 7 : 30))),
          }))

        // Compute data quality distribution and parameter statistics from a sampled set
        let qualityDistribution = analyticsData.qualityDistribution
        let parameterStats = analyticsData.parameterStats
        try {
          const floats = await argoDataService.getAllActiveFloats()
          const sample = floats.slice(0, 30) // limit sampling to avoid heavy UI work
          const measurementsArrays = await Promise.all(
            sample.map(f => argoDataService.getFloatMeasurements(f.wmo))
          )
          const measurements = measurementsArrays.flat()

          // Quality distribution
          const counts = { good: 0, probably: 0, questionable: 0, bad: 0 }
          for (const m of measurements as any[]) {
            const q = (m?.qualityFlag ?? 0) as number
            if (q === 1) counts.good++
            else if (q === 2) counts.probably++
            else if (q === 3 || q === 4) counts.questionable++
            else if (q >= 5) counts.bad++
          }
          qualityDistribution = [
            { quality: 'Good', count: counts.good, color: '#22c55e' },
            { quality: 'Probably Good', count: counts.probably, color: '#84cc16' },
            { quality: 'Questionable', count: counts.questionable, color: '#f59e0b' },
            { quality: 'Bad', count: counts.bad, color: '#ef4444' },
          ]

          // Parameter statistics for common parameters
          const params = ['temperature', 'salinity', 'pressure'] as const
          parameterStats = params.map((p) => {
            const values = (measurements as any[]).map(m => m?.[p]).filter((v) => v !== null && v !== undefined)
            const count = values.length
            const goodish = (measurements as any[]).filter(m => (m?.[p] !== null && m?.[p] !== undefined) && [1,2].includes(m?.qualityFlag ?? 0)).length
            const avgQuality = count > 0 ? goodish / count : 0
            return { parameter: p, count, avgQuality }
          })
        } catch (innerErr) {
          // keep defaults if any error
        }

        setAnalyticsData({
          totalFloats: stats.totalFloats,
          activeFloats: stats.activeFloats,
          dataPoints: stats.recentMeasurements,
          regions,
          temporalTrends,
          parameterStats,
          qualityDistribution,
          systemHealth: analyticsData.systemHealth,
        })
      } catch (e) {
        // keep defaults
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [timeRange])

  return (
    <div className="h-full">
      <AnalyticsDashboard
        data={analyticsData}
        isLoading={isLoading}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
      />
    </div>
  )
}

export default Analytics
