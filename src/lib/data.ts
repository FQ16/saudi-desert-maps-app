import type { Place, RegionPack } from './types';

/**
 * Bundled offline data. Coordinates are approximate centres of well-known
 * Saudi desert regions, landmarks and towns, compiled for offline search.
 * Map data itself comes from OpenStreetMap via MapLibre styles.
 */
export const REGIONS: RegionPack[] = [
  { id: 'nufud', name: 'النفود الكبير', description: 'رمال الشمال بين حائل والجوف', bounds: [38.5, 27.0, 44.5, 30.5], center: { latitude: 28.7, longitude: 41.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 90 },
  { id: 'empty-quarter', name: 'الربع الخالي', description: 'أكبر صحراء رملية متصلة في العالم', bounds: [44.0, 17.0, 56.0, 23.5], center: { latitude: 20.5, longitude: 50.0 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 160 },
  { id: 'dahna', name: 'الدهناء', description: 'شريط رملي يصل النفود بالربع الخالي', bounds: [44.5, 23.0, 48.5, 27.5], center: { latitude: 25.2, longitude: 46.8 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 80 },
  { id: 'summan', name: 'الصمان', description: 'هضبة حجرية شرق نجد', bounds: [45.5, 24.5, 49.5, 27.5], center: { latitude: 26.0, longitude: 47.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 75 },
  { id: 'najd', name: 'نجد', description: 'هضبة نجد ووديانها حول الرياض', bounds: [42.5, 23.0, 47.5, 27.0], center: { latitude: 25.0, longitude: 45.0 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 140 },
  { id: 'hail-qassim', name: 'حائل والقصيم', description: 'جبال أجا وسلمى ونفود الثويرات', bounds: [40.5, 25.5, 44.5, 28.5], center: { latitude: 27.0, longitude: 42.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 85 },
  { id: 'eastern', name: 'المنطقة الشرقية', description: 'الأحساء والجبيل وساحل الخليج', bounds: [47.5, 23.5, 51.0, 28.5], center: { latitude: 26.0, longitude: 49.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 110 },
  { id: 'hijaz-harrat', name: 'الحجاز والحرات', description: 'الحرات البركانية وجبال الحجاز', bounds: [37.5, 20.5, 42.5, 26.5], center: { latitude: 23.5, longitude: 40.0 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 150 },
  { id: 'asir-najran', name: 'عسير ونجران', description: 'جبال السروات ووديان الجنوب', bounds: [41.5, 16.5, 45.5, 20.5], center: { latitude: 18.5, longitude: 43.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 120 },
  { id: 'jouf-tabuk-ula', name: 'الجوف وتبوك والعلا', description: 'وادي السرحان وحسمى والعلا', bounds: [34.5, 25.5, 40.5, 32.0], center: { latitude: 28.5, longitude: 37.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 130 },
  { id: 'northern-borders', name: 'الحدود الشمالية', description: 'عرعر ورفحاء وبادية الشمال', bounds: [40.5, 28.5, 46.5, 32.0], center: { latitude: 30.2, longitude: 43.5 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 70 },
  { id: 'jazan-tihama', name: 'جازان وتهامة', description: 'سهول تهامة وجزر فرسان', bounds: [40.5, 16.0, 43.5, 19.5], center: { latitude: 17.5, longitude: 42.2 }, minZoom: 6, maxZoom: 12, estimatedSizeMB: 80 },
];

export const ALL_SAUDI: RegionPack = {
  id: 'all-saudi',
  name: 'كل السعودية',
  description: 'حزمة واحدة للمملكة كاملة — حجم كبير، حمّلها على واي فاي',
  bounds: [34.5, 16.0, 55.7, 32.2],
  center: { latitude: 24.6, longitude: 45.0 },
  minZoom: 5,
  maxZoom: 11,
  estimatedSizeMB: 900,
};

export const LANDMARKS: Place[] = [
  { id: 'lm-khuraym', name: 'روضة خريم', kind: 'landmark', latitude: 25.38, longitude: 47.28, subtitle: 'روضة قرب الرياض' },
  { id: 'lm-ula', name: 'العلا', kind: 'landmark', latitude: 26.61, longitude: 37.92, subtitle: 'مدائن صالح والبلدة القديمة' },
  { id: 'lm-edge', name: 'حافة العالم', kind: 'landmark', latitude: 24.95, longitude: 46.0, subtitle: 'جبل فهرين قرب الرياض' },
  { id: 'lm-ushaiqer', name: 'أشيقر', kind: 'landmark', latitude: 25.34, longitude: 45.19, subtitle: 'بلدة تراثية في الوشم' },
  { id: 'lm-diriyah', name: 'الدرعية', kind: 'landmark', latitude: 24.73, longitude: 46.57, subtitle: 'حي الطريف التاريخي' },
  { id: 'lm-jubbah', name: 'جبّة', kind: 'landmark', latitude: 28.0, longitude: 40.94, subtitle: 'نقوش صخرية في النفود' },
  { id: 'lm-sakaka', name: 'سكاكا', kind: 'landmark', latitude: 29.97, longitude: 40.2, subtitle: 'الجوف' },
  { id: 'lm-ihsa', name: 'واحة الأحساء', kind: 'landmark', latitude: 25.43, longitude: 49.59, subtitle: 'أكبر واحة نخيل' },
  { id: 'lm-farasan', name: 'جزر فرسان', kind: 'landmark', latitude: 16.7, longitude: 41.98, subtitle: 'جازان' },
  { id: 'lm-wahba', name: 'فوهة الوعبة', kind: 'landmark', latitude: 22.9, longitude: 41.14, subtitle: 'حرة كشب' },
  { id: 'lm-harrat-khaybar', name: 'حرة خيبر', kind: 'landmark', latitude: 25.7, longitude: 39.9, subtitle: 'حقل بركاني' },
  { id: 'lm-rub-alkhali-dunes', name: 'عروق بني معارض', kind: 'landmark', latitude: 19.9, longitude: 45.6, subtitle: 'محمية في الربع الخالي' },
  { id: 'lm-shaybah', name: 'الشيبة', kind: 'landmark', latitude: 22.52, longitude: 53.97, subtitle: 'قلب الربع الخالي' },
  { id: 'lm-wadi-dawasir', name: 'وادي الدواسر', kind: 'landmark', latitude: 20.46, longitude: 44.78, subtitle: 'بوابة الربع الخالي' },
  { id: 'lm-taif-rose', name: 'الهدا', kind: 'landmark', latitude: 21.37, longitude: 40.28, subtitle: 'جبال الطائف' },
  { id: 'lm-soudah', name: 'السودة', kind: 'landmark', latitude: 18.27, longitude: 42.37, subtitle: 'أعلى قمم عسير' },
];

export const CITIES: Place[] = [
  ['الرياض', 24.71, 46.68], ['جدة', 21.49, 39.19], ['مكة المكرمة', 21.39, 39.86],
  ['المدينة المنورة', 24.47, 39.61], ['الدمام', 26.43, 50.1], ['الخبر', 26.28, 50.21],
  ['الظهران', 26.24, 50.1], ['الجبيل', 27.01, 49.66], ['الأحساء (الهفوف)', 25.36, 49.59],
  ['الطائف', 21.27, 40.42], ['تبوك', 28.38, 36.57], ['بريدة', 26.33, 43.98],
  ['عنيزة', 26.09, 43.99], ['حائل', 27.51, 41.72], ['أبها', 18.22, 42.51],
  ['خميس مشيط', 18.3, 42.73], ['نجران', 17.49, 44.13], ['جازان', 16.89, 42.55],
  ['ينبع', 24.09, 38.06], ['العلا', 26.61, 37.92], ['عرعر', 30.98, 41.04],
  ['سكاكا', 29.97, 40.2], ['رفحاء', 29.62, 43.5], ['حفر الباطن', 28.43, 45.96],
  ['الدوادمي', 24.51, 44.39], ['المجمعة', 25.9, 45.35], ['الزلفي', 26.3, 44.82],
  ['شقراء', 25.25, 45.25], ['الخرج', 24.15, 47.31], ['وادي الدواسر', 20.46, 44.78],
  ['بيشة', 20.0, 42.61], ['القنفذة', 19.13, 41.08], ['الليث', 20.15, 40.27],
  ['رابغ', 22.8, 39.03], ['ضباء', 27.35, 35.7], ['الوجه', 26.24, 36.45],
  ['طريف', 31.67, 38.66], ['القريات', 31.33, 37.34], ['شرورة', 17.48, 47.12],
  ['الخفجي', 28.43, 48.49],
].map(([name, latitude, longitude], i) => ({
  id: `city-${i}`,
  name: name as string,
  kind: 'city' as const,
  latitude: latitude as number,
  longitude: longitude as number,
}));

export function searchPlaces(query: string, extra: Place[] = []): Place[] {
  const q = query.trim();
  if (!q) return [];
  const all: Place[] = [
    ...REGIONS.map((r) => ({
      id: `region-${r.id}`,
      name: r.name,
      kind: 'region' as const,
      latitude: r.center.latitude,
      longitude: r.center.longitude,
      subtitle: r.description,
    })),
    ...LANDMARKS,
    ...CITIES,
    ...extra,
  ];
  const norm = (s: string) =>
    s.replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
  const nq = norm(q);
  return all
    .filter((p) => norm(p.name).includes(nq) || norm(p.subtitle ?? '').includes(nq))
    .slice(0, 20);
}
