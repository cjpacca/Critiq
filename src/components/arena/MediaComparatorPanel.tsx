"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Scale,
  Crown,
  Search,
  X,
  Plus,
  Sparkles,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react";
import type { ArenaWorkDTO } from "@/lib/arena";
import { getColorForScore } from "@/lib/colors";

const SLOT_COLORS = [
  { hex: "#38bdf8", name: "Cyan", bg: "rgba(56,189,248,0.16)" },
  { hex: "#f43f5e", name: "Rose", bg: "rgba(244,63,94,0.16)" },
  { hex: "#f59e0b", name: "Amber", bg: "rgba(245,158,11,0.16)" },
  { hex: "#22c55e", name: "Emerald", bg: "rgba(34,197,94,0.16)" },
];

interface Props {
  works: ArenaWorkDTO[];
  initialSelectedUids?: string[];
}

export function MediaComparatorPanel({ works, initialSelectedUids = [] }: Props) {
  const [selectedUids, setSelectedUids] = useState<string[]>(() =>
    initialSelectedUids.slice(0, 4)
  );
  const [mediaFilter, setMediaFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const workByUid = useMemo(() => new Map(works.map((w) => [w.uid, w])), [works]);

  const selectedWorks = useMemo(
    () =>
      selectedUids
        .map((uid) => workByUid.get(uid))
        .filter(Boolean) as ArenaWorkDTO[],
    [selectedUids, workByUid]
  );

  const mediaFilters = useMemo(() => {
    const map = new Map<string, { label: string; mediaType: string; color: string; count: number }>();
    for (const w of works) {
      const prev = map.get(w.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(w.mediaLabel, { label: w.mediaLabel, mediaType: w.mediaType, color: w.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [works]);

  const pickerWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return works
      .filter((w) => {
        if (mediaFilter !== "all" && w.mediaLabel !== mediaFilter) return false;
        if (!q) return true;
        return (
          w.title.toLowerCase().includes(q) ||
          (w.subtitle || "").toLowerCase().includes(q) ||
          w.mediaLabel.toLowerCase().includes(q)
        );
      })
      .slice(0, 70);
  }, [works, mediaFilter, searchQuery]);

  const toggleSelect = (uid: string) => {
    setSelectedUids((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= 4) return prev;
      return [...prev, uid];
    });
  };

  // Verificar si todas las seleccionadas comparten el mismo mediaType (comparación 1:1 exacta)
  const sameMediaType = useMemo(() => {
    if (selectedWorks.length < 2) return true;
    const first = selectedWorks[0].mediaType;
    return selectedWorks.every((w) => w.mediaType === first);
  }, [selectedWorks]);

  // Construir filas unificadas de categorías para la tabla y el radar
  const categoryRows = useMemo(() => {
    if (selectedWorks.length < 2) return [];
    const orderedIds: string[] = [];
    const metaById = new Map<string, { id: string; label: string; max: number }>();

    for (const w of selectedWorks) {
      for (const c of w.categoryScores) {
        if (!metaById.has(c.id)) {
          orderedIds.push(c.id);
          metaById.set(c.id, { id: c.id, label: c.label, max: c.max });
        }
      }
    }

    return orderedIds.map((catId) => {
      const meta = metaById.get(catId)!;
      const values = selectedWorks.map((w) => {
        const found = w.categoryScores.find((c) => c.id === catId);
        if (!found) return null;
        const pct = found.max > 0 ? Math.round((found.score / found.max) * 100) : 0;
        return { score: found.score, max: found.max, pct };
      });

      const validPcts = values.filter(Boolean).map((v) => v!.pct);
      const bestPct = validPcts.length > 0 ? Math.max(...validPcts) : -1;
      const winnerIndices = values
        .map((v, idx) => (v && v.pct === bestPct && bestPct > 0 ? idx : -1))
        .filter((i) => i >= 0);

      return {
        id: catId,
        label: meta.label,
        max: meta.max,
        values,
        bestPct,
        winnerIndices,
      };
    });
  }, [selectedWorks]);

  // Conteo de categorías ganadas por cada obra
  const categoryWinCounts = useMemo(() => {
    const counts = selectedWorks.map(() => 0);
    for (const row of categoryRows) {
      if (row.winnerIndices.length === 1) {
        counts[row.winnerIndices[0]] += 1;
      }
    }
    return counts;
  }, [categoryRows, selectedWorks]);

  // Líder global por puntaje normalizado
  const bestGlobalNorm = useMemo(
    () => (selectedWorks.length > 0 ? Math.max(...selectedWorks.map((w) => w.normalizedScore)) : 0),
    [selectedWorks]
  );

  // Geometría del Radar Superpuesto SVG (solo cuando hay >= 3 categorías en común)
  const radarData = useMemo(() => {
    if (selectedWorks.length < 2 || !sameMediaType || categoryRows.length < 3) return null;
    const width = 520;
    const height = 430;
    const cx = width / 2;
    const cy = height / 2;
    const maxR = 138;
    const n = categoryRows.length;

    const axes = categoryRows.map((row, idx) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x2 = cx + cos * maxR;
      const y2 = cy + sin * maxR;
      const labelR = maxR + 18;
      const lx = cx + cos * labelR;
      const ly = cy + sin * labelR;
      const anchor: "start" | "end" | "middle" =
        cos > 0.2 ? "start" : cos < -0.2 ? "end" : "middle";
      return { id: row.id, label: row.label, angle, x2, y2, lx, ly, anchor };
    });

    const polygons = selectedWorks.map((w, wIdx) => {
      const pts = axes.map((ax, aIdx) => {
        const val = categoryRows[aIdx].values[wIdx];
        const ratio = val ? Math.max(0, Math.min(1, val.pct / 100)) : 0;
        const x = cx + Math.cos(ax.angle) * (maxR * ratio);
        const y = cy + Math.sin(ax.angle) * (maxR * ratio);
        return { x, y };
      });
      return {
        uid: w.uid,
        title: w.title,
        color: SLOT_COLORS[wIdx].hex,
        pointsStr: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
        pts,
      };
    });

    return { width, height, cx, cy, maxR, axes, polygons };
  }, [selectedWorks, sameMediaType, categoryRows]);

  return (
    <div className="space-y-7">
      {/* Selector de 2 a 4 Obras */}
      <section className="rounded-3xl p-5 md:p-6 border border-purple-500/25 bg-slate-950/75 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Scale size={20} className="text-purple-400" />
              Comparador Cara a Cara ({selectedWorks.length}/4 seleccionadas)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Elige entre <strong className="text-white">2 y 4 obras</strong> para enfrentarlas categoría a categoría y ver en un radar superpuesto dónde destaca cada una.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedWorks.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedUids([])}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} /> Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Slots seleccionados (hasta 4) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((slotIdx) => {
            const w = selectedWorks[slotIdx];
            const slotColor = SLOT_COLORS[slotIdx];
            if (!w) {
              return (
                <div
                  key={slotIdx}
                  className="rounded-2xl p-3.5 border border-dashed border-white/15 bg-slate-900/35 flex items-center justify-center gap-2 text-xs text-slate-500 min-h-[76px]"
                >
                  <Plus size={14} style={{ color: slotColor.hex }} />
                  Espacio #{slotIdx + 1} {slotIdx < 2 ? "(Requerido)" : "(Opcional)"}
                </div>
              );
            }
            const isLeader = selectedWorks.length >= 2 && w.normalizedScore === bestGlobalNorm;
            return (
              <div
                key={w.uid}
                className="rounded-2xl p-3 border-2 flex items-center gap-3 relative"
                style={{
                  borderColor: slotColor.hex,
                  backgroundColor: slotColor.bg,
                }}
              >
                {w.posterUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={w.posterUrl}
                    alt={w.title}
                    className="w-11 h-15 rounded-lg object-cover border border-white/20 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-15 rounded-lg bg-slate-900 flex items-center justify-center text-[10px] font-black text-slate-300 shrink-0">
                    {w.mediaLabel.slice(0, 3).toUpperCase()}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slotColor.hex }}
                    />
                    <span className="text-[10px] font-bold uppercase text-slate-300 truncate">
                      {w.mediaLabel}
                    </span>
                    {isLeader && <Crown size={12} className="text-amber-400 shrink-0" />}
                  </div>
                  <div className="font-bold text-white text-xs truncate mt-0.5">{w.title}</div>
                  <div className="font-mono font-black text-sm mt-0.5" style={{ color: getColorForScore(w.score, w.maxScore) }}>
                    {w.score}
                    <span className="text-[10px] text-slate-400 font-normal">/{w.maxScore}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSelect(w.uid)}
                  className="p-1 rounded-lg bg-black/40 hover:bg-black/70 text-slate-300 hover:text-white cursor-pointer"
                  title="Quitar"
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Buscador de obras para añadir al comparador */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar obras valoradas para comparar..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <select
              value={mediaFilter}
              onChange={(e) => setMediaFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
            >
              <option value="all">Todos los medios ({works.length})</option>
              {mediaFilters.map((m) => (
                <option key={m.label} value={m.label}>
                  {m.label} ({m.count})
                </option>
              ))}
            </select>

            {selectedWorks.length === 1 && mediaFilter === "all" && (
              <button
                type="button"
                onClick={() => setMediaFilter(selectedWorks[0].mediaLabel)}
                className="px-3 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                Filtrar solo {selectedWorks[0].mediaLabel}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-52 overflow-y-auto pr-1">
            {pickerWorks.map((w) => {
              const slotIndex = selectedUids.indexOf(w.uid);
              const isSelected = slotIndex >= 0;
              const disabled = !isSelected && selectedUids.length >= 4;
              return (
                <button
                  key={w.uid}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleSelect(w.uid)}
                  className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                    isSelected
                      ? "bg-white/12 text-white"
                      : disabled
                      ? "bg-slate-900/40 border-white/5 opacity-40 cursor-not-allowed"
                      : "bg-slate-900/75 hover:bg-white/10 border-white/10 cursor-pointer"
                  }`}
                  style={isSelected ? { borderColor: SLOT_COLORS[slotIndex].hex } : undefined}
                >
                  {w.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={w.posterUrl} alt={w.title} className="w-8 h-11 rounded object-cover shrink-0" />
                  ) : (
                    <div className="w-8 h-11 rounded bg-slate-800 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-white truncate">{w.title}</div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                      <span style={{ color: w.colorHex }}>{w.mediaLabel.slice(0, 6)}</span>
                      <span>· {w.score}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PANEL DE COMPARACIÓN CATEGORÍA A CATEGORÍA */}
      {selectedWorks.length < 2 ? (
        <div className="rounded-3xl p-12 text-center border border-dashed border-purple-500/35 bg-slate-950/60 space-y-2">
          <Sparkles size={32} className="mx-auto text-purple-400/60" />
          <p className="text-white font-bold">Selecciona al menos 2 obras arriba para compararlas</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Si eliges obras del mismo medio (ej. 3 Videojuegos o 4 Canciones), verás además el <strong>Radar Superpuesto</strong> y quién gana en cada sub-categoría exacta.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Resumen de Dominio + Radar Superpuesto */}
          <div className={`grid grid-cols-1 ${radarData ? "lg:grid-cols-12" : ""} gap-6`}>
            {/* Radar Superpuesto (cuando comparten medio) */}
            {radarData && (
              <section className="lg:col-span-5 rounded-3xl p-6 border border-white/12 bg-slate-950/80 flex flex-col items-center justify-center">
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-200 mb-3">
                  Radar Superpuesto ({selectedWorks[0].mediaLabel})
                </h3>
                <svg viewBox={`0 0 ${radarData.width} ${radarData.height}`} className="w-full max-w-[480px] h-auto">
                  {/* Anillos concéntricos */}
                  {[0.25, 0.5, 0.75, 1].map((r) => (
                    <polygon
                      key={r}
                      points={radarData.axes
                        .map(
                          (ax) =>
                            `${(radarData.cx + Math.cos(ax.angle) * radarData.maxR * r).toFixed(1)},${(
                              radarData.cy +
                              Math.sin(ax.angle) * radarData.maxR * r
                            ).toFixed(1)}`
                        )
                        .join(" ")}
                      fill="none"
                      stroke="rgba(255,255,255,0.09)"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Ejes y etiquetas */}
                  {radarData.axes.map((ax) => (
                    <g key={ax.id}>
                      <line
                        x1={radarData.cx}
                        y1={radarData.cy}
                        x2={ax.x2}
                        y2={ax.y2}
                        stroke="rgba(255,255,255,0.12)"
                      />
                      <text
                        x={ax.lx}
                        y={ax.ly}
                        textAnchor={ax.anchor}
                        dominantBaseline="middle"
                        fill="#cbd5e1"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {ax.label.length > 18 ? `${ax.label.slice(0, 17)}…` : ax.label}
                      </text>
                    </g>
                  ))}

                  {/* Polígonos superpuestos */}
                  {radarData.polygons.map((poly) => (
                    <g key={poly.uid}>
                      <polygon
                        points={poly.pointsStr}
                        fill={poly.color}
                        fillOpacity="0.16"
                        stroke={poly.color}
                        strokeWidth="2.5"
                      />
                      {poly.pts.map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r="3.5"
                          fill={poly.color}
                          stroke="#05070e"
                          strokeWidth="1.2"
                        />
                      ))}
                    </g>
                  ))}
                </svg>

                {/* Leyenda */}
                <div className="flex flex-wrap justify-center gap-3 mt-3 text-xs">
                  {selectedWorks.map((w, idx) => (
                    <span key={w.uid} className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: SLOT_COLORS[idx].hex }}
                      />
                      {w.title.length > 22 ? `${w.title.slice(0, 21)}…` : w.title}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Tarjetas de Resumen Global */}
            <section
              className={`${radarData ? "lg:col-span-7" : ""} rounded-3xl p-6 border border-white/12 bg-slate-950/80 space-y-4`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-200">
                  Veredicto Global
                </h3>
                {!sameMediaType && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 font-semibold">
                    Comparación Cross-Media (normalizada a %)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {selectedWorks.map((w, idx) => {
                  const slot = SLOT_COLORS[idx];
                  const isGlobalLeader = w.normalizedScore === bestGlobalNorm;
                  const pct = Math.round((w.score / w.maxScore) * 100);
                  return (
                    <div
                      key={w.uid}
                      className="rounded-2xl p-4 border bg-slate-900/75 space-y-3"
                      style={{ borderColor: `${slot.hex}75` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: slot.hex }}
                            />
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                              {w.mediaLabel}
                            </span>
                            {isGlobalLeader && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] font-black inline-flex items-center gap-1">
                                <Crown size={10} /> Líder
                              </span>
                            )}
                          </div>
                          <Link
                            href={w.rateUrl}
                            className="font-black text-white text-sm hover:text-cyan-300 transition-colors inline-flex items-center gap-1 mt-1"
                          >
                            <span className="truncate">{w.title}</span>
                            <ArrowUpRight size={12} className="shrink-0 opacity-60" />
                          </Link>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className="font-mono font-black text-xl"
                            style={{ color: getColorForScore(w.score, w.maxScore) }}
                          >
                            {w.score}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            /{w.maxScore} ({pct}%)
                          </div>
                        </div>
                      </div>

                      <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: slot.hex }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span>
                          Categorías ganadas:{" "}
                          <strong className="font-mono text-white">{categoryWinCounts[idx]}</strong>
                        </span>
                        <span className="font-mono text-slate-400">
                          Norm: {w.normalizedScore}/1000
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* TABLA DETALLADA CATEGORÍA A CATEGORÍA */}
          <section className="rounded-3xl p-5 md:p-6 border border-white/12 bg-slate-950/80 overflow-x-auto">
            <h3 className="text-base font-black text-white mb-4">
              Desglose Categoría a Categoría
            </h3>

            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="py-3 pr-4 text-xs font-bold uppercase tracking-wider text-slate-400 w-48">
                    Categoría
                  </th>
                  {selectedWorks.map((w, idx) => (
                    <th key={w.uid} className="py-3 px-3 text-xs font-black text-white">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: SLOT_COLORS[idx].hex }}
                        />
                        <span className="truncate max-w-[180px]">{w.title}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {categoryRows.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.025]">
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-sm text-slate-100">{row.label}</div>
                      {sameMediaType && (
                        <div className="text-[10px] font-mono text-slate-500">Máx. {row.max} pts</div>
                      )}
                    </td>

                    {row.values.map((val, wIdx) => {
                      const slot = SLOT_COLORS[wIdx];
                      const isWinner = row.winnerIndices.includes(wIdx) && row.winnerIndices.length < selectedWorks.length;
                      if (!val) {
                        return (
                          <td key={wIdx} className="py-3.5 px-3 text-xs text-slate-600 font-mono">
                            — (No aplica)
                          </td>
                        );
                      }
                      return (
                        <td key={wIdx} className="py-3.5 px-3">
                          <div
                            className={`rounded-xl p-2.5 border transition-all ${
                              isWinner
                                ? "bg-amber-500/12 border-amber-400/45 shadow-[0_0_12px_rgba(245,158,11,0.14)]"
                                : "bg-slate-900/50 border-white/8"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="font-mono font-black text-sm text-white flex items-center gap-1">
                                {isWinner && <Crown size={12} className="text-amber-400 shrink-0" />}
                                {val.score}
                                <span className="text-[10px] text-slate-400 font-normal">/{val.max}</span>
                              </span>
                              <span
                                className="font-mono text-[11px] font-bold"
                                style={{ color: slot.hex }}
                              >
                                {val.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${val.pct}%`, backgroundColor: slot.hex }}
                              />
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Fila de Puntaje Total */}
                <tr className="bg-white/[0.04] font-black">
                  <td className="py-4 pr-4 text-sm text-white uppercase tracking-wider">
                    Puntaje Total
                  </td>
                  {selectedWorks.map((w) => {
                    const isLeader = w.normalizedScore === bestGlobalNorm;
                    return (
                      <td key={w.uid} className="py-4 px-3">
                        <div className="flex items-baseline gap-2">
                          {isLeader && <Crown size={15} className="text-amber-400" />}
                          <span
                            className="font-mono text-xl"
                            style={{ color: getColorForScore(w.score, w.maxScore) }}
                          >
                            {w.score}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            /{w.maxScore}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
