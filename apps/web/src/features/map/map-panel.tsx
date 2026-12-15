import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Navigation, Plus, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { CityDetails } from "@atmos/contracts";
import { getMapboxToken } from "../../config/mapbox";
import { cityDetailsQueryOptions } from "../../query/city";
import { useLocationStore } from "../../store/location";
import { Button } from "../../components/ui/button";
import { IconButton } from "../../components/ui/icon-button";
import type { Map as MapboxMap, Marker as MapboxMarker } from "mapbox-gl";

export const CITY_ZOOM = 11;
const MAP_STYLE = "mapbox://styles/mapbox/dark-v11";

type MapStatus = "loading" | "ready" | "failed";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-bg/80 p-4 text-center text-sm text-muted">
      {children}
    </div>
  );
}

/**
 * Interactive map of the weather-confirmed active city. All failures stay inside this panel;
 * it never changes the active city or requests weather.
 */
export function MapPanel() {
  const token = getMapboxToken();
  const active = useLocationStore((s) => s.activeLocation);
  const detailsQuery = useQuery(cityDetailsQueryOptions(active?.id, Boolean(token)));
  // Only coordinates that belong to the current active city are ever used.
  const city: CityDetails | undefined = active && detailsQuery.data?.id === active.id ? detailsQuery.data : undefined;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<MapboxMarker | null>(null);
  const lastCityId = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [tileError, setTileError] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const markerButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const cityRef = useRef(city);
  cityRef.current = city;

  // One live map instance per mount (and per explicit retry); everything is released on cleanup.
  useEffect(() => {
    if (!token || !containerRef.current) return;
    let disposed = false;
    let map: MapboxMap | undefined;
    let observer: ResizeObserver | undefined;
    setStatus("loading");
    setTileError(false);

    (async () => {
      try {
        const [{ default: mapboxgl }] = await Promise.all([
          import("mapbox-gl"),
          import("mapbox-gl/dist/mapbox-gl.css"),
        ]);
        if (disposed || !containerRef.current) return;
        const current = cityRef.current;
        map = new mapboxgl.Map({
          container: containerRef.current,
          accessToken: token,
          style: MAP_STYLE,
          center: current ? [current.longitude, current.latitude] : [0, 20],
          zoom: current ? CITY_ZOOM : 1,
        });
        mapRef.current = map;
        let loaded = false;
        map.on("load", () => {
          if (disposed) return;
          loaded = true;
          setStatus("ready");
        });
        map.on("error", () => {
          if (disposed) return;
          // Before the first load this is a provider failure; afterwards just a tile hiccup.
          if (loaded) setTileError(true);
          else setStatus("failed");
        });
        map.on("moveend", () => !disposed && setTileError(false));
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(() => map?.resize());
          observer.observe(containerRef.current);
        }
      } catch {
        if (!disposed) setStatus("failed");
      }
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      map?.remove();
      mapRef.current = null;
      lastCityId.current = undefined;
    };
  }, [token, attempt]);

  // Follow the confirmed city: one marker, camera reset to the city.
  const lat = city?.latitude;
  const lng = city?.longitude;
  const cityId = city?.id;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    if (cityId === undefined || lat === undefined || lng === undefined) {
      // Coordinates for the active city are not available (yet): never show another city's marker.
      markerRef.current?.remove();
      markerRef.current = null;
      setDetailsOpen(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { default: mapboxgl } = await import("mapbox-gl");
      if (cancelled || mapRef.current !== map) return;
      markerRef.current?.remove();
      // Mapbox may set a role on the marker element, so the real button lives inside a wrapper.
      const el = document.createElement("div");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `${cityRef.current?.city ?? "City"} marker, show details`);
      button.className = "block size-5 rounded-full border-2 border-white bg-accent shadow-lg";
      button.addEventListener("click", () => setDetailsOpen((o) => !o));
      markerButtonRef.current = button;
      el.appendChild(button);
      markerRef.current = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
      setDetailsOpen(false);

      map.stop(); // cancel any older transition before moving again
      const target = { center: [lng, lat] as [number, number], zoom: CITY_ZOOM };
      if (lastCityId.current === undefined || prefersReducedMotion()) map.jumpTo(target);
      else map.flyTo({ ...target, essential: false });
      lastCityId.current = cityId;
    })();
    return () => {
      cancelled = true;
    };
  }, [status, cityId, lat, lng]);

  const closeDetails = useCallback((returnFocus: boolean) => {
    setDetailsOpen(false);
    if (returnFocus) markerButtonRef.current?.focus();
  }, []);

  // Keyboard users land in the details when they open, and Escape closes them from anywhere.
  useEffect(() => {
    if (!detailsOpen) return;
    closeButtonRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDetails(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [detailsOpen, closeDetails]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map || lat === undefined || lng === undefined) return;
    map.stop();
    const target = { center: [lng, lat] as [number, number], zoom: CITY_ZOOM };
    if (prefersReducedMotion()) map.jumpTo(target);
    else map.flyTo(target);
  }, [lat, lng]);

  const usable = status === "ready" && city !== undefined;

  let overlay: React.ReactNode = null;
  if (!token) {
    overlay = (
      <Overlay>
        <p className="font-medium text-fg">Map unavailable</p>
        <p>The map isn't configured. Search and weather still work.</p>
      </Overlay>
    );
  } else if (status === "failed") {
    overlay = (
      <Overlay>
        <p className="font-medium text-fg">The map couldn't load</p>
        <p>Search and weather still work.</p>
        <Button variant="secondary" onClick={() => setAttempt((a) => a + 1)}>
          Retry map
        </Button>
      </Overlay>
    );
  } else if (!active) {
    overlay = (
      <Overlay>
        <p role="status">Waiting for your city…</p>
      </Overlay>
    );
  } else if (!city && detailsQuery.isError) {
    overlay = (
      <Overlay>
        <p className="font-medium text-fg">Couldn't locate {active.city} on the map</p>
        <Button variant="secondary" onClick={() => void detailsQuery.refetch({ cancelRefetch: false })}>
          Retry location
        </Button>
      </Overlay>
    );
  } else if (!city) {
    overlay = (
      <Overlay>
        <p role="status">Locating {active.city}…</p>
      </Overlay>
    );
  } else if (status === "loading") {
    overlay = (
      <Overlay>
        <p role="status">Loading map…</p>
      </Overlay>
    );
  }

  return (
    <section
      aria-label="Map"
      className="relative z-0 h-[55vh] min-h-[22rem] max-h-[44rem] shrink-0 overflow-hidden rounded-panel border border-border bg-surface"
    >
      {/* mapbox-gl.css forces .mapboxgl-map to position:relative, so the map needs its own sized child */}
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      {overlay}

      {/* Bottom-left like the design, lifted above the Mapbox logo so attribution stays visible. */}
      <div className="absolute bottom-10 left-3 z-10 flex flex-col gap-2">
        <div
          role="group"
          aria-label="Zoom"
          className="flex flex-col rounded-control border border-border bg-surface/90"
        >
          <IconButton label="Zoom in" side="right" disabled={!usable} onClick={() => mapRef.current?.zoomIn()}>
            <Plus aria-hidden className="size-4" />
          </IconButton>
          <div aria-hidden className="mx-1.5 h-px bg-border" />
          <IconButton label="Zoom out" side="right" disabled={!usable} onClick={() => mapRef.current?.zoomOut()}>
            <Minus aria-hidden className="size-4" />
          </IconButton>
        </div>
        <div className="rounded-control border border-border bg-surface/90">
          <IconButton label="Recenter on city" side="right" disabled={!usable} onClick={recenter}>
            <Navigation aria-hidden className="size-4" />
          </IconButton>
        </div>
      </div>

      {tileError && (
        <p
          role="status"
          className="absolute left-3 top-3 z-10 rounded-control bg-surface-2 px-2 py-1 text-xs text-muted"
        >
          Some map tiles failed to load.
        </p>
      )}

      {detailsOpen && city && (
        <div
          role="dialog"
          aria-label="Marker details"
          className="absolute bottom-10 left-16 z-10 flex max-w-[calc(100%-5.5rem)] items-start gap-2 rounded-panel border border-border bg-surface-2 p-3 text-sm shadow-lg"
        >
          <div>
            <p className="font-semibold">{city.city}</p>
            <p className="text-muted">{[city.region, city.country].filter(Boolean).join(", ")}</p>
          </div>
          <IconButton ref={closeButtonRef} label="Close details" side="top" onClick={() => closeDetails(true)}>
            <X aria-hidden className="size-4" />
          </IconButton>
        </div>
      )}
    </section>
  );
}
