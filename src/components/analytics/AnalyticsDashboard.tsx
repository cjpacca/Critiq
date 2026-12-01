"use client";

import { useMemo, useState } from "react";
import {
  Dna,
  Activity,
  Crosshair,
  CalendarClock,
  Network,
  Film,
  Tv,
  Gamepad2,
  Music,
  BookOpen,
  Layers,
} from "lucide-react";
import {
  MEDIA_COLORS,
  type AnalyticsMediaType,
  type AnalyticsRatingItem,
  type MediaFilter,
} from "@/lib/analytics";
import { BellCurveSection } from "./BellCurveSection";
import { CategoryCorrelationSection } from "./CategoryCorrelationSection";
import { TemporalInflationSection } from "./TemporalInflationSection";
import { CreatorConstellationSection } from "./CreatorConstellationSection";

interface Props {
  items: AnalyticsRatingItem[];
}

type SectionTab = "all" | "bell" | "correlation" | "inflation" | "constellation";

const MEDIA_FILTERS: { id: MediaFilter; label: string; icon: any; color?: string }[] = [
  { id: "all", label: "Todos", icon: Layers },
  { id: "movie", label: "Películas", icon: Film, color: MEDIA_COLORS.movie },
  { id: "tv", label: "Series", icon: Tv, color: MEDIA_COLORS.tv },
  { id: "game", label: "Videojuegos", icon: Gamepad2, color: MEDIA_COLORS.game },
  { id: "music", label: "Música", icon: Music, color: MEDIA_COLORS.music },
  { id: "book", label: "Libros", icon: BookOpen, color: MEDIA_COLORS.book },
];

const SECTION_TABS: {
  id: SectionTab;
  label: string;
  icon: any;
  activeClass: string;
}[] = [
  {
    id: "all",
    label: "Vista Completa",
    icon: Layers,
    activeClass: "bg-gradient-to-r from-cyan-500/25 via-purple-500/25 to-pink-500/25 text-white border-purple-400/50 shadow-[0_0_18px_rgba(168,85,247,0.28)]",
  },
  {
    id: "bell",
    label: "Curva de Campana",
    icon: Activity,
    activeClass: "bg-cyan-500/25 text-cyan-200 border-cyan-400/60 shadow-[0_0_16px_rgba(0,229,255,0.28)]",
  },
  {
    id: "correlation",
    label: "Correlación",
    icon: Crosshair,
    activeClass: "bg-purple-500/25 text-purple-200 border-purple-400/60 shadow-[0_0_16px_rgba(168,85,247,0.3)]",
  },
  {
    id: "inflation",
    label: "Inflación Temporal",
    icon: CalendarClock,
    activeClass: "bg-amber-500/25 text-amber-200 border-amber-400/60 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
  },
  {
    id: "constellation",
    label: "Constelación",
    icon: Network,
    activeClass: "bg-emerald-500/25 text-emerald-200 border-emerald-400/60 shadow-[0_0_16px_rgba(34,197,94,0.3)]",
  },
];

export function AnalyticsDashboard({ items }: Props) {
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [activeSection, setActiveSection] = useState<SectionTab>("all");

  const counts = useMemo(() => {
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

  const filteredItems = useMemo(() => {
    if (mediaFilter === "all") return items;
    return items.filter((i) => i.mediaType === mediaFilter);
  }, [items, mediaFilter]);

  // Elegir el medio con más datos por defecto para el módulo de Correlación
  const defaultCorrelationMedia = useMemo<AnalyticsMediaType>(() => {
    if (mediaFilter !== "all") return mediaFilter;
    const order: AnalyticsMediaType[] = ["music", "game", "tv", "movie", "book"];
    let best: AnalyticsMediaType = "music";
    let bestCount = -1;
    for (const m of order) {
      if (counts[m] > bestCount) {
        best = m;
        bestCount = counts[m];
      }
    }
    return best;
  }, [mediaFilter, counts]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Principal */}
      <header className="relative flex flex-col gap-6 rounded-3xl p-6 md:p-8 border border-purple-500/20 bg-gradient-to-br from-cyan-950/30 via-purple-950/25 to-emerald-950/25 overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-25"
          style={{ background: "radial-gradient(circle, #a855f7 0%, #00e5ff 55%, transparent 75%)" }}
        />
        <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-cyan-500/20 via-purple-500/20 to-pink-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold uppercase tracking-widest mb-3 shadow-[0_0_20px_rgba(0,229,255,0.18)]">
              <Dna size={14} className="text-cyan-300" />
              Laboratorio de Analítica Personal
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-purple-300 to-pink-300">
              ADN Crítico
            </h1>
            <p className="text-slate-300 text-base md:text-lg mt-2 max-w-2xl">
              Radiografía estadística de tus{" "}
              <span className="text-cyan-300 font-black">{items.length}</span> valoraciones: tu severidad, qué decide realmente tus notas, cómo evoluciona tu criterio y tu constelación de creadores.
            </p>
          </div>
        </div>

        {/* Barra de Controles: Filtro Global de Medio + Navegación de Módulos */}
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/10">
          {/* Filtro por Medio */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300/80 mr-1">
              Medio:
            </span>
            {MEDIA_FILTERS.map((f) => {
              const Icon = f.icon;
              const active = mediaFilter === f.id;
              const chipColor = f.color || "#00e5ff";
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMediaFilter(f.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "text-white shadow-lg scale-[1.03]"
                      : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white hover:border-white/25"
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: `${chipColor}30`,
                          borderColor: chipColor,
                          boxShadow: `0 0 18px ${chipColor}40`,
                        }
                      : undefined
                  }
                >
                  <Icon
                    size={14}
                    style={{ color: chipColor }}
                  />
                  {f.label}
                  <span
                    className="px-1.5 py-0.2 rounded text-[10px] font-mono"
                    style={{
                      backgroundColor: active ? `${chipColor}35` : "rgba(255,255,255,0.08)",
                      color: active ? "#ffffff" : chipColor,
                    }}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selector de Vista / Laboratorio */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-white/10 self-start lg:self-auto">
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? tab.activeClass
                      : "text-slate-400 hover:text-white border-transparent hover:bg-white/5"
                  }`}
                >
                  <Icon size={13} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Módulos de Analítica */}
      <div className="space-y-8">
        {(activeSection === "all" || activeSection === "bell") && (
          <BellCurveSection items={filteredItems} mediaFilter={mediaFilter} />
        )}

        {(activeSection === "all" || activeSection === "correlation") && (
          <CategoryCorrelationSection
            key={mediaFilter}
            items={items}
            defaultMediaType={defaultCorrelationMedia}
          />
        )}

        {(activeSection === "all" || activeSection === "inflation") && (
          <TemporalInflationSection items={filteredItems} mediaFilter={mediaFilter} />
        )}

        {(activeSection === "all" || activeSection === "constellation") && (
          <CreatorConstellationSection
            key={`constellation-${mediaFilter}`}
            items={items}
            defaultMediaFilter={mediaFilter}
          />
        )}
      </div>
    </div>
  );
}
