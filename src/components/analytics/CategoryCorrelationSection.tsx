"use client";

import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Crosshair, Film, Tv, Gamepad2, Music, BookOpen, Sparkles } from "lucide-react";
import {
  computeCategoryCorrelations,
  MEDIA_COLORS,
  type AnalyticsMediaType,
  type AnalyticsRatingItem,
} from "@/lib/analytics";

interface Props {
  items: AnalyticsRatingItem[];
  defaultMediaType: AnalyticsMediaType;
}

const MEDIA_TABS: { id: AnalyticsMediaType; label: string; icon: any }[] = [
  { id: "music", label: "Música", icon: Music },
  { id: "game", label: "Videojuegos", icon: Gamepad2 },
  { id: "tv", label: "Series", icon: Tv },
  { id: "movie", label: "Películas", icon: Film },
  { id: "book", label: "Libros", icon: BookOpen },
];

export function CategoryCorrelationSection({ items, defaultMediaType }: Props) {
  const [selectedMedia, setSelectedMedia] = useState<AnalyticsMediaType>(defaultMediaType);

  const countsByMedia = useMemo(() => {
    const counts: Record<AnalyticsMediaType, number> = {
      movie: 0,
      tv: 0,
      game: 0,
      music: 0,
      book: 0,
    };
    for (const item of items) counts[item.mediaType]++;
    return counts;
  }, [items]);

  const correlation = useMemo(
    () => computeCategoryCorrelations(items, selectedMedia),
    [items, selectedMedia]
  );

  const accentHex = MEDIA_COLORS[selectedMedia];
  const chartHeight = Math.max(280, correlation.rows.length * 36);

  return (
    <section
      className="glass-card p-6 md:p-8 border space-y-6"
      style={{
        borderColor: `${accentHex}40`,
        background: `linear-gradient(135deg, ${accentHex}14 0%, rgba(11,10,22,0.75) 55%, rgba(88,28,135,0.16) 100%)`,
      }}
    >
      {/* Cabecera + Selector de Medio */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div
              className="p-2.5 rounded-xl border"
              style={{
                backgroundColor: `${accentHex}26`,
                borderColor: `${accentHex}70`,
                color: accentHex,
                boxShadow: `0 0 18px ${accentHex}30`,
              }}
            >
              <Crosshair size={22} />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-fuchsia-200 to-pink-300">
              Correlación de Categorías
            </h2>
          </div>
          <p className="text-slate-300/85 text-sm">
            Descubre qué sub-categoría <span className="text-fuchsia-300 font-semibold">realmente decide tu nota final</span> (Correlación de Pearson) frente a su peso teórico.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {MEDIA_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = selectedMedia === tab.id;
            const color = MEDIA_COLORS[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedMedia(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? "text-white shadow-lg scale-[1.03]"
                    : "bg-slate-900/70 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
                style={
                  active
                    ? {
                        backgroundColor: `${color}30`,
                        borderColor: color,
                        boxShadow: `0 0 18px ${color}38`,
                      }
                    : undefined
                }
              >
                <Icon size={14} style={{ color }} />
                {tab.label}
                <span
                  className="px-1.5 py-0.5 rounded-md text-[10px] font-mono"
                  style={{
                    backgroundColor: active ? `${color}35` : "rgba(0,0,0,0.45)",
                    color: active ? "#ffffff" : color,
                  }}
                >
                  {countsByMedia[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Insight Destacado */}
      <div
        className="p-4 rounded-2xl border flex items-start gap-3"
        style={{
          borderColor: `${accentHex}60`,
          background: `linear-gradient(90deg, ${accentHex}22 0%, rgba(15,15,28,0.8) 100%)`,
        }}
      >
        <Sparkles size={18} className="shrink-0 mt-0.5" style={{ color: accentHex }} />
        <p className="text-sm text-slate-100 leading-relaxed">{correlation.insightText}</p>
      </div>

      {correlation.sampleSize >= 3 ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Gráfica Comparativa: Peso Teórico vs Influencia Real */}
          <div className="xl:col-span-7 bg-slate-950/65 rounded-2xl border border-purple-400/15 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-purple-300 mb-3 px-2">
              Peso Teórico (%) vs. Influencia Real en tu Nota (%)
            </div>
            <div style={{ height: chartHeight }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={correlation.rows}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,85,247,0.12)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="#64748b"
                    tick={{ fill: "#cbd5e1", fontSize: 11 }}
                    unit="%"
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={130}
                    stroke="#64748b"
                    tick={{ fill: "#f1f5f9", fontSize: 11, fontWeight: 600 }}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(168,85,247,0.08)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const r = payload[0].payload;
                      return (
                        <div
                          className="bg-[#0b0918]/95 border rounded-xl px-4 py-3 shadow-2xl text-xs space-y-1.5"
                          style={{ borderColor: `${accentHex}70` }}
                        >
                          <div className="font-black text-sm text-white">{r.label}</div>
                          <div className="text-slate-200">
                            Correlación Pearson (total):{" "}
                            <span className="font-mono font-bold text-cyan-300">r = {r.pearsonTotal.toFixed(2)}</span>
                          </div>
                          <div className="text-slate-400">
                            Correlación vs. resto:{" "}
                            <span className="font-mono text-indigo-300">r = {r.pearsonRest.toFixed(2)}</span>
                          </div>
                          <div className="text-slate-200">
                            Influencia Real: <span className="font-bold" style={{ color: accentHex }}>{r.realImpactPct}%</span> vs. Teórico:{" "}
                            <span className="font-bold text-indigo-300">{r.theoreticalWeightPct}%</span>
                          </div>
                          {r.masterpieceAvgPct !== null && (
                            <div className="text-emerald-400 font-semibold">
                              Media en Joyas (≥85%): {r.masterpieceAvgPct}% del máximo
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                  />
                  <Bar
                    dataKey="realImpactPct"
                    name="Influencia Real (%)"
                    fill={accentHex}
                    radius={[0, 6, 6, 0]}
                    barSize={12}
                  />
                  <Bar
                    dataKey="theoreticalWeightPct"
                    name="Peso Teórico (%)"
                    fill="#6366f1"
                    fillOpacity={0.55}
                    radius={[0, 6, 6, 0]}
                    barSize={12}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Tabla de Correlación Detallada */}
          <div className="xl:col-span-5 bg-slate-950/65 rounded-2xl border border-purple-400/15 p-4 space-y-2.5 max-h-[520px] overflow-y-auto">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-purple-300 px-2 pb-1.5 border-b border-purple-500/20">
              <span>Ranking de Impacto (n={correlation.sampleSize})</span>
              <span>Pearson r · Media</span>
            </div>

            {correlation.rows.map((row, idx) => {
              const strength = Math.max(0, Math.min(100, Math.round(row.pearsonTotal * 100)));
              const deltaPositive = row.weightDelta > 1.5;
              const deltaNegative = row.weightDelta < -1.5;
              const rankBadge =
                idx === 0
                  ? "text-amber-300 bg-amber-500/20 border-amber-400/50"
                  : idx === 1
                  ? "text-cyan-300 bg-cyan-500/20 border-cyan-400/50"
                  : idx === 2
                  ? "text-fuchsia-300 bg-fuchsia-500/20 border-fuchsia-400/50"
                  : "text-slate-400 bg-white/5 border-white/10";

              return (
                <div
                  key={row.id}
                  className="p-3 rounded-xl border transition-colors space-y-2"
                  style={{
                    background:
                      idx < 3
                        ? `linear-gradient(90deg, ${accentHex}16 0%, rgba(15,23,42,0.55) 100%)`
                        : "rgba(15,23,42,0.45)",
                    borderColor: idx < 3 ? `${accentHex}40` : "rgba(255,255,255,0.08)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-[11px] font-mono font-black px-1.5 py-0.5 rounded-md border ${rankBadge}`}>
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-white truncate">{row.label}</span>
                      {deltaPositive && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shrink-0">
                          +{row.weightDelta}% real
                        </span>
                      )}
                      {deltaNegative && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-400/40 shrink-0">
                          {row.weightDelta}% real
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-xs font-mono font-black px-2 py-0.5 rounded-md border"
                        style={{
                          color: accentHex,
                          backgroundColor: `${accentHex}1f`,
                          borderColor: `${accentHex}50`,
                        }}
                      >
                        r={row.pearsonTotal.toFixed(2)}
                      </span>
                      <span className="text-xs font-mono font-bold text-sky-300">{row.avgPct}%</span>
                    </div>
                  </div>

                  {/* Barra de correlación con gradiente */}
                  <div className="w-full h-2 rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${strength}%`,
                        background: `linear-gradient(90deg, ${accentHex}, #00e5ff)`,
                      }}
                    />
                  </div>

                  {row.masterpieceAvgPct !== null && row.lowAvgPct !== null && (
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>En joyas (≥85%): <strong className="text-emerald-400">{row.masterpieceAvgPct}%</strong></span>
                      <span>En bajas (&lt;70%): <strong className="text-rose-300">{row.lowAvgPct}%</strong></span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-slate-950/60 border border-dashed border-purple-400/25 text-center text-slate-300 text-sm">
          Agrega al menos 3 obras en esta categoría para desbloquear el análisis de correlación por sub-categorías.
        </div>
      )}
    </section>
  );
}
