// Live wave height via Open-Meteo Marine API (no API key required)
// Docs: https://open-meteo.com/en/docs/marine-weather-api
// We request hourly significant wave height and pick the closest hour to now.

export interface WaveInfo {
  height: number // significant wave height in meters
  timestamp?: string
  source: string
}

export const oceanWavesService = {
  async getSignificantWaveHeight(lat: number, lon: number): Promise<WaveInfo | null> {
    try {
      const url = new URL('https://marine-api.open-meteo.com/v1/marine')
      url.searchParams.set('latitude', String(lat))
      url.searchParams.set('longitude', String(lon))
      url.searchParams.set('hourly', 'wave_height')
      url.searchParams.set('past_days', '1')
      url.searchParams.set('forecast_days', '1')
      url.searchParams.set('timezone', 'UTC')

      const res = await fetch(url.toString())
      if (!res.ok) throw new Error(`Open-Meteo request failed: ${res.status}`)
      const data = await res.json()
      const times: string[] = data?.hourly?.time || []
      const heights: number[] = data?.hourly?.wave_height || []
      if (!times.length || !heights.length) return null

      // pick the most recent entry
      const idx = Math.min(times.length - 1, heights.length - 1)
      const height = Number(heights[idx])
      if (!isFinite(height)) return null
      return { height, timestamp: times[idx], source: 'Open-Meteo Marine' }
    } catch (err) {
      console.warn('oceanWavesService.getSignificantWaveHeight error', err)
      return null
    }
  }
}
