import type { SavedTrack, TrackPoint, Waypoint } from './types';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function trackToGpx(track: SavedTrack, waypoints: Waypoint[] = []): string {
  const wpts = waypoints
    .map(
      (w) =>
        `  <wpt lat="${w.latitude.toFixed(6)}" lon="${w.longitude.toFixed(6)}"><name>${esc(w.name)}</name><type>${w.type}</type></wpt>`,
    )
    .join('\n');
  const pts = track.points
    .map((p) => {
      const ele = p.altitude != null ? `<ele>${p.altitude.toFixed(1)}</ele>` : '';
      const time = `<time>${new Date(p.time).toISOString()}</time>`;
      return `      <trkpt lat="${p.latitude.toFixed(6)}" lon="${p.longitude.toFixed(6)}">${ele}${time}</trkpt>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="SaudiDesertMaps" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(track.name)}</name><time>${new Date(track.startedAt).toISOString()}</time></metadata>
${wpts}
  <trk><name>${esc(track.name)}</name><trkseg>
${pts}
  </trkseg></trk>
</gpx>
`;
}

export interface ParsedGpx {
  name: string;
  points: TrackPoint[];
  waypoints: { name: string; latitude: number; longitude: number }[];
}

/**
 * Minimal GPX parser (regex-based; no XML dependency). Handles trkpt and wpt
 * with optional ele/time children, in any attribute order.
 */
export function parseGpx(xml: string): ParsedGpx {
  const nameMatch = xml.match(/<trk>\s*<name>([^<]*)<\/name>/) ??
    xml.match(/<metadata>\s*<name>([^<]*)<\/name>/);
  const name = nameMatch ? nameMatch[1].trim() : 'مسار مستورد';

  const points: TrackPoint[] = [];
  const trkptRe = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>|<trkpt\b([^>]*)\/>/g;
  let m: RegExpExecArray | null;
  while ((m = trkptRe.exec(xml)) !== null) {
    const attrs = m[1] ?? m[3] ?? '';
    const body = m[2] ?? '';
    const lat = attrNum(attrs, 'lat');
    const lon = attrNum(attrs, 'lon');
    if (lat == null || lon == null) continue;
    const ele = body.match(/<ele>(-?[\d.]+)<\/ele>/);
    const time = body.match(/<time>([^<]+)<\/time>/);
    const t = time ? Date.parse(time[1]) : NaN;
    points.push({
      latitude: lat,
      longitude: lon,
      altitude: ele ? Number(ele[1]) : null,
      time: isNaN(t) ? points.length * 1000 : t,
    });
  }

  const waypoints: ParsedGpx['waypoints'] = [];
  const wptRe = /<wpt\b([^>]*)>([\s\S]*?)<\/wpt>|<wpt\b([^>]*)\/>/g;
  while ((m = wptRe.exec(xml)) !== null) {
    const attrs = m[1] ?? m[3] ?? '';
    const body = m[2] ?? '';
    const lat = attrNum(attrs, 'lat');
    const lon = attrNum(attrs, 'lon');
    if (lat == null || lon == null) continue;
    const nm = body.match(/<name>([^<]*)<\/name>/);
    waypoints.push({
      name: nm ? nm[1].trim() : 'نقطة',
      latitude: lat,
      longitude: lon,
    });
  }

  return { name, points, waypoints };
}

function attrNum(attrs: string, key: string): number | null {
  const m = attrs.match(new RegExp(`${key}\\s*=\\s*"(-?[\\d.]+)"`));
  if (!m) return null;
  const n = Number(m[1]);
  return isNaN(n) ? null : n;
}
