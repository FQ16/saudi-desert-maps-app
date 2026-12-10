import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SavedTrack, Waypoint } from './types';

const WAYPOINTS_KEY = 'desert-maps:waypoints:v1';
const TRACKS_KEY = 'desert-maps:tracks:v1';
const SETTINGS_KEY = 'desert-maps:settings:v1';

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadWaypoints = () => readJson<Waypoint[]>(WAYPOINTS_KEY, []);
export const saveWaypoints = (w: Waypoint[]) =>
  AsyncStorage.setItem(WAYPOINTS_KEY, JSON.stringify(w));

export const loadTracks = () => readJson<SavedTrack[]>(TRACKS_KEY, []);
export const saveTracks = (t: SavedTrack[]) =>
  AsyncStorage.setItem(TRACKS_KEY, JSON.stringify(t));

export interface Settings {
  nightMode: boolean;
  carMode: boolean;
  layer: 'streets' | 'satellite' | 'terrain';
}

export const loadSettings = () =>
  readJson<Settings>(SETTINGS_KEY, { nightMode: false, carMode: false, layer: 'streets' });
export const saveSettings = (s: Settings) =>
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
