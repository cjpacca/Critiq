"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Trophy,
  Crown,
  Play,
  RotateCcw,
  Sparkles,
  Crosshair,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Trash2,
  Swords,
  Scale,
  History,
  Shuffle,
  ListOrdered,
} from "lucide-react";
import {
  advanceSymmetricBracket,
  buildSymmetricBracket,
  getWingRoundLabel,
  type ArenaWorkDTO,
  type BracketMatch,
  type SymmetricBracketState,
  type TournamentRecordDTO,
} from "@/lib/arena";
import type { CollectionDTO } from "@/lib/curatorial";
import { deleteTournamentRecord, saveTournamentRecord } from "@/app/actions/arena";
import { getColorForScore } from "@/lib/colors";

interface Props {
  works: ArenaWorkDTO[];
  collections: CollectionDTO[];
  initialTournaments: TournamentRecordDTO[];
  onTournamentSaved: (record: TournamentRecordDTO) => void;
  onTournamentDeleted: (id: string) => void;
  onComparePair: (uids: string[]) => void;
}

const BRACKET_SIZES = [8, 16, 32, 64] as const;

export function SymmetricBracketPanel({
  works,
  collections,
  initialTournaments,
  onTournamentSaved,
  onTournamentDeleted,
  onComparePair,
}: Props) {
  // Configuración de nuevo torneo
  const [tournName, setTournName] = useState("Copa Critiq 2026");
  const [sourceScope, setSourceScope] = useState<string>("all"); // "all" | "media:<label>" | "col:<id>"
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [size, setSize] = useState<8 | 16 | 32 | 64>(16);
  const [seedingMode, setSeedingMode] = useState<"score" | "random">("score");

  // Estado del torneo activo
  const [bracket, setBracket] = useState<SymmetricBracketState | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [savingRecord, setSavingRecord] = useState(false);
  const [savedTournamentId, setSavedTournamentId] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const workByUid = useMemo(() => new Map(works.map((w) => [w.uid, w])), [works]);

  const mediaFilters = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number }>();
    for (const w of works) {
      const prev = map.get(w.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(w.mediaLabel, { label: w.mediaLabel, color: w.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [works]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const w of works) {
      if (w.releaseYear) set.add(w.releaseYear);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [works]);

  const eligibleWorks = useMemo(() => {
    let pool = works;
    if (sourceScope.startsWith("media:")) {
      const label = sourceScope.slice("media:".length);
      pool = pool.filter((w) => w.mediaLabel === label);
    } else if (sourceScope.startsWith("col:")) {
      const colId = sourceScope.slice("col:".length);
      const col = collections.find((c) => c.id === colId);
      if (col) {
        const uidSet = new Set(col.items.map((i) => `${i.mediaType}::${i.externalId}`));
        pool = pool.filter((w) => uidSet.has(w.uid));
      }
    }
    if (yearFilter !== "all") {
      const yr = parseInt(yearFilter, 10);
      pool = pool.filter((w) => w.releaseYear === yr);
    }
    return pool;
  }, [works, collections, sourceScope, yearFilter]);

  const filterLabel = useMemo(() => {
    let base = "Cross-Media (Todos)";
    if (sourceScope.startsWith("media:")) base = sourceScope.slice("media:".length);
    else if (sourceScope.startsWith("col:")) {
      const col = collections.find((c) => c.id === sourceScope.slice("col:".length));
      if (col) base = `Colección: ${col.name}`;
    }
    if (yearFilter !== "all") base += ` · ${yearFilter}`;
    return base;
  }, [sourceScope, yearFilter, collections]);

  const handleStartTournament = () => {
    if (eligibleWorks.length < size) return;
    const generated = buildSymmetricBracket(
      eligibleWorks,
      size,
      tournName,
      filterLabel,
      seedingMode
    );
    setBracket(generated);
    setSavedTournamentId(null);
    setZoom(size === 64 ? 0.78 : size === 32 ? 0.88 : 1);
    setTimeout(() => {
      centerBracketScroll();
    }, 60);
  };

  const centerBracketScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      left: Math.max(0, (el.scrollWidth - el.clientWidth) / 2),
      behavior: "smooth",
    });
  };

  const handlePickWinner = (matchId: string, winnerUid: string) => {
    if (!bracket) return;
    setBracket((prev) => (prev ? advanceSymmetricBracket(prev, matchId, winnerUid) : prev));
  };

  // Estadísticas de progreso del torneo activo y siguiente partido jugable
  const bracketProgress = useMemo(() => {
    if (!bracket) return { done: 0, total: 0, nextPlayable: null as BracketMatch | null };
    const allMatches: BracketMatch[] = [];
    const maxWingRounds = bracket.leftRounds.length;
    // Recorrer por ronda (desde exterior hacia el centro) alternando Izquierda y Derecha
    for (let r = 0; r < maxWingRounds; r++) {
      allMatches.push(...bracket.leftRounds[r]);
      allMatches.push(...bracket.rightRounds[r]);
    }
    allMatches.push(bracket.finalMatch);

    const done = allMatches.filter((m) => Boolean(m.winnerUid)).length;
    const nextPlayable =
      allMatches.find((m) => !m.winnerUid && m.slotA && m.slotB) || null;
    return { done, total: allMatches.length, nextPlayable };
  }, [bracket]);

  const handleSaveChampion = async () => {
    if (!bracket || !bracket.championUid || savingRecord || savedTournamentId) return;
    const champ = workByUid.get(bracket.championUid);
    if (!champ) return;
    const runnerUp = bracket.runnerUpUid ? workByUid.get(bracket.runnerUpUid) : null;

    setSavingRecord(true);
    try {
      const saved = await saveTournamentRecord({
        name: bracket.name,
        size: bracket.size,
        filterLabel: bracket.filterLabel,
        seedingMode: bracket.seedingMode,
        champion: {
          mediaType: champ.mediaType,
          externalId: champ.externalId,
          title: champ.title,
          posterUrl: champ.posterUrl,
          mediaLabel: champ.mediaLabel,
          colorHex: champ.colorHex,
          rateUrl: champ.rateUrl,
        },
        runnerUpTitle: runnerUp?.title || null,
        bracketJson: JSON.stringify({
          size: bracket.size,
          championUid: bracket.championUid,
          runnerUpUid: bracket.runnerUpUid,
        }),
      });
      setSavedTournamentId(saved.id);
      onTournamentSaved(saved);
    } finally {
      setSavingRecord(false);
    }
  };

  const handleDeletePastTournament = async (id: string) => {
    await deleteTournamentRecord(id);
    onTournamentDeleted(id);
  };

  // Renderizado compacto de un partido dentro de las alas izquierda/derecha
  const renderMatchCard = (match: BracketMatch, align: "left" | "right") => {
    const workA = match.slotA ? workByUid.get(match.slotA) : null;
    const workB = match.slotB ? workByUid.get(match.slotB) : null;
    const canVote = Boolean(workA && workB);

    const renderSlot = (work: ArenaWorkDTO | null | undefined, isTop: boolean) => {
      if (!work) {
        return (
          <div
            className={`h-9 px-2.5 flex items-center text-[10px] text-slate-600 italic ${
              isTop ? "border-b border-white/8" : ""
            }`}
          >
            Por definir...
          </div>
        );
      }
      const isWinner = match.winnerUid === work.uid;
      const isLoser = Boolean(match.winnerUid) && !isWinner;
      return (
        <button
          type="button"
          disabled={!canVote}
          onClick={() => handlePickWinner(match.id, work.uid)}
          className={`w-full h-9 px-2 flex items-center gap-2 text-left transition-all ${
            isTop ? "border-b border-white/10" : ""
          } ${
            canVote ? "cursor-pointer hover:bg-white/10" : "cursor-default"
          } ${
            isWinner
              ? "bg-amber-400/20 text-white"
              : isLoser
              ? "opacity-40 text-slate-400 line-through"
              : "text-slate-200"
          } ${align === "right" ? "flex-row-reverse text-right" : ""}`}
          title={`${work.title} (${work.score}/${work.maxScore})`}
        >
          {work.posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={work.posterUrl}
              alt={work.title}
              className="w-5 h-7 rounded object-cover shrink-0 border border-white/15"
            />
          ) : (
            <span
              className="w-5 h-7 rounded shrink-0 flex items-center justify-center text-[8px] font-black"
              style={{ backgroundColor: `${work.colorHex}30`, color: work.colorHex }}
            >
              {work.mediaLabel.slice(0, 2).toUpperCase()}
            </span>
          )}
          <span className="flex-1 text-[11px] font-bold truncate">{work.title}</span>
          <span
            className="font-mono text-[10px] font-black shrink-0"
            style={{ color: isWinner ? "#fbbf24" : getColorForScore(work.score, work.maxScore) }}
          >
            {work.score}
          </span>
        </button>
      );
    };

    return (
      <div
        key={match.id}
        className={`w-[205px] rounded-xl border overflow-hidden shadow-md transition-all ${
          canVote && !match.winnerUid
            ? "border-cyan-400/55 bg-slate-900/95 shadow-[0_0_14px_rgba(6,182,212,0.16)]"
            : match.winnerUid
            ? "border-amber-400/35 bg-slate-950/90"
            : "border-white/10 bg-slate-950/60"
        }`}
      >
        {renderSlot(workA, true)}
        {renderSlot(workB, false)}
      </div>
    );
  };

  // Altura proporcional del bracket según cantidad de partidos en la ronda exterior (size / 4 por lado)
  const outerMatchesPerWing = bracket ? bracket.size / 4 : 4;
  const bracketMinHeightPx = Math.max(360, outerMatchesPerWing * 90);

  const finalWorkLeft = bracket?.finalMatch.slotA ? workByUid.get(bracket.finalMatch.slotA) : null;
  const finalWorkRight = bracket?.finalMatch.slotB ? workByUid.get(bracket.finalMatch.slotB) : null;
  const championWork = bracket?.championUid ? workByUid.get(bracket.championUid) : null;
  const runnerUpWork = bracket?.runnerUpUid ? workByUid.get(bracket.runnerUpUid) : null;

  return (
    <div className="space-y-8">
      {/* CONFIGURADOR DE NUEVO TORNEO */}
      {!bracket && (
        <section className="rounded-3xl p-6 md:p-7 border border-amber-500/30 bg-gradient-to-br from-amber-950/25 via-slate-950/85 to-purple-950/25 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
              <Trophy size={15} />
              Llaves Simétricas hacia el Centro (Izquierda vs. Derecha → Gran Final Central)
            </div>
            <h2 className="text-2xl font-black text-white">Configurar Nuevo Torneo</h2>
            <p className="text-xs text-slate-400 mt-1">
              Para Top 64 se colocan <strong className="text-white">32 obras a la izquierda y 32 a la derecha</strong> avanzando hacia el centro (igual para Top 32: 16 vs 16, Top 16: 8 vs 8, Top 8: 4 vs 4).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Nombre del Torneo
              </label>
              <input
                type="text"
                value={tournName}
                onChange={(e) => setTournName(e.target.value)}
                placeholder="Ej. Copa Critiq Música 2026"
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white font-semibold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Participantes (Medio / Colección)
              </label>
              <select
                value={sourceScope}
                onChange={(e) => setSourceScope(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value="all">Cross-Media — Todas ({works.length})</option>
                <optgroup label="Por Medio">
                  {mediaFilters.map((m) => (
                    <option key={m.label} value={`media:${m.label}`}>
                      {m.label} ({m.count})
                    </option>
                  ))}
                </optgroup>
                {collections.length > 0 && (
                  <optgroup label="Por Colección">
                    {collections.map((c) => (
                      <option key={c.id} value={`col:${c.id}`}>
                        {c.name} ({c.ratedCount} valoradas)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Filtrar por Año (Opcional)
              </label>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value="all">Todos los años</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    Año {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Seeding (Orden de Llaves)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSeedingMode("score")}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    seedingMode === "score"
                      ? "bg-amber-500/25 border-amber-400 text-white"
                      : "bg-slate-900 border-white/10 text-slate-400"
                  }`}
                >
                  <ListOrdered size={13} /> Por Nota
                </button>
                <button
                  type="button"
                  onClick={() => setSeedingMode("random")}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    seedingMode === "random"
                      ? "bg-purple-500/25 border-purple-400 text-white"
                      : "bg-slate-900 border-white/10 text-slate-400"
                  }`}
                >
                  <Shuffle size={13} /> Aleatorio
                </button>
              </div>
            </div>
          </div>

          {/* Selector de Tamaño del Bracket (Top 8 / 16 / 32 / 64) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/10">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tamaño del Bracket ({eligibleWorks.length} obras disponibles)
              </div>
              <div className="flex flex-wrap gap-2">
                {BRACKET_SIZES.map((s) => {
                  const enabled = eligibleWorks.length >= s;
                  const active = size === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setSize(s)}
                      className={`px-4 py-2 rounded-xl font-mono font-black text-xs border transition-all ${
                        active && enabled
                          ? "bg-amber-400 border-amber-300 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.4)] cursor-pointer"
                          : enabled
                          ? "bg-slate-900 border-white/15 text-white hover:border-amber-400/50 cursor-pointer"
                          : "bg-slate-950/60 border-white/5 text-slate-600 cursor-not-allowed"
                      }`}
                    >
                      Top {s} <span className="font-normal opacity-75">({s / 2} vs {s / 2})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={eligibleWorks.length < size}
              onClick={handleStartTournament}
              className="shrink-0 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center gap-2 shadow-xl disabled:opacity-40 cursor-pointer"
            >
              <Play size={16} />
              Iniciar Torneo Top {size}
            </button>
          </div>
        </section>
      )}

      {/* TORNEO ACTIVO — BRACKET SIMÉTRICO CON FINAL EN EL CENTRO */}
      {bracket && (
        <section className="space-y-5">
          {/* Barra superior de control del torneo */}
          <div className="rounded-2xl p-4 border border-amber-400/35 bg-slate-950/85 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Trophy size={16} className="text-amber-400" />
                <h2 className="text-lg font-black text-white">{bracket.name}</h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-200 font-mono text-[11px] font-bold">
                  Top {bracket.size} ({bracket.size / 2} Izq · {bracket.size / 2} Der)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {bracket.filterLabel} · Progreso:{" "}
                <strong className="font-mono text-white">
                  {bracketProgress.done}/{bracketProgress.total}
                </strong>{" "}
                partidos decididos
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {bracketProgress.nextPlayable && (
                <button
                  type="button"
                  onClick={() => setFocusMode((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                    focusMode
                      ? "bg-rose-500/25 border-rose-400 text-white"
                      : "bg-cyan-500/20 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/30"
                  }`}
                >
                  <Swords size={14} />
                  {focusMode ? "Ocultar Enfoque" : "Votar Partido a Partido"}
                </button>
              )}

              <button
                type="button"
                onClick={centerBracketScroll}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer"
                title="Centrar en la Gran Final"
              >
                <Crosshair size={14} /> Centrar Final
              </button>

              <div className="inline-flex items-center rounded-xl bg-slate-900 border border-white/15 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
                  className="p-2 hover:bg-white/10 text-slate-300 cursor-pointer"
                  title="Alejar"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="px-2 font-mono text-[11px] text-slate-300">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))}
                  className="p-2 hover:bg-white/10 text-slate-300 cursor-pointer"
                  title="Acercar"
                >
                  <ZoomIn size={14} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setBracket(null)}
                className="px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} /> Nuevo
              </button>
            </div>
          </div>

          {/* MODO ENFOQUE: VOTAR SIGUIENTE PARTIDO EN PANTALLA GRANDE */}
          {focusMode && bracketProgress.nextPlayable && (() => {
            const m = bracketProgress.nextPlayable;
            const wA = m.slotA ? workByUid.get(m.slotA) : null;
            const wB = m.slotB ? workByUid.get(m.slotB) : null;
            if (!wA || !wB) return null;
            const roundName =
              m.wing === "center"
                ? "🏆 GRAN FINAL"
                : `${getWingRoundLabel(bracket.size, m.roundIdx)} (${m.wing === "left" ? "Lado Izquierdo" : "Lado Derecho"})`;

            return (
              <div className="rounded-3xl p-5 border-2 border-cyan-400/45 bg-gradient-to-br from-cyan-950/35 via-slate-950/90 to-purple-950/35 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-widest text-cyan-300">
                    Partido en Curso · {roundName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onComparePair([wA.uid, wB.uid])}
                    className="px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scale size={12} /> Comparar Categorías
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[wA, wB].map((w) => (
                    <button
                      key={w.uid}
                      type="button"
                      onClick={() => handlePickWinner(m.id, w.uid)}
                      className="p-4 rounded-2xl border border-white/15 bg-slate-900/80 hover:border-amber-400 hover:bg-amber-400/10 flex items-center gap-4 text-left cursor-pointer transition-all group"
                    >
                      {w.posterUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.posterUrl}
                          alt={w.title}
                          className="w-16 h-24 rounded-xl object-cover border border-white/20 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase" style={{ color: w.colorHex }}>
                          {w.mediaLabel}
                        </span>
                        <h4 className="text-base font-black text-white truncate group-hover:text-amber-300">
                          {w.title}
                        </h4>
                        <div className="font-mono font-black text-sm mt-1" style={{ color: getColorForScore(w.score, w.maxScore) }}>
                          {w.score}/{w.maxScore}
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-white/10 group-hover:bg-amber-400 group-hover:text-slate-950 text-xs font-black shrink-0">
                        Avanza →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* BANNER DE CAMPEÓN AL COMPLETAR LA FINAL */}
          {championWork && (
            <div className="rounded-3xl p-6 border-2 border-amber-400 bg-gradient-to-r from-amber-950/60 via-slate-950/90 to-yellow-950/50 shadow-[0_0_40px_rgba(251,191,36,0.28)] flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                {championWork.posterUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={championWork.posterUrl}
                    alt={championWork.title}
                    className="w-20 h-28 rounded-2xl object-cover border-2 border-amber-400 shadow-2xl"
                  />
                )}
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-widest mb-2">
                    <Crown size={14} /> ¡Campeón de {bracket.name}!
                  </div>
                  <h3 className="text-3xl font-black text-white">{championWork.title}</h3>
                  <p className="text-sm text-amber-200/80 mt-0.5">
                    {championWork.mediaLabel} · Nota Critiq {championWork.score}/{championWork.maxScore}
                    {runnerUpWork ? ` · Subcampeón: ${runnerUpWork.title}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {savedTournamentId ? (
                  <span className="px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-bold text-xs inline-flex items-center gap-1.5">
                    <CheckCircle2 size={15} /> ¡Trofeo guardado en su ficha e historial!
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={savingRecord}
                    onClick={handleSaveChampion}
                    className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
                  >
                    <Trophy size={15} />
                    {savingRecord ? "Guardando..." : "Guardar Campeón & Otorgar Trofeo"}
                  </button>
                )}
                <Link
                  href={championWork.rateUrl}
                  className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs"
                >
                  Ver Ficha
                </Link>
              </div>
            </div>
          )}

          {/* LIENZO HORIZONTAL SIMÉTRICO: ALA IZQUIERDA → FINAL AL CENTRO ← ALA DERECHA */}
          <div
            ref={scrollContainerRef}
            className="rounded-3xl border border-white/12 bg-[#050812] p-6 overflow-x-auto shadow-inner"
          >
            <div
              className="inline-flex items-stretch gap-5 origin-top-left transition-transform"
              style={{
                transform: `scale(${zoom})`,
                minHeight: `${bracketMinHeightPx}px`,
              }}
            >
              {/* ALA IZQUIERDA (Avanza de Izquierda -> Centro) */}
              {bracket.leftRounds.map((roundMatches, rIdx) => (
                <div key={`left-r${rIdx}`} className="flex flex-col shrink-0">
                  <div className="text-center text-[10px] font-black uppercase tracking-widest text-cyan-300/85 mb-3 pb-1.5 border-b border-cyan-500/25">
                    {getWingRoundLabel(bracket.size, rIdx)} · Izq
                  </div>
                  <div className="flex-1 flex flex-col justify-around gap-3">
                    {roundMatches.map((m) => renderMatchCard(m, "left"))}
                  </div>
                </div>
              ))}

              {/* COLUMNA CENTRAL: LA GRAN FINAL & TROFEO EN EL CENTRO EXACTO */}
              <div className="flex flex-col justify-center items-center shrink-0 w-[280px] px-2">
                <div className="w-full rounded-3xl p-4 border-2 border-amber-400/70 bg-gradient-to-b from-amber-950/55 via-slate-950/95 to-amber-950/40 shadow-[0_0_35px_rgba(251,191,36,0.22)] space-y-4">
                  <div className="text-center space-y-1">
                    <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/50 text-amber-300 flex items-center justify-center mx-auto shadow-lg">
                      <Trophy size={24} />
                    </div>
                    <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                      Gran Final
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Campeón Izq vs. Campeón Der
                    </div>
                  </div>

                  {/* Contendiente Izquierdo */}
                  <div className="space-y-2">
                    {[
                      { label: "Finalista Izquierdo", work: finalWorkLeft },
                      { label: "Finalista Derecho", work: finalWorkRight },
                    ].map(({ label, work }) => {
                      const canVoteFinal = Boolean(finalWorkLeft && finalWorkRight);
                      const isChamp = Boolean(work && bracket.championUid === work.uid);
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={!canVoteFinal || !work}
                          onClick={() => work && handlePickWinner("center-final", work.uid)}
                          className={`w-full p-2.5 rounded-2xl border-2 text-left flex items-center gap-3 transition-all ${
                            isChamp
                              ? "border-amber-400 bg-amber-400/25 shadow-[0_0_18px_rgba(251,191,36,0.35)]"
                              : canVoteFinal && work
                              ? "border-white/20 bg-slate-900/90 hover:border-amber-400 cursor-pointer"
                              : "border-dashed border-white/15 bg-slate-950/60 cursor-default"
                          }`}
                        >
                          {work ? (
                            <>
                              {work.posterUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={work.posterUrl}
                                  alt={work.title}
                                  className="w-10 h-14 rounded-lg object-cover border border-white/20 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-14 rounded-lg bg-slate-800 shrink-0" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-[9px] font-bold uppercase text-amber-300/80 flex items-center gap-1">
                                  {isChamp && <Crown size={11} className="text-amber-300" />}
                                  {label}
                                </div>
                                <div className="text-xs font-black text-white truncate">
                                  {work.title}
                                </div>
                                <div className="font-mono text-[11px] font-bold text-slate-300">
                                  {work.score}/{work.maxScore}
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="py-3 text-center w-full text-[11px] text-slate-500 italic">
                              {label} por definir...
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {championWork && (
                    <div className="pt-2 border-t border-amber-400/30 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                        🏆 Campeón Coronado
                      </div>
                      <div className="text-sm font-black text-white mt-0.5 truncate">
                        {championWork.title}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ALA DERECHA ESPEJEADA (Avanza de Derecha -> Centro) */}
              {[...bracket.rightRounds].reverse().map((roundMatches, revIdx) => {
                const origRoundIdx = bracket.rightRounds.length - 1 - revIdx;
                return (
                  <div key={`right-r${origRoundIdx}`} className="flex flex-col shrink-0">
                    <div className="text-center text-[10px] font-black uppercase tracking-widest text-rose-300/85 mb-3 pb-1.5 border-b border-rose-500/25">
                      {getWingRoundLabel(bracket.size, origRoundIdx)} · Der
                    </div>
                    <div className="flex-1 flex flex-col justify-around gap-3">
                      {roundMatches.map((m) => renderMatchCard(m, "right"))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* HISTORIAL DE TORNEOS Y CAMPEONES */}
      <section className="rounded-3xl p-6 border border-white/10 bg-slate-950/75 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-white flex items-center gap-2">
            <History size={18} className="text-amber-400" />
            Salón de Campeones & Torneos Pasados ({initialTournaments.length})
          </h3>
        </div>

        {initialTournaments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-white/10 rounded-2xl">
            <Sparkles size={22} className="mx-auto text-amber-400/40 mb-2" />
            Completa un torneo arriba y guarda al campeón para otorgarle su medalla permanente en su ficha.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {initialTournaments.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl p-4 border border-amber-400/30 bg-gradient-to-br from-amber-950/25 via-slate-900/80 to-slate-950/90 flex items-center gap-3.5"
              >
                <Link href={t.championRateUrl} className="shrink-0">
                  {t.championPosterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.championPosterUrl}
                      alt={t.championTitle}
                      className="w-12 h-16 rounded-xl object-cover border-2 border-amber-400/70"
                    />
                  ) : (
                    <div className="w-12 h-16 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
                      <Trophy size={18} />
                    </div>
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-amber-300">
                    <Crown size={11} /> {t.name} · Top {t.size}
                  </div>
                  <Link
                    href={t.championRateUrl}
                    className="font-black text-white text-sm hover:text-amber-300 truncate block mt-0.5"
                  >
                    {t.championTitle}
                  </Link>
                  <div className="text-[11px] text-slate-400 truncate">
                    {t.filterLabel}
                    {t.runnerUpTitle ? ` · 2° ${t.runnerUpTitle}` : ""}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {new Date(t.completedAt).toLocaleDateString("es-ES", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeletePastTournament(t.id)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                  title="Eliminar registro"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
