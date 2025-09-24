import React, { useState, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Map as LeafletMap, LatLng, LatLngBounds } from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import { useFloats } from '@/hooks/useFloats';
import { useWebSocket } from '@/services/websocket';
import { BoundingBox, leafletUtils } from '@/utils/geospatial';
import { ArgoFloat } from '@/types';
import { cn } from '@/lib/utils';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet default markers - use URL references instead of imports
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

export interface MapViewState {
  center: LatLng;
  zoom: number;
  bounds: LatLngBounds;
}

export interface OceanMapProps {
  className?: string;
  initialCenter?: [number, number];
  initialZoom?: number;
  onMapReady?: (map: LeafletMap) => void;
  onViewChange?: (viewState: MapViewState) => void;
  showFloats?: boolean;
}

interface MapEventHandlerProps {
  onViewChange?: (viewState: MapViewState) => void;
  onBoundsChange?: (bounds: BoundingBox) => void;
}

const MapEventHandler: React.FC<MapEventHandlerProps> = ({ 
  onViewChange, 
  onBoundsChange 
}) => {
  const map = useMap();

  useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const bounds = map.getBounds();
      
      onViewChange?.({
        center,
        zoom,
        bounds
      });
      
      onBoundsChange?.(leafletUtils.boundsToBox(bounds));
    },
    zoomend: () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      const bounds = map.getBounds();
      
      onViewChange?.({
        center,
        zoom,
        bounds
      });
    }
  });

  return null;
};

export const OceanMap: React.FC<OceanMapProps> = ({
  className,
  initialCenter = [20, 0], // Center on equator
  initialZoom = 3,
  onMapReady,
  onViewChange,
  showFloats = true,
}) => {
  const mapRef = useRef<LeafletMap | null>(null);
  const [mapBounds, setMapBounds] = useState<BoundingBox | null>(null);
  const [activeBasemap] = useState<string>('satellite');

  // Fetch floats data
  const { 
    data: floatsData, 
    isLoading: floatsLoading
  } = useFloats({
    // Use lat/lng bounds from mapBounds instead of unsupported bounds object
    minLat: mapBounds?.south,
    maxLat: mapBounds?.north,
    minLng: mapBounds?.west,
    maxLng: mapBounds?.east
  });

  // Extract floats array from API response
  const floats = floatsData?.data || [];

  // WebSocket for real-time updates
  const { connectionStatus } = useWebSocket();

  // Handle map initialization
  const handleMapCreated = useCallback((map: LeafletMap) => {
    mapRef.current = map;
    onMapReady?.(map);

    // Set initial bounds
    const bounds = map.getBounds();
    setMapBounds(leafletUtils.boundsToBox(bounds));
  }, [onMapReady]);

  // Handle view changes
  const handleViewChange = useCallback((viewState: MapViewState) => {
    onViewChange?.(viewState);
  }, [onViewChange]);

  // Handle bounds changes for data fetching
  const handleBoundsChange = useCallback((bounds: BoundingBox) => {
    setMapBounds(bounds);
  }, []);

  // Basemap configurations
  const basemaps = {
    satellite: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
    },
    bathymetry: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; Esri &mdash; Sources: GEBCO, NOAA, CHS, OSU, UNH, CSUMB, National Geographic, DeLorme, NAVTEQ, and Esri'
    },
    currents: {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; OpenStreetMap contributors'
    },
    terrain: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; Esri &mdash; Source: US National Park Service'
    }
  };

  return (
    <div className={cn('relative w-full h-full', className)}>
      {/* Loading Overlay */}
      <AnimatePresence>
        {floatsLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-4 left-1/2 transform -translate-x-1/2 z-[1000] bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg"
          >
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Loading ocean data...
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connection Status */}
      <div className="absolute top-4 right-4 z-[1000]">
        <div className={cn(
          'flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium',
          connectionStatus === 'connected'
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
            : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
        )}>
          <div className={cn(
            'w-2 h-2 rounded-full',
            connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-red-500'
          )} />
          <span>{connectionStatus === 'connected' ? 'Live Data' : 'Offline'}</span>
        </div>
      </div>

      {/* Map Container */}
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
        ref={handleMapCreated}
        className="z-0"
      >
        {/* Event Handler */}
        <MapEventHandler 
          onViewChange={handleViewChange}
          onBoundsChange={handleBoundsChange}
        />

        {/* Base Tile Layer */}
        <TileLayer
          url={basemaps[activeBasemap as keyof typeof basemaps].url}
          attribution={basemaps[activeBasemap as keyof typeof basemaps].attribution}
          maxZoom={18}
        />

        {/* TODO: Add Data Layers component when implemented */}
        {/* {showDataLayers && isMapReady && (
          <DataLayers
            activeLayers={activeLayers}
            bounds={mapBounds}
          />
        )}

        {/* Float Markers */}
        {showFloats && floats && floats.map((float: ArgoFloat) => (
          <div key={float.id} className="float-marker">
            {/* Placeholder for float marker */}
            <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
          </div>
        ))}

        {/* TODO: Add Drawing Tools component when implemented */}
        {/* {showDrawingTools && (
          <DrawingTools
            isActive={isDrawingMode}
            onAreaSelect={handleAreaSelect}
          />
        )} */}

        {/* TODO: Add Trajectory Player component when implemented */}
        {/* {showTrajectoryPlayer && trajectoryPlayback.floatId && (
          <TrajectoryPlayer
            floatId={trajectoryPlayback.floatId}
            isPlaying={trajectoryPlayback.isPlaying}
            speed={trajectoryPlayback.speed}
          />
        )} */}
      </MapContainer>

      {/* TODO: Add Layer Control component when implemented */}
      {/* <LayerControl
        activeBasemap={activeBasemap}
        activeLayers={activeLayers}
        onBasemapChange={handleBasemapChange}
        onLayerToggle={handleLayerToggle}
        className="absolute top-4 left-4 z-[1000]"
      /> */}

      {/* TODO: Add Map Controls component when implemented */}
      {/* <MapControls
        map={mapRef.current}
        isDrawingMode={isDrawingMode}
        onDrawingToggle={handleDrawingToggle}
        selectedArea={selectedArea}
        onAreaClear={() => setSelectedArea(null)}
        className="absolute bottom-4 right-4 z-[1000]"
      /> */}

      {/* Float Count Display */}
      {floats && floats.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-4 left-4 z-[1000] bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-lg"
        >
          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {floats.length} ARGO float{floats.length !== 1 ? 's' : ''} visible
          </div>
        </motion.div>
      )}
    </div>
  );
};
