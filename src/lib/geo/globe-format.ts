import { displayTag } from "@/lib/normalize";
import type { Station } from "@/types/station";

export type BeaconColorMode = "signal" | "genre" | "activity";

export interface BeaconPoint {
  id: string;
  lat: number;
  lng: number;
  count: number;
  weight: number;
  stations: Station[];
  color: string;
  active?: boolean;
}

export interface RegionPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
  altitude: number;
}

export const REGION_PRESETS: RegionPreset[] = [
  { id: "global", label: "Global", lat: 22, lng: 12, altitude: 2.25 },
  { id: "north-america", label: "North America", lat: 39, lng: -98, altitude: 1.55 },
  { id: "europe", label: "Europe", lat: 50, lng: 10, altitude: 1.55 },
  { id: "asia", label: "Asia", lat: 34, lng: 100, altitude: 1.55 },
  { id: "south-america", label: "South America", lat: -16, lng: -60, altitude: 1.55 },
  { id: "africa", label: "Africa", lat: 2, lng: 20, altitude: 1.55 },
  { id: "oceania", label: "Oceania", lat: -26, lng: 136, altitude: 1.55 },
];

const GENRE_PALETTE: Record<string, string> = {
  jazz: "#fbbf24",
  classical: "#c4b5fd",
  electronic: "#22d3ee",
  news: "#fb7185",
  talk: "#f97316",
  rock: "#f87171",
  pop: "#34d399",
  hiphop: "#a78bfa",
  blues: "#60a5fa",
  country: "#fbbf24",
  latin: "#f472b6",
  metal: "#94a3b8",
  ambient: "#5eead4",
  sports: "#4ade80",
};

export function genreColor(tags: string[]): string {
  for (const tag of tags) {
    const normalized = displayTag(tag).toLowerCase().replace(/[^a-z0-9]/g, "");
    if (GENRE_PALETTE[normalized]) return GENRE_PALETTE[normalized];
    for (const [key, color] of Object.entries(GENRE_PALETTE)) {
      if (normalized.includes(key) || key.includes(normalized)) return color;
    }
  }
  return "#67e8f9";
}

function mixHex(from: string, to: string, amount: number): string {
  const a = from.replace("#", "");
  const b = to.replace("#", "");
  const channels = [0, 2, 4].map((index) => {
    const start = parseInt(a.slice(index, index + 2), 16);
    const end = parseInt(b.slice(index, index + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

export function activityColor(station: Station): string {
  const bitrate = Math.min(1, Math.max(0, station.bitrate / 320));
  const popularity = Math.min(1, Math.log10(1 + station.clickCount + station.votes * 5) / 5);
  return mixHex("#22d3ee", "#fbbf24", bitrate * 0.6 + popularity * 0.4);
}

export function beaconColor(station: Station, mode: BeaconColorMode, light = false): string {
  let color: string;
  if (mode === "genre") color = genreColor(station.tags);
  else if (mode === "activity") color = activityColor(station);
  else color = station.isOnline ? "#5eead4" : "#38bdf8";
  // Pale markers disappear on the light-theme earth; deepen them for contrast.
  return light ? mixHex(color, "#5b21b6", 0.45) : color;
}

function matchesFilters(
  station: Station,
  options: { genre: string; query: string; favoritesOnly: boolean; favoriteIds: Set<string> },
): boolean {
  if (options.favoritesOnly && !options.favoriteIds.has(station.id)) return false;
  if (options.genre && !station.tags.some((tag) => displayTag(tag) === options.genre)) return false;
  if (options.query) {
    const haystack = [station.name, station.country, station.state, station.language, ...station.tags]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(options.query.toLowerCase())) return false;
  }
  return true;
}

/**
 * Zoom-adaptive level of detail: distant views show regional hubs, close views
 * show individual city stations. Clusters are capped so raycasting stays cheap.
 */
export function clusterStations(
  stations: Station[],
  altitude: number,
  mode: BeaconColorMode,
  options: { genre: string; query: string; favoritesOnly: boolean; favoriteIds: Set<string>; light?: boolean },
): BeaconPoint[] {
  const visible = stations.filter(
    (station) =>
      typeof station.geoLat === "number" &&
      typeof station.geoLng === "number" &&
      !(station.geoLat === 0 && station.geoLng === 0) &&
      matchesFilters(station, options),
  );

  const cell = altitude > 2.4 ? 12 : altitude > 1.6 ? 5 : altitude > 0.9 ? 2 : 0;
  const maxPoints = altitude > 1.6 ? 420 : 900;

  if (cell === 0) {
    return visible
      .slice(0, maxPoints)
      .map((station, index) => ({
        id: station.id || `station-${index}`,
        lat: station.geoLat as number,
        lng: station.geoLng as number,
        count: 1,
        weight: Math.min(1, Math.log10(1 + station.clickCount + station.votes * 4) / 4),
        stations: [station],
        color: beaconColor(station, mode, options.light),
      }));
  }

  const groups = new Map<string, Station[]>();
  for (const station of visible) {
    const lat = station.geoLat as number;
    const lng = station.geoLng as number;
    const key = `${Math.round(lat / cell)}:${Math.round(lng / cell)}`;
    const group = groups.get(key);
    if (group) group.push(station);
    else groups.set(key, [station]);
  }

  const largest = Math.max(1, ...[...groups.values()].map((group) => group.length));
  return [...groups.entries()]
    .map(([key, group]) => {
      const lat = group.reduce((sum, station) => sum + (station.geoLat as number), 0) / group.length;
      const lng = group.reduce((sum, station) => sum + (station.geoLng as number), 0) / group.length;
      const top = [...group].sort((a, b) => b.clickCount - a.clickCount)[0];
      return {
        id: `cluster-${key}`,
        lat,
        lng,
        count: group.length,
        weight: group.length / largest,
        stations: group.slice(0, 8),
        color: beaconColor(top, mode, options.light),
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, maxPoints);
}

export function localTimeAtLongitude(lng: number, now = new Date()): string {
  const offset = Math.round(lng / 15);
  const minutes = ((now.getUTCHours() * 60 + now.getUTCMinutes() + offset * 60) % 1440 + 1440) % 1440;
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins} local · UTC${offset >= 0 ? "+" : ""}${offset}`;
}

/** Approximate subsolar direction for a shader-based day/night terminator. */
export function sunDirection(now = new Date()): { x: number; y: number; z: number } {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0);
  const dayOfYear = (now.getTime() - start) / 86_400_000;
  const declination = (23.44 * Math.sin((2 * Math.PI * (dayOfYear - 81)) / 365) * Math.PI) / 180;
  const longitude = ((180 - now.getUTCHours() * 15 - now.getUTCMinutes() / 4) * Math.PI) / 180;
  const cos = Math.cos(declination);
  return { x: cos * Math.cos(longitude), y: Math.sin(declination), z: cos * Math.sin(longitude) };
}
