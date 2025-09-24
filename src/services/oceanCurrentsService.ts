import type { } from 'react'

// Simple live ocean currents fetcher using NOAA ERDDAP OSCAR surface currents
// Docs: https://coastwatch.pfeg.noaa.gov/erddap/griddap/oscar_currents.html
// We query the latest available timestep (last) and the nearest grid point to the provided lat/lon.
// If the request fails, we return null to allow graceful UI fallback.

export interface OceanCurrent {
  u: number // zonal (east-west) m/s
  v: number // meridional (north-south) m/s
  speed: number // m/s
  direction: number // degrees from North, clockwise
  timestamp?: string
  source: string
}

const DEFAULT_BASE = 'https://coastwatch.pfeg.noaa.gov/erddap'

function uvToSpeedDir(u: number, v: number) {
  // Speed magnitude
  const speed = Math.sqrt(u * u + v * v)
  // Direction: meteorological convention (from which it flows) vs oceanographic (to)
  // We’ll use oceanographic (direction towards which current flows) from North clockwise
  // atan2(y, x) with y = u_east, x = v_north transform needed
  // Bearing from North clockwise = (atan2(u, v) * 180/pi + 360) % 360
  const rad = Math.atan2(u, v)
  const deg = (rad * 180) / Math.PI
  const direction = (deg + 360) % 360
  return { speed, direction }
}

export const oceanCurrentsService = {
  async getSurfaceCurrent(lat: number, lon: number, base = DEFAULT_BASE): Promise<OceanCurrent | null> {
    try {
      // Prefer backend proxy (RTOFS with OSCAR fallback)
      const envBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000'
      const apiBase = envBase.replace(/\/$/, '').replace(/\/api$/, '')
      const proxiedUrl = `${apiBase}/api/data/ocean/currents?lat=${lat}&lon=${lon}`
      const proxied = await fetch(proxiedUrl)
      if (proxied.ok) {
        const json = await proxied.json()
        if (json?.success && json?.data) {
          const { u, v, speed, direction, timestamp, source } = json.data
          if (isFinite(u) && isFinite(v)) {
            return { u, v, speed, direction, timestamp, source: source || 'Backend Proxy' }
          }
        }
      }

      // Fallback: ERDDAP OSCAR direct
      const url = `${base}/griddap/oscar_currents.json?u[(last)][(${lat})][(${lon})}],v[(last)][(${lat})][(${lon})]`
      const res = await fetch(url)
      if (!res.ok) throw new Error(`ERDDAP request failed: ${res.status}`)
      const data = await res.json()
      const rows: any[] = data?.table?.rows || []
      if (!rows.length) return null
      const row = rows[0]
      const u = Number(row[row.length - 2])
      const v = Number(row[row.length - 1])
      if (!isFinite(u) || !isFinite(v)) return null
      const { speed, direction } = uvToSpeedDir(u, v)
      const timestamp = row[0]?.toString?.()
      return { u, v, speed, direction, timestamp, source: 'NOAA ERDDAP OSCAR' }
    } catch (err) {
      console.warn('oceanCurrentsService.getSurfaceCurrent error', err)
      return null
    }
  }
}
