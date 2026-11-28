"use client";

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";
import {
  ArrowRight,
  Bookmark,
  Compass,
  Globe2,
  Heart,
  MapPin,
  Minus,
  Moon,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { usePlayer } from "@/components/player/player-provider";
import { displayTag } from "@/lib/normalize";
import {
  REGION_PRESETS,
  clusterStations,
  localTimeAtLongitude,
  sunDirection,
  type BeaconColorMode,
  type BeaconPoint,
} from "@/lib/geo/globe-format";
import {
  joinCountriesToFeatures,
  type CountryFeature,
  type CountryFeatureCollection,
  type CountryStat,
} from "@/lib/geo/country-map";
import type { Station } from "@/types/station";
import { WorldMap } from "./world-map";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

interface GlobeMapProps {
  countries: CountryStat[];
  className?: string;
  showFrame?: boolean;
  /** Hero mode: fewer overlays and lighter geometry, while keeping interaction. */
  compact?: boolean;
}

type FeatureWithStats = CountryFeature & {
  properties: CountryFeature["properties"] & {
    __code: string;
    __name: string;
    __stationCount: number;
    __hasStations: boolean;
  };
};

type LegacyHub = {
  lat: number;
  lng: number;
  code: string;
  name: string;
  stationCount: number;
  weight: number;
};

interface SignalArc {
  id: string;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
}

class GlobeErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function featureCentroid(feature: FeatureWithStats): { lat: number; lng: number } | null {
  const coords: [number, number][] = [];
  const walk = (arr: unknown): void => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === "number" && typeof arr[1] === "number") {
      coords.push([arr[0] as number, arr[1] as number]);
      return;
    }
    for (const item of arr) walk(item);
  };
  walk((feature.geometry as { coordinates?: unknown } | undefined)?.coordinates);
  if (!coords.length) return null;

  let minLng = 180;
  let maxLng = -180;
  let minLat = 90;
  let maxLat = -90;
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  if (maxLng - minLng > 180) return { lat: (minLat + maxLat) / 2, lng: 90 };
  return { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 };
}

function createEarthMaterial() {
  const loader = new THREE.TextureLoader();
  const dayTexture = loader.load("/textures/earth-blue-marble.jpg");
  const nightTexture = loader.load("/textures/earth-night.jpg");
  const topoTexture = loader.load("/textures/earth-topology.png");
  dayTexture.colorSpace = THREE.SRGBColorSpace;
  nightTexture.colorSpace = THREE.SRGBColorSpace;
  topoTexture.colorSpace = THREE.NoColorSpace;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      dayTexture: { value: dayTexture },
      nightTexture: { value: nightTexture },
      topoTexture: { value: topoTexture },
      sunDirection: { value: new THREE.Vector3(0.4, 0.2, 0.9) },
      nightMix: { value: 0.42 },
      lightMode: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D dayTexture;
      uniform sampler2D nightTexture;
      uniform sampler2D topoTexture;
      uniform vec3 sunDirection;
      uniform float nightMix;
      uniform float lightMode;
      varying vec2 vUv;
      varying vec3 vNormalW;

      void main() {
        vec3 day = texture2D(dayTexture, vUv).rgb;
        vec3 night = texture2D(nightTexture, vUv).rgb;
        float relief = texture2D(topoTexture, vUv).r;
        day *= 0.90 + relief * 0.20;

        // Dark theme: gently shift the day map toward cyan and let the
        // terminator reveal real city lights from the night texture.
        day = mix(day, day * vec3(0.78, 0.98, 1.08), 0.35 * (1.0 - lightMode));
        vec3 nightLit = night * 1.75 + vec3(0.014, 0.045, 0.075);
        float sun = dot(normalize(vNormalW), normalize(sunDirection));
        float daylight = smoothstep(-0.22, 0.32, sun);
        vec3 lit = mix(nightLit, day, daylight);
        vec3 surface = mix(day, lit, nightMix);

        // Light theme: a bright, cool cartographic earth that sits cleanly
        // on the pale hero surface while keeping recognisable continents.
        float luma = dot(day, vec3(0.299, 0.587, 0.114));
        vec3 cool = mix(vec3(0.16, 0.34, 0.44), vec3(0.92, 0.97, 1.00), smoothstep(0.04, 0.78, luma));
        surface = mix(surface, cool, lightMode * 0.72);

        // Low-relief areas read as ocean: add a restrained specular glint.
        float ocean = 1.0 - smoothstep(0.35, 0.65, relief);
        vec3 halfVector = normalize(normalize(sunDirection) + vec3(0.0, 0.0, 1.0));
        float specular = pow(max(dot(normalize(vNormalW), halfVector), 0.0), 28.0) * ocean * daylight;
        surface += vec3(0.30, 0.52, 0.66) * specular * (0.45 - lightMode * 0.25);

        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), vec3(0.0, 0.0, 1.0))), 3.0);
        surface += vec3(0.04, 0.32, 0.42) * fresnel * (0.28 - lightMode * 0.16);
        gl_FragColor = vec4(surface, 1.0);
      }
    `,
  });

  return { material, textures: [dayTexture, nightTexture, topoTexture] };
}

export function GlobeMap({ countries, className = "", showFrame = true, compact = false }: GlobeMapProps) {
  const { t } = useI18n();
  const { currentStation, status, favorites, playStation } = usePlayer();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const polygonClickRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const hoverStampRef = useRef(0);
  const flyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);

  const [size, setSize] = useState({ w: 900, h: 520 });
  const [features, setFeatures] = useState<FeatureWithStats[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [stationsLoading, setStationsLoading] = useState(true);
  const [hoverPoint, setHoverPoint] = useState<BeaconPoint | null>(null);
  const [hoverCountry, setHoverCountry] = useState<FeatureWithStats | null>(null);
  const [selected, setSelected] = useState<FeatureWithStats | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failed, setFailed] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isLight, setIsLight] = useState(false);
  const [altitude, setAltitude] = useState(2.25);
  const [colorMode, setColorMode] = useState<BeaconColorMode>("signal");
  const [genreFilter, setGenreFilter] = useState("");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showBorders, setShowBorders] = useState(true);
  const [showGraticules, setShowGraticules] = useState(true);
  const [dayNight, setDayNight] = useState(false);
  const [sunTick, setSunTick] = useState(0);
  const [activePreset, setActivePreset] = useState("global");
  const [mobileControls, setMobileControls] = useState(false);
  const [pulse, setPulse] = useState(0.5);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  const earth = useMemo(() => createEarthMaterial(), []);
  const earthRef = useRef(earth);

  useEffect(() => {
    return () => {
      earth.material.dispose();
      earth.textures.forEach((texture) => texture.dispose());
      if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
    };
  }, [earth]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsLight(root.classList.contains("light"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      setSize({ w: Math.max(320, Math.floor(r.width)), h: Math.max(280, Math.floor(r.height)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/world-countries.geojson")
      .then((r) => r.json())
      .then((data: CountryFeatureCollection) => {
        if (cancelled) return;
        setFeatures(joinCountriesToFeatures(data.features || [], countries) as FeatureWithStats[]);
      })
      .catch(() => {
        if (!cancelled) setFeatures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [countries]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/globe/stations?limit=600", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load geocoded stations");
        return r.json();
      })
      .then((data: { stations?: Station[] }) => {
        if (!cancelled()) setStations(Array.isArray(data.stations) ? data.stations : []);
      })
      .catch(() => {
        if (!cancelled()) setStations([]);
      })
      .finally(() => {
        if (!cancelled()) setStationsLoading(false);
      });
    let disposed = false;
    function cancelled() {
      return disposed;
    }
    return () => {
      disposed = true;
      controller.abort();
    };
  }, []);

  // Only reuse an already-granted geolocation permission; never prompt.
  useEffect(() => {
    let cancelled = false;
    const permissions = navigator.permissions;
    if (!permissions?.query) return;
    permissions
      .query({ name: "geolocation" })
      .then((result) => {
        if (cancelled || result.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          (position) => setUserCoords({ lat: position.coords.latitude, lng: position.coords.longitude }),
          () => undefined,
          { timeout: 5000, maximumAge: 600_000 },
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setSunTick((value) => value + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const material = earthRef.current.material;
    const direction = sunDirection(new Date(sunTick * 60_000 + Date.now()));
    material.uniforms.sunDirection.value.set(direction.x, direction.y, direction.z);
    material.uniforms.nightMix.value = isLight ? 0 : dayNight ? 0.85 : 0.42;
    material.uniforms.lightMode.value = isLight ? 1 : 0;
  }, [dayNight, isLight, sunTick]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls?.() as
      | { autoRotate?: boolean; autoRotateSpeed?: number; enableZoom?: boolean; enablePan?: boolean; enableDamping?: boolean; dampingFactor?: number }
      | undefined;
    if (!controls) return;
    controls.autoRotate = autoRotate && !reducedMotion && !isInteracting;
    controls.autoRotateSpeed = 0.28;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
  }, [autoRotate, globeReady, isInteracting, reducedMotion]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g || !globeReady) return;
    const controls = g.controls?.() as { addEventListener?: (type: string, listener: () => void) => void; removeEventListener?: (type: string, listener: () => void) => void } | undefined;
    if (!controls?.addEventListener) return;
    let last = 0;
    const update = () => {
      const now = Date.now();
      if (now - last < 120) return;
      last = now;
      const pov = g.pointOfView() as { altitude?: number } | undefined;
      if (typeof pov?.altitude === "number") setAltitude(pov.altitude);
    };
    controls.addEventListener("change", update);
    return () => controls.removeEventListener?.("change", update);
  }, [globeReady]);

  useEffect(() => {
    if (status !== "playing" || reducedMotion) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 90) {
        last = now;
        const seconds = now / 1000;
        const value = (Math.sin(seconds * 2.1) + 1) / 2 * 0.62 + (Math.sin(seconds * 5.3) + 1) / 2 * 0.38;
        setPulse(value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, status]);

  const maxStations = useMemo(() => Math.max(1, ...countries.map((c) => c.stationCount)), [countries]);
  const favoriteIds = useMemo(() => new Set(favorites.map((station) => station.id)), [favorites]);

  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const station of stations) {
      for (const tag of station.tags.slice(0, 3)) {
        const label = displayTag(tag);
        if (!label) continue;
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([label]) => label);
  }, [stations]);

  const filteredStations = useMemo(
    () =>
      stations.filter(
        (station) =>
          (!favoritesOnly || favoriteIds.has(station.id)) &&
          (!genreFilter || station.tags.some((tag) => displayTag(tag) === genreFilter)) &&
          (!query ||
            [station.name, station.country, station.state, ...station.tags]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [favoriteIds, favoritesOnly, genreFilter, query, stations],
  );

  const clusterPoints = useMemo(
    () => clusterStations(stations, altitude, colorMode, { genre: genreFilter, query, favoritesOnly, favoriteIds, light: isLight }),
    [altitude, colorMode, favoriteIds, favoritesOnly, genreFilter, isLight, query, stations],
  );

  const countryCentroid = useMemo(() => {
    const code = currentStation?.countryCode?.toUpperCase();
    if (!code) return null;
    const feature = features.find((f) => f.properties.__code === code);
    return feature ? featureCentroid(feature) : null;
  }, [currentStation?.countryCode, features]);

  const activePoint = useMemo<BeaconPoint | null>(() => {
    if (!currentStation) return null;
    const lat = typeof currentStation.geoLat === "number" && currentStation.geoLat !== 0 ? currentStation.geoLat : countryCentroid?.lat;
    const lng = typeof currentStation.geoLng === "number" && currentStation.geoLng !== 0 ? currentStation.geoLng : countryCentroid?.lng;
    if (typeof lat !== "number" || typeof lng !== "number") return null;
    return {
      id: `active-${currentStation.id}`,
      lat,
      lng,
      count: 1,
      weight: 1,
      stations: [currentStation],
      color: isLight ? "#92400e" : status === "playing" ? "#fbbf24" : "#f59e0b",
      active: true,
    };
  }, [countryCentroid, currentStation, isLight, status]);

  const points = useMemo(() => {
    const regular = clusterPoints.filter((point) => point.id !== activePoint?.id);
    return activePoint ? [...regular, activePoint] : regular;
  }, [activePoint, clusterPoints]);

  const hubs = useMemo<LegacyHub[]>(() => {
    if (!features.length) return [];
    const byCode = new Map(countries.map((c) => [c.code.toUpperCase(), c]));
    const points: LegacyHub[] = [];
    for (const feature of features) {
      const code = feature.properties.__code;
      const stat = code ? byCode.get(code) : undefined;
      if (!stat || stat.stationCount <= 0) continue;
      const centroid = featureCentroid(feature);
      if (!centroid) continue;
      points.push({
        ...centroid,
        code,
        name: stat.name,
        stationCount: stat.stationCount,
        weight: Math.min(1, stat.stationCount / maxStations),
      });
    }
    return points.sort((a, b) => b.stationCount - a.stationCount).slice(0, 28);
  }, [countries, features, maxStations]);

  const fallbackPoints = useMemo<BeaconPoint[]>(
    () =>
      hubs.map((hub) => ({
        id: `hub-${hub.code}`,
        lat: hub.lat,
        lng: hub.lng,
        count: hub.stationCount,
        weight: hub.weight,
        stations: [],
        color: isLight ? "#6d28d9" : "#67e8f9",
      })),
    [hubs, isLight],
  );

  // The hero keeps the same real stations but caps geometry for cheaper frames.
  const displayPoints = (points.length > 0 ? points : fallbackPoints).slice(0, compact ? 180 : undefined);

  const arcs = useMemo<SignalArc[]>(() => {
    if (!activePoint || compact) return [];
    const from = activePoint.stations[0];
    const primaryTag = from?.tags?.[0] ? displayTag(from.tags[0]) : "";
    const related = filteredStations
      .filter(
        (station) =>
          station.id !== from?.id &&
          typeof station.geoLat === "number" &&
          typeof station.geoLng === "number" &&
          (!primaryTag || station.tags.some((tag) => displayTag(tag) === primaryTag)),
      )
      .slice(0, 2);
    const targets: { lat: number; lng: number; id: string }[] = userCoords
      ? [{ ...userCoords, id: "listener" }]
      : related.map((station) => ({ lat: station.geoLat as number, lng: station.geoLng as number, id: station.id }));
    return targets.map((target) => ({
      id: `${activePoint.id}-${target.id}`,
      startLat: activePoint.lat,
      startLng: activePoint.lng,
      endLat: target.lat,
      endLng: target.lng,
      color: isLight ? "#6d28d9" : status === "playing" ? "#fbbf24" : "#38bdf8",
    }));
  }, [activePoint, compact, filteredStations, isLight, status, userCoords]);

  const rings = useMemo(() => {
    const top = displayPoints.filter((point) => !point.active).slice(0, compact ? 1 : 4);
    return activePoint ? [...top, activePoint] : top;
  }, [activePoint, compact, displayPoints]);

  const labels = useMemo(() => {
    const top = hubs.slice(0, compact ? 3 : 10).map((hub) => ({
      lat: hub.lat,
      lng: hub.lng,
      text: hub.name,
      size: 0.7 + hub.weight * 0.55,
      color: isLight ? "rgba(11, 23, 40, 0.82)" : "rgba(226, 232, 240, 0.82)",
      code: hub.code,
    }));
    if (activePoint && !top.some((label) => label.code === currentStation?.countryCode?.toUpperCase())) {
      top.push({
        lat: activePoint.lat,
        lng: activePoint.lng,
        text: currentStation?.name ?? "Now playing",
        size: 0.95,
        color: isLight ? "rgba(146, 64, 14, 0.95)" : "rgba(251, 191, 36, 0.95)",
        code: currentStation?.countryCode?.toUpperCase() ?? "",
      });
    }
    return top;
  }, [activePoint, compact, currentStation?.countryCode, currentStation?.name, hubs, isLight]);

  const flyTo = useCallback((lat: number, lng: number, altitudeTarget = 1.35) => {
    const g = globeRef.current;
    if (!g) return;
    setIsInteracting(true);
    g.pointOfView({ lat, lng, altitude: altitudeTarget }, 1400);
    if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
    flyTimerRef.current = setTimeout(() => setIsInteracting(false), 1700);
  }, []);

  useEffect(() => {
    if (activePoint) flyTo(activePoint.lat, activePoint.lng, 1.3);
  }, [activePoint, flyTo]);

  const adjustAltitude = (delta: number) => {
    const g = globeRef.current;
    if (!g) return;
    const pov = g.pointOfView() as { lat: number; lng: number; altitude: number };
    const next = Math.min(4, Math.max(0.65, pov.altitude + delta));
    g.pointOfView({ ...pov, altitude: next }, 400);
    setAltitude(next);
  };

  const resetView = () => {
    setSelected(null);
    setActivePreset("global");
    flyTo(REGION_PRESETS[0].lat, REGION_PRESETS[0].lng, REGION_PRESETS[0].altitude);
  };

  const capRgb = isLight ? "109, 40, 217" : "56, 201, 232";
  const accentRgb = isLight ? "180, 83, 9" : "251, 191, 36";
  const hoverRgb = isLight ? "139, 92, 246" : "45, 212, 191";

  const polygonCapColor = (item: object) => {
    const feature = item as FeatureWithStats;
    const code = feature.properties.__code;
    if (selected?.properties.__code === code) return `rgba(${accentRgb}, 0.72)`;
    if (hoverCountry?.properties.__code === code || hoverPoint?.id === `hub-${code}`) return `rgba(${hoverRgb}, 0.55)`;
    if (currentStation?.countryCode?.toUpperCase() === code) return `rgba(${accentRgb}, 0.26)`;
    if (feature.properties.__hasStations) {
      const ratio = Math.min(1, feature.properties.__stationCount / maxStations);
      return `rgba(${capRgb}, ${(0.12 + ratio * 0.34).toFixed(3)})`;
    }
    return "rgba(148, 163, 184, 0.06)";
  };

  const polygonSideColor = (item: object) => {
    const feature = item as FeatureWithStats;
    const code = feature.properties.__code;
    if (selected?.properties.__code === code) return `rgba(${accentRgb}, 0.26)`;
    if (hoverCountry?.properties.__code === code) return `rgba(${hoverRgb}, 0.16)`;
    return `rgba(${capRgb}, 0.04)`;
  };

  const onPolygonClick = (item: object) => {
    const feature = item as FeatureWithStats;
    if (!feature.properties.__code) return;
    polygonClickRef.current = true;
    window.setTimeout(() => {
      polygonClickRef.current = false;
    }, 0);
    setSelected(feature);
    const centroid = featureCentroid(feature);
    if (centroid) flyTo(centroid.lat, centroid.lng, 1.6);
  };

  const onPointClick = (item: object) => {
    const point = item as BeaconPoint;
    if (point.active) {
      void playStation(point.stations[0]);
      return;
    }
    if (point.count > 1) {
      flyTo(point.lat, point.lng, Math.max(0.85, altitude * 0.55));
      return;
    }
    const station = point.stations[0];
    if (!station) {
      const feature = features.find((f) => f.properties.__code === point.id.replace("hub-", ""));
      if (feature) onPolygonClick(feature);
      return;
    }
    polygonClickRef.current = true;
    window.setTimeout(() => {
      polygonClickRef.current = false;
    }, 0);
    void playStation(station);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    pointerRef.current = { x, y };
    setPointer({ x, y });
    if (parallaxRef.current) {
      const dx = (x / rect.width - 0.5) * 14;
      const dy = (y / rect.height - 0.5) * 10;
      parallaxRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
  };

  const handlePointHover = (item: object | null) => {
    const now = Date.now();
    if (now - hoverStampRef.current < 90) return;
    hoverStampRef.current = now;
    setIsInteracting(Boolean(item));
    setHoverCountry(null);
    setHoverPoint(item ? (item as BeaconPoint) : null);
  };

  const spinRandom = () => {
    const pool = filteredStations.length ? filteredStations : stations;
    if (!pool.length) return;
    const station = pool[Math.floor(Math.random() * pool.length)];
    void playStation(station);
  };

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const ok = Boolean(
        window.WebGLRenderingContext &&
          (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")),
      );
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- one-time WebGL capability check */
      if (!ok) setFailed(true);
    } catch {
      setFailed(true);
    }
  }, []);

  if (failed) return <WorldMap countries={countries} />;

  const hoveredStation = hoverPoint?.stations[0] ?? null;
  const hoveredCode = hoverPoint?.id.startsWith("hub-") ? hoverPoint.id.replace("hub-", "") : null;
  const hoveredCountryFeature = hoverCountry ?? (hoveredCode ? features.find((f) => f.properties.__code === hoveredCode) ?? null : null);
  const selectedStat = selected ? countries.find((c) => c.code.toUpperCase() === selected.properties.__code) : null;
  const selectedCount = selectedStat?.stationCount ?? selected?.properties.__stationCount ?? 0;
  const rank = selected ? countries.findIndex((c) => c.code.toUpperCase() === selected.properties.__code) : -1;
  const share = maxStations > 0 ? Math.round((selectedCount / maxStations) * 100) : 0;
  const isNowPlayingCountry = Boolean(selected && currentStation?.countryCode?.toUpperCase() === selected.properties.__code);
  const hasHeight = /\bh-\S+/.test(className);
  const hasMinHeight = /\bmin-h-\S+/.test(className);
  const cardLeft = Math.max(8, Math.min(pointer.x + 18, size.w - 330));
  const cardTop = Math.max(8, Math.min(pointer.y + 18, size.h - 240));

  const hudControls = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {(["signal", "genre", "activity"] as BeaconColorMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setColorMode(mode)}
            aria-pressed={colorMode === mode}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              colorMode === mode ? "bg-primary-soft text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {mode === "signal" ? "Signal" : mode === "genre" ? "Genre" : "Bitrate"}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="sr-only">Filter beacons by genre</span>
        <select
          value={genreFilter}
          onChange={(event) => setGenreFilter(event.target.value)}
          className="w-full rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-xs text-foreground backdrop-blur focus:border-primary focus:outline-none"
        >
          <option value="">All genres</option>
          {genres.map((genre) => (
            <option key={genre} value={genre}>{genre}</option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 backdrop-blur">
        <Search size={13} className="text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Filter stations on the globe</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter beacons (Ctrl+K for site search)"
          className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear beacon filter" className="text-muted-foreground hover:text-foreground">
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </label>

      <div className="flex flex-wrap gap-1.5">
        {[
          { label: "Favorites only", active: favoritesOnly, onClick: () => setFavoritesOnly((v) => !v), icon: Heart },
          { label: "Auto-rotate", active: autoRotate, onClick: () => setAutoRotate((v) => !v), icon: Compass },
          { label: "Borders", active: showBorders, onClick: () => setShowBorders((v) => !v), icon: Globe2 },
          { label: "Grid", active: showGraticules, onClick: () => setShowGraticules((v) => !v), icon: SlidersHorizontal },
          { label: dayNight ? "Night" : "Dusk", active: dayNight, onClick: () => setDayNight((v) => !v), icon: dayNight ? Moon : Sun },
        ].map(({ label, active, onClick, icon: Icon }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active ? "border-primary/40 bg-primary-soft text-primary" : "border-border/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={11} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={spinRandom}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Shuffle size={14} aria-hidden="true" /> Spin the globe
      </button>
      <p className="text-[10px] leading-relaxed text-muted-foreground">
        {stationsLoading ? "Loading live beacons…" : `${filteredStations.length.toLocaleString()} stations with coordinates · ${displayPoints.length.toLocaleString()} visible hubs`}
      </p>
    </div>
  );

  return (
    <div className={`${hasHeight ? "" : "h-full"} ${hasMinHeight ? "" : "min-h-[320px]"} ${className}`.trim()}>
      <div
        ref={containerRef}
        className={`relative h-full min-h-[320px] overflow-hidden rounded-2xl shadow-none ${
          isLight
            ? "bg-[radial-gradient(ellipse_80%_60%_at_50%_40%,color-mix(in_srgb,var(--color-primary)_10%,white),transparent_62%)]"
            : compact
              ? "bg-transparent"
              : "bg-[var(--ew-globe-bg)]"
        } ${showFrame ? "border border-border/50" : ""}`.trim()}
        onPointerMove={handlePointerMove}
        onPointerEnter={() => setIsInteracting(true)}
        onPointerLeave={() => {
          setIsInteracting(false);
          setHoverPoint(null);
          setHoverCountry(null);
        }}
      >
        {!compact && (
          <div ref={parallaxRef} className={`pointer-events-none absolute inset-[-3%] ${isLight ? "opacity-25" : "opacity-70"} transition-transform duration-200`} aria-hidden="true">
            <div className="absolute inset-0 bg-[url('/globe/starfield.svg')] bg-cover bg-center opacity-60" />
            <div className="absolute inset-0 bg-[url('/globe/starfield.svg')] bg-[length:140%_140%] bg-[position:30%_20%] opacity-25 blur-[1px]" />
          </div>
        )}
        {!compact && !isLight && <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(circle_at_50%_50%,transparent_40%,rgba(0,0,0,0.45)_100%)]" aria-hidden="true" />}
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-[2] h-[62%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.13),transparent_65%)] blur-2xl" aria-hidden="true" />

        <div className="pointer-events-none absolute left-4 top-4 z-10 flex max-w-[calc(100%-7rem)] flex-col gap-2">
          <div className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-[var(--ew-glass)] px-3 py-1.5 text-xs text-foreground-muted backdrop-blur-xl">
            <Globe2 size={14} className="text-primary" aria-hidden="true" />
            <span>{t("interactiveGlobe")}</span>
            <span className="hidden text-muted-foreground/70 sm:inline">• Drag to explore</span>
          </div>
          {currentStation && (
            <button
              type="button"
              onClick={() => {
                if (activePoint) flyTo(activePoint.lat, activePoint.lng, 1.2);
              }}
              className="pointer-events-auto inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-amber-400/30 bg-[var(--ew-glass)] px-3 py-1.5 text-left text-xs text-foreground backdrop-blur-xl transition hover:bg-[var(--ew-glass-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Now playing: ${currentStation.name}. Focus on globe`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${status === "playing" ? "bg-amber-400 animate-pulse" : "bg-amber-400/60"}`} aria-hidden="true" />
              <span className="truncate">
                <span className={`font-medium ${isLight ? "text-amber-700" : "text-amber-300"}`}>{status === "playing" || status === "loading" ? "Now playing" : "Paused"}</span>
                <span className="text-muted-foreground"> · {currentStation.name}</span>
              </span>
            </button>
          )}
          {features.length > 0 && (
            <label className="pointer-events-auto inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-border bg-[var(--ew-glass)] px-3 py-1.5 text-xs text-foreground backdrop-blur-xl">
              <span className="sr-only">Jump to country</span>
              <select
                data-testid="globe-country-select"
                value={selected?.properties.__code ?? ""}
                onChange={(event) => {
                  const code = event.target.value;
                  if (!code) {
                    setSelected(null);
                    return;
                  }
                  const feature = features.find((f) => f.properties.__code === code);
                  if (feature) {
                    setSelected(feature);
                    const centroid = featureCentroid(feature);
                    if (centroid) flyTo(centroid.lat, centroid.lng, 1.6);
                  }
                }}
                className="max-w-[220px] bg-transparent text-xs text-foreground outline-none"
                aria-label="Jump to country on globe"
              >
                <option value="">Jump to country…</option>
                {[...countries]
                  .filter((c) => features.some((f) => f.properties.__code === c.code.toUpperCase()))
                  .sort((a, b) => b.stationCount - a.stationCount)
                  .slice(0, 120)
                  .map((c) => (
                    <option key={c.code} value={c.code.toUpperCase()}>{c.name}</option>
                  ))}
              </select>
            </label>
          )}
        </div>

        <div className="pointer-events-auto absolute right-4 top-4 z-10 flex flex-col gap-2">
          <button type="button" onClick={() => adjustAltitude(-0.35)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[var(--ew-glass)] text-foreground-muted backdrop-blur-xl transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Zoom in">
            <Plus size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => adjustAltitude(0.35)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[var(--ew-glass)] text-foreground-muted backdrop-blur-xl transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Zoom out">
            <Minus size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={resetView} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[var(--ew-glass)] text-foreground-muted backdrop-blur-xl transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Reset globe view">
            <RotateCcw size={15} aria-hidden="true" />
          </button>
          {!compact && (
            <button type="button" onClick={() => setMobileControls((v) => !v)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[var(--ew-glass)] text-foreground-muted backdrop-blur-xl transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden" aria-label="Toggle globe controls" aria-expanded={mobileControls}>
              <SlidersHorizontal size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {!globeReady && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="rounded-full border border-border bg-[var(--ew-glass)] px-4 py-2 text-sm text-foreground-muted backdrop-blur-xl">
              Loading globe…
            </div>
          </div>
        )}

        <GlobeErrorBoundary fallback={<WorldMap countries={countries} />}>
          <Globe
            ref={globeRef}
            width={size.w}
            height={size.h}
            backgroundColor="rgba(0,0,0,0)"
            backgroundImageUrl={compact || isLight ? null : "/globe/starfield.svg"}
            globeImageUrl={null}
            globeMaterial={earth.material}
            bumpImageUrl={null}
            atmosphereColor={isLight ? "#7dd3fc" : "#67dff3"}
            atmosphereAltitude={dayNight ? 0.26 : 0.2}
            showGraticules={showGraticules}
            animateIn={!reducedMotion}
            polygonsData={showBorders ? features : []}
            polygonCapColor={polygonCapColor}
            polygonSideColor={polygonSideColor}
            polygonStrokeColor={(item: object) => {
              const feature = item as FeatureWithStats;
              const code = feature.properties.__code;
              if (selected?.properties.__code === code) return `rgba(${accentRgb},0.95)`;
              if (hoverCountry?.properties.__code === code) return `rgba(${hoverRgb},0.8)`;
              if (currentStation?.countryCode?.toUpperCase() === code) return `rgba(${accentRgb},0.65)`;
              return isLight ? "rgba(109,40,217,0.22)" : "rgba(186,230,253,0.12)";
            }}
            polygonAltitude={(item: object) => {
              const feature = item as FeatureWithStats;
              const code = feature.properties.__code;
              if (selected?.properties.__code === code) return 0.045;
              if (hoverCountry?.properties.__code === code) return 0.026;
              if (currentStation?.countryCode?.toUpperCase() === code) return 0.02;
              return feature.properties.__hasStations ? 0.012 : 0.006;
            }}
            polygonLabel={() => ""}
            onPolygonHover={(item: object | null) => {
              setHoverCountry(item ? (item as FeatureWithStats) : null);
              if (item) setHoverPoint(null);
            }}
            onPolygonClick={onPolygonClick}
            onGlobeClick={() => {
              if (polygonClickRef.current) return;
              setSelected(null);
            }}
            polygonsTransitionDuration={250}
            pointsData={displayPoints}
            pointsMerge={displayPoints.length > 80}
            pointLat={(item: object) => (item as BeaconPoint).lat}
            pointLng={(item: object) => (item as BeaconPoint).lng}
            pointAltitude={(item: object) => {
              const point = item as BeaconPoint;
              if (point.active) return 0.08 + pulse * 0.12;
              return 0.02 + point.weight * 0.07;
            }}
            pointRadius={(item: object) => {
              const point = item as BeaconPoint;
              if (point.active) return 0.75 + pulse * 0.35;
              return 0.16 + point.weight * 0.5;
            }}
            pointColor={(item: object) => {
              const point = item as BeaconPoint;
              if (point.active) {
                return isLight
                  ? status === "playing" ? "rgba(180,83,9,0.98)" : "rgba(180,83,9,0.72)"
                  : status === "playing" ? "rgba(251,191,36,0.98)" : "rgba(245,158,11,0.75)";
              }
              if (selected?.properties.__code === point.id.replace("hub-", "")) return `rgba(${accentRgb},0.95)`;
              return point.color;
            }}
            pointLabel={() => ""}
            onPointHover={handlePointHover}
            onPointClick={onPointClick}
            ringLat={(item: object) => (item as BeaconPoint).lat}
            ringLng={(item: object) => (item as BeaconPoint).lng}
            ringsData={rings}
            ringColor={(item: object) => {
              const point = item as BeaconPoint;
              if (point.active) {
                return (value: number) => `rgba(${accentRgb}, ${Math.max(0, (status === "playing" ? 0.85 : 0.5) * (1 - value))})`;
              }
              return (value: number) => `rgba(${capRgb}, ${Math.max(0, 0.45 * (1 - value))})`;
            }}
            ringMaxRadius={(item: object) => {
              const point = item as BeaconPoint;
              if (point.active) return 3.2 + pulse * 4.5;
              return 1.2 + point.weight * 2.6;
            }}
            ringPropagationSpeed={(item: object) => ((item as BeaconPoint).active ? 1.8 + pulse : 1.25)}
            ringRepeatPeriod={(item: object) => ((item as BeaconPoint).active ? 1100 : 2400)}
            arcsData={arcs}
            arcStartLat={(item: object) => (item as SignalArc).startLat}
            arcStartLng={(item: object) => (item as SignalArc).startLng}
            arcEndLat={(item: object) => (item as SignalArc).endLat}
            arcEndLng={(item: object) => (item as SignalArc).endLng}
            arcColor={(item: object) => {
              const arc = item as SignalArc;
              return [arc.color, `${arc.color}22`];
            }}
            arcStroke={0.55}
            arcAltitudeAutoScale={0.35}
            arcDashLength={0.32}
            arcDashGap={1.1}
            arcDashAnimateTime={status === "playing" ? 1700 : 4200}
            labelsData={labels}
            labelLat={(item: object) => (item as { lat: number }).lat}
            labelLng={(item: object) => (item as { lng: number }).lng}
            labelText={(item: object) => (item as { text: string }).text}
            labelSize={(item: object) => (item as { size: number }).size}
            labelColor={(item: object) => (item as { color: string }).color}
            labelAltitude={0.03}
            labelDotRadius={0.2}
            labelIncludeDot={false}
            labelResolution={2}
            onGlobeReady={() => {
              // The child can fire before this parent finishes mounting.
              requestAnimationFrame(() => {
                if (mountedRef.current) setGlobeReady(true);
              });
              const g = globeRef.current;
              if (!g) return;
              g.pointOfView({ lat: REGION_PRESETS[0].lat, lng: REGION_PRESETS[0].lng, altitude: REGION_PRESETS[0].altitude }, 0);
              // Cap device pixel ratio so high-density phones do not render a
              // needlessly expensive frame buffer.
              g.renderer?.()?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
              const controls = g.controls?.() as { autoRotate?: boolean; autoRotateSpeed?: number; enablePan?: boolean } | undefined;
              if (controls) {
                controls.autoRotate = autoRotate && !reducedMotion;
                controls.autoRotateSpeed = 0.28;
                controls.enablePan = false;
              }
            }}
          />
        </GlobeErrorBoundary>

        {!compact && <div className="pointer-events-none absolute bottom-24 left-4 z-10 hidden rounded-xl border border-border/60 bg-[var(--ew-glass)] px-3 py-2.5 text-[11px] text-muted-foreground backdrop-blur-xl lg:block">
          <p className="mb-1.5 font-medium text-foreground/80">
            {countries.filter((c) => c.stationCount > 0).length.toLocaleString()} countries · {stations.length.toLocaleString()} live beacons
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-cyan-300" aria-hidden="true" />Audible hubs</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-300" aria-hidden="true" />Now playing</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-300" aria-hidden="true" />Genre colors</span>
          </div>
        </div>}

        {!compact && <div className="pointer-events-auto absolute left-1/2 top-16 z-10 flex max-w-[calc(100%-8rem)] -translate-x-1/2 gap-1.5 overflow-x-auto rounded-full border border-border/60 bg-[var(--ew-glass)] p-1 backdrop-blur-xl">
          {REGION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setActivePreset(preset.id);
                flyTo(preset.lat, preset.lng, preset.altitude);
              }}
              aria-pressed={activePreset === preset.id}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                activePreset === preset.id ? "bg-primary-soft text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>}

        {!compact && <div className="pointer-events-auto absolute right-4 top-44 z-10 hidden w-64 rounded-xl border border-border/60 bg-[var(--ew-glass)] p-3 text-foreground backdrop-blur-xl lg:block">
          {hudControls}
        </div>}

        {!compact && mobileControls && (
          <div className="pointer-events-auto absolute inset-x-3 top-28 z-30 rounded-2xl border border-border/70 bg-[var(--ew-glass)] p-3 backdrop-blur-2xl lg:hidden">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground">Globe controls</p>
              <button type="button" onClick={() => setMobileControls(false)} aria-label="Close globe controls" className="rounded-full p-1 text-muted-foreground hover:text-foreground">
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            {hudControls}
          </div>
        )}

        {hoverPoint && (hoveredStation || hoveredCountryFeature) && (
          <div
            className="pointer-events-auto absolute z-30 w-[min(20rem,calc(100%-2rem))] rounded-xl border border-primary/25 bg-[var(--ew-glass)] p-3 text-foreground shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
            style={{ left: cardLeft, top: cardTop }}
          >
            {hoveredStation ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                      <Radio size={11} aria-hidden="true" /> Live beacon
                    </p>
                    <h4 className="mt-1 truncate font-display text-sm font-semibold">{hoveredStation.name}</h4>
                    <p className="truncate text-xs text-muted-foreground">
                      {[hoveredStation.state, hoveredStation.country].filter(Boolean).join(", ") || "Worldwide"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-muted-foreground">
                    {localTimeAtLongitude(hoveredStation.geoLng ?? 0)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {hoveredStation.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-foreground-muted">{displayTag(tag)}</span>
                  ))}
                  {hoveredStation.codec && <span className="rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-foreground-muted">{hoveredStation.codec}</span>}
                  {hoveredStation.bitrate > 0 && <span className="rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-foreground-muted">{hoveredStation.bitrate} kbps</span>}
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void playStation(hoveredStation)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Sparkles size={13} aria-hidden="true" /> Play station
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const feature = features.find((f) => f.properties.__code === hoveredStation.countryCode?.toUpperCase());
                      if (feature) onPolygonClick(feature);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs text-foreground-muted transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <MapPin size={12} aria-hidden="true" /> Country
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                  <Globe2 size={11} aria-hidden="true" /> Country hub
                </p>
                <h4 className="mt-1 font-display text-sm font-semibold">{hoveredCountryFeature?.properties.__name}</h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(hoverPoint?.count ?? 0).toLocaleString()} stations · {localTimeAtLongitude(hoverPoint?.lng ?? 0)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const code = hoveredCountryFeature?.properties.__code;
                    if (code) router.push(`/?country=${encodeURIComponent(code)}`);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Explore country <ArrowRight size={12} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        )}

        {selected && (
          <div className="absolute bottom-24 left-4 right-4 z-20 rounded-xl border border-border bg-[var(--ew-glass)] p-4 text-foreground shadow-[0_18px_50px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:left-auto sm:right-4 sm:w-[22rem]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                  <MapPin size={14} aria-hidden="true" /> {t("selectedCountry")}
                </p>
                <h3 className="mt-1 truncate font-display text-xl font-bold">{selected.properties.__name}</h3>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Radio size={14} aria-hidden="true" /> {selectedCount.toLocaleString()} {t("stations")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full p-1.5 text-muted-foreground transition hover:bg-foreground/[0.08] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t("clearSelection")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-border/70 bg-foreground/[0.02] px-3 py-2">
                <p className="text-muted-foreground">Global rank</p>
                <p className="mt-0.5 font-semibold text-foreground">{rank >= 0 ? `#${rank + 1}` : "—"}</p>
              </div>
              <div className="rounded-lg border border-border/70 bg-foreground/[0.02] px-3 py-2">
                <p className="text-muted-foreground">Local time</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {localTimeAtLongitude(featureCentroid(selected)?.lng ?? 0)}
                </p>
              </div>
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden="true">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-amber-300" style={{ width: `${Math.max(8, Math.min(100, share))}%` }} />
            </div>

            {isNowPlayingCountry && currentStation && (
              <div className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/[0.07] px-3 py-2.5">
                <p className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${isLight ? "text-amber-700" : "text-amber-300"}`}>
                  {status === "playing" || status === "loading" ? "Now playing here" : "Paused here"}
                </p>
                <p className="mt-1 truncate text-sm font-medium text-foreground">{currentStation.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {[currentStation.language, currentStation.codec, currentStation.bitrate ? `${currentStation.bitrate} kbps` : null]
                    .filter(Boolean)
                    .join(" · ") || currentStation.country}
                </p>
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const code = selected.properties.__code;
                  if (code) router.push(`/?country=${encodeURIComponent(code)}`);
                }}
                className="inline-flex flex-1 items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("browseStations")}
              </button>
              <button
                type="button"
                onClick={resetView}
                className="inline-flex items-center justify-center rounded-full border border-border bg-foreground/[0.03] px-4 py-2 text-sm font-medium text-foreground transition hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {!compact && (
          <div className="pointer-events-none absolute bottom-24 right-3 z-10 text-[10px] text-muted-foreground/70 lg:hidden">
            <Bookmark size={11} className="mr-1 inline" aria-hidden="true" /> Tap the slider to tune layers
          </div>
        )}
      </div>
    </div>
  );
}
