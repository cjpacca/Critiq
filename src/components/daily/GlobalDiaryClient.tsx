"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookOpenText,
  Eye,
  EyeOff,
  Search,
  Trash2,
  History,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { CurrentlyConsumingWidget } from "@/components/daily/CurrentlyConsumingWidget";
import { deleteDiaryEntry } from "@/app/actions/dailyConsumption";
import { getColorForScore } from "@/lib/colors";
import type {
  ConsumptionTrackerDTO,
  DiaryEntryDTO,
  RewatchSnapshotDTO,
} from "@/lib/dailyConsumption";

interface RewatchHighlight {
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  maxScore: number;
  passes: RewatchSnapshotDTO[];
  delta: number;
}

interface Props {
  activeTrackers: ConsumptionTrackerDTO[];
  initialEntries: DiaryEntryDTO[];
  rewatchHighlights: RewatchHighlight[];
}

function resolveRateUrl(mediaType: string, externalId: string): string {
  if (mediaType.startsWith("custom:")) {
    const slug = mediaType.slice("custom:".length);
    return `/media/${slug}/rate/${encodeURIComponent(externalId)}`;
  }
  return `/rate/${mediaType}/${encodeURIComponent(externalId)}`;
}

export function GlobalDiaryClient({
  activeTrackers,
  initialEntries,
  rewatchHighlights,
}: Props) {
  const [entries, setEntries] = useState<DiaryEntryDTO[]>(initialEntries);
  const [searchQuery, setSearchQuery] = useState("");
  const [mediaFilter, setMediaFilter] = useState<string>("all");
  const [revealAllSpoilers, setRevealAllSpoilers] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const mediaCategories = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number }>();
    for (const e of entries) {
      const prev = map.get(e.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(e.mediaLabel, { label: e.mediaLabel, color: e.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (mediaFilter !== "all" && e.mediaLabel !== mediaFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.progressMarker || "").toLowerCase().includes(q) ||
        (e.mood || "").toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, mediaFilter]);

  const handleDeleteEntry = async (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    try {
      await deleteDiaryEntry(id);
    } catch {
      // ignore
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Cabecera */}
      <header className="rounded-3xl p-6 md:p-8 border border-purple-500/30 bg-gradient-to-br from-indigo-950/45 via-slate-950/85 to-cyan-950/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <BookOpenText size={14} />
            Consumo Diario & Memoria Crítica
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-white to-purple-300 tracking-tight">
            Diario, Bitácora & Rewatch
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Sigue tu progreso en vivo, guarda pensamientos fechados con protección anti-spoilers y observa cómo evoluciona tu opinión en cada rewatch o re-lectura.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 shrink-0">
          <div className="px-4 py-3 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 text-center">
            <div className="text-2xl font-black text-cyan-300">{activeTrackers.filter((t) => t.status === "En Curso").length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">En Curso</div>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-purple-500/15 border border-purple-400/35 text-center">
            <div className="text-2xl font-black text-purple-300">{entries.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Notas</div>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-center">
            <div className="text-2xl font-black text-amber-300">{rewatchHighlights.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Rewatch</div>
          </div>
        </div>
      </header>

      {/* Widget Actualmente Consumiendo */}
      <CurrentlyConsumingWidget initialTrackers={activeTrackers} showDiaryLink={false} />

      {/* Historial de Evolución de Opinión (Rewatch / Re-lectura / Re-jugado) */}
      {rewatchHighlights.length > 0 && (
        <section className="rounded-3xl p-6 md:p-7 border border-amber-500/25 bg-gradient-to-br from-amber-950/20 via-slate-950/80 to-rose-950/20">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
                <History className="text-amber-400" size={22} />
                Evolución de Opinión (Rewatch & Revisiones)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Obras con múltiples pasadas registradas (separadas por ≥ 2 semanas).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {rewatchHighlights.map((item) => {
              const last = item.passes[item.passes.length - 1];
              const lastColor = getColorForScore(last.totalScore, item.maxScore);
              const href = resolveRateUrl(item.mediaType, item.externalId);
              return (
                <Link
                  key={`${item.mediaType}-${item.externalId}`}
                  href={href}
                  className="rounded-2xl p-4 border border-white/10 bg-slate-950/75 hover:border-amber-400/45 transition-all group flex flex-col gap-3"
                >
                  <div className="flex items-center gap-3">
                    {item.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.posterUrl}
                        alt={item.title}
                        className="w-12 h-16 rounded-xl object-cover border border-white/15"
                      />
                    ) : (
                      <div
                        className="w-12 h-16 rounded-xl border border-white/15 flex items-center justify-center text-xs font-black"
                        style={{ backgroundColor: `${item.colorHex}25`, color: item.colorHex }}
                      >
                        {item.mediaLabel.slice(0, 3).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: item.colorHex }}>
                        {item.mediaLabel} · {item.passes.length} {item.passes.length === 1 ? "pasada" : "pasadas"}
                      </div>
                      <h3 className="text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono font-black text-base" style={{ color: lastColor }}>
                          {last.totalScore}
                        </span>
                        <span className="text-[11px] text-slate-400">/ {item.maxScore}</span>
                        {item.passes.length > 1 && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              item.delta > 0
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                                : item.delta < 0
                                ? "bg-rose-500/20 text-rose-300 border border-rose-400/35"
                                : "bg-slate-800 text-slate-300 border border-white/10"
                            }`}
                          >
                            {item.delta > 0 ? (
                              <TrendingUp size={11} />
                            ) : item.delta < 0 ? (
                              <TrendingDown size={11} />
                            ) : (
                              <Minus size={11} />
                            )}
                            {item.delta > 0 ? `+${item.delta}` : item.delta}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mini línea temporal de pasadas */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-white/10">
                    {item.passes.map((p, idx) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-lg bg-white/5 border border-white/10"
                      >
                        <span className="text-slate-400">#{p.passNumber}</span>
                        <span className="font-bold" style={{ color: getColorForScore(p.totalScore, item.maxScore) }}>
                          {p.totalScore}
                        </span>
                        {idx < item.passes.length - 1 && <span className="text-slate-500 ml-0.5">→</span>}
                      </div>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Bitácora Cronológica Global */}
      <section className="rounded-3xl p-6 md:p-7 border border-purple-500/25 bg-slate-950/65 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Sparkles className="text-purple-400" size={22} />
            Bitácora en Vivo ({filteredEntries.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar en tus notas..."
                className="pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-400/40"
              />
            </div>

            <button
              type="button"
              onClick={() => setRevealAllSpoilers((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
                revealAllSpoilers
                  ? "bg-amber-500/25 border-amber-400/50 text-amber-200"
                  : "bg-slate-900 border-white/15 text-slate-300 hover:text-white"
              }`}
            >
              {revealAllSpoilers ? <Eye size={14} /> : <EyeOff size={14} />}
              {revealAllSpoilers ? "Spoilers Visibles" : "Proteger Spoilers"}
            </button>
          </div>
        </div>

        {/* Filtros por medio */}
        {mediaCategories.length > 1 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMediaFilter("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                mediaFilter === "all"
                  ? "bg-purple-500/25 border-purple-400 text-white"
                  : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white"
              }`}
            >
              Todos ({entries.length})
            </button>
            {mediaCategories.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => setMediaFilter(cat.label)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-all"
                style={
                  mediaFilter === cat.label
                    ? {
                        backgroundColor: `${cat.color}2e`,
                        borderColor: cat.color,
                        color: "#fff",
                      }
                    : {
                        backgroundColor: "rgba(15,23,42,0.7)",
                        borderColor: "rgba(255,255,255,0.1)",
                        color: "#cbd5e1",
                      }
                }
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        )}

        {filteredEntries.length === 0 ? (
          <div className="rounded-2xl p-10 text-center border border-dashed border-white/15 bg-slate-900/40">
            <BookOpenText size={32} className="mx-auto text-purple-400/60 mb-3" />
            <p className="text-white font-bold">Tu bitácora aún está en blanco</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Añade notas desde cualquier obra en curso o entra a la ficha de una serie, libro, película o anime para registrar tus impresiones en vivo.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => {
              const hiddenSpoiler = entry.isSpoiler && !revealAllSpoilers && !revealedIds[entry.id];
              const dateLabel = new Date(entry.entryDate).toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });

              return (
                <article
                  key={entry.id}
                  className="rounded-2xl p-4 border bg-slate-900/65 flex gap-4 items-start transition-all hover:bg-slate-900/90"
                  style={{ borderColor: `${entry.colorHex}35` }}
                >
                  <Link href={entry.rateUrl} className="shrink-0">
                    {entry.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.posterUrl}
                        alt={entry.title}
                        className="w-12 h-16 rounded-xl object-cover border border-white/15"
                      />
                    ) : (
                      <div
                        className="w-12 h-16 rounded-xl border border-white/15 flex items-center justify-center text-[10px] font-black"
                        style={{ backgroundColor: `${entry.colorHex}25`, color: entry.colorHex }}
                      >
                        {entry.mediaLabel.slice(0, 3).toUpperCase()}
                      </div>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Link
                          href={entry.rateUrl}
                          className="font-bold text-white text-sm hover:text-cyan-300 transition-colors inline-flex items-center gap-1"
                        >
                          {entry.title}
                          <ArrowUpRight size={13} className="opacity-60" />
                        </Link>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{
                            backgroundColor: `${entry.colorHex}20`,
                            borderColor: `${entry.colorHex}45`,
                            color: "#f1f5f9",
                          }}
                        >
                          {entry.mediaLabel}
                        </span>
                        {entry.progressMarker && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                            📍 {entry.progressMarker}
                          </span>
                        )}
                        {entry.mood && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 border border-purple-400/35 text-purple-200">
                            {entry.mood}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} /> {dateLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                          title="Eliminar nota"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {hiddenSpoiler ? (
                      <button
                        type="button"
                        onClick={() => toggleReveal(entry.id)}
                        className="w-full text-left p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs font-semibold flex items-center justify-between hover:bg-amber-500/15 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <EyeOff size={14} /> Nota marcada con Spoiler — haz clic para revelar
                        </span>
                        <Eye size={14} />
                      </button>
                    ) : (
                      <div className="relative">
                        <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {entry.content}
                        </p>
                        {entry.isSpoiler && !revealAllSpoilers && (
                          <button
                            type="button"
                            onClick={() => toggleReveal(entry.id)}
                            className="mt-1.5 text-[11px] text-amber-300/80 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <EyeOff size={11} /> Ocultar spoiler
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
