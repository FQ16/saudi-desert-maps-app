export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface TrackPoint extends LatLng {
  /** epoch milliseconds */
  time: number;
  altitude?: number | null;
  /** metres per second, if the GPS reported it */
  speed?: number | null;
  /** horizontal accuracy in metres */
  accuracy?: number | null;
  heading?: number | null;
}

export type WaypointType = 'camp' | 'water' | 'fuel' | 'danger' | 'landmark';

export interface Waypoint extends LatLng {
  id: string;
  name: string;
  type: WaypointType;
  createdAt: number;
  note?: string;
}

export interface SavedTrack {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number;
  distanceM: number;
  points: TrackPoint[];
}

export interface Place extends LatLng {
  id: string;
  name: string;
  kind: 'region' | 'landmark' | 'city' | 'waypoint';
  subtitle?: string;
}

export interface RegionPack {
  id: string;
  name: string;
  description: string;
  /** [west, south, east, north] */
  bounds: [number, number, number, number];
  center: LatLng;
  minZoom: number;
  maxZoom: number;
  /** rough estimate for vector tiles, MB */
  estimatedSizeMB: number;
}

export type PackStatus = 'none' | 'downloading' | 'downloaded' | 'error';

export interface PackState {
  status: PackStatus;
  /** 0..100 */
  progress: number;
  error?: string;
}

export interface RouteResult {
  /** GeoJSON LineString coordinates [lng, lat][] */
  coordinates: [number, number][];
  distanceM: number;
  durationS: number;
  /** true when this is a real road route, false for direct desert guidance */
  isRoadRoute: boolean;
}
