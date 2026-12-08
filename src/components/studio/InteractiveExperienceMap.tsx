"use client";

import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { Plus, Minus, Globe, Crosshair, MapPin, ExternalLink, X, Compass, Layers } from "lucide-react";
import { getColorForScore } from "@/lib/colors";

export type MapStyleId = "dark" | "streets" | "satellite";

const MAP_STYLES: { id: MapStyleId; label: string; attribution: string }[] = [
  { id: "dark", label: "Oscuro", attribution: "© Esri Dark Gray Canvas" },
  { id: "streets", label: "Calles", attribution: "© Esri World Street Map" },
  { id: "satellite", label: "Satélite", attribution: "© Esri World Imagery" },
];

export interface MapPinItem {
  id: string;
  externalId: string;
  moduleSlug?: string;
  moduleName?: string;
  title: string;
  subtitle?: string | null;
  locationName?: string | null;
  posterUrl?: string | null;
  latitude: number;
  longitude: number;
  score: number;
  maxScore: number;
}

interface Props {
  moduleSlug: string;
  accentHex: string;
  pins: MapPinItem[];
  heightClass?: string;
  compact?: boolean;
  /** Si se pasa, permite hacer clic en el mapa para mover/elegir coordenadas */
  onPickLocation?: (lat: number, lon: number) => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 16;

function clampLat(lat: number) {
  return Math.max(-85, Math.min(85, lat));
}

function wrapLon(lon: number) {
  let l = lon;
  while (l > 180) l -= 360;
  while (l < -180) l += 360;
  return l;
}

function latLonToWorldPx(lat: number, lon: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * scale;
  const latRad = (clampLat(lat) * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

function worldPxToLatLon(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = wrapLon((x / scale) * 360 - 180);
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = clampLat((180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))));
  return { lat, lon };
}

function computeInitialView(pins: MapPinItem[]): { lat: number; lon: number; zoom: number } {
  if (pins.length === 0) {
    return { lat: 20, lon: -15, zoom: 2 };
  }
  if (pins.length === 1) {
    return { lat: pins[0].latitude, lon: pins[0].longitude, zoom: 12 };
  }
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of pins) {
    if (p.latitude < minLat) minLat = p.latitude;
    if (p.latitude > maxLat) maxLat = p.latitude;
    if (p.longitude < minLon) minLon = p.longitude;
    if (p.longitude > maxLon) maxLon = p.longitude;
  }
  const latSpan = Math.max(0.01, maxLat - minLat);
  const lonSpan = Math.max(0.01, maxLon - minLon);
  const maxSpan = Math.max(latSpan * 1.4, lonSpan);
  let zoom = Math.floor(Math.log2(360 / maxSpan));
  zoom = Math.max(MIN_ZOOM, Math.min(13, zoom));
  return {
    lat: (minLat + maxLat) / 2,
    lon: (minLon + maxLon) / 2,
    zoom,
  };
}

export function InteractiveExperienceMap({
  moduleSlug,
  accentHex,
  pins,
  heightClass = "h-[430px]",
  compact = false,
  onPickLocation,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 900, height: 430 });

  const initial = useMemo(() => computeInitialView(pins), [pins]);
  const [center, setCenter] = useState({ lat: initial.lat, lon: initial.lon });
  const [zoom, setZoom] = useState(compact && pins.length === 1 ? 13 : initial.zoom);
  const [mapStyle, setMapStyle] = useState<MapStyleId>("dark");
  const [selectedPin, setSelectedPin] = useState<MapPinItem | null>(
    pins.length === 1 && !compact ? pins[0] : null
  );

  // Sincronizar tamaño real del contenedor
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setSize({ width: el.clientWidth || 900, height: el.clientHeight || 430 });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, startWorldX: 0, startWorldY: 0 });

  const centerWorld = useMemo(
    () => latLonToWorldPx(center.lat, center.lon, zoom),
    [center.lat, center.lon, zoom]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-map-control='true']")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
    const next = worldPxToLatLon(
      dragRef.current.startWorldX - dx,
      dragRef.current.startWorldY - dy,
      zoom
    );
    setCenter(next);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current.dragging) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;

    if (!wasMoved && onPickLocation && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const worldX = centerWorld.x + (clickX - size.width / 2);
      const worldY = centerWorld.y + (clickY - size.height / 2);
      const { lat, lon } = worldPxToLatLon(worldX, worldY, zoom);
      onPickLocation(Number(lat.toFixed(6)), Number(lon.toFixed(6)));
    }
  };

  const handleFitAll = useCallback(() => {
    const v = computeInitialView(pins);
    setCenter({ lat: v.lat, lon: v.lon });
    setZoom(v.zoom);
  }, [pins]);

  const handleWorldView = useCallback(() => {
    setCenter({ lat: 20, lon: -10 });
    setZoom(2);
  }, []);

  // Calcular los tiles visibles en pantalla (100% gratis sin API key vía Esri ArcGIS Online)
  const tiles = useMemo(() => {
    const numTiles = Math.pow(2, zoom);
    const leftPx = centerWorld.x - size.width / 2;
    const topPx = centerWorld.y - size.height / 2;
    const minTileX = Math.floor(leftPx / TILE_SIZE);
    const maxTileX = Math.floor((leftPx + size.width) / TILE_SIZE);
    const minTileY = Math.max(0, Math.floor(topPx / TILE_SIZE));
    const maxTileY = Math.min(numTiles - 1, Math.floor((topPx + size.height) / TILE_SIZE));

    const list: { key: string; url: string; overlayUrl?: string; left: number; top: number }[] = [];

    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const wrappedX = ((tx % numTiles) + numTiles) % numTiles;
        let url = "";
        let overlayUrl: string | undefined;
        if (mapStyle === "satellite") {
          url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedX}`;
          overlayUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${zoom}/${ty}/${wrappedX}`;
        } else if (mapStyle === "streets") {
          url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${wrappedX}`;
        } else {
          url = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${zoom}/${ty}/${wrappedX}`;
          overlayUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/${zoom}/${ty}/${wrappedX}`;
        }
        list.push({
          key: `${mapStyle}-${zoom}-${tx}-${ty}`,
          url,
          overlayUrl,
          left: tx * TILE_SIZE - leftPx,
          top: ty * TILE_SIZE - topPx,
        });
      }
    }
    return list;
  }, [centerWorld.x, centerWorld.y, size.width, size.height, zoom, mapStyle]);

  // Posición en pantalla de cada pin
  const screenPins = useMemo(() => {
    const scale = TILE_SIZE * Math.pow(2, zoom);
    return pins.map((pin) => {
      const world = latLonToWorldPx(pin.latitude, pin.longitude, zoom);
      let dx = world.x - centerWorld.x;
      // Ajuste para que el pin aparezca por el camino más corto en el eje X
      if (dx > scale / 2) dx -= scale;
      if (dx < -scale / 2) dx += scale;
      const dy = world.y - centerWorld.y;
      return {
        pin,
        left: size.width / 2 + dx,
        top: size.height / 2 + dy,
      };
    });
  }, [pins, centerWorld.x, centerWorld.y, size.width, size.height, zoom]);

  return (
    <div
      className="relative rounded-3xl border overflow-hidden shadow-2xl select-none bg-[#070b14]"
      style={{ borderColor: `${accentHex}45` }}
    >
      {/* Cabecera flotante + Selector de estilo de mapa (Oscuro / Calles / Satélite) */}
      {!compact && (
        <div
          data-map-control="true"
          className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2"
        >
          <div className="flex items-center gap-2 bg-slate-950/88 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15 text-xs">
            <Compass size={16} style={{ color: accentHex }} />
            <span className="font-bold text-white">Mapa Interactivo</span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono font-bold" style={{ color: accentHex }}>
              {pins.length} {pins.length === 1 ? "pin" : "pines"}
            </span>
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-950/88 backdrop-blur-md p-1 rounded-2xl border border-white/15 text-[11px]">
            <Layers size={13} className="text-slate-400 ml-1.5 mr-0.5" />
            {MAP_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setMapStyle(st.id)}
                className={`px-2.5 py-1 rounded-xl font-bold transition-all cursor-pointer ${
                  mapStyle === st.id
                    ? "bg-white text-black shadow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controles de Zoom y Encuadre */}
      <div
        data-map-control="true"
        className="absolute top-3 right-3 z-20 flex flex-col gap-1.5"
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          className="w-9 h-9 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center shadow-lg cursor-pointer"
          title="Acercar"
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          className="w-9 h-9 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-white flex items-center justify-center shadow-lg cursor-pointer"
          title="Alejar"
        >
          <Minus size={16} />
        </button>
        {pins.length > 0 && (
          <button
            type="button"
            onClick={handleFitAll}
            className="w-9 h-9 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-cyan-300 flex items-center justify-center shadow-lg cursor-pointer"
            title="Encuadrar todos los pines"
          >
            <Crosshair size={16} />
          </button>
        )}
        {!compact && (
          <button
            type="button"
            onClick={handleWorldView}
            className="w-9 h-9 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shadow-lg cursor-pointer"
            title="Vista mundial"
          >
            <Globe size={16} />
          </button>
        )}
      </div>

      {/* Lienzo del Mapa */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
        className={`relative w-full ${heightClass} overflow-hidden cursor-grab active:cursor-grabbing`}
      >
        {/* Capa de Tiles */}
        <div className="absolute inset-0 pointer-events-none">
          {tiles.map((t) => (
            <div
              key={t.key}
              className="absolute w-[256px] h-[256px]"
              style={{
                transform: `translate(${Math.round(t.left)}px, ${Math.round(t.top)}px)`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={t.url}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-[256px] h-[256px] max-w-none"
              />
              {t.overlayUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={t.overlayUrl}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-[256px] h-[256px] max-w-none"
                />
              )}
            </div>
          ))}
        </div>

        {/* Capa de Pines Coloreados por Nota Critiq */}
        {screenPins.map(({ pin, left, top }) => {
          if (left < -40 || left > size.width + 40 || top < -40 || top > size.height + 40) {
            return null;
          }
          const pinColor = pin.score > 0 ? getColorForScore(pin.score, pin.maxScore) : accentHex;
          const isSelected = selectedPin?.id === pin.id;

          return (
            <button
              key={pin.id}
              type="button"
              data-map-control="true"
              onClick={() => setSelectedPin(pin)}
              className="absolute -translate-x-1/2 -translate-y-full z-10 group cursor-pointer focus:outline-none"
              style={{ left, top }}
              title={`${pin.title}${pin.score > 0 ? ` (${pin.score}/${pin.maxScore})` : ""}`}
            >
              <div className="relative flex flex-col items-center">
                {/* Aura luminosa */}
                <span
                  className={`absolute -inset-2 rounded-full blur-md transition-opacity ${
                    isSelected ? "opacity-90" : "opacity-45 group-hover:opacity-85"
                  }`}
                  style={{ backgroundColor: pinColor }}
                />
                {/* Burbuja con nota o icono */}
                <div
                  className={`relative flex items-center gap-1 px-2 py-1 rounded-full border-2 font-mono font-black text-[11px] shadow-xl transition-transform ${
                    isSelected ? "scale-120 border-white" : "border-slate-950 group-hover:scale-110"
                  }`}
                  style={{ backgroundColor: pinColor, color: "#05070e" }}
                >
                  <MapPin size={11} strokeWidth={3} />
                  {pin.score > 0 ? pin.score : ""}
                </div>
                {/* Punta */}
                <div
                  className="w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 border-slate-950"
                  style={{ backgroundColor: pinColor }}
                />
              </div>
            </button>
          );
        })}

        {/* Popup Flotante del Pin Seleccionado */}
        {selectedPin && !compact && (
          <div
            data-map-control="true"
            className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-80 z-30 rounded-2xl border bg-slate-950/92 backdrop-blur-xl p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-200"
            style={{
              borderColor:
                selectedPin.score > 0
                  ? getColorForScore(selectedPin.score, selectedPin.maxScore, 0.6)
                  : `${accentHex}60`,
            }}
          >
            <div className="flex items-start gap-3">
              {selectedPin.posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedPin.posterUrl}
                  alt={selectedPin.title}
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/15"
                />
              ) : (
                <div
                  className="w-16 h-16 rounded-xl shrink-0 flex items-center justify-center border border-white/10"
                  style={{ backgroundColor: `${accentHex}22`, color: accentHex }}
                >
                  <MapPin size={24} />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-black text-white text-sm leading-tight line-clamp-2">
                    {selectedPin.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSelectedPin(null)}
                    className="text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
                {(selectedPin.locationName || selectedPin.subtitle) && (
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {selectedPin.locationName || selectedPin.subtitle}
                  </p>
                )}
                <div className="flex items-center justify-between mt-2">
                  {selectedPin.score > 0 ? (
                    <span
                      className="font-mono font-black text-base"
                      style={{ color: getColorForScore(selectedPin.score, selectedPin.maxScore) }}
                    >
                      {selectedPin.score}
                      <span className="text-[10px] text-slate-500 ml-0.5">/{selectedPin.maxScore}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Sin puntuar</span>
                  )}

                  <Link
                    href={`/media/${selectedPin.moduleSlug || moduleSlug}/rate/${encodeURIComponent(selectedPin.externalId)}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:brightness-110"
                    style={{ backgroundColor: accentHex }}
                  >
                    Abrir <ExternalLink size={11} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pie de atribución OSM / Carto */}
      <div className="px-3.5 py-1.5 bg-slate-950/90 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-400">
        <span>
          {onPickLocation
            ? "Arrastra para mover · Haz clic en el mapa para ajustar el pin"
            : "Arrastra para explorar · Doble clic o +/− para zoom · Pines coloreados según tu nota Critiq"}
        </span>
        <span className="text-slate-500">
          {MAP_STYLES.find((s) => s.id === mapStyle)?.attribution} · Sin API key
        </span>
      </div>
    </div>
  );
}
