"use client";

import { useMemo } from "react";
import {
  ComposedChart,
  Bar,
  Area,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Activity, Award, Flame, Scale, TrendingUp } from "lucide-react";
import {
  computeBellCurveAnalysis,
  MEDIA_LABELS,
  type AnalyticsRatingItem,
  type MediaFilter,
} from "@/lib/analytics";
import { getColorForScore } from "@/lib/colors";

interface Props {
  items: AnalyticsRatingItem[];
  mediaFilter: MediaFilter;
}

export function BellCurveSection({ items, mediaFilter }: Props) {
  const analysis = useMemo(
    () => computeBellCurveAnalysis(items, mediaFilter),
    [items, mediaFilter]
  );

  if (analysis.count === 0) {
    return (
      <section className="glass-card p-8 border border-white/10">
        <div className="flex items-center gap-3 mb-2">
          <Activity className="text-cyan-400" size={24} />
          <h2 className="text-2xl font-black text-white">Curva de Campana & Severidad Crítica</h2>
        </div>
        <p className="text-neutral-400">
          Aún no tienes obras valoradas en <span className="text-white font-semibold">{MEDIA_LABELS[mediaFilter]}</span> para generar tu distribución.
        </p>
      </section>
    );
  }

  const meanColor = getColorForScore(analysis.mean, analysis.scaleMax);
  const binStep = analysis.scaleMax === 1500 ? 75 : 50;

  return (
    <section className="glass-card p-6 md:p-8 border border-cyan-500/25 bg-gradient-to-br from-cyan-950/25 via-slate-950/40 to-indigo-950/25 space-y-6">
      {/* Cabecera + Arquetipo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-400/50 text-cyan-300 shadow-[0_0_16px_rgba(0,229,255,0.25)]">
              <Activity size={22} />
            </div>
            <h2 className="text-2xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-sky-200 to-blue-300">
              Curva de Campana & Severidad Crítica
            </h2>
          </div>
          <p className="text-slate-300/85 text-sm">
            Distribución de tus <span className="text-cyan-300 font-bold">{analysis.count}</span> valoraciones en{" "}
            <span className="text-white font-semibold">{MEDIA_LABELS[mediaFilter]}</span>{" "}
            {mediaFilter === "all" ? "(normalizadas a escala 0–1000)" : `(escala 0–${analysis.scaleMax})`} comparada con una campana normal teórica.
          </p>
        </div>

        {/* Tarjeta de Arquetipo */}
        <div
          className="px-5 py-4 rounded-2xl border backdrop-blur-md flex items-start gap-4 max-w-md"
          style={{
            background: `linear-gradient(135deg, ${analysis.archetype.badgeColor}22 0%, rgba(10,12,24,0.85) 100%)`,
            borderColor: `${analysis.archetype.badgeColor}66`,
            boxShadow: `0 0 32px ${analysis.archetype.badgeColor}2a`,
          }}
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: `${analysis.archetype.badgeColor}28`,
              borderColor: `${analysis.archetype.badgeColor}75`,
              color: analysis.archetype.badgeColor,
            }}
          >
            <Scale size={22} />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
              Arquetipo Crítico
            </div>
            <div className="text-lg font-black text-white leading-tight">
              {analysis.archetype.title}
            </div>
            <div
              className="text-xs font-bold mb-1"
              style={{ color: analysis.archetype.badgeColor }}
            >
              {analysis.archetype.subtitle}
            </div>
            <p className="text-xs text-slate-300/90 leading-relaxed">
              {analysis.archetype.description}
            </p>
          </div>
        </div>
      </div>

      {/* KPIs Estadísticos con identidad cromática */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div
          className="rounded-2xl p-4 border"
          style={{
            background: `linear-gradient(135deg, ${getColorForScore(analysis.mean, analysis.scaleMax, 0.18)} 0%, rgba(10,12,22,0.75) 100%)`,
            borderColor: getColorForScore(analysis.mean, analysis.scaleMax, 0.45),
          }}
        >
          <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: meanColor }}>
            Media
          </div>
          <div className="text-3xl font-black font-mono" style={{ color: meanColor }}>
            {analysis.mean}
            <span className="text-xs text-slate-400 font-sans ml-1">/{analysis.scaleMax}</span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-500/20 to-indigo-950/40 border border-blue-400/35 rounded-2xl p-4">
          <div className="text-xs text-blue-300 font-bold uppercase tracking-wider mb-1">Mediana</div>
          <div className="text-3xl font-black font-mono text-blue-100">
            {analysis.median}
          </div>
          <div className="text-[11px] text-blue-300/75 mt-0.5">
            Rango: {analysis.min}–{analysis.max}
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-500/20 to-fuchsia-950/40 border border-purple-400/35 rounded-2xl p-4">
          <div className="text-xs text-purple-300 font-bold uppercase tracking-wider mb-1">Desv. Estándar</div>
          <div className="text-3xl font-black font-mono text-purple-200">±{analysis.stdDev}</div>
          <div className="text-[11px] text-purple-300/75 mt-0.5">
            {analysis.stdDev / analysis.scaleMax > 0.14 ? "Escala muy amplia" : "Criterio concentrado"}
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/20 to-teal-950/40 border border-emerald-400/35 rounded-2xl p-4">
          <div className="text-xs text-emerald-300 font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
            <Award size={12} className="text-emerald-300" /> Joyas (≥85%)
          </div>
          <div className="text-3xl font-black font-mono text-emerald-300">
            {analysis.masterpieceRate}%
          </div>
          <div className="text-[11px] text-emerald-300/75 mt-0.5">
            ≥ {Math.round(analysis.scaleMax * 0.85)} pts
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-500/20 to-orange-950/40 border border-rose-400/35 rounded-2xl p-4 col-span-2 md:col-span-1">
          <div className="text-xs text-rose-300 font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
            <Flame size={12} className="text-rose-400" /> Bajo 50%
          </div>
          <div className="text-3xl font-black font-mono text-rose-300">
            {analysis.belowHalfRate}%
          </div>
          <div className="text-[11px] text-rose-300/75 mt-0.5">
            &lt; {Math.round(analysis.scaleMax * 0.5)} pts
          </div>
        </div>
      </div>

      {/* Gráfica Histograma + Curva Normal */}
      <div className="h-[340px] w-full bg-slate-950/65 rounded-2xl border border-cyan-500/15 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={analysis.bins} margin={{ top: 18, right: 20, left: 0, bottom: 8 }}>
            <defs>
              <linearGradient id="bellAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00e5ff" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" vertical={false} />
            <XAxis
              dataKey="rangeLabel"
              stroke="#64748b"
              tick={{ fill: "#cbd5e1", fontSize: 11 }}
              tickLine={false}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fill: "#cbd5e1", fontSize: 11 }}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(56,189,248,0.08)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                const low = Number(d.rangeLabel);
                const high = low + binStep;
                const color = getColorForScore(d.normalizedMidpoint, 1000);
                return (
                  <div
                    className="bg-[#090d1a]/95 border rounded-xl px-4 py-3 shadow-2xl text-xs space-y-1"
                    style={{ borderColor: `${color}80` }}
                  >
                    <div className="font-black text-sm" style={{ color }}>
                      Tramo {low} – {high} pts
                    </div>
                    <div className="text-white font-semibold">
                      {d.count} {d.count === 1 ? "obra" : "obras"} ({d.percentage}%)
                    </div>
                    <div className="text-slate-300">
                      Esperado (campana normal): <span className="text-cyan-300 font-mono font-bold">{d.normalExpected}</span>
                    </div>
                  </div>
                );
              }}
            />
            <ReferenceLine
              x={String(Math.floor(analysis.mean / binStep) * binStep)}
              stroke="#00e5ff"
              strokeDasharray="4 4"
              strokeWidth={2}
              label={{
                value: `Media (${analysis.mean})`,
                position: "top",
                fill: "#00e5ff",
                fontSize: 11,
                fontWeight: 800,
              }}
            />
            <Bar dataKey="count" radius={[7, 7, 0, 0]} maxBarSize={36}>
              {analysis.bins.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={getColorForScore(entry.normalizedMidpoint, 1000, 0.92)}
                />
              ))}
            </Bar>
            <Area
              type="monotone"
              dataKey="normalExpected"
              stroke="#38bdf8"
              strokeWidth={2.5}
              fill="url(#bellAreaGrad)"
              dot={false}
              name="Campana Normal"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Leyenda explicativa */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm bg-gradient-to-r from-red-500 via-yellow-400 to-green-400" />
            Barras: tus obras reales (paleta oficial Critiq)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-5 h-0.5 bg-sky-400 inline-block" />
            Curva celeste: campana normal ideal según tu media y desviación
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
          <TrendingUp size={13} />
          Sólidas (70–85%): {analysis.solidRate}%
        </span>
      </div>
    </section>
  );
}
