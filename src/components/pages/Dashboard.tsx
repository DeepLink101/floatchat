import React, { useState } from 'react'
import { OceanDashboard } from '@/components/dashboard'
import IndianOceanDashboard from '@/components/dashboard/IndianOceanDashboard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Globe, Waves } from 'lucide-react'

const Dashboard: React.FC = () => {
  const [selectedView, setSelectedView] = useState<'global' | 'indian-ocean'>('indian-ocean')

  return (
    <div className="h-full">
      {/* Dashboard Selector */}
      <div className="flex items-center justify-center space-x-4 p-4 bg-white/50 dark:bg-slate-800/50 border-b">
        <Button
          variant={selectedView === 'global' ? 'default' : 'outline'}
          onClick={() => setSelectedView('global')}
          className="flex items-center space-x-2"
        >
          <Globe className="h-4 w-4" />
          <span>Global ARGO</span>
        </Button>
        <Button
          variant={selectedView === 'indian-ocean' ? 'default' : 'outline'}
          onClick={() => setSelectedView('indian-ocean')}
          className="flex items-center space-x-2"
        >
          <Waves className="h-4 w-4" />
          <span>Indian Ocean</span>
          <Badge variant="secondary" className="text-xs">
            Complete Coverage
          </Badge>
        </Button>
      </div>

      {/* Dashboard Content */}
      {selectedView === 'global' ? (
        <OceanDashboard />
      ) : (
        <IndianOceanDashboard />
      )}
    </div>
  )
}

export default Dashboard
