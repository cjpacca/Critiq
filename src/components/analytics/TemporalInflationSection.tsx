"use client";

import { useMemo, useState } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { CalendarClock, TrendingDown, TrendingUp, Minus } from "lucide-react";
import {
  computeTemporalInflation,
  MEDIA_LABELS,
  type AnalyticsRatingItem,
  type MediaFilter,
  type TimeGranularity,
} from "@/lib/analytics";
import { getColorForScore } from "@/lib/colors";

interface Props {
  items: AnalyticsRatingItem[];
  mediaFilter: MediaFilter;
}

const GRANULARITIES: { id: TimeGranularity; label: string }[] = [
  { id: "week", label: "Semanal" },
  { id: "month", label: "Mensual" },
  { id: "quarter", label: "Trimestral" },
  { id: "year", label: "Anual" },
];

export function TemporalInflationSection({ items, mediaFilter }: Props) {
  const [granularity, setGranularity] = useState<TimeGranularity>("month");

  const inflation = useMemo(
    () => computeTemporalInflation(items, granularity, mediaFilter),
    [items, granularity, mediaFilter]
  );

  const verdictMeta = {
    inflation: {
      icon: TrendingUp,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/30",
    },
    deflation: {
      icon: TrendingDown,
      color: "text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/30",
    },
    stable: {
      icon: Minus,
      color: "text-cyan-400",
      bg: "bg-cyan-500/10 border-cyan-500/30",
    },
    insufficient: {
      icon: CalendarClock,
      color: "text-neutral-400",
      bg: "bg-white/5 border-white/10",
    },
  }[inflation.verdict];

  const VerdictIcon = verdictMeta.icon;

  return (
    <section className="glass-card p-6 md:p-8 border border-amber-500/25 bg-gradient-to-br from-amber-950/20 via-slate-950/45 to-orange-950/20 space-y-6">
      {/* Cabecera + Selector de granularidad */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-600/30 border border-amber-400/50 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.25)]">
              <CalendarClock size={22} />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-200 to-orange-300">
              Inflación Temporal & Volumen
            </h2>
          </div>
          <p className="text-slate-300/85 text-sm">
            Evolución de tu rigor crítico y volumen valorado en{" "}
            <span className="text-amber-300 font-semibold">{MEDIA_LABELS[mediaFilter]}</span> a lo largo del tiempo.
          </p>
        </div>

        <div className="inline-flex bg-slate-950/80 p-1 rounded-xl border border-amber-500/25 self-start">
          {GRANULARITIES.map((g) => {
            const active = granularity === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-[0_0_14px_rgba(245,158,11,0.4)]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tarjeta de Veredicto */}
      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${verdictMeta.bg}`}>
        <div className="flex items-start gap-3">
          <VerdictIcon size={22} className={`${verdictMeta.color} shrink-0 mt-0.5`} />
          <div>
            <div className={`text-base font-black ${verdictMeta.color}`}>
              {inflation.verdictLabel}
            </div>
            <p className="text-xs text-slate-200 leading-relaxed mt-0.5">
              {inflation.verdictDescription}
            </p>
          </div>
        </div>
        {inflation.buckets.length >= 2 && (
          <div className="flex items-center gap-4 shrink-0 bg-slate-950/70 px-4 py-2.5 rounded-xl border border-amber-400/25">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-bold">
                Pendiente
              </div>
              <div className="text-sm font-mono font-black text-amber-200">
                {inflation.slopePerPeriod >= 0 ? "+" : ""}
                {inflation.slopePerPeriod} pts/per.
              </div>
            </div>
            <div className="w-px h-7 bg-amber-400/20" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-cyan-300/80 font-bold">
                Periodos
              </div>
              <div className="text-sm font-mono font-black text-cyan-200">
                {inflation.buckets.length}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Gráfica Combinada: Volumen (barras) + Promedio (línea) + Tendencia (punteada) */}
      {inflation.buckets.length > 0 ? (
        <div className="h-[340px] w-full bg-slate-950/65 rounded-2xl border border-amber-500/15 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={inflation.buckets} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="volumeBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity={0.65} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.2} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(245,158,11,0.1)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fill: "#cbd5e1", fontSize: 11 }}
                tickLine={false}
              />
              <YAxis
                yAxisId="score"
                domain={[0, inflation.scaleMax]}
                stroke="#64748b"
                tick={{ fill: "#cbd5e1", fontSize: 11 }}
                tickLine={false}
              />
              <YAxis
                yAxisId="volume"
                orientation="right"
                stroke="#818cf8"
                tick={{ fill: "#a5b4fc", fontSize: 11 }}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(168,85,247,0.08)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const b = payload[0].payload;
                  const scoreColor = getColorForScore(b.avgScore, inflation.scaleMax);
                  return (
                    <div
                      className="bg-[#0b0b18]/95 border rounded-xl px-4 py-3 shadow-2xl text-xs space-y-1"
                      style={{ borderColor: `${scoreColor}80` }}
                    >
                      <div className="font-black text-sm text-white">{b.label}</div>
                      <div className="font-bold" style={{ color: scoreColor }}>
                        Media: {b.avgScore} / {inflation.scaleMax}
                      </div>
                      <div className="text-sky-200">Mediana: {b.medianScore}</div>
                      <div className="text-purple-300">
                        Volumen: <span className="text-white font-semibold">{b.count}</span>{" "}
                        {b.count === 1 ? "obra" : "obras"}
                      </div>
                      <div className="text-emerald-400 font-semibold">Joyas (≥85%): {b.masterpieceRate}%</div>
                    </div>
                  );
                }}
              />
              <Bar
                yAxisId="volume"
                dataKey="count"
                name="Obras valoradas"
                fill="url(#volumeBarGrad)"
                radius={[7, 7, 0, 0]}
                maxBarSize={44}
              />
              <Line
                yAxisId="score"
                type="monotone"
                dataKey="avgScore"
                name="Nota promedio"
                stroke="#00e5ff"
                strokeWidth={3}
                dot={(dotProps: any) => {
                  const { cx, cy, payload, index } = dotProps;
                  if (cx == null || cy == null) return <g key={index} />;
                  const c = getColorForScore(payload.avgScore, inflation.scaleMax);
                  return (
                    <circle
                      key={`dot-${index}`}
                      cx={cx}
                      cy={cy}
                      r={6}
                      fill={c}
                      stroke="#050814"
                      strokeWidth={2}
                    />
                  );
                }}
                activeDot={{ r: 8, fill: "#ffffff", stroke: "#00e5ff", strokeWidth: 2.5 }}
              />
              {inflation.buckets.length >= 2 && (
                <Line
                  yAxisId="score"
                  type="linear"
                  dataKey="trendScore"
                  name="Tendencia"
                  stroke="#fbbf24"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-slate-950/60 border border-dashed border-amber-400/25 text-center text-slate-300 text-sm">
          No hay registros con fecha en esta categoría todavía.
        </div>
      )}

      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
        <span className="inline-flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-gradient-to-t from-blue-500/40 to-purple-500/80 border border-purple-400/40" />
          Barras morado-azul (eje derecho): obras valoradas
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 bg-cyan-400 inline-block" />
          Línea cyan + puntos coloreados (eje izquierdo): nota media del periodo
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-amber-400 inline-block" />
          Tendencia lineal de exigencia
        </span>
      </div>
    </section>
  );
}
