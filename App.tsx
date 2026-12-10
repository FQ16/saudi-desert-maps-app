import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import MapLibreGL from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { ALL_SAUDI, REGIONS, searchPlaces } from './src/lib/data';
import {
  bearingDeg,
  compassAr,
  formatDistance,
  formatDuration,
  formatSpeedKmh,
  haversineM,
  parseCoordinates,
} from './src/lib/geo';
import { parseGpx, trackToGpx } from './src/lib/gpx';
import { directRoute, fetchRoadRoute } from './src/lib/routing';
import {
  loadSettings,
  loadTracks,
  loadWaypoints,
  newId,
  saveSettings,
  saveTracks,
  saveWaypoints,
  type Settings,
} from './src/lib/storage';
import { computeStats, filterPoint } from './src/lib/trackFilter';
import type {
  LatLng,
  PackState,
  Place,
  RegionPack,
  RouteResult,
  SavedTrack,
  TrackPoint,
  Waypoint,
  WaypointType,
} from './src/lib/types';

// MapLibre's bundled types lag its runtime API in places; use a loose alias.
const ML = MapLibreGL as any;
ML.setAccessToken(null);

const STREETS_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const SATELLITE_STYLE = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [{ id: 'sat', type: 'raster', source: 'esri' }],
};
const TERRAIN_STYLE = {
  version: 8,
  sources: {
    topo: {
      type: 'raster',
      tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: 'OpenTopoMap (CC-BY-SA), OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'topo', type: 'raster', source: 'topo' }],
};

const WAYPOINT_TYPES: { id: WaypointType; label: string; icon: string; color: string }[] = [
  { id: 'camp', label: 'مخيم', icon: '⛺', color: '#2e7d32' },
  { id: 'water', label: 'ماء', icon: '💧', color: '#1565c0' },
  { id: 'fuel', label: 'وقود', icon: '⛽', color: '#ef6c00' },
  { id: 'danger', label: 'خطر', icon: '⚠️', color: '#c62828' },
  { id: 'landmark', label: 'معلم', icon: '📍', color: '#6a1b9a' },
];

type Tab = 'dest' | 'regions' | 'tracks' | 'points';
type TrackState = 'idle' | 'recording' | 'paused';

interface Destination {
  name: string;
  point: LatLng;
}

function lineFeature(coords: [number, number][]) {
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: coords },
    properties: {},
  } as any;
}

export default function App() {
  const [settings, setSettings] = useState<Settings>({
    nightMode: false,
    carMode: false,
    layer: 'streets',
  });
  const [tab, setTab] = useState<Tab>('dest');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [location, setLocation] = useState<TrackPoint | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [follow, setFollow] = useState(false);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [settingDest, setSettingDest] = useState(false);
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
  const [tracks, setTracks] = useState<SavedTrack[]>([]);
  const [viewTrack, setViewTrack] = useState<SavedTrack | null>(null);
  const [trackState, setTrackState] = useState<TrackState>('idle');
  const [trackPoints, setTrackPoints] = useState<TrackPoint[]>([]);
  const [trackStartedAt, setTrackStartedAt] = useState<number | null>(null);
  const [elapsedS, setElapsedS] = useState(0);
  const [packs, setPacks] = useState<Record<string, PackState>>({});
  const [pendingPoint, setPendingPoint] = useState<LatLng | null>(null);
  const [pendingName, setPendingName] = useState('');
  const [pendingType, setPendingType] = useState<WaypointType>('camp');
  const [cameraTarget, setCameraTarget] = useState<{ center: [number, number]; zoom: number }>({
    center: [45.0, 24.6],
    zoom: 5.2,
  });

  const cameraRef = useRef<any>(null);
  const locationSub = useRef<Location.LocationSubscription | null>(null);
  const headingSub = useRef<Location.LocationSubscription | null>(null);
  const trackStateRef = useRef<TrackState>('idle');
  const trackPointsRef = useRef<TrackPoint[]>([]);
  const arrivedRef = useRef(false);
  const destinationRef = useRef<Destination | null>(null);
  destinationRef.current = destination;

  const night = settings.nightMode;
  const car = settings.carMode;
  const colors = useMemo(
    () => ({
      bg: night ? '#121212' : '#ffffff',
      card: night ? '#1e1e1e' : '#ffffff',
      text: night ? '#f5f5f5' : '#1a1a1a',
      muted: night ? '#bdbdbd' : '#616161',
      accent: '#0b7a55',
      border: night ? '#333333' : '#e0e0e0',
    }),
    [night],
  );
  const btnSize = car ? 64 : 48;
  const fontScale = car ? 1.2 : 1;

  // ---- initial load -------------------------------------------------------
  useEffect(() => {
    (async () => {
      const [s, w, t] = await Promise.all([loadSettings(), loadWaypoints(), loadTracks()]);
      setSettings(s);
      setWaypoints(w);
      setTracks(t);
      try {
        const existing = await ML.offlineManager.getPacks();
        const states: Record<string, PackState> = {};
        for (const p of existing ?? []) {
          states[p.name] = { status: 'downloaded', progress: 100 };
        }
        setPacks(states);
      } catch {
        // offline manager unavailable (e.g. Expo Go) — packs simply show as not downloaded
      }
    })();
  }, []);

  useEffect(() => {
    saveSettings(settings).catch(() => undefined);
  }, [settings]);

  // ---- location -----------------------------------------------------------
  const ensureLocation = useCallback(async (): Promise<boolean> => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'إذن الموقع',
        'يحتاج التطبيق إذن الموقع لعرض مكانك وتتبّع مسارك وإرشادك. فعّله من إعدادات الجوال.',
      );
      return false;
    }
    if (!locationSub.current) {
      locationSub.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 4,
          timeInterval: 2000,
        },
        (loc) => {
          const point: TrackPoint = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            altitude: loc.coords.altitude,
            speed: loc.coords.speed,
            accuracy: loc.coords.accuracy,
            heading: loc.coords.heading,
            time: loc.timestamp,
          };
          setLocation(point);
          if (trackStateRef.current === 'recording') {
            const prev = trackPointsRef.current[trackPointsRef.current.length - 1] ?? null;
            const res = filterPoint(prev, point);
            if (res.accepted) {
              trackPointsRef.current = [...trackPointsRef.current, point];
              setTrackPoints(trackPointsRef.current);
            }
          }
          const dest = destinationRef.current;
          if (dest && !arrivedRef.current && haversineM(point, dest.point) <= 50) {
            arrivedRef.current = true;
            Alert.alert('وصلت 🎉', `وصلت إلى وجهتك: ${dest.name}`);
          }
        },
      );
      headingSub.current = await Location.watchHeadingAsync((h) => {
        setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
      }).catch(() => null);
    }
    return true;
  }, []);

  useEffect(
    () => () => {
      locationSub.current?.remove();
      headingSub.current?.remove();
    },
    [],
  );

  // elapsed timer while recording
  useEffect(() => {
    if (trackState !== 'recording' || !trackStartedAt) return;
    const id = setInterval(
      () => setElapsedS(Math.floor((Date.now() - trackStartedAt) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, [trackState, trackStartedAt]);

  const stats = useMemo(() => computeStats(trackPoints), [trackPoints]);

  // ---- destination & routing ---------------------------------------------
  const setDest = useCallback(
    async (dest: Destination) => {
      setDestination(dest);
      arrivedRef.current = false;
      setSettingDest(false);
      setTab('dest');
      setSheetOpen(true);
      const ok = await ensureLocation();
      const from: LatLng | null = location ?? null;
      if (ok && from) {
        setRouteLoading(true);
        const road = await fetchRoadRoute(from, dest.point);
        setRoute(road ?? directRoute(from, dest.point));
        setRouteLoading(false);
      } else {
        setRoute(null);
      }
    },
    [ensureLocation, location],
  );

  // keep direct-guidance line glued to the moving user
  useEffect(() => {
    if (destination && location && route && !route.isRoadRoute) {
      setRoute(directRoute(location, destination.point));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, destination]);

  const destDistance = destination && location ? haversineM(location, destination.point) : null;
  const destBearing =
    destination && location ? bearingDeg(location, destination.point) : null;
  const arrowRotation =
    destBearing != null ? destBearing - (heading ?? 0) : 0;

  const onMapPress = (e: any) => {
    const coords = e?.geometry?.coordinates as [number, number] | undefined;
    if (!coords) return;
    const point = { latitude: coords[1], longitude: coords[0] };
    if (settingDest) {
      void setDest({ name: 'وجهة على الخريطة', point });
    }
  };

  const onMapLongPress = (e: any) => {
    const coords = e?.geometry?.coordinates as [number, number] | undefined;
    if (!coords) return;
    setPendingPoint({ latitude: coords[1], longitude: coords[0] });
    setPendingName('');
    setPendingType('camp');
    setTab('points');
    setSheetOpen(true);
  };

  // ---- search -------------------------------------------------------------
  const onSearch = (text: string) => {
    setQuery(text);
    const coords = parseCoordinates(text);
    if (coords) {
      setResults([
        {
          id: 'coords',
          name: `إحداثيات ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
          kind: 'landmark',
          latitude: coords.latitude,
          longitude: coords.longitude,
          subtitle: 'اذهب إلى هذه الإحداثيات',
        },
      ]);
      return;
    }
    const extra: Place[] = waypoints.map((w) => ({
      id: `wp-${w.id}`,
      name: w.name,
      kind: 'waypoint',
      latitude: w.latitude,
      longitude: w.longitude,
      subtitle: 'نقطتي المحفوظة',
    }));
    setResults(searchPlaces(text, extra));
  };

  const goToPlace = (place: Place) => {
    setResults([]);
    setQuery(place.name);
    setCameraTarget({ center: [place.longitude, place.latitude], zoom: 11 });
    cameraRef.current?.setCamera({
      centerCoordinate: [place.longitude, place.latitude],
      zoomLevel: 11,
      animationDuration: 800,
    });
    void setDest({
      name: place.name,
      point: { latitude: place.latitude, longitude: place.longitude },
    });
  };

  // ---- offline packs ------------------------------------------------------
  const downloadPack = async (region: RegionPack) => {
    setPacks((p) => ({ ...p, [region.id]: { status: 'downloading', progress: 0 } }));
    try {
      await ML.offlineManager.createPack(
        {
          name: region.id,
          styleURL: STREETS_STYLE,
          bounds: [
            [region.bounds[0], region.bounds[1]],
            [region.bounds[2], region.bounds[3]],
          ],
          minZoom: region.minZoom,
          maxZoom: region.maxZoom,
        },
        (_pack: any, status: any) => {
          const pct = Math.round(status?.percentage ?? 0);
          setPacks((p) => ({
            ...p,
            [region.id]: {
              status: pct >= 100 ? 'downloaded' : 'downloading',
              progress: pct,
            },
          }));
        },
        (_pack: any, err: any) => {
          setPacks((p) => ({
            ...p,
            [region.id]: { status: 'error', progress: 0, error: String(err?.message ?? err) },
          }));
        },
      );
    } catch (err: any) {
      setPacks((p) => ({
        ...p,
        [region.id]: {
          status: 'error',
          progress: 0,
          error: 'تعذّر بدء التحميل. تأكد من النت والمساحة، وأن التطبيق نسخة مبنية لا Expo Go.',
        },
      }));
    }
  };

  const confirmDownload = (region: RegionPack) => {
    Alert.alert(
      `تحميل ${region.name}`,
      `الحجم التقديري ${region.estimatedSizeMB} MB تقريبًا (خرائط طرق متجهة، زوم ${region.minZoom}–${region.maxZoom}).\n` +
        'القمر الصناعي والتضاريس لا تدخل في الحزمة. يُفضّل التحميل على واي فاي.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تحميل', onPress: () => void downloadPack(region) },
      ],
    );
  };

  const deletePack = async (region: RegionPack) => {
    try {
      await ML.offlineManager.deletePack(region.id);
    } catch {
      // already gone
    }
    setPacks((p) => ({ ...p, [region.id]: { status: 'none', progress: 0 } }));
  };

  // ---- tracking -----------------------------------------------------------
  const startTrack = async () => {
    if (!(await ensureLocation())) return;
    trackPointsRef.current = location ? [location] : [];
    setTrackPoints(trackPointsRef.current);
    setTrackStartedAt(Date.now());
    setElapsedS(0);
    trackStateRef.current = 'recording';
    setTrackState('recording');
    setFollow(true);
  };
  const pauseTrack = () => {
    trackStateRef.current = 'paused';
    setTrackState('paused');
  };
  const resumeTrack = () => {
    trackStateRef.current = 'recording';
    setTrackState('recording');
  };
  const finishTrack = async () => {
    trackStateRef.current = 'idle';
    setTrackState('idle');
    const pts = trackPointsRef.current;
    if (pts.length < 2) {
      Alert.alert('المسار قصير', 'لم تُسجَّل نقاط كافية لحفظ مسار.');
      setTrackPoints([]);
      trackPointsRef.current = [];
      return;
    }
    const track: SavedTrack = {
      id: newId(),
      name: `مسار ${new Date().toLocaleDateString('ar-SA')}`,
      startedAt: trackStartedAt ?? pts[0].time,
      endedAt: Date.now(),
      distanceM: computeStats(pts).distanceM,
      points: pts,
    };
    const next = [track, ...tracks];
    setTracks(next);
    await saveTracks(next);
    setTrackPoints([]);
    trackPointsRef.current = [];
    Alert.alert('حُفظ المسار', `${track.name} — ${formatDistance(track.distanceM)}`);
  };

  const exportGpx = async (track: SavedTrack) => {
    const gpx = trackToGpx(track, waypoints);
    const uri = `${FileSystem.cacheDirectory}${track.id}.gpx`;
    await FileSystem.writeAsStringAsync(uri, gpx);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/gpx+xml' });
    } else {
      Alert.alert('المشاركة غير متاحة', 'لا يمكن مشاركة الملف من هذا الجهاز.');
    }
  };

  const importGpx = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/gpx+xml', 'text/xml', 'application/xml', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const xml = await FileSystem.readAsStringAsync(picked.assets[0].uri);
    const parsed = parseGpx(xml);
    if (parsed.points.length === 0 && parsed.waypoints.length === 0) {
      Alert.alert('ملف غير صالح', 'لم أجد نقاط مسار أو نقاطًا في هذا الملف.');
      return;
    }
    if (parsed.points.length > 0) {
      const track: SavedTrack = {
        id: newId(),
        name: parsed.name,
        startedAt: parsed.points[0].time,
        endedAt: parsed.points[parsed.points.length - 1].time,
        distanceM: computeStats(parsed.points).distanceM,
        points: parsed.points,
      };
      const next = [track, ...tracks];
      setTracks(next);
      await saveTracks(next);
      setViewTrack(track);
    }
    if (parsed.waypoints.length > 0) {
      const imported: Waypoint[] = parsed.waypoints.map((w) => ({
        id: newId(),
        name: w.name,
        type: 'landmark',
        latitude: w.latitude,
        longitude: w.longitude,
        createdAt: Date.now(),
      }));
      const next = [...imported, ...waypoints];
      setWaypoints(next);
      await saveWaypoints(next);
    }
    Alert.alert('تم الاستيراد', `نقاط مسار: ${parsed.points.length}، نقاط: ${parsed.waypoints.length}`);
  };

  // ---- waypoints ----------------------------------------------------------
  const savePendingWaypoint = async () => {
    if (!pendingPoint) return;
    const wp: Waypoint = {
      id: newId(),
      name: pendingName.trim() || WAYPOINT_TYPES.find((t) => t.id === pendingType)!.label,
      type: pendingType,
      latitude: pendingPoint.latitude,
      longitude: pendingPoint.longitude,
      createdAt: Date.now(),
    };
    const next = [wp, ...waypoints];
    setWaypoints(next);
    await saveWaypoints(next);
    setPendingPoint(null);
  };

  const deleteWaypoint = async (id: string) => {
    const next = waypoints.filter((w) => w.id !== id);
    setWaypoints(next);
    await saveWaypoints(next);
  };

  const copyCoords = async (p: LatLng) => {
    await Clipboard.setStringAsync(`${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`);
    Alert.alert('نُسخت الإحداثيات', `${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`);
  };

  const goToMyLocation = async () => {
    if (!(await ensureLocation())) return;
    setFollow(true);
    if (location) {
      cameraRef.current?.setCamera({
        centerCoordinate: [location.longitude, location.latitude],
        zoomLevel: 13,
        animationDuration: 700,
      });
    }
  };

  const styleForLayer =
    settings.layer === 'satellite'
      ? SATELLITE_STYLE
      : settings.layer === 'terrain'
        ? TERRAIN_STYLE
        : STREETS_STYLE;

  const trackCoords: [number, number][] = trackPoints.map((p) => [p.longitude, p.latitude]);
  const viewCoords: [number, number][] =
    viewTrack?.points.map((p) => [p.longitude, p.latitude]) ?? [];

  // ---- render helpers -----------------------------------------------------
  const Btn = ({
    label,
    onPress,
    primary,
    danger,
  }: {
    label: string;
    onPress: () => void;
    primary?: boolean;
    danger?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      style={[
        styles.btn,
        {
          minHeight: btnSize,
          backgroundColor: danger ? '#c62828' : primary ? colors.accent : colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Text
        style={{
          color: primary || danger ? '#fff' : colors.text,
          fontSize: 15 * fontScale,
          fontWeight: '600',
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  const regionRow = (region: RegionPack) => {
    const state = packs[region.id] ?? { status: 'none' as const, progress: 0 };
    return (
      <View key={region.id} style={[styles.row, { borderColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, { color: colors.text, fontSize: 16 * fontScale }]}>
            {region.name}
          </Text>
          <Text style={{ color: colors.muted, textAlign: 'right' }}>
            {region.description} — تقريبًا {region.estimatedSizeMB} MB
          </Text>
          {state.status === 'downloading' && (
            <Text style={{ color: colors.accent, textAlign: 'right' }}>
              جارٍ التحميل… {state.progress}%
            </Text>
          )}
          {state.status === 'downloaded' && (
            <Text style={{ color: colors.accent, textAlign: 'right' }}>محمّلة ✓ تعمل دون نت</Text>
          )}
          {state.status === 'error' && (
            <Text style={{ color: '#c62828', textAlign: 'right' }}>{state.error}</Text>
          )}
        </View>
        {state.status === 'downloaded' ? (
          <Btn label="حذف" danger onPress={() => void deletePack(region)} />
        ) : state.status === 'downloading' ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Btn label="تحميل" primary onPress={() => confirmDownload(region)} />
        )}
      </View>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
        <StatusBar style={night ? 'light' : 'dark'} />
        <View style={{ flex: 1 }}>
          <ML.MapView
            style={StyleSheet.absoluteFill}
            styleURL={styleForLayer}
            logoEnabled={false}
            attributionEnabled
            compassEnabled
            onPress={onMapPress}
            onLongPress={onMapLongPress}
          >
            <ML.Camera
              ref={cameraRef}
              defaultSettings={{ centerCoordinate: cameraTarget.center, zoomLevel: cameraTarget.zoom }}
              followUserLocation={follow}
              followZoomLevel={13}
            />
            <ML.UserLocation visible showsUserHeadingIndicator />
            {route && route.coordinates.length > 1 && (
              <ML.ShapeSource id="route" shape={lineFeature(route.coordinates)}>
                <ML.LineLayer
                  id="route-line"
                  style={{
                    lineColor: route.isRoadRoute ? '#1a73e8' : '#ef6c00',
                    lineWidth: 5,
                    lineDasharray: route.isRoadRoute ? undefined : [2, 1.5],
                    lineCap: 'round',
                    lineJoin: 'round',
                  }}
                />
              </ML.ShapeSource>
            )}
            {trackCoords.length > 1 && (
              <ML.ShapeSource id="live-track" shape={lineFeature(trackCoords)}>
                <ML.LineLayer
                  id="live-track-line"
                  style={{ lineColor: '#c62828', lineWidth: 4, lineCap: 'round' }}
                />
              </ML.ShapeSource>
            )}
            {viewCoords.length > 1 && (
              <ML.ShapeSource id="saved-track" shape={lineFeature(viewCoords)}>
                <ML.LineLayer
                  id="saved-track-line"
                  style={{ lineColor: '#6a1b9a', lineWidth: 4, lineCap: 'round' }}
                />
              </ML.ShapeSource>
            )}
            {destination && (
              <ML.PointAnnotation
                id="destination"
                coordinate={[destination.point.longitude, destination.point.latitude]}
              >
                <View style={styles.destPin}>
                  <Text style={{ fontSize: 26 }}>🎯</Text>
                </View>
              </ML.PointAnnotation>
            )}
            {waypoints.map((w) => (
              <ML.PointAnnotation key={w.id} id={`wp-${w.id}`} coordinate={[w.longitude, w.latitude]}>
                <View style={styles.wpPin}>
                  <Text style={{ fontSize: 20 }}>
                    {WAYPOINT_TYPES.find((t) => t.id === w.type)?.icon ?? '📍'}
                  </Text>
                </View>
              </ML.PointAnnotation>
            ))}
          </ML.MapView>

          {/* search bar */}
          <View style={[styles.searchWrap, { backgroundColor: colors.card }]}>
            <TextInput
              value={query}
              onChangeText={onSearch}
              placeholder="ابحث عن منطقة برّ، معلم، مدينة، أو إحداثيات…"
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.text, fontSize: 16 * fontScale }]}
              returnKeyType="search"
            />
            <Text style={{ fontSize: 18 }}>🔎</Text>
          </View>
          {results.length > 0 && (
            <View style={[styles.results, { backgroundColor: colors.card }]}>
              <FlatList
                data={results}
                keyExtractor={(r) => r.id}
                renderItem={({ item }) => (
                  <Pressable style={styles.resultRow} onPress={() => goToPlace(item)}>
                    <Text style={{ color: colors.text, fontSize: 16 * fontScale, textAlign: 'right' }}>
                      {item.name}
                    </Text>
                    {item.subtitle ? (
                      <Text style={{ color: colors.muted, textAlign: 'right' }}>{item.subtitle}</Text>
                    ) : null}
                  </Pressable>
                )}
              />
            </View>
          )}

          {/* layer + mode buttons */}
          <View style={styles.sideButtons}>
            {(
              [
                ['streets', 'طرق'],
                ['satellite', 'قمر'],
                ['terrain', 'تضاريس'],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setSettings((s) => ({ ...s, layer: id }))}
                style={[
                  styles.sideBtn,
                  {
                    width: btnSize,
                    height: btnSize,
                    backgroundColor: settings.layer === id ? colors.accent : colors.card,
                  },
                ]}
              >
                <Text style={{ color: settings.layer === id ? '#fff' : colors.text, fontWeight: '700' }}>
                  {label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setSettings((s) => ({ ...s, nightMode: !s.nightMode }))}
              style={[styles.sideBtn, { width: btnSize, height: btnSize, backgroundColor: colors.card }]}
            >
              <Text style={{ fontSize: 20 }}>{night ? '☀️' : '🌙'}</Text>
            </Pressable>
            <Pressable
              onPress={() => setSettings((s) => ({ ...s, carMode: !s.carMode }))}
              style={[
                styles.sideBtn,
                { width: btnSize, height: btnSize, backgroundColor: car ? colors.accent : colors.card },
              ]}
            >
              <Text style={{ fontSize: 20 }}>🚙</Text>
            </Pressable>
          </View>

          {/* my location + compass */}
          <View style={styles.locationButtons}>
            <Pressable
              onPress={() => void goToMyLocation()}
              style={[styles.sideBtn, { width: btnSize, height: btnSize, backgroundColor: colors.card }]}
            >
              <Text style={{ fontSize: 22 }}>◎</Text>
            </Pressable>
            <View
              style={[styles.sideBtn, { width: btnSize, height: btnSize, backgroundColor: colors.card }]}
            >
              <Text
                style={{
                  fontSize: 20,
                  transform: [{ rotate: `${-(heading ?? 0)}deg` }],
                }}
              >
                🧭
              </Text>
            </View>
          </View>

          {settingDest && (
            <View style={[styles.banner, { backgroundColor: colors.accent }]}>
              <Text style={{ color: '#fff', fontSize: 16 * fontScale, fontWeight: '700' }}>
                اضغط على الخريطة مكان وجهتك
              </Text>
              <Pressable onPress={() => setSettingDest(false)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>إلغاء</Text>
              </Pressable>
            </View>
          )}

          {/* bottom sheet */}
          <View style={[styles.sheet, { backgroundColor: colors.card, maxHeight: sheetOpen ? '52%' : 64 }]}>
            <Pressable onPress={() => setSheetOpen((o) => !o)} style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            </Pressable>
            <View style={styles.tabs}>
              {(
                [
                  ['dest', 'الوجهة'],
                  ['regions', 'الأوفلاين'],
                  ['tracks', 'المسار'],
                  ['points', 'نقاطي'],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <Pressable
                  key={id}
                  onPress={() => {
                    setTab(id);
                    setSheetOpen(true);
                  }}
                  style={[
                    styles.tab,
                    { backgroundColor: tab === id ? colors.accent : 'transparent', minHeight: btnSize },
                  ]}
                >
                  <Text
                    style={{
                      color: tab === id ? '#fff' : colors.text,
                      fontWeight: '700',
                      fontSize: 15 * fontScale,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {sheetOpen && (
              <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }}>
                {tab === 'dest' && (
                  <>
                    <Btn
                      label="🎯 حدّد وجهة"
                      primary
                      onPress={() => {
                        setSettingDest(true);
                        setSheetOpen(false);
                      }}
                    />
                    {destination ? (
                      <View style={{ gap: 6 }}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>
                          الوجهة: {destination.name}
                        </Text>
                        {routeLoading && <ActivityIndicator color={colors.accent} />}
                        {destDistance != null && destBearing != null ? (
                          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
                            <Text
                              style={{
                                fontSize: 44,
                                transform: [{ rotate: `${arrowRotation}deg` }],
                              }}
                            >
                              ⬆️
                            </Text>
                            <View>
                              <Text style={{ color: colors.text, fontSize: 20 * fontScale, fontWeight: '800' }}>
                                {formatDistance(destDistance)} — {compassAr(destBearing)} ({Math.round(destBearing)}°)
                              </Text>
                              <Text style={{ color: colors.muted }}>
                                {route?.isRoadRoute
                                  ? `طريق بري: ${formatDistance(route.distanceM)}، تقريبًا ${formatDuration(route.durationS)}`
                                  : 'إرشاد مباشر (اتجاه مستقيم، ليس طريقًا آمنًا — انتبه للتضاريس)'}
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <Text style={{ color: colors.muted }}>
                            بانتظار تحديد موقعك لحساب المسافة والاتجاه…
                          </Text>
                        )}
                        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <Btn
                              label="تغيير الوجهة"
                              onPress={() => {
                                setSettingDest(true);
                                setSheetOpen(false);
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Btn
                              label="إلغاء الوجهة"
                              danger
                              onPress={() => {
                                setDestination(null);
                                setRoute(null);
                              }}
                            />
                          </View>
                        </View>
                      </View>
                    ) : (
                      <Text style={{ color: colors.muted, textAlign: 'right' }}>
                        اضغط «حدّد وجهة» ثم اضغط على الخريطة، أو ابحث عن مكان، أو اختر نقطة
                        محفوظة من تبويب «نقاطي». دون نت يرشدك التطبيق بالاتجاه والمسافة مباشرة.
                      </Text>
                    )}
                  </>
                )}

                {tab === 'regions' && (
                  <>
                    <Text style={{ color: colors.muted, textAlign: 'right' }}>
                      حمّل مناطق البرّ قبل الطلعة لتعمل الخريطة دون نت. الحزم لخرائط الطرق
                      المتجهة؛ القمر الصناعي والتضاريس تحتاج نت.
                    </Text>
                    {regionRow(ALL_SAUDI)}
                    {REGIONS.map(regionRow)}
                  </>
                )}

                {tab === 'tracks' && (
                  <>
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                      <Text style={{ color: colors.text, fontWeight: '700' }}>
                        المسافة {formatDistance(stats.distanceM)}
                      </Text>
                      <Text style={{ color: colors.text }}>الوقت {formatDuration(elapsedS)}</Text>
                      <Text style={{ color: colors.text }}>
                        السرعة {formatSpeedKmh(stats.currentSpeedMps)}
                      </Text>
                      <Text style={{ color: colors.text }}>
                        المتوسط {formatSpeedKmh(stats.avgSpeedMps)}
                      </Text>
                      <Text style={{ color: colors.text }}>
                        الأعلى {formatSpeedKmh(stats.maxSpeedMps)}
                      </Text>
                      <Text style={{ color: colors.text }}>
                        الارتفاع {stats.altitudeM != null ? `${Math.round(stats.altitudeM)} م` : '—'}
                      </Text>
                    </View>
                    {trackState === 'idle' && (
                      <Btn label="▶️ بدء تتبّع المسار" primary onPress={() => void startTrack()} />
                    )}
                    {trackState === 'recording' && (
                      <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Btn label="⏸️ إيقاف مؤقت" onPress={pauseTrack} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Btn label="⏹️ إنهاء وحفظ" primary onPress={() => void finishTrack()} />
                        </View>
                      </View>
                    )}
                    {trackState === 'paused' && (
                      <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Btn label="▶️ استئناف" primary onPress={resumeTrack} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Btn label="⏹️ إنهاء وحفظ" onPress={() => void finishTrack()} />
                        </View>
                      </View>
                    )}
                    {trackPoints.length > 0 && (
                      <Btn
                        label="🧭 العودة لنقطة البداية"
                        onPress={() =>
                          void setDest({ name: 'نقطة البداية', point: trackPoints[0] })
                        }
                      />
                    )}
                    <Btn label="استيراد GPX" onPress={() => void importGpx()} />
                    {tracks.map((t) => (
                      <View key={t.id} style={[styles.row, { borderColor: colors.border }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.rowTitle, { color: colors.text }]}>{t.name}</Text>
                          <Text style={{ color: colors.muted, textAlign: 'right' }}>
                            {formatDistance(t.distanceM)} — {t.points.length} نقطة
                          </Text>
                        </View>
                        <Btn label="عرض" onPress={() => setViewTrack(t)} />
                        <Btn label="GPX" onPress={() => void exportGpx(t)} />
                        <Btn
                          label="حذف"
                          danger
                          onPress={async () => {
                            const next = tracks.filter((x) => x.id !== t.id);
                            setTracks(next);
                            await saveTracks(next);
                            if (viewTrack?.id === t.id) setViewTrack(null);
                          }}
                        />
                      </View>
                    ))}
                  </>
                )}

                {tab === 'points' && (
                  <>
                    <Text style={{ color: colors.muted, textAlign: 'right' }}>
                      اضغط مطوّلًا على الخريطة لإضافة نقطة، أو أضف موقعك الحالي.
                    </Text>
                    <Btn
                      label="إضافة موقعي الحالي كنقطة"
                      primary
                      onPress={async () => {
                        if (!(await ensureLocation())) return;
                        if (location) {
                          setPendingPoint(location);
                          setPendingName('');
                        }
                      }}
                    />
                    {pendingPoint && (
                      <View style={{ gap: 8 }}>
                        <TextInput
                          value={pendingName}
                          onChangeText={setPendingName}
                          placeholder="اسم النقطة (مثال: مخيم الجمعة)"
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.input,
                            { color: colors.text, borderColor: colors.border, minHeight: btnSize },
                          ]}
                        />
                        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 }}>
                          {WAYPOINT_TYPES.map((t) => (
                            <Pressable
                              key={t.id}
                              onPress={() => setPendingType(t.id)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: pendingType === t.id ? t.color : colors.bg,
                                  borderColor: colors.border,
                                  minHeight: btnSize,
                                },
                              ]}
                            >
                              <Text style={{ color: pendingType === t.id ? '#fff' : colors.text }}>
                                {t.icon} {t.label}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                        <Btn label="حفظ النقطة" primary onPress={() => void savePendingWaypoint()} />
                      </View>
                    )}
                    {waypoints.map((w) => (
                      <View key={w.id} style={[styles.row, { borderColor: colors.border }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.rowTitle, { color: colors.text }]}>
                            {WAYPOINT_TYPES.find((t) => t.id === w.type)?.icon} {w.name}
                          </Text>
                          <Text style={{ color: colors.muted, textAlign: 'right' }}>
                            {w.latitude.toFixed(5)}, {w.longitude.toFixed(5)}
                          </Text>
                        </View>
                        <Btn
                          label="اذهب إلى هنا"
                          primary
                          onPress={() =>
                            void setDest({
                              name: w.name,
                              point: { latitude: w.latitude, longitude: w.longitude },
                            })
                          }
                        />
                        <Btn label="نسخ" onPress={() => void copyCoords(w)} />
                        <Btn label="حذف" danger onPress={() => void deleteWaypoint(w.id)} />
                      </View>
                    ))}
                  </>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    borderRadius: 28,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  searchInput: { flex: 1, textAlign: 'right', paddingVertical: 14 },
  results: {
    position: 'absolute',
    top: 76,
    left: 12,
    right: 12,
    borderRadius: 16,
    maxHeight: 320,
    elevation: 5,
  },
  resultRow: { paddingHorizontal: 16, paddingVertical: 12 },
  sideButtons: { position: 'absolute', top: 84, right: 12, gap: 8 },
  locationButtons: { position: 'absolute', bottom: 180, right: 12, gap: 8 },
  sideBtn: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  banner: {
    position: 'absolute',
    top: 76,
    left: 12,
    right: 76,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  sheetHandleWrap: { alignItems: 'center', paddingVertical: 8 },
  sheetHandle: { width: 44, height: 5, borderRadius: 3 },
  tabs: { flexDirection: 'row-reverse', paddingHorizontal: 8, gap: 6 },
  tab: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
  },
  rowTitle: { fontSize: 16, fontWeight: '700', textAlign: 'right' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, textAlign: 'right' },
  chip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destPin: { alignItems: 'center', justifyContent: 'center' },
  wpPin: { alignItems: 'center', justifyContent: 'center' },
});
