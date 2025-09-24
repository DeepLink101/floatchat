# FloatChat - Ocean Data Visualization Dashboard

A modern, MSN Weather-inspired dashboard for oceanographic data visualization with real-time updates, interactive components, and beautiful glassmorphism design.

## 🎨 Design System

### Visual Design Philosophy
- **MSN Weather Inspiration**: Clean card-based layout with modern typography and visual hierarchy
- **Glassmorphism Effects**: Subtle blur backgrounds with transparency for depth
- **Ocean-Themed Gradients**: Color schemes that reflect different oceanographic parameters
- **Micro-Interactions**: Smooth hover animations and state transitions
- **Responsive Grid Layout**: Adaptive design that works across all screen sizes

### Color Palette
```css
/* Temperature - Warm gradients */
--temp-gradient: linear-gradient(135deg, #ef4444 0%, #f97316 100%);

/* Salinity - Cool blue-purple */
--salinity-gradient: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%);

/* Currents - Dynamic yellow-orange */
--currents-gradient: linear-gradient(135deg, #eab308 0%, #f97316 100%);

/* Depth Profiles - Deep indigo-purple */
--profile-gradient: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);

/* Timeline - Neutral gray tones */
--timeline-gradient: linear-gradient(135deg, #64748b 0%, #6b7280 100%);
```

## 🏗️ Architecture

### Component Hierarchy
```
OceanDashboard/
├── HeroSection/           # Main overview with current conditions
├── MetricsGrid/           # Responsive grid container
│   ├── TemperatureCard/   # Sea surface temperature with trends
│   ├── SalinityCard/      # Salinity levels with color coding
│   ├── CurrentsCard/      # Current speed/direction with compass
│   ├── ProfileChart/      # Depth profile visualization
│   └── [Custom Cards]/    # Extensible card system
└── TimelineSlider/        # Temporal data navigation
```

## 📊 Components

### OceanDashboard
Main dashboard orchestrator that brings together all visualization components.

```tsx
import { OceanDashboard } from '@/components/dashboard';

<OceanDashboard className="min-h-screen" />
```

**Features:**
- Real-time WebSocket data updates
- Responsive grid layout
- Live connection status indicator
- Data refresh controls
- Export functionality

### HeroSection
Prominent header section displaying current ocean conditions with visual impact.

```tsx
import { HeroSection } from '@/components/dashboard';

<HeroSection
  location="North Atlantic Ocean"
  temperature={18.5}
  waveHeight={2.3}
  windSpeed={15.2}
/>
```

**Props:**
- `location?: string` - Geographic location name
- `temperature?: number` - Current sea surface temperature
- `waveHeight?: number` - Significant wave height in meters
- `windSpeed?: number` - Wind speed in km/h

**Design Features:**
- Gradient background with ocean imagery
- Large typography for primary metrics
- Mini-map placeholder for React Leaflet integration
- Responsive layout for mobile/desktop

### MetricsGrid & MetricCard
Flexible grid system for organizing dashboard cards with consistent spacing and animations.

```tsx
import { MetricsGrid, MetricCard } from '@/components/dashboard';

<MetricsGrid>
  <MetricCard gridSpan={2}>
    <CustomVisualization />
  </MetricCard>
  <MetricCard>
    <SimpleMetric />
  </MetricCard>
</MetricsGrid>
```

**MetricsGrid Props:**
- `children: React.ReactNode` - Card components
- `className?: string` - Additional CSS classes

**MetricCard Props:**
- `children: React.ReactNode` - Card content
- `gridSpan?: number` - Grid columns to span (1-4)
- `className?: string` - Additional CSS classes

### TemperatureCard
Displays sea surface temperature with trend analysis and historical data visualization.

```tsx
import { TemperatureCard } from '@/components/dashboard';

<TemperatureCard
  temperature={18.5}
  trend={0.2}
  historicalData={temperatureHistory}
/>
```

**Props:**
- `temperature?: number` - Current temperature in Celsius
- `trend?: number` - Temperature change trend
- `historicalData?: Array<{time: string, temp: number}>` - Historical data points

**Features:**
- Recharts integration for trend visualization
- Color-coded trend indicators (up/down arrows)
- Glassmorphism background with red-orange gradient
- Hover animations and micro-interactions

### SalinityCard
Shows salinity levels with color-coded indicators for quick assessment.

```tsx
import { SalinityCard } from '@/components/dashboard';

<SalinityCard
  salinity={34.2}
  salinityLevel="normal"
/>
```

**Props:**
- `salinity?: number` - Salinity value in PSU (Practical Salinity Units)
- `salinityLevel?: 'low' | 'normal' | 'high'` - Categorical assessment

**Features:**
- Animated progress bar showing salinity relative to scale
- Color-coded level indicators (blue/green/yellow)
- Blue-purple gradient background
- Responsive typography scaling

### CurrentsCard
Displays ocean current speed and direction with visual compass and directional arrows.

```tsx
import { CurrentsCard } from '@/components/dashboard';

<CurrentsCard
  speed={1.2}
  direction={45}
  intensity="moderate"
/>
```

**Props:**
- `speed?: number` - Current speed in m/s
- `direction?: number` - Direction in degrees from north (0-360)
- `intensity?: 'low' | 'moderate' | 'strong'` - Current strength category

**Features:**
- Animated compass with rotating directional arrow
- Cardinal direction labels (N, E, S, W)
- Intensity-based color coding and gradients
- Speed indicator progress bar

### ProfileChart
Interactive depth profile visualization for temperature and salinity at different depths.

```tsx
import { ProfileChart } from '@/components/dashboard';

<ProfileChart
  data={profileData}
  activeParameter="both"
/>
```

**Props:**
- `data?: Array<{depth: number, temperature: number, salinity: number}>` - Profile data
- `activeParameter?: 'temperature' | 'salinity' | 'both'` - Which parameters to display

**Features:**
- Recharts line chart with reversed Y-axis for depth
- Parameter selection buttons (Temperature/Salinity/Both)
- Custom tooltip with formatted values
- Summary statistics display
- Interactive legend and data points

### TimelineSlider
Temporal navigation component for exploring historical ocean data with playback controls.

```tsx
import { TimelineSlider } from '@/components/dashboard';

<TimelineSlider
  startDate={new Date('2024-01-01')}
  endDate={new Date()}
  currentDate={selectedDate}
  onDateChange={handleDateChange}
  onPlayPause={handlePlayPause}
  isPlaying={false}
/>
```

**Props:**
- `startDate?: Date` - Timeline start date
- `endDate?: Date` - Timeline end date  
- `currentDate?: Date` - Currently selected date
- `onDateChange?: (date: Date) => void` - Date selection callback
- `onPlayPause?: (isPlaying: boolean) => void` - Playback control callback
- `isPlaying?: boolean` - Current playback state
- `step?: number` - Time step in hours for skip controls

**Features:**
- Smooth slider with animated progress fill
- Play/pause controls with visual feedback
- Skip forward/backward buttons
- Time markers with formatted dates
- Playback speed controls (0.5x, 1x, 2x, 4x)
- Live playback indicator

## 🎯 Usage Examples

### Basic Dashboard Setup
```tsx
import React from 'react';
import { OceanDashboard } from '@/components/dashboard';

const DashboardPage = () => {
  return (
    <div className="min-h-screen">
      <OceanDashboard />
    </div>
  );
};
```

### Custom Card Layout
```tsx
import React from 'react';
import { 
  MetricsGrid, 
  MetricCard, 
  TemperatureCard, 
  SalinityCard 
} from '@/components/dashboard';

const CustomDashboard = () => {
  return (
    <MetricsGrid>
      {/* Large temperature card spanning 2 columns */}
      <MetricCard gridSpan={2}>
        <TemperatureCard temperature={19.2} trend={0.5} />
      </MetricCard>
      
      {/* Standard salinity card */}
      <MetricCard>
        <SalinityCard salinity={35.1} salinityLevel="high" />
      </MetricCard>
      
      {/* Custom metric card */}
      <MetricCard>
        <div className="p-6">
          <h3 className="font-semibold mb-4">Custom Metric</h3>
          <p className="text-3xl font-bold">42.7</p>
        </div>
      </MetricCard>
    </MetricsGrid>
  );
};
```

### Real-time Data Integration
```tsx
import React, { useState, useEffect } from 'react';
import { OceanDashboard } from '@/components/dashboard';
import { useWebSocket } from '@/services/websocket';

const LiveDashboard = () => {
  const [oceanData, setOceanData] = useState(null);
  const { connectionStatus, subscribe } = useWebSocket();

  useEffect(() => {
    const unsubscribe = subscribe('ocean_data_update', (data) => {
      setOceanData(data);
    });

    return unsubscribe;
  }, [subscribe]);

  return (
    <div className="relative">
      {/* Connection status indicator */}
      <div className={`fixed top-4 right-4 px-3 py-1 rounded-full text-sm ${
        connectionStatus === 'connected' 
          ? 'bg-green-100 text-green-700' 
          : 'bg-red-100 text-red-700'
      }`}>
        {connectionStatus === 'connected' ? 'Live' : 'Offline'}
      </div>
      
      <OceanDashboard />
    </div>
  );
};
```

## 🎨 Styling & Theming

### Glassmorphism Implementation
```css
.glass-card {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.dark .glass-card {
  background: rgba(30, 41, 59, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
```

### Hover Animations
```css
.metric-card {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.metric-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
}
```

### Responsive Breakpoints
```css
/* Mobile First Approach */
.metrics-grid {
  grid-template-columns: 1fr;
}

@media (min-width: 640px) {
  .metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .metrics-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 1280px) {
  .metrics-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
```

## 📱 Responsive Design

### Mobile Optimizations
- **Touch-friendly controls**: Larger tap targets for mobile devices
- **Simplified layouts**: Reduced complexity on smaller screens  
- **Swipe gestures**: Timeline slider supports touch interactions
- **Adaptive typography**: Font sizes scale appropriately
- **Collapsible sections**: Hero section adapts to mobile layout

### Tablet Considerations
- **Two-column layouts**: Optimal use of tablet screen real estate
- **Enhanced touch interactions**: Hover states adapted for touch
- **Landscape/portrait modes**: Flexible grid system adapts to orientation

## 🔧 Performance Optimizations

### Memoization
```tsx
import React, { memo } from 'react';

const TemperatureCard = memo(({ temperature, trend, historicalData }) => {
  // Component implementation
}, (prevProps, nextProps) => {
  return (
    prevProps.temperature === nextProps.temperature &&
    prevProps.trend === nextProps.trend &&
    JSON.stringify(prevProps.historicalData) === JSON.stringify(nextProps.historicalData)
  );
});
```

### Lazy Loading
```tsx
import { lazy, Suspense } from 'react';

const ProfileChart = lazy(() => import('./ProfileChart'));

const Dashboard = () => (
  <Suspense fallback={<div>Loading chart...</div>}>
    <ProfileChart />
  </Suspense>
);
```

### Animation Performance
- **GPU Acceleration**: Transform and opacity animations use GPU
- **Reduced Motion**: Respects user's motion preferences
- **Efficient Transitions**: Uses CSS transforms instead of layout changes

## 🧪 Testing

### Component Testing
```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { TemperatureCard } from './TemperatureCard';

test('displays temperature value correctly', () => {
  render(<TemperatureCard temperature={18.5} />);
  expect(screen.getByText('18.5°C')).toBeInTheDocument();
});

test('shows trend indicator', () => {
  render(<TemperatureCard temperature={18.5} trend={0.2} />);
  expect(screen.getByText('0.2°')).toBeInTheDocument();
});
```

### Integration Testing
```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { OceanDashboard } from './OceanDashboard';

test('renders all dashboard components', async () => {
  render(<OceanDashboard />);
  
  await waitFor(() => {
    expect(screen.getByText('Ocean Data Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Sea Temperature')).toBeInTheDocument();
    expect(screen.getByText('Salinity')).toBeInTheDocument();
    expect(screen.getByText('Ocean Currents')).toBeInTheDocument();
  });
});
```

## 🔄 Real-time Updates

### WebSocket Integration
```tsx
import { useWebSocket } from '@/services/websocket';

const useOceanData = () => {
  const [data, setData] = useState(null);
  const { subscribe } = useWebSocket();

  useEffect(() => {
    const unsubscribe = subscribe('ocean_metrics', (newData) => {
      setData(prevData => ({
        ...prevData,
        ...newData,
        lastUpdated: new Date()
      }));
    });

    return unsubscribe;
  }, [subscribe]);

  return data;
};
```

### Data Refresh Strategies
- **Automatic Updates**: 30-second intervals for live data
- **Manual Refresh**: User-triggered data updates
- **Smart Caching**: Avoid unnecessary API calls
- **Optimistic Updates**: Immediate UI feedback

## 🎯 Accessibility

### WCAG Compliance
- **Color Contrast**: All text meets WCAG AA standards
- **Keyboard Navigation**: Full keyboard accessibility
- **Screen Readers**: Proper ARIA labels and descriptions
- **Focus Management**: Clear focus indicators

### Accessibility Features
```tsx
// Proper ARIA labels
<div role="region" aria-label="Ocean temperature data">
  <h3 id="temp-heading">Sea Temperature</h3>
  <div aria-labelledby="temp-heading" aria-describedby="temp-desc">
    <span id="temp-desc">Current surface temperature reading</span>
  </div>
</div>

// Keyboard navigation
<button
  onKeyDown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      handleAction();
    }
  }}
>
  Action Button
</button>
```

## 🚀 Future Enhancements

### Planned Features
- **3D Visualizations**: WebGL-based ocean depth rendering
- **Predictive Analytics**: ML-powered trend forecasting
- **Custom Dashboards**: User-configurable layouts
- **Export Options**: PDF, PNG, SVG export capabilities
- **Collaborative Features**: Shared dashboard sessions
- **Advanced Filtering**: Multi-parameter data filtering
- **Annotation System**: User notes and markers
- **Performance Metrics**: Real-time performance monitoring

### Integration Roadmap
- **React Leaflet Maps**: Full interactive map integration
- **D3.js Visualizations**: Advanced custom charts
- **Three.js**: 3D ocean modeling
- **WebRTC**: Real-time collaboration
- **PWA Features**: Offline functionality
- **Mobile Apps**: React Native companion apps

This dashboard system provides a solid foundation for oceanographic data visualization with modern design patterns, real-time capabilities, and extensible architecture for future enhancements.
