"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Swords,
  SkipForward,
  Sparkles,
  Trophy,
  TrendingUp,
  TrendingDown,
  Scale,
  History,
  Shuffle,
  Target,
} from "lucide-react";
import {
  MAX_PRECISION_DIFF,
  findCloseDuelPairs,
  type ArenaWorkDTO,
  type DuelHistoryDTO,
  type WorkEloDTO,
} from "@/lib/arena";
import type { CollectionDTO } from "@/lib/curatorial";
import { recordDuelResult } from "@/app/actions/arena";
import { getColorForScore } from "@/lib/colors";

interface Props {
  works: ArenaWorkDTO[];
  collections: CollectionDTO[];
  eloRatings: WorkEloDTO[];
  duelHistory: DuelHistoryDTO[];
  onEloUpdated: (winner: WorkEloDTO, loser: WorkEloDTO, duel: DuelHistoryDTO) => void;
  onComparePair: (uids: string[]) => void;
}

export function DuelEloPanel({
  works,
  collections,
  eloRatings,
  duelHistory,
  onEloUpdated,
  onComparePair,
}: Props) {
  const [mode, setMode] = useState<"precision" | "free">("precision");
  const [mediaFilter, setMediaFilter] = useState<string>("all");
  const [collectionId, setCollectionId] = useState<string>("none");
  const [currentPair, setCurrentPair] = useState<{ a: ArenaWorkDTO; b: ArenaWorkDTO; diff: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [recentPairKeys, setRecentPairKeys] = useState<string[]>([]);

  const eloMap = useMemo(() => {
    const map = new Map<string, WorkEloDTO>();
    for (const e of eloRatings) map.set(e.uid, e);
    return map;
  }, [eloRatings]);

  const mediaFilters = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number }>();
    for (const w of works) {
      const prev = map.get(w.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(w.mediaLabel, { label: w.mediaLabel, color: w.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [works]);

  const filteredWorks = useMemo(() => {
    let pool = works;
    if (collectionId !== "none") {
      const col = collections.find((c) => c.id === collectionId);
      if (col) {
        const uidSet = new Set(col.items.map((i) => `${i.mediaType}::${i.externalId}`));
        pool = pool.filter((w) => uidSet.has(w.uid));
      }
    }
    if (mediaFilter !== "all") {
      pool = pool.filter((w) => w.mediaLabel === mediaFilter);
    }
    return pool;
  }, [works, collections, collectionId, mediaFilter]);

  const precisionPairs = useMemo(
    () => findCloseDuelPairs(filteredWorks, MAX_PRECISION_DIFF),
    [filteredWorks]
  );

  const pickNextPair = useCallback(
    (avoidKeys: string[] = recentPairKeys) => {
      if (mode === "precision") {
        if (precisionPairs.length === 0) {
          setCurrentPair(null);
          return;
        }
        const fresh = precisionPairs.filter(
          (p) => !avoidKeys.includes([p.a.uid, p.b.uid].sort().join("|"))
        );
        const pool = fresh.length > 0 ? fresh : precisionPairs;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        // Aleatorizar izquierda/derecha
        if (Math.random() < 0.5) {
          setCurrentPair({ a: chosen.b, b: chosen.a, diff: chosen.diff });
        } else {
          setCurrentPair(chosen);
        }
      } else {
        if (filteredWorks.length < 2) {
          setCurrentPair(null);
          return;
        }
        const i = Math.floor(Math.random() * filteredWorks.length);
        let j = Math.floor(Math.random() * (filteredWorks.length - 1));
        if (j >= i) j += 1;
        const a = filteredWorks[i];
        const b = filteredWorks[j];
        const diff =
          a.mediaType === b.mediaType
            ? Math.abs(a.score - b.score)
            : Math.abs(a.normalizedScore - b.normalizedScore);
        setCurrentPair({ a, b, diff });
      }
    },
    [mode, precisionPairs, filteredWorks, recentPairKeys]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      pickNextPair([]);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, mediaFilter, collectionId, precisionPairs.length]);

  const handleVote = useCallback(
    async (side: "a" | "b") => {
      if (!currentPair || busy) return;
      const winner = side === "a" ? currentPair.a : currentPair.b;
      const loser = side === "a" ? currentPair.b : currentPair.a;
      const pairKey = [winner.uid, loser.uid].sort().join("|");
      const nextAvoid = [pairKey, ...recentPairKeys].slice(0, 15);
      setRecentPairKeys(nextAvoid);
      setBusy(true);
      try {
        const res = await recordDuelResult({
          winner: {
            mediaType: winner.mediaType,
            externalId: winner.externalId,
            title: winner.title,
            posterUrl: winner.posterUrl,
            mediaLabel: winner.mediaLabel,
            colorHex: winner.colorHex,
            rateUrl: winner.rateUrl,
            normalizedScore: winner.normalizedScore,
          },
          loser: {
            mediaType: loser.mediaType,
            externalId: loser.externalId,
            title: loser.title,
            posterUrl: loser.posterUrl,
            mediaLabel: loser.mediaLabel,
            colorHex: loser.colorHex,
            rateUrl: loser.rateUrl,
            normalizedScore: loser.normalizedScore,
          },
          scoreDiff: currentPair.diff,
          mode,
        });
        onEloUpdated(res.winnerElo, res.loserElo, res.duel);
        setLastFeedback(
          `🏆 "${winner.title}" venció a "${loser.title}" (+${res.duel.eloDelta} Elo)`
        );
        pickNextPair(nextAvoid);
      } finally {
        setBusy(false);
      }
    },
    [currentPair, busy, recentPairKeys, mode, onEloUpdated, pickNextPair]
  );

  // Atajos de teclado: Flecha Izquierda / Derecha / Espacio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleVote("a");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleVote("b");
      } else if (e.key === " ") {
        e.preventDefault();
        pickNextPair();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleVote, pickNextPair]);

  // Tabla comparativa: Ranking Elo vs Ranking Matemático Critiq
  const eloComparisonRows = useMemo(() => {
    const workByUid = new Map(works.map((w) => [w.uid, w]));
    const filteredElo = eloRatings
      .filter((e) => {
        if (mediaFilter !== "all" && e.mediaLabel !== mediaFilter) return false;
        return true;
      })
      .sort((a, b) => b.elo - a.elo);

    const mathSorted = [...filteredElo].sort((a, b) => {
      const wa = workByUid.get(a.uid)?.normalizedScore ?? 0;
      const wb = workByUid.get(b.uid)?.normalizedScore ?? 0;
      return wb - wa;
    });
    const mathRankMap = new Map(mathSorted.map((item, idx) => [item.uid, idx + 1]));

    return filteredElo.slice(0, 25).map((item, idx) => {
      const eloRank = idx + 1;
      const mathRank = mathRankMap.get(item.uid) ?? eloRank;
      const w = workByUid.get(item.uid);
      return {
        ...item,
        eloRank,
        mathRank,
        rankShift: mathRank - eloRank, // positivo = subió en Elo respecto a su nota matemática
        score: w?.score ?? null,
        maxScore: w?.maxScore ?? 1000,
      };
    });
  }, [eloRatings, works, mediaFilter]);

  return (
    <div className="space-y-8">
      {/* Barra de Modo y Filtros */}
      <div className="rounded-2xl p-4 border border-white/10 bg-slate-950/75 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("precision")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
              mode === "precision"
                ? "bg-rose-500/25 border-rose-400 text-white shadow-[0_0_15px_rgba(244,63,94,0.3)]"
                : "bg-slate-900 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            <Target size={14} className="text-rose-400" />
            Desempate Preciso (≤ {MAX_PRECISION_DIFF} pts)
            <span className="px-1.5 py-0.5 rounded-full bg-black/40 font-mono text-[10px]">
              {precisionPairs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("free")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
              mode === "free"
                ? "bg-cyan-500/25 border-cyan-400 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)]"
                : "bg-slate-900 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            <Shuffle size={14} className="text-cyan-400" />
            Modo Libre / Cross-Media
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          {collections.length > 0 && (
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
            >
              <option value="none">Sin filtro de colección</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  Colección: {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {lastFeedback && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-xs font-bold text-center">
          {lastFeedback}
        </div>
      )}

      {/* ARENA 1 VS 1 */}
      {!currentPair ? (
        <div className="rounded-3xl p-12 text-center border border-dashed border-rose-500/35 bg-slate-950/60 space-y-3">
          <Swords size={38} className="mx-auto text-rose-400/60" />
          <h3 className="text-xl font-black text-white">
            {mode === "precision"
              ? `No hay pares con diferencia ≤ ${MAX_PRECISION_DIFF} puntos en este filtro`
              : "Necesitas al menos 2 obras valoradas para iniciar duelos"}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {mode === "precision"
              ? "Prueba seleccionando «Todos los medios» o cambia al Modo Libre / Cross-Media para calibrar cualquier pareja."
              : "Valora más obras para empezar a generar tu ranking Elo paralelo."}
          </p>
          {mode === "precision" && filteredWorks.length >= 2 && (
            <button
              type="button"
              onClick={() => setMode("free")}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-black text-xs cursor-pointer"
            >
              Cambiar a Modo Libre
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
            <span>
              Diferencia matemática:{" "}
              <strong className="font-mono text-rose-300">
                {currentPair.diff === 0 ? "¡EMPATE EXACTO (0 pts)!" : `${currentPair.diff} pts`}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onComparePair([currentPair.a.uid, currentPair.b.uid])}
                className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Scale size={13} /> Comparar Categorías
              </button>
              <button
                type="button"
                onClick={() => pickNextPair()}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward size={13} /> Saltar (Espacio)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-stretch">
            {(["a", "b"] as const).map((side, idx) => {
              const w = side === "a" ? currentPair.a : currentPair.b;
              const eloInfo = eloMap.get(w.uid);
              const scoreColor = getColorForScore(w.score, w.maxScore);
              return (
                <div
                  key={w.uid}
                  className={`md:col-span-5 flex flex-col ${idx === 1 ? "md:order-3" : "md:order-1"}`}
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleVote(side)}
                    className="flex-1 rounded-3xl p-6 border-2 text-left transition-all duration-200 hover:scale-[1.02] hover:-translate-y-1 cursor-pointer group flex flex-col gap-5 shadow-2xl disabled:opacity-60"
                    style={{
                      borderColor: `${w.colorHex}55`,
                      background: `linear-gradient(155deg, ${w.colorHex}22 0%, rgba(7,10,20,0.92) 65%)`,
                    }}
                  >
                    <div className="flex gap-5 items-start">
                      {w.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.posterUrl}
                          alt={w.title}
                          className="w-28 h-40 rounded-2xl object-cover border border-white/20 shadow-xl shrink-0 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div
                          className="w-28 h-40 rounded-2xl border border-white/20 flex items-center justify-center text-sm font-black shrink-0"
                          style={{ backgroundColor: `${w.colorHex}25`, color: w.colorHex }}
                        >
                          {w.mediaLabel.slice(0, 3).toUpperCase()}
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border"
                            style={{
                              backgroundColor: `${w.colorHex}25`,
                              borderColor: `${w.colorHex}60`,
                              color: "#fff",
                            }}
                          >
                            {w.mediaLabel}
                          </span>
                          {w.releaseYear && (
                            <span className="text-xs font-mono text-slate-400">{w.releaseYear}</span>
                          )}
                        </div>

                        <h3 className="text-xl font-black text-white leading-tight line-clamp-3 group-hover:text-cyan-200 transition-colors">
                          {w.title}
                        </h3>
                        {w.subtitle && (
                          <p className="text-xs text-slate-400 truncate">{w.subtitle}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span
                            className="px-3 py-1 rounded-xl bg-black/50 border font-mono font-black text-lg"
                            style={{ color: scoreColor, borderColor: `${scoreColor}60` }}
                          >
                            {w.score}
                            <span className="text-xs text-slate-400 font-normal">/{w.maxScore}</span>
                          </span>
                          <span className="px-2.5 py-1 rounded-xl bg-white/8 border border-white/10 font-mono text-xs text-amber-200 font-bold">
                            Elo: {eloInfo ? Math.round(eloInfo.elo) : Math.round(1200 + w.normalizedScore * 0.6)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-auto pt-3 border-t border-white/10 flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-400">
                        {eloInfo ? `${eloInfo.wins}V - ${eloInfo.losses}D` : "Sin duelos previos"}
                      </span>
                      <span className="px-3 py-1.5 rounded-xl bg-white/10 group-hover:bg-white group-hover:text-slate-950 text-white transition-colors">
                        Elegir Ganador ({side === "a" ? "←" : "→"})
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}

            {/* Emblema central VS */}
            <div className="md:col-span-1 md:order-2 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-rose-500 via-amber-500 to-purple-600 flex items-center justify-center font-black text-white text-lg shadow-[0_0_28px_rgba(244,63,94,0.5)] border-2 border-white/30">
                VS
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RANKING ELO PARALELO VS RANKING MATEMÁTICO + HISTORIAL */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Ranking Elo Paralelo */}
        <section className="xl:col-span-8 rounded-3xl p-6 border border-amber-500/25 bg-slate-950/75 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Trophy size={18} className="text-amber-400" />
                Ranking Elo Paralelo vs. Ranking Matemático
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Compara qué obras suben o bajan en tu preferencia intuitiva 1v1 frente a su puntaje matemático.
              </p>
            </div>
            <span className="text-xs font-mono text-amber-300 font-bold">
              {eloRatings.length} calibradas
            </span>
          </div>

          {eloComparisonRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-2xl">
              <Sparkles size={22} className="mx-auto text-amber-400/50 mb-2" />
              Completa tu primer duelo 1 vs 1 arriba para empezar a construir tu Ranking Elo.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-2">#Elo</th>
                    <th className="py-2 pr-3">Obra</th>
                    <th className="py-2 px-2 text-right">Elo</th>
                    <th className="py-2 px-2 text-right">V-D</th>
                    <th className="py-2 px-2 text-right">Nota Critiq</th>
                    <th className="py-2 pl-2 text-right">vs. Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {eloComparisonRows.map((row) => (
                    <tr key={row.uid} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-2 font-mono font-black text-amber-300">
                        #{row.eloRank}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={row.rateUrl}
                          className="flex items-center gap-2.5 hover:text-cyan-300 transition-colors"
                        >
                          {row.posterUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={row.posterUrl}
                              alt={row.title}
                              className="w-7 h-10 rounded object-cover border border-white/10 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate max-w-[220px]">
                              {row.title}
                            </div>
                            <div className="text-[10px]" style={{ color: row.colorHex }}>
                              {row.mediaLabel}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-black text-white">
                        {Math.round(row.elo)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-300">
                        <span className="text-emerald-300">{row.wins}</span>-
                        <span className="text-rose-300">{row.losses}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-200">
                        {row.score !== null ? `${row.score}/${row.maxScore}` : "—"}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-bold">
                        {row.rankShift > 0 ? (
                          <span className="text-emerald-300 inline-flex items-center gap-0.5">
                            <TrendingUp size={12} /> +{row.rankShift}
                          </span>
                        ) : row.rankShift < 0 ? (
                          <span className="text-rose-300 inline-flex items-center gap-0.5">
                            <TrendingDown size={12} /> {row.rankShift}
                          </span>
                        ) : (
                          <span className="text-slate-500">= #{row.mathRank}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Historial reciente de Duelos */}
        <section className="xl:col-span-4 rounded-3xl p-6 border border-white/10 bg-slate-950/75 space-y-4">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <History size={17} className="text-cyan-400" />
            Últimos Duelos ({duelHistory.length})
          </h3>
          {duelHistory.length === 0 ? (
            <p className="text-xs text-slate-500">Aún no hay duelos registrados.</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {duelHistory.slice(0, 25).map((d) => (
                <div
                  key={d.id}
                  className="p-2.5 rounded-xl bg-slate-900/70 border border-white/10 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-300 truncate">🏆 {d.winnerTitle}</span>
                    <span className="font-mono text-[10px] text-amber-300 shrink-0">
                      +{d.eloDelta} Elo
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate">vs. {d.loserTitle}</span>
                    <span className="font-mono text-[10px] shrink-0">Δ {d.scoreDiff} pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
