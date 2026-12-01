"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Network,
  Trophy,
  Search,
  ExternalLink,
  Sparkles,
  Tag,
  Users,
  Layers,
  Film,
  Tv,
  Gamepad2,
  Music,
  BookOpen,
} from "lucide-react";
import {
  computeConstellationData,
  MEDIA_COLORS,
  MEDIA_LABELS,
  type AnalyticsRatingItem,
  type ConstellationNode,
  type MediaFilter,
} from "@/lib/analytics";
import { getColorForScore } from "@/lib/colors";

interface Props {
  items: AnalyticsRatingItem[];
  defaultMediaFilter: MediaFilter;
}

const MEDIA_PILLS: { id: MediaFilter; label: string; icon: any; color: string }[] = [
  { id: "all", label: "Todos", icon: Layers, color: "#00e5ff" },
  { id: "movie", label: "Películas", icon: Film, color: MEDIA_COLORS.movie },
  { id: "tv", label: "Series", icon: Tv, color: MEDIA_COLORS.tv },
  { id: "game", label: "Videojuegos", icon: Gamepad2, color: MEDIA_COLORS.game },
  { id: "music", label: "Música", icon: Music, color: MEDIA_COLORS.music },
  { id: "book", label: "Libros", icon: BookOpen, color: MEDIA_COLORS.book },
];

function MediaFilterBar({
  value,
  onChange,
  counts,
  label,
}: {
  value: MediaFilter;
  onChange: (next: MediaFilter) => void;
  counts: Record<MediaFilter, number>;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80 mr-1">
        {label}:
      </span>
      {MEDIA_PILLS.map((pill) => {
        const Icon = pill.icon;
        const active = value === pill.id;
        return (
          <button
            key={pill.id}
            type="button"
            onClick={() => onChange(pill.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              active
                ? "text-white shadow-md scale-[1.02]"
                : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white hover:border-white/25"
            }`}
            style={
              active
                ? {
                    backgroundColor: `${pill.color}2e`,
                    borderColor: pill.color,
                    boxShadow: `0 0 14px ${pill.color}38`,
                  }
                : undefined
            }
          >
            <Icon size={13} style={{ color: pill.color }} />
            {pill.label}
            <span
              className="px-1.5 rounded text-[10px] font-mono"
              style={{
                backgroundColor: active ? `${pill.color}35` : "rgba(255,255,255,0.08)",
                color: active ? "#ffffff" : pill.color,
              }}
            >
              {counts[pill.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function CreatorConstellationSection({ items, defaultMediaFilter }: Props) {
  // Filtros propios de la Constelación (grafo)
  const [graphMediaFilter, setGraphMediaFilter] = useState<MediaFilter>(defaultMediaFilter);
  const [kindFilter, setKindFilter] = useState<"all" | "creator" | "genre">("all");
  const [minWorks, setMinWorks] = useState<number>(2);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Filtros propios del Hall of Fame (totalmente independientes)
  const [hofMediaFilter, setHofMediaFilter] = useState<MediaFilter>(defaultMediaFilter);
  const [hofKindFilter, setHofKindFilter] = useState<"all" | "creator" | "genre">("all");
  const [hofMinWorks, setHofMinWorks] = useState<number>(2);
  const [sortBy, setSortBy] = useState<"avg" | "count">("avg");
  const [searchQuery, setSearchQuery] = useState("");

  const mediaCounts = useMemo(() => {
    const map: Record<MediaFilter, number> = {
      all: items.length,
      movie: 0,
      tv: 0,
      game: 0,
      music: 0,
      book: 0,
    };
    for (const item of items) map[item.mediaType]++;
    return map;
  }, [items]);

  const graphItems = useMemo(
    () =>
      graphMediaFilter === "all"
        ? items
        : items.filter((i) => i.mediaType === graphMediaFilter),
    [items, graphMediaFilter]
  );

  const hofItems = useMemo(
    () =>
      hofMediaFilter === "all"
        ? items
        : items.filter((i) => i.mediaType === hofMediaFilter),
    [items, hofMediaFilter]
  );

  const graphConstellation = useMemo(
    () =>
      computeConstellationData(graphItems, {
        kindFilter,
        minWorks,
        sortBy: "count",
        maxGraphNodes: 34,
      }),
    [graphItems, kindFilter, minWorks]
  );

  const hofConstellation = useMemo(
    () =>
      computeConstellationData(hofItems, {
        kindFilter: hofKindFilter,
        minWorks: hofMinWorks,
        sortBy,
        maxGraphNodes: 1,
      }),
    [hofItems, hofKindFilter, hofMinWorks, sortBy]
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, ConstellationNode>();
    for (const n of graphConstellation.graphNodes) map.set(n.id, n);
    for (const n of graphConstellation.allEntities) {
      if (!map.has(n.id)) map.set(n.id, n);
    }
    for (const n of hofConstellation.allEntities) {
      if (!map.has(n.id)) map.set(n.id, n);
    }
    return map;
  }, [graphConstellation, hofConstellation]);

  const activeFocusId = hoveredId || selectedId;

  const neighborIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId) return set;
    set.add(activeFocusId);
    for (const e of graphConstellation.graphEdges) {
      if (e.source === activeFocusId) set.add(e.target);
      if (e.target === activeFocusId) set.add(e.source);
    }
    return set;
  }, [activeFocusId, graphConstellation.graphEdges]);

  const selectedNode = useMemo(() => {
    if (selectedId && nodeById.has(selectedId)) return nodeById.get(selectedId)!;
    return graphConstellation.graphNodes[0] || hofConstellation.allEntities[0] || null;
  }, [selectedId, nodeById, graphConstellation, hofConstellation]);

  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    const list: { node: ConstellationNode; weight: number; sharedTitles: string[] }[] = [];
    for (const e of graphConstellation.graphEdges) {
      if (e.source === selectedNode.id && nodeById.has(e.target)) {
        list.push({ node: nodeById.get(e.target)!, weight: e.weight, sharedTitles: e.sharedTitles });
      } else if (e.target === selectedNode.id && nodeById.has(e.source)) {
        list.push({ node: nodeById.get(e.source)!, weight: e.weight, sharedTitles: e.sharedTitles });
      }
    }
    return list.sort((a, b) => b.weight - a.weight);
  }, [selectedNode, graphConstellation.graphEdges, nodeById]);

  const filteredHallOfFame = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return hofConstellation.allEntities.slice(0, 30);
    return hofConstellation.allEntities
      .filter((e) => e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q))
      .slice(0, 30);
  }, [hofConstellation.allEntities, searchQuery]);

  return (
    <section className="glass-card p-6 md:p-8 border border-emerald-500/25 bg-gradient-to-br from-emerald-950/25 via-slate-950/45 to-teal-950/25 space-y-6">
      {/* Cabecera + Controles propios de la Constelación */}
      <div className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-600/30 border border-emerald-400/50 text-emerald-300 shadow-[0_0_16px_rgba(34,197,94,0.28)]">
                <Network size={22} />
              </div>
              <h2 className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-200 via-teal-200 to-cyan-300">
                Constelación de Creadores & Géneros
              </h2>
            </div>
            <p className="text-slate-300/85 text-sm">
              Mapa interactivo de artistas, directores, estudios, autores y géneros en{" "}
              <span className="text-emerald-300 font-semibold">{MEDIA_LABELS[graphMediaFilter]}</span>. Dos nodos se conectan cuando comparten obras valoradas.
            </p>
          </div>

          {/* Filtros de tipo y mínimo de obras del grafo */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-950/80 p-1 rounded-xl border border-emerald-500/25">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "creator", label: "Creadores" },
                  { id: "genre", label: "Géneros" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKindFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    kindFilter === opt.id
                      ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-black shadow-[0_0_14px_rgba(16,185,129,0.4)]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 bg-slate-950/80 px-2.5 py-1 rounded-xl border border-emerald-500/25 text-xs">
              <span className="text-emerald-300/80 font-bold mr-1">Mín. obras:</span>
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMinWorks(n)}
                  className={`px-2 py-1 rounded-md font-mono font-bold transition-all cursor-pointer ${
                    minWorks === n
                      ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/60 shadow-[0_0_10px_rgba(34,197,94,0.3)]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {n}+
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filtro de Media independiente para la Constelación */}
        <div className="p-3 rounded-2xl bg-slate-950/60 border border-emerald-500/20">
          <MediaFilterBar
            label="Media (Constelación)"
            value={graphMediaFilter}
            onChange={(next) => {
              setGraphMediaFilter(next);
              setSelectedId(null);
            }}
            counts={mediaCounts}
          />
        </div>
      </div>

      {/* Grafo Interactivo + Inspector Lateral */}
      {graphConstellation.graphNodes.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Canvas SVG */}
          <div className="xl:col-span-8 relative rounded-2xl border border-emerald-500/25 bg-[#040712] overflow-hidden min-h-[440px] flex flex-col shadow-[inset_0_0_60px_rgba(16,185,129,0.08)]">
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-emerald-400/30 text-[11px] text-slate-200">
              <Sparkles size={13} className="text-emerald-400" />
              <span className="font-semibold text-emerald-200">
                {graphConstellation.graphNodes.length} nodos · {graphConstellation.graphEdges.length} conexiones
              </span>
              <span className="text-slate-400 hidden sm:inline">· Haz clic en un nodo para inspeccionarlo</span>
            </div>

            <svg
              viewBox="0 0 1000 580"
              className="w-full h-full min-h-[440px] select-none"
              style={{
                background:
                  "radial-gradient(circle at 28% 35%, rgba(16,185,129,0.16) 0%, transparent 45%), radial-gradient(circle at 75% 65%, rgba(139,92,246,0.18) 0%, transparent 48%), radial-gradient(circle at 50% 50%, rgba(14,165,233,0.12) 0%, #040712 80%)",
              }}
            >
              <defs>
                <filter id="nodeGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Aristas */}
              <g>
                {graphConstellation.graphEdges.map((edge) => {
                  const s = nodeById.get(edge.source);
                  const t = nodeById.get(edge.target);
                  if (!s || !t) return null;
                  const isHighlighted =
                    !activeFocusId ||
                    edge.source === activeFocusId ||
                    edge.target === activeFocusId;
                  return (
                    <line
                      key={`${edge.source}-${edge.target}`}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={isHighlighted && activeFocusId ? "#00e5ff" : "#818cf8"}
                      strokeOpacity={isHighlighted ? (activeFocusId ? 0.85 : 0.38) : 0.06}
                      strokeWidth={Math.min(4.5, 1.2 + edge.weight * 0.75)}
                    />
                  );
                })}
              </g>

              {/* Nodos */}
              <g>
                {graphConstellation.graphNodes.map((node) => {
                  const color = getColorForScore(node.avgScore, 1000);
                  const isSelected = selectedNode?.id === node.id;
                  const isDimmed = activeFocusId !== null && !neighborIds.has(node.id);
                  const isGenre = node.kind === "genre";

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      onMouseEnter={() => setHoveredId(node.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => setSelectedId(node.id)}
                      style={{
                        cursor: "pointer",
                        opacity: isDimmed ? 0.16 : 1,
                        transition: "opacity 200ms ease",
                      }}
                    >
                      {isSelected && (
                        <circle
                          r={node.radius + 8}
                          fill="none"
                          stroke="#00e5ff"
                          strokeWidth={2.5}
                          strokeDasharray="4 3"
                          opacity={0.95}
                          filter="url(#nodeGlow)"
                        />
                      )}

                      <circle r={node.radius + 5} fill={color} opacity={0.28} filter="url(#nodeGlow)" />

                      <circle
                        r={node.radius}
                        fill={color}
                        fillOpacity={isGenre ? 0.4 : 0.92}
                        stroke={isGenre ? color : "#040712"}
                        strokeWidth={isGenre ? 2.5 : 2}
                      />

                      {node.radius >= 15 && (
                        <text
                          textAnchor="middle"
                          dy="0.35em"
                          fill={isGenre ? "#ffffff" : "#040712"}
                          fontSize={10.5}
                          fontWeight={900}
                        >
                          {node.count}
                        </text>
                      )}

                      <text
                        y={node.radius + 14}
                        textAnchor="middle"
                        fill={isSelected ? "#67e8f9" : "#f8fafc"}
                        fontSize={isSelected ? 12.5 : 10.5}
                        fontWeight={isSelected ? 800 : 600}
                        style={{
                          paintOrder: "stroke",
                          stroke: "#040712",
                          strokeWidth: 3.5,
                          strokeLinejoin: "round",
                        }}
                      >
                        {node.name.length > 20 ? `${node.name.slice(0, 18)}…` : node.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            <div className="px-4 py-2.5 border-t border-emerald-500/20 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#00e5ff]" />
                  Círculo sólido: Creador / Artista
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-purple-400 bg-purple-400/35" />
                  Aro luminoso: Género
                </span>
              </div>
              <span className="text-emerald-300/80">Tamaño = nº de obras · Color = nota promedio</span>
            </div>
          </div>

          {/* Inspector del Nodo Seleccionado */}
          <div
            className="xl:col-span-4 rounded-2xl border p-5 flex flex-col justify-between gap-4 max-h-[540px]"
            style={
              selectedNode
                ? {
                    borderColor: getColorForScore(selectedNode.avgScore, 1000, 0.45),
                    background: `linear-gradient(160deg, ${getColorForScore(selectedNode.avgScore, 1000, 0.14)} 0%, rgba(9,13,26,0.92) 55%)`,
                  }
                : {
                    borderColor: "rgba(255,255,255,0.1)",
                    backgroundColor: "rgba(9,13,26,0.85)",
                  }
            }
          >
            {selectedNode ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border mb-1.5"
                        style={{
                          backgroundColor: getColorForScore(selectedNode.avgScore, 1000, 0.18),
                          borderColor: getColorForScore(selectedNode.avgScore, 1000, 0.45),
                          color: getColorForScore(selectedNode.avgScore, 1000),
                        }}
                      >
                        {selectedNode.kind === "genre" ? <Tag size={10} /> : <Users size={10} />}
                        {selectedNode.role}
                      </span>
                      <h3 className="text-xl font-black text-white leading-tight">
                        {selectedNode.name}
                      </h3>
                    </div>
                    <div
                      className="text-right shrink-0 px-3 py-1.5 rounded-xl border bg-slate-950/70"
                      style={{ borderColor: getColorForScore(selectedNode.avgScore, 1000, 0.45) }}
                    >
                      <div
                        className="text-2xl font-black font-mono leading-none"
                        style={{ color: getColorForScore(selectedNode.avgScore, 1000) }}
                      >
                        {selectedNode.avgScore}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase font-bold mt-0.5">
                        {selectedNode.count} {selectedNode.count === 1 ? "obra" : "obras"}
                      </div>
                    </div>
                  </div>

                  {selectedConnections.length > 0 && (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300/80 mb-1.5">
                        Conectado con ({selectedConnections.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedConnections.slice(0, 8).map((c) => {
                          const neighborColor = getColorForScore(c.node.avgScore, 1000);
                          return (
                            <button
                              key={c.node.id}
                              type="button"
                              onClick={() => setSelectedId(c.node.id)}
                              className="text-[11px] px-2.5 py-1 rounded-lg border text-slate-100 hover:brightness-125 transition-all cursor-pointer"
                              style={{
                                backgroundColor: getColorForScore(c.node.avgScore, 1000, 0.14),
                                borderColor: getColorForScore(c.node.avgScore, 1000, 0.4),
                              }}
                              title={`Obras compartidas: ${c.sharedTitles.join(", ")}`}
                            >
                              {c.node.name}{" "}
                              <span className="font-mono font-bold" style={{ color: neighborColor }}>
                                ×{c.weight}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1 border-t border-white/10 pt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80 mb-1">
                    Obras valoradas
                  </div>
                  {selectedNode.works.map((w) => {
                    const workColor = getColorForScore(w.normalizedScore, 1000);
                    return (
                      <Link
                        key={w.id}
                        href={`/rate/${w.rateType}/${w.externalId}`}
                        className="flex items-center gap-3 p-2 rounded-xl bg-slate-900/70 hover:bg-slate-800/90 border border-white/10 hover:border-cyan-400/40 transition-colors group"
                      >
                        {w.poster ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={w.poster}
                            alt={w.title}
                            className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/15"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-800 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                            {w.title}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {MEDIA_LABELS[w.mediaType]}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-xs font-mono font-black px-2 py-0.5 rounded-md bg-black/50 border"
                            style={{ color: workColor, borderColor: `${workColor}55` }}
                          >
                            {w.rawScore}
                          </span>
                          <ExternalLink size={12} className="text-slate-500 group-hover:text-cyan-300" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="text-slate-400 text-sm text-center my-auto">
                Selecciona un nodo en la constelación para explorar sus obras.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-slate-950/60 border border-dashed border-emerald-400/25 text-center text-slate-300 text-sm">
          No hay suficientes nodos con {minWorks}+ obras en{" "}
          <strong className="text-emerald-300">{MEDIA_LABELS[graphMediaFilter]}</strong>. Prueba bajar el mínimo de obras a{" "}
          <strong className="text-emerald-300">1+</strong>.
        </div>
      )}

      {/* Hall of Fame de Creadores y Géneros (con filtros totalmente independientes) */}
      <div className="pt-6 border-t border-emerald-500/20 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy size={20} className="text-amber-400" />
            <h3 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-200 to-emerald-200">
              Hall of Fame de Creadores & Géneros
            </h3>
            <span className="text-xs text-amber-300/85 font-mono">
              ({hofConstellation.allEntities.length} en {MEDIA_LABELS[hofMediaFilter]})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro tipo propio del Hall of Fame */}
            <div className="inline-flex bg-slate-950/80 p-1 rounded-xl border border-amber-500/25 text-xs">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "creator", label: "Creadores" },
                  { id: "genre", label: "Géneros" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHofKindFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                    hofKindFilter === opt.id
                      ? "bg-amber-400/25 text-amber-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Mínimo de obras propio del Hall of Fame */}
            <div className="inline-flex items-center gap-1 bg-slate-950/80 px-2 py-1 rounded-xl border border-amber-500/25 text-xs">
              <span className="text-amber-300/80 font-bold mr-0.5">Mín:</span>
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setHofMinWorks(n)}
                  className={`px-2 py-0.5 rounded-md font-mono font-bold cursor-pointer ${
                    hofMinWorks === n
                      ? "bg-amber-400/30 text-amber-200 border border-amber-400/50"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {n}+
                </button>
              ))}
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-400/70" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar creador o género..."
                className="bg-slate-950/80 border border-emerald-500/25 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-400/50 w-48"
              />
            </div>

            <div className="inline-flex bg-slate-950/80 p-1 rounded-xl border border-amber-500/25 text-xs">
              <button
                type="button"
                onClick={() => setSortBy("avg")}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  sortBy === "avg"
                    ? "bg-gradient-to-r from-amber-400 to-yellow-400 text-black"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Mejor Media
              </button>
              <button
                type="button"
                onClick={() => setSortBy("count")}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  sortBy === "count"
                    ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-black"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Más Obras
              </button>
            </div>
          </div>
        </div>

        {/* Filtro de Media independiente para el Hall of Fame */}
        <div className="p-3 rounded-2xl bg-slate-950/60 border border-amber-500/20">
          <MediaFilterBar
            label="Media (Hall of Fame)"
            value={hofMediaFilter}
            onChange={setHofMediaFilter}
            counts={mediaCounts}
          />
        </div>

        {filteredHallOfFame.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredHallOfFame.map((entity, idx) => {
              const color = getColorForScore(entity.avgScore, 1000);
              const isSelected = selectedNode?.id === entity.id;
              const rankStyle =
                idx === 0
                  ? "bg-amber-400/25 text-amber-300 border-amber-400/60"
                  : idx === 1
                  ? "bg-cyan-400/25 text-cyan-200 border-cyan-400/60"
                  : idx === 2
                  ? "bg-orange-400/25 text-orange-300 border-orange-400/60"
                  : "bg-white/5 text-slate-300 border-white/10";
              return (
                <button
                  key={`${hofMediaFilter}-${entity.id}`}
                  type="button"
                  onClick={() => setSelectedId(entity.id)}
                  className={`text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer hover:scale-[1.01] ${
                    isSelected ? "shadow-lg" : ""
                  }`}
                  style={{
                    background: isSelected
                      ? `linear-gradient(120deg, ${getColorForScore(entity.avgScore, 1000, 0.25)} 0%, rgba(15,23,42,0.85) 100%)`
                      : `linear-gradient(120deg, ${getColorForScore(entity.avgScore, 1000, 0.1)} 0%, rgba(12,16,30,0.75) 100%)`,
                    borderColor: isSelected
                      ? color
                      : getColorForScore(entity.avgScore, 1000, 0.32),
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg border shrink-0 ${rankStyle}`}>
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{entity.name}</div>
                      <div className="text-[11px] text-slate-300/80 truncate">
                        <span style={{ color }}>{entity.role}</span> · {entity.count}{" "}
                        {entity.count === 1 ? "obra" : "obras"} · Top:{" "}
                        <span className="text-white">{entity.bestWork.title}</span>
                      </div>
                    </div>
                  </div>
                  <div
                    className="text-lg font-black font-mono shrink-0 px-2.5 py-1 rounded-xl bg-slate-950/70 border"
                    style={{ color, borderColor: getColorForScore(entity.avgScore, 1000, 0.45) }}
                  >
                    {entity.avgScore}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-slate-950/60 border border-dashed border-amber-400/25 text-center text-slate-300 text-sm">
            No hay creadores o géneros con {hofMinWorks}+ obras en{" "}
            <strong className="text-amber-300">{MEDIA_LABELS[hofMediaFilter]}</strong>. Prueba cambiar el mínimo a{" "}
            <strong className="text-amber-300">1+</strong>.
          </div>
        )}
      </div>
    </section>
  );
}
