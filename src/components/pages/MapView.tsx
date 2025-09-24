import React from 'react'
import { GeospatialDashboard } from '@/components/dashboard/GeospatialDashboard'

const MapView: React.FC = () => {
  return (
    <div className="h-full p-4">
      <GeospatialDashboard className="h-full" />
    </div>
  )
}

export default MapView
