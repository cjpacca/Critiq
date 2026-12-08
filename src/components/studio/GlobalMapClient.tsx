"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Globe, Layers, MapPin, Search, Plus } from "lucide-react";
import type { CustomModuleDTO } from "@/lib/customModules";
import { InteractiveExperienceMap, type MapPinItem } from "@/components/studio/InteractiveExperienceMap";
import { ModuleIcon } from "@/components/ModuleIcon";
import { getColorForScore } from "@/lib/colors";

interface Props {
  mapModules: CustomModuleDTO[];
  pins: (MapPinItem & { moduleSlug: string; moduleName: string; moduleColor: string })[];
}

export function GlobalMapClient({ mapModules, pins }: Props) {
  const [selectedSlug, setSelectedSlug] = useState<string>("all");

  const filteredPins = useMemo(
    () => (selectedSlug === "all" ? pins : pins.filter((p) => p.moduleSlug === selectedSlug)),
    [pins, selectedSlug]
  );

  const activeAccent = useMemo(() => {
    if (selectedSlug === "all") return "#0ea5e9";
    return mapModules.find((m) => m.slug === selectedSlug)?.colorHex || "#0ea5e9";
  }, [selectedSlug, mapModules]);

  const topPin = useMemo(() => {
    if (filteredPins.length === 0) return null;
    return [...filteredPins].sort((a, b) => b.score / b.maxScore - a.score / a.maxScore)[0];
  }, [filteredPins]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="rounded-3xl p-6 md:p-8 border border-sky-500/30 bg-gradient-to-br from-sky-950/35 via-slate-950/80 to-rose-950/25 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <Globe size={14} />
            Atlas Personal de Critiq
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-cyan-200 to-rose-200 tracking-tight">
            Mapa de Experiencias
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Todos tus restaurantes, cafés, ciudades y viajes geolocalizados en un solo mapa interactivo (estilo Oscuro, Calles o Satélite, 100% gratis sin API key).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/search?filter=custom:viajes"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 text-white font-bold text-sm hover:brightness-110 shadow-lg"
          >
            <Search size={15} /> Buscar Destinos
          </Link>
          <Link
            href="/search?filter=custom:gastronomia"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white font-bold text-sm hover:brightness-110 shadow-lg"
          >
            <Plus size={15} /> Buscar Restaurantes
          </Link>
        </div>
      </header>

      {/* Filtros por módulo de mapa */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950/60 border border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSlug("all")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              selectedSlug === "all"
                ? "bg-sky-500/25 border-sky-400 text-white shadow-[0_0_14px_rgba(14,165,233,0.35)]"
                : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            <Layers size={13} className="text-sky-400" />
            Todos ({pins.length})
          </button>

          {mapModules.map((mod) => {
            const count = pins.filter((p) => p.moduleSlug === mod.slug).length;
            const active = selectedSlug === mod.slug;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedSlug(mod.slug)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                style={
                  active
                    ? {
                        backgroundColor: `${mod.colorHex}2e`,
                        borderColor: mod.colorHex,
                        color: "#ffffff",
                        boxShadow: `0 0 14px ${mod.colorHex}40`,
                      }
                    : {
                        backgroundColor: "rgba(15,23,42,0.7)",
                        borderColor: "rgba(255,255,255,0.1)",
                        color: "#cbd5e1",
                      }
                }
              >
                <ModuleIcon name={mod.icon} size={13} style={{ color: mod.colorHex }} />
                {mod.name} ({count})
              </button>
            );
          })}
        </div>

        {topPin && (
          <Link
            href={`/media/${topPin.moduleSlug}/rate/${encodeURIComponent(topPin.externalId)}`}
            className="text-xs text-slate-300 hover:text-white flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-xl border border-white/10"
          >
            <MapPin size={13} style={{ color: getColorForScore(topPin.score, topPin.maxScore) }} />
            Top lugar: <strong className="text-white">{topPin.title}</strong>
            <span
              className="font-mono font-black"
              style={{ color: getColorForScore(topPin.score, topPin.maxScore) }}
            >
              {topPin.score}
            </span>
          </Link>
        )}
      </div>

      {/* Mapa Global */}
      <InteractiveExperienceMap
        moduleSlug={selectedSlug === "all" ? mapModules[0]?.slug || "viajes" : selectedSlug}
        accentHex={activeAccent}
        pins={filteredPins}
        heightClass="h-[560px]"
      />
    </div>
  );
}
