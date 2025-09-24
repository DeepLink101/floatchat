// Geospatial Processing Utilities
import { LatLng, LatLngBounds } from 'leaflet';

export interface Coordinate {
  lat: number;
  lng: number;
}

export interface BoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: {
    type: 'Point' | 'LineString' | 'Polygon';
    coordinates: number[] | number[][] | number[][][];
  };
  properties: Record<string, any>;
}

export interface GeoJSONCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

// Coordinate transformation utilities
export class CoordinateTransform {
  /**
   * Convert degrees to radians
   */
  static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Convert radians to degrees
   */
  static toDegrees(radians: number): number {
    return radians * (180 / Math.PI);
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   */
  static calculateDistance(coord1: Coordinate, coord2: Coordinate): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(coord2.lat - coord1.lat);
    const dLng = this.toRadians(coord2.lng - coord1.lng);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(coord1.lat)) * Math.cos(this.toRadians(coord2.lat)) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Calculate bearing between two coordinates
   */
  static calculateBearing(coord1: Coordinate, coord2: Coordinate): number {
    const dLng = this.toRadians(coord2.lng - coord1.lng);
    const lat1 = this.toRadians(coord1.lat);
    const lat2 = this.toRadians(coord2.lat);
    
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    
    const bearing = this.toDegrees(Math.atan2(y, x));
    return (bearing + 360) % 360;
  }

  /**
   * Calculate area of polygon using shoelace formula
   */
  static calculatePolygonArea(coordinates: Coordinate[]): number {
    if (coordinates.length < 3) return 0;
    
    let area = 0;
    const n = coordinates.length;
    
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += coordinates[i].lng * coordinates[j].lat;
      area -= coordinates[j].lng * coordinates[i].lat;
    }
    
    area = Math.abs(area) / 2;
    
    // Convert to square kilometers (approximate)
    const earthRadius = 6371;
    const areaInSqKm = area * Math.pow(earthRadius * Math.PI / 180, 2);
    
    return areaInSqKm;
  }

  /**
   * Check if point is inside polygon
   */
  static isPointInPolygon(point: Coordinate, polygon: Coordinate[]): boolean {
    let inside = false;
    const n = polygon.length;
    
    for (let i = 0, j = n - 1; i < n; j = i++) {
      if (((polygon[i].lat > point.lat) !== (polygon[j].lat > point.lat)) &&
          (point.lng < (polygon[j].lng - polygon[i].lng) * (point.lat - polygon[i].lat) / 
           (polygon[j].lat - polygon[i].lat) + polygon[i].lng)) {
        inside = !inside;
      }
    }
    
    return inside;
  }

  /**
   * Get bounding box from coordinates array
   */
  static getBoundingBox(coordinates: Coordinate[]): BoundingBox {
    if (coordinates.length === 0) {
      throw new Error('Cannot calculate bounding box for empty coordinates array');
    }
    
    let north = coordinates[0].lat;
    let south = coordinates[0].lat;
    let east = coordinates[0].lng;
    let west = coordinates[0].lng;
    
    coordinates.forEach(coord => {
      north = Math.max(north, coord.lat);
      south = Math.min(south, coord.lat);
      east = Math.max(east, coord.lng);
      west = Math.min(west, coord.lng);
    });
    
    return { north, south, east, west };
  }

  /**
   * Interpolate between two coordinates
   */
  static interpolate(coord1: Coordinate, coord2: Coordinate, fraction: number): Coordinate {
    const lat = coord1.lat + (coord2.lat - coord1.lat) * fraction;
    const lng = coord1.lng + (coord2.lng - coord1.lng) * fraction;
    return { lat, lng };
  }
}

// Spatial query utilities
export class SpatialQuery {
  /**
   * Filter coordinates within bounding box
   */
  static filterByBounds(coordinates: Coordinate[], bounds: BoundingBox): Coordinate[] {
    return coordinates.filter(coord =>
      coord.lat >= bounds.south &&
      coord.lat <= bounds.north &&
      coord.lng >= bounds.west &&
      coord.lng <= bounds.east
    );
  }

  /**
   * Filter coordinates within radius of center point
   */
  static filterByRadius(
    coordinates: Coordinate[], 
    center: Coordinate, 
    radiusKm: number
  ): Coordinate[] {
    return coordinates.filter(coord =>
      CoordinateTransform.calculateDistance(center, coord) <= radiusKm
    );
  }

  /**
   * Find nearest coordinates to a point
   */
  static findNearest(
    coordinates: Coordinate[], 
    target: Coordinate, 
    count: number = 1
  ): Coordinate[] {
    const withDistances = coordinates.map(coord => ({
      coordinate: coord,
      distance: CoordinateTransform.calculateDistance(target, coord)
    }));
    
    withDistances.sort((a, b) => a.distance - b.distance);
    
    return withDistances.slice(0, count).map(item => item.coordinate);
  }

  /**
   * Create grid of points within bounds
   */
  static createGrid(bounds: BoundingBox, resolution: number): Coordinate[] {
    const grid: Coordinate[] = [];
    const latStep = (bounds.north - bounds.south) / resolution;
    const lngStep = (bounds.east - bounds.west) / resolution;
    
    for (let i = 0; i <= resolution; i++) {
      for (let j = 0; j <= resolution; j++) {
        grid.push({
          lat: bounds.south + i * latStep,
          lng: bounds.west + j * lngStep
        });
      }
    }
    
    return grid;
  }
}

// Geofencing utilities
export class Geofence {
  private polygon: Coordinate[];
  private name: string;
  
  constructor(polygon: Coordinate[], name: string) {
    this.polygon = polygon;
    this.name = name;
  }

  /**
   * Check if point is inside geofence
   */
  contains(point: Coordinate): boolean {
    return CoordinateTransform.isPointInPolygon(point, this.polygon);
  }

  /**
   * Get geofence area
   */
  getArea(): number {
    return CoordinateTransform.calculatePolygonArea(this.polygon);
  }

  /**
   * Get geofence bounding box
   */
  getBounds(): BoundingBox {
    return CoordinateTransform.getBoundingBox(this.polygon);
  }

  /**
   * Check if geofence intersects with another
   */
  intersects(other: Geofence): boolean {
    // Simple implementation - check if any vertices are inside the other polygon
    return this.polygon.some(point => other.contains(point)) ||
           other.polygon.some(point => this.contains(point));
  }
}

// Export utilities
export class GeoExport {
  /**
   * Convert coordinates to GeoJSON Point features
   */
  static coordinatesToGeoJSON(
    coordinates: Coordinate[], 
    properties: Record<string, any>[] = []
  ): GeoJSONCollection {
    const features: GeoJSONFeature[] = coordinates.map((coord, index) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [coord.lng, coord.lat]
      },
      properties: properties[index] || {}
    }));

    return {
      type: 'FeatureCollection',
      features
    };
  }

  /**
   * Convert trajectory to GeoJSON LineString
   */
  static trajectoryToGeoJSON(
    trajectory: Coordinate[], 
    properties: Record<string, any> = {}
  ): GeoJSONFeature {
    return {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: trajectory.map(coord => [coord.lng, coord.lat])
      },
      properties
    };
  }

  /**
   * Convert polygon to GeoJSON
   */
  static polygonToGeoJSON(
    polygon: Coordinate[], 
    properties: Record<string, any> = {}
  ): GeoJSONFeature {
    // Ensure polygon is closed
    const coordinates = [...polygon];
    if (coordinates.length > 0 && 
        (coordinates[0].lat !== coordinates[coordinates.length - 1].lat ||
         coordinates[0].lng !== coordinates[coordinates.length - 1].lng)) {
      coordinates.push(coordinates[0]);
    }

    return {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [coordinates.map(coord => [coord.lng, coord.lat])]
      },
      properties
    };
  }

  /**
   * Convert GeoJSON to KML format
   */
  static geoJSONToKML(geoJSON: GeoJSONCollection): string {
    let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Ocean Data Export</name>
    <description>Exported ocean data from FloatChat</description>`;

    geoJSON.features.forEach((feature, index) => {
      const name = feature.properties.name || `Feature ${index + 1}`;
      const description = feature.properties.description || '';

      kml += `
    <Placemark>
      <name>${name}</name>
      <description>${description}</description>`;

      if (feature.geometry.type === 'Point') {
        const [lng, lat] = feature.geometry.coordinates as number[];
        kml += `
      <Point>
        <coordinates>${lng},${lat},0</coordinates>
      </Point>`;
      } else if (feature.geometry.type === 'LineString') {
        const coords = (feature.geometry.coordinates as number[][])
          .map(coord => `${coord[0]},${coord[1]},0`)
          .join(' ');
        kml += `
      <LineString>
        <coordinates>${coords}</coordinates>
      </LineString>`;
      } else if (feature.geometry.type === 'Polygon') {
        const coords = (feature.geometry.coordinates[0] as number[][])
          .map(coord => `${coord[0]},${coord[1]},0`)
          .join(' ');
        kml += `
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${coords}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>`;
      }

      kml += `
    </Placemark>`;
    });

    kml += `
  </Document>
</kml>`;

    return kml;
  }
}

// Utility functions for Leaflet integration
export const leafletUtils = {
  /**
   * Convert Leaflet LatLng to Coordinate
   */
  latLngToCoordinate(latLng: LatLng): Coordinate {
    return { lat: latLng.lat, lng: latLng.lng };
  },

  /**
   * Convert Coordinate to Leaflet LatLng
   */
  coordinateToLatLng(coord: Coordinate): LatLng {
    return new LatLng(coord.lat, coord.lng);
  },

  /**
   * Convert Leaflet LatLngBounds to BoundingBox
   */
  boundsToBox(bounds: LatLngBounds): BoundingBox {
    return {
      north: bounds.getNorth(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      west: bounds.getWest()
    };
  },

  /**
   * Convert BoundingBox to Leaflet LatLngBounds
   */
  boxToBounds(box: BoundingBox): LatLngBounds {
    return new LatLngBounds(
      [box.south, box.west],
      [box.north, box.east]
    );
  }
};
