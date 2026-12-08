"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Plus, Search, Sliders, MapPin } from "lucide-react";
import type { CustomModuleDTO } from "@/lib/customModules";
import { getColorForScore } from "@/lib/colors";
import { ModuleIcon } from "@/components/ModuleIcon";
import { ManualEntryModal } from "@/components/ManualEntryModal";
import { InteractiveExperienceMap, type MapPinItem } from "@/components/studio/InteractiveExperienceMap";

interface RatedCustomItem {
  id: string;
  externalId: string;
  title: string;
  subtitle: string | null;
  posterUrl: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  totalScore: number;
}

interface Props {
  module: CustomModuleDTO;
  items: RatedCustomItem[];
}

export function CustomModuleCatalogClient({ module, items }: Props) {
  const [manualOpen, setManualOpen] = useState(false);

  const isMapModule = module.visualType === "map" || module.provider === "osm_places";

  const mapPins = useMemo<MapPinItem[]>(
    () =>
      items
        .filter((i) => typeof i.latitude === "number" && typeof i.longitude === "number")
        .map((i) => ({
          id: i.id,
          externalId: i.externalId,
          title: i.title,
          subtitle: i.subtitle,
          locationName: i.locationName,
          posterUrl: i.posterUrl,
          latitude: i.latitude as number,
          longitude: i.longitude as number,
          score: i.totalScore,
          maxScore: module.maxScore,
        })),
    [items, module.maxScore]
  );

  return (
    <div className="animate-fade-in space-y-8">
      <header
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 p-6 rounded-3xl border backdrop-blur-md"
        style={{
          borderColor: `${module.colorHex}45`,
          background: `linear-gradient(125deg, ${module.colorHex}22 0%, rgba(10,14,28,0.85) 60%)`,
        }}
      >
        <div className="flex items-center gap-5">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: `${module.colorHex}28`,
              borderColor: `${module.colorHex}65`,
              color: module.colorHex,
              boxShadow: `0 0 24px ${module.colorHex}35`,
            }}
          >
            <ModuleIcon name={module.icon} size={32} />
          </div>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tight">{module.name}</h1>
            <p className="text-slate-300 mt-1">
              Tienes{" "}
              <span className="font-bold" style={{ color: module.colorHex }}>
                {items.length}
              </span>{" "}
              {items.length === 1 ? "experiencia valorada" : "experiencias valoradas"} · Escala 0–{module.maxScore} pts
            </p>
            {module.description && (
              <p className="text-xs text-slate-400 mt-0.5">{module.description}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {module.provider !== "manual" && (
            <Link
              href={`/search?filter=custom:${module.slug}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm text-white transition-all hover:brightness-110 shadow-lg"
              style={{ background: `linear-gradient(90deg, ${module.colorHex}, #6366f1)` }}
            >
              <Search size={16} />
              Buscar {module.name}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm transition-all cursor-pointer"
          >
            <Plus size={16} />
            Añadir Manual
          </button>
          <Link
            href={`/studio?edit=${module.slug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white text-xs font-bold transition-all"
            title="Editar categorías o color en Media Studio"
          >
            <Sliders size={14} />
            Personalizar
          </Link>
        </div>
      </header>

      {/* Mapa Interactivo de Experiencias (Gastronomía, Viajes y cualquier módulo con proveedor OSM) */}
      {isMapModule && (
        <section className="space-y-3">
          <InteractiveExperienceMap
            moduleSlug={module.slug}
            accentHex={module.colorHex}
            pins={mapPins}
            heightClass="h-[420px]"
          />
        </section>
      )}

      {items.length === 0 ? (
        <div
          className="glass-card p-12 text-center border-dashed border-2 space-y-4"
          style={{ borderColor: `${module.colorHex}35` }}
        >
          <p className="text-slate-300 text-lg font-semibold">
            Aún no has valorado nada en <span style={{ color: module.colorHex }}>{module.name}</span>.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {module.provider !== "manual" && (
              <Link
                href={`/search?filter=custom:${module.slug}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white"
                style={{ backgroundColor: module.colorHex }}
              >
                <Search size={16} /> Ir a buscar →
              </Link>
            )}
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm cursor-pointer"
            >
              <Plus size={16} /> Crear primera ficha manual
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {items.map((item) => {
            const scoreColor = getColorForScore(item.totalScore, module.maxScore);
            return (
              <Link
                key={item.id}
                href={`/media/${module.slug}/rate/${encodeURIComponent(item.externalId)}`}
                className="group flex flex-col gap-2.5"
              >
                <div
                  className={`relative ${module.provider === "podcasts" || isMapModule ? "aspect-square" : "aspect-[2/3]"} rounded-2xl overflow-hidden border shadow-lg bg-slate-900/70 transition-all duration-300 group-hover:-translate-y-1`}
                  style={{ borderColor: getColorForScore(item.totalScore, module.maxScore, 0.38) }}
                >
                  {item.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center"
                      style={{ background: `linear-gradient(145deg, ${module.colorHex}25, #090d1a)` }}
                    >
                      <ModuleIcon name={module.icon} size={32} style={{ color: module.colorHex }} />
                      <span className="text-xs font-bold text-slate-300 line-clamp-2">{item.title}</span>
                    </div>
                  )}
                  <div
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-slate-950/90 backdrop-blur-md border font-black font-mono text-sm shadow-lg"
                    style={{
                      color: scoreColor,
                      borderColor: getColorForScore(item.totalScore, module.maxScore, 0.55),
                    }}
                  >
                    {item.totalScore}
                  </div>
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm line-clamp-1 group-hover:text-cyan-300 transition-colors">
                    {item.title}
                  </h3>
                  {(item.locationName || item.subtitle) && (
                    <p className="text-slate-400 text-xs line-clamp-1 flex items-center gap-1">
                      {isMapModule && <MapPin size={11} style={{ color: module.colorHex }} className="shrink-0" />}
                      <span className="truncate">{item.locationName || item.subtitle}</span>
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <ManualEntryModal
        isOpen={manualOpen}
        onClose={() => setManualOpen(false)}
        defaultTarget={module.slug}
        targets={[
          {
            id: module.slug,
            label: module.name,
            subtitlePlaceholder: isMapModule
              ? "Ciudad, barrio o especialidad..."
              : module.provider === "comics"
              ? "Guionista, dibujante o editorial..."
              : "Creador, estudio, autor o lugar...",
            color: module.colorHex,
            supportsLocation: isMapModule,
          },
        ]}
      />
    </div>
  );
}
