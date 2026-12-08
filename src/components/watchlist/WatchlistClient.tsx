"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Bookmark,
  Dices,
  Sparkles,
  Clock,
  PlayCircle,
  Search,
  Trash2,
  SlidersHorizontal,
  UserCheck,
  RefreshCw,
  ArrowUpRight,
  Scale,
  Shuffle,
  Flame,
  Check,
  X,
  Gauge,
} from "lucide-react";
import {
  DURATION_BUCKETS,
  WATCHLIST_MOODS,
  WATCHLIST_PRIORITIES,
  drawWatchlistWinners,
  getPriorityMeta,
  matchesDurationBucket,
  type BacklogPaceStats,
  type DurationBucketId,
  type WatchlistItemDTO,
  type WatchlistPriority,
} from "@/lib/watchlist";
import {
  promoteWatchlistToActive,
  removeWatchlistItem,
  upsertWatchlistItem,
} from "@/app/actions/watchlist";

interface Props {
  initialItems: WatchlistItemDTO[];
  paceStats: BacklogPaceStats;
}

export function WatchlistClient({ initialItems, paceStats }: Props) {
  const [items, setItems] = useState<WatchlistItemDTO[]>(initialItems);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // --- Simulador de Deuda de Backlog ---
  const defaultWeeklyHours =
    paceStats.hoursPerMonth > 0 ? Math.max(2, Math.min(40, Math.round(paceStats.hoursPerMonth / 4.3))) : 10;
  const [weeklyHours, setWeeklyHours] = useState<number>(defaultWeeklyHours);

  // --- Filtros del Oráculo / Sorteo ---
  const [oracleMedia, setOracleMedia] = useState<string[]>([]); // vacío = todos
  const [oracleDuration, setOracleDuration] = useState<DurationBucketId>("all");
  const [oracleMood, setOracleMood] = useState<string>("all");
  const [oraclePriority, setOraclePriority] = useState<string>("all");
  const [winnerCount, setWinnerCount] = useState<number>(1);
  const [weightedDraw, setWeightedDraw] = useState<boolean>(false);

  // --- Estado de Animación y Resultados del Sorteo ---
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinningPreview, setSpinningPreview] = useState<WatchlistItemDTO[]>([]);
  const [winners, setWinners] = useState<WatchlistItemDTO[]>([]);
  const spinTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // --- Filtros y edición del listado completo ---
  const [listSearch, setListSearch] = useState("");
  const [listMedia, setListMedia] = useState("all");
  const [listPriority, setListPriority] = useState("all");
  const [listSort, setListSort] = useState<"priority" | "recent" | "shortest" | "longest">("priority");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPriority, setEditPriority] = useState<WatchlistPriority>("Media");
  const [editHours, setEditHours] = useState("");
  const [editRecommendedBy, setEditRecommendedBy] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editMoods, setEditMoods] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearInterval(spinTimerRef.current);
    };
  }, []);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // --- Desglose por medios ---
  const mediaSummary = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number; hours: number }>();
    for (const item of items) {
      const h = item.estimatedHours ?? 3;
      const prev = map.get(item.mediaLabel);
      if (prev) {
        prev.count += 1;
        prev.hours += h;
      } else {
        map.set(item.mediaLabel, {
          label: item.mediaLabel,
          color: item.colorHex,
          count: 1,
          hours: h,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.hours - a.hours);
  }, [items]);

  const availableMoods = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      for (const m of item.moods) set.add(m);
    }
    return Array.from(set);
  }, [items]);

  const totalBacklogHours = useMemo(
    () => Number(items.reduce((sum, i) => sum + (i.estimatedHours ?? 3), 0).toFixed(1)),
    [items]
  );

  const debtProjection = useMemo(() => {
    if (totalBacklogHours <= 0) return { weeks: 0, months: 0 };
    const weeks = totalBacklogHours / Math.max(1, weeklyHours);
    const months = weeks / 4.33;
    return {
      weeks: Number(weeks.toFixed(1)),
      months: Number(months.toFixed(1)),
    };
  }, [totalBacklogHours, weeklyHours]);

  // --- Candidatos filtrados para el Oráculo ---
  const oracleCandidates = useMemo(() => {
    return items.filter((item) => {
      if (oracleMedia.length > 0 && !oracleMedia.includes(item.mediaLabel)) return false;
      if (!matchesDurationBucket(item.estimatedHours, oracleDuration)) return false;
      if (oracleMood !== "all" && !item.moods.includes(oracleMood)) return false;
      if (oraclePriority !== "all" && item.priority !== oraclePriority) return false;
      return true;
    });
  }, [items, oracleMedia, oracleDuration, oracleMood, oraclePriority]);

  const effectiveWinnerCount = Math.max(
    1,
    Math.min(Math.max(1, oracleCandidates.length), winnerCount)
  );

  const toggleOracleMedia = (label: string) => {
    setOracleMedia((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  };

  // --- Ejecutar Sorteo Animado ---
  const handleRunDraw = () => {
    if (oracleCandidates.length === 0 || isSpinning) return;
    if (spinTimerRef.current) clearInterval(spinTimerRef.current);

    const k = Math.max(1, Math.min(oracleCandidates.length, winnerCount));
    setIsSpinning(true);
    setWinners([]);

    let ticks = 0;
    const maxTicks = 12;
    spinTimerRef.current = setInterval(() => {
      ticks += 1;
      setSpinningPreview(drawWatchlistWinners(oracleCandidates, k, weightedDraw));
      if (ticks >= maxTicks) {
        if (spinTimerRef.current) clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
        const finalWinners = drawWatchlistWinners(oracleCandidates, k, weightedDraw);
        setWinners(finalWinners);
        setSpinningPreview([]);
        setIsSpinning(false);
      }
    }, 75);
  };

  // --- Re-sortear solo 1 puesto sin perder los demás ganadores ---
  const handleRerollSlot = (slotIdx: number) => {
    const currentWinnerIds = new Set(winners.map((w) => w.id));
    const pool = oracleCandidates.filter((c) => !currentWinnerIds.has(c.id));
    if (pool.length === 0) {
      showNotice("No quedan más candidatos distintos fuera de los ganadores actuales.");
      return;
    }
    const [replacement] = drawWatchlistWinners(pool, 1, weightedDraw);
    if (!replacement) return;
    setWinners((prev) => prev.map((w, idx) => (idx === slotIdx ? replacement : w)));
  };

  // --- Promover a En Curso ---
  const handlePromote = async (item: WatchlistItemDTO) => {
    setBusyId(item.id);
    try {
      await promoteWatchlistToActive(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setWinners((prev) => prev.filter((w) => w.id !== item.id));
      showNotice(`"${item.title}" pasó a Actualmente Consumiendo (En Curso).`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (id: string) => {
    setBusyId(id);
    try {
      await removeWatchlistItem(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      setWinners((prev) => prev.filter((w) => w.id !== id));
    } finally {
      setBusyId(null);
    }
  };

  const openEdit = (item: WatchlistItemDTO) => {
    if (editingId === item.id) {
      setEditingId(null);
      return;
    }
    setEditingId(item.id);
    setEditPriority(item.priority);
    setEditHours(item.estimatedHours ? String(item.estimatedHours) : "");
    setEditRecommendedBy(item.recommendedBy || "");
    setEditNotes(item.notes || "");
    setEditMoods(item.moods);
  };

  const handleSaveEdit = async (item: WatchlistItemDTO) => {
    setBusyId(item.id);
    try {
      const parsedH = editHours.trim() ? parseFloat(editHours) : null;
      const updated = await upsertWatchlistItem({
        mediaType: item.mediaType,
        externalId: item.externalId,
        title: item.title,
        posterUrl: item.posterUrl,
        mediaLabel: item.mediaLabel,
        colorHex: item.colorHex,
        rateUrl: item.rateUrl,
        priority: editPriority,
        moods: editMoods,
        estimatedHours: parsedH && Number.isFinite(parsedH) ? parsedH : null,
        recommendedBy: editRecommendedBy,
        notes: editNotes,
      });
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      setWinners((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  // --- Listado filtrado y ordenado ---
  const filteredList = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    const list = items.filter((i) => {
      if (listMedia !== "all" && i.mediaLabel !== listMedia) return false;
      if (listPriority !== "all" && i.priority !== listPriority) return false;
      if (!q) return true;
      return (
        i.title.toLowerCase().includes(q) ||
        (i.recommendedBy || "").toLowerCase().includes(q) ||
        (i.notes || "").toLowerCase().includes(q) ||
        i.moods.some((m) => m.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (listSort === "priority") {
        const diff = getPriorityMeta(b.priority).weight - getPriorityMeta(a.priority).weight;
        if (diff !== 0) return diff;
        return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
      }
      if (listSort === "shortest") {
        return (a.estimatedHours ?? 999) - (b.estimatedHours ?? 999);
      }
      if (listSort === "longest") {
        return (b.estimatedHours ?? 0) - (a.estimatedHours ?? 0);
      }
      return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
    });
  }, [items, listSearch, listMedia, listPriority, listSort]);

  const displayedDrawCards = isSpinning ? spinningPreview : winners;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Cabecera */}
      <header className="rounded-3xl p-6 md:p-8 border border-amber-500/30 bg-gradient-to-br from-amber-950/35 via-slate-950/85 to-purple-950/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <Bookmark size={14} />
            Backlog Inteligente & Sorteo
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-pink-300 tracking-tight">
            Watchlist & Oráculo
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Organiza tus obras planeadas por prioridad, mood y duración. Cuando no sepas qué elegir, deja que el Oráculo sortee uno o varios ganadores al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/search"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-pink-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center gap-2 shadow-lg"
          >
            <Search size={16} />
            Buscar y Añadir Obra
          </Link>
        </div>
      </header>

      {toast && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-between">
          <span>✓ {toast}</span>
          <Link href="/" className="underline hover:text-white">
            Ver en Inicio →
          </Link>
        </div>
      )}

      {/* SECCIÓN 1: ORÁCULO / SORTEO MULTI-GANADOR */}
      <section className="rounded-3xl p-6 md:p-7 border border-purple-500/35 bg-gradient-to-br from-purple-950/35 via-slate-950/85 to-cyan-950/30 shadow-2xl space-y-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-purple-300 mb-1">
              <Dices size={15} className="text-pink-400" />
              Oráculo de Decisión
            </div>
            <h2 className="text-2xl font-black text-white">
              Sortear qué ver, leer o jugar ahora
            </h2>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-slate-900/80 border border-white/10 text-xs text-slate-300 flex items-center gap-2">
            <Sparkles size={14} className="text-amber-400" />
            Candidatos elegibles:{" "}
            <strong className="font-mono text-white text-sm">{oracleCandidates.length}</strong>
            <span className="text-slate-500">/ {items.length}</span>
          </div>
        </div>

        {/* Filtros del Sorteo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Medios (Multi-select) */}
          <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-950/65 border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Filtrar por Medio (Opcional)
              </span>
              {oracleMedia.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOracleMedia([])}
                  className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
                >
                  Todos
                </button>
              )}
            </div>
            {mediaSummary.length === 0 ? (
              <p className="text-xs text-slate-500">Añade obras planeadas para filtrar por medio.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {mediaSummary.map((m) => {
                  const selected = oracleMedia.includes(m.label);
                  return (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => toggleOracleMedia(m.label)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer"
                      style={
                        selected
                          ? {
                              backgroundColor: `${m.color}30`,
                              borderColor: m.color,
                              color: "#ffffff",
                              boxShadow: `0 0 12px ${m.color}35`,
                            }
                          : {
                              backgroundColor: "rgba(15,23,42,0.75)",
                              borderColor: "rgba(255,255,255,0.1)",
                              color: "#cbd5e1",
                            }
                      }
                    >
                      {m.label} ({m.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Duración, Mood y Prioridad */}
          <div className="lg:col-span-4 p-4 rounded-2xl bg-slate-950/65 border border-white/10 space-y-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Tiempo disponible
              </label>
              <select
                value={oracleDuration}
                onChange={(e) => setOracleDuration(e.target.value as DurationBucketId)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              >
                {DURATION_BUCKETS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Mood
                </label>
                <select
                  value={oracleMood}
                  onChange={(e) => setOracleMood(e.target.value)}
                  className="w-full bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white"
                >
                  <option value="all">Cualquier mood</option>
                  {(availableMoods.length > 0 ? availableMoods : [...WATCHLIST_MOODS]).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Prioridad
                </label>
                <select
                  value={oraclePriority}
                  onChange={(e) => setOraclePriority(e.target.value)}
                  className="w-full bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white"
                >
                  <option value="all">Todas</option>
                  {WATCHLIST_PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Número de Ganadores & Modo de Sorteo */}
          <div className="lg:col-span-3 p-4 rounded-2xl bg-slate-950/65 border border-pink-500/25 space-y-3 flex flex-col justify-between">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-pink-300 block mb-1.5">
                Ganadores en el sorteo
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setWinnerCount(n)}
                    className={`w-8 h-8 rounded-lg font-mono font-black text-xs border transition-all cursor-pointer ${
                      winnerCount === n
                        ? "bg-pink-500 border-pink-300 text-slate-950 shadow-[0_0_12px_rgba(236,72,153,0.5)]"
                        : "bg-slate-900 border-white/15 text-slate-300 hover:text-white"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, oracleCandidates.length)}
                  value={winnerCount}
                  onChange={(e) => setWinnerCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-14 h-8 rounded-lg bg-slate-900 border border-white/15 px-2 text-center font-mono text-xs text-white"
                  title="Cantidad personalizada de ganadores"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setWeightedDraw((v) => !v)}
              className={`w-full px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                weightedDraw
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-slate-900/80 border-white/10 text-slate-300 hover:text-white"
              }`}
              title="Ponderar por prioridad da más peso a Imprescindible (4x) y Alta (3x)"
            >
              <span className="flex items-center gap-1.5">
                {weightedDraw ? <Scale size={13} /> : <Shuffle size={13} />}
                {weightedDraw ? "Ponderado por prioridad" : "Azar 100% equitativo"}
              </span>
              <span className="text-[10px] opacity-80">{weightedDraw ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              disabled={oracleCandidates.length === 0 || isSpinning}
              onClick={handleRunDraw}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-amber-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(236,72,153,0.35)] disabled:opacity-40 cursor-pointer transition-transform active:scale-95"
            >
              <Dices size={18} className={isSpinning ? "animate-spin" : ""} />
              {isSpinning
                ? "Sorteando..."
                : effectiveWinnerCount === 1
                ? "¡Sortear 1 Ganador!"
                : `¡Sortear ${effectiveWinnerCount} Ganadores!`}
            </button>
          </div>
        </div>

        {/* Escenario de Ganadores del Sorteo */}
        {displayedDrawCards.length > 0 && (
          <div className="pt-2 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-black uppercase tracking-widest text-amber-300 flex items-center gap-2">
                <Flame size={15} className="text-amber-400" />
                {isSpinning
                  ? "El Oráculo está eligiendo..."
                  : displayedDrawCards.length === 1
                  ? "¡El Oráculo ha hablado! Ganador elegido:"
                  : `¡Podio del Sorteo! (${displayedDrawCards.length} Ganadores elegidos)`}
              </div>
              {!isSpinning && (
                <button
                  type="button"
                  onClick={handleRunDraw}
                  className="text-xs font-bold text-purple-200 hover:text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                >
                  <RefreshCw size={12} /> Sortear de nuevo
                </button>
              )}
            </div>

            <div
              className={`grid gap-4 ${
                displayedDrawCards.length === 1
                  ? "grid-cols-1 max-w-2xl"
                  : displayedDrawCards.length === 2
                  ? "grid-cols-1 md:grid-cols-2"
                  : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
              }`}
            >
              {displayedDrawCards.map((w, idx) => {
                const prio = getPriorityMeta(w.priority);
                return (
                  <div
                    key={`${w.id}-${idx}`}
                    className={`rounded-2xl p-4 border-2 transition-all flex flex-col gap-3 ${
                      isSpinning ? "opacity-80 scale-[0.99]" : "shadow-[0_0_28px_rgba(245,158,11,0.22)]"
                    }`}
                    style={{
                      borderColor: idx === 0 ? "#fbbf24" : `${w.colorHex}90`,
                      background: `linear-gradient(155deg, ${w.colorHex}26 0%, rgba(10,14,28,0.92) 60%)`,
                    }}
                  >
                    <div className="flex gap-3.5 items-start">
                      <div className="relative shrink-0">
                        {w.posterUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={w.posterUrl}
                            alt={w.title}
                            className="w-18 h-26 rounded-xl object-cover border border-white/20 shadow-lg"
                          />
                        ) : (
                          <div
                            className="w-18 h-26 rounded-xl border border-white/20 flex items-center justify-center text-xs font-black"
                            style={{ backgroundColor: `${w.colorHex}30`, color: w.colorHex }}
                          >
                            {w.mediaLabel.slice(0, 3).toUpperCase()}
                          </div>
                        )}
                        <span className="absolute -top-2 -left-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-[11px] shadow-md">
                          #{idx + 1}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border"
                            style={{
                              backgroundColor: `${w.colorHex}25`,
                              borderColor: `${w.colorHex}60`,
                              color: "#fff",
                            }}
                          >
                            {w.mediaLabel}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                            style={{
                              backgroundColor: prio.bg,
                              borderColor: `${prio.color}65`,
                              color: prio.color,
                            }}
                          >
                            {prio.label}
                          </span>
                          {w.estimatedHours && (
                            <span className="text-[11px] text-slate-300 font-mono inline-flex items-center gap-0.5">
                              <Clock size={11} /> ~{w.estimatedHours}h
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-black text-white leading-snug line-clamp-2">
                          {w.title}
                        </h3>

                        {w.recommendedBy && (
                          <p className="text-[11px] text-cyan-200 mt-1 flex items-center gap-1">
                            <UserCheck size={11} /> Recomendado por: <strong>{w.recommendedBy}</strong>
                          </p>
                        )}
                        {w.notes && (
                          <p className="text-xs text-slate-300 mt-1 line-clamp-2">{w.notes}</p>
                        )}
                        {w.moods.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {w.moods.map((m) => (
                              <span
                                key={m}
                                className="px-2 py-0.5 rounded-full text-[10px] bg-white/10 text-slate-200"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {!isSpinning && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          disabled={busyId === w.id}
                          onClick={() => handlePromote(w)}
                          className="flex-1 px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <PlayCircle size={14} />
                          ¡Empezar Ahora!
                        </button>
                        {oracleCandidates.length > displayedDrawCards.length && (
                          <button
                            type="button"
                            onClick={() => handleRerollSlot(idx)}
                            className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            title="Re-sortear solo este puesto"
                          >
                            <RefreshCw size={12} />
                            Cambiar
                          </button>
                        )}
                        <Link
                          href={w.rateUrl}
                          className="px-2.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                        >
                          Ficha <ArrowUpRight size={12} />
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* SECCIÓN 2: MÉTRICAS DE DEUDA DE BACKLOG */}
      <section className="rounded-3xl p-6 border border-cyan-500/25 bg-slate-950/70 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Gauge size={20} className="text-cyan-400" />
              Deuda de Backlog & Simulador de Ritmo
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tiempo estimado para completar tus obras pendientes según tu ritmo real de los últimos 90 días ({paceStats.completedLast90Days} obras · ~{paceStats.hoursPerMonth}h/mes).
            </p>
          </div>

          <div className="flex items-center gap-3 bg-slate-900/90 px-4 py-2.5 rounded-2xl border border-white/10">
            <span className="text-xs text-slate-300 whitespace-nowrap">Ritmo objetivo:</span>
            <input
              type="range"
              min={2}
              max={40}
              step={1}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-28 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono font-black text-sm text-cyan-300 min-w-[54px] text-right">
              {weeklyHours}h/sem
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">Obras Pendientes</div>
            <div className="text-3xl font-black text-white mt-1">{items.length}</div>
            <div className="text-[11px] text-slate-400 mt-1">
              {items.filter((i) => i.priority === "Imprescindible" || i.priority === "Alta").length} de prioridad alta
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-400/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">Deuda Total</div>
            <div className="text-3xl font-black text-white mt-1">
              {totalBacklogHours}
              <span className="text-base text-cyan-300/70 ml-1">h</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              ≈ {(totalBacklogHours / 24).toFixed(1)} días continuos
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-400/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">Para Saldarlo</div>
            <div className="text-3xl font-black text-white mt-1">
              {debtProjection.months >= 1 ? `${debtProjection.months} m` : `${debtProjection.weeks} sem`}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              A {weeklyHours}h por semana
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Tu Ritmo Real</div>
            <div className="text-3xl font-black text-white mt-1">
              {paceStats.itemsPerMonth}
              <span className="text-sm text-emerald-300/70 ml-1">/mes</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              ~{paceStats.hoursPerMonth}h mensuales (90d)
            </div>
          </div>
        </div>

        {/* Barra apilada multicolor por medio */}
        {mediaSummary.length > 0 && totalBacklogHours > 0 && (
          <div className="space-y-2">
            <div className="h-3 w-full rounded-full bg-slate-900 overflow-hidden flex border border-white/10">
              {mediaSummary.map((m) => (
                <div
                  key={m.label}
                  style={{
                    width: `${(m.hours / totalBacklogHours) * 100}%`,
                    backgroundColor: m.color,
                  }}
                  title={`${m.label}: ${m.hours.toFixed(1)}h (${m.count})`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-300">
              {mediaSummary.map((m) => (
                <span key={m.label} className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  <strong className="text-white">{m.label}</strong>: {m.hours.toFixed(1)}h ({m.count})
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SECCIÓN 3: LISTA COMPLETA DE TU WATCHLIST (PLANEADO) */}
      <section className="rounded-3xl p-6 md:p-7 border border-white/10 bg-slate-950/65 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <Bookmark size={21} className="text-amber-400" />
            Tu Lista Planeada ({filteredList.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Buscar obra, mood o amigo..."
                className="pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
            </div>

            <select
              value={listMedia}
              onChange={(e) => setListMedia(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
            >
              <option value="all">Todos los medios</option>
              {mediaSummary.map((m) => (
                <option key={m.label} value={m.label}>
                  {m.label} ({m.count})
                </option>
              ))}
            </select>

            <select
              value={listPriority}
              onChange={(e) => setListPriority(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
            >
              <option value="all">Todas las prioridades</option>
              {WATCHLIST_PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              value={listSort}
              onChange={(e) => setListSort(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
            >
              <option value="priority">Orden: Prioridad</option>
              <option value="recent">Orden: Más recientes</option>
              <option value="shortest">Orden: Más cortos primero</option>
              <option value="longest">Orden: Más largos primero</option>
            </select>
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="rounded-2xl p-10 text-center border border-dashed border-amber-500/30 bg-slate-900/40 space-y-3">
            <Bookmark size={34} className="mx-auto text-amber-400/60" />
            <p className="text-white font-bold text-base">
              {items.length === 0
                ? "Tu Watchlist está vacía por ahora"
                : "Ninguna obra coincide con esos filtros"}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Busca cualquier película, serie, videojuego, libro, anime, manga o cómic y pulsa{" "}
              <strong className="text-amber-300">«Añadir a Watchlist»</strong> para empezar a armar tu backlog y sortear con el Oráculo.
            </p>
            {items.length === 0 && (
              <Link
                href="/search"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
              >
                <Search size={14} /> Explorar y añadir obras
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredList.map((item) => {
              const prio = getPriorityMeta(item.priority);
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl p-4 border bg-slate-900/70 flex flex-col gap-3 transition-all hover:shadow-xl"
                  style={{
                    borderColor: `${item.colorHex}40`,
                    background: `linear-gradient(160deg, ${item.colorHex}14 0%, rgba(10,14,26,0.9) 55%)`,
                  }}
                >
                  <div className="flex gap-3.5 items-start">
                    <Link href={item.rateUrl} className="shrink-0 group">
                      {item.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          className="w-16 h-24 rounded-xl object-cover border border-white/15 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div
                          className="w-16 h-24 rounded-xl border border-white/15 flex items-center justify-center text-xs font-black"
                          style={{ backgroundColor: `${item.colorHex}25`, color: item.colorHex }}
                        >
                          {item.mediaLabel.slice(0, 3).toUpperCase()}
                        </div>
                      )}
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border"
                          style={{
                            backgroundColor: `${item.colorHex}22`,
                            borderColor: `${item.colorHex}55`,
                            color: "#fff",
                          }}
                        >
                          {item.mediaLabel}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{
                            backgroundColor: prio.bg,
                            borderColor: `${prio.color}65`,
                            color: prio.color,
                          }}
                        >
                          {prio.label}
                        </span>
                      </div>

                      <Link
                        href={item.rateUrl}
                        className="font-bold text-white text-sm leading-snug line-clamp-2 hover:text-amber-300 transition-colors"
                      >
                        {item.title}
                      </Link>

                      <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-[11px] text-slate-300">
                        {item.estimatedHours && (
                          <span className="font-mono inline-flex items-center gap-1">
                            <Clock size={11} className="text-cyan-400" /> ~{item.estimatedHours}h
                          </span>
                        )}
                        {item.recommendedBy && (
                          <span className="inline-flex items-center gap-1 text-cyan-200 truncate">
                            <UserCheck size={11} /> {item.recommendedBy}
                          </span>
                        )}
                      </div>

                      {item.moods.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {item.moods.map((m) => (
                            <span
                              key={m}
                              className="px-2 py-0.5 rounded-full text-[10px] bg-white/8 border border-white/10 text-slate-300"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {item.notes && !isEditing && (
                    <p className="text-xs text-slate-300/90 bg-slate-950/60 px-3 py-2 rounded-xl border border-white/5 line-clamp-2">
                      {item.notes}
                    </p>
                  )}

                  {/* Acciones de tarjeta */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 mt-auto">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handlePromote(item)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <PlayCircle size={13} />
                      Empezar
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                          isEditing
                            ? "bg-amber-500/30 border-amber-400 text-white"
                            : "bg-slate-950/80 border-white/10 text-slate-300 hover:text-white"
                        }`}
                        title="Editar detalles"
                      >
                        {isEditing ? <X size={13} /> : <SlidersHorizontal size={13} />}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleRemove(item.id)}
                        className="w-7 h-7 rounded-lg bg-slate-950/80 hover:bg-red-500/20 border border-white/10 hover:border-red-400/40 text-slate-400 hover:text-red-300 flex items-center justify-center cursor-pointer"
                        title="Quitar de Watchlist"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Edición inline */}
                  {isEditing && (
                    <div className="p-3 rounded-xl bg-slate-950/90 border border-amber-400/35 space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">Prioridad</label>
                          <select
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value as WatchlistPriority)}
                            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white"
                          >
                            {WATCHLIST_PRIORITIES.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">Duración est. (h)</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.1"
                            value={editHours}
                            onChange={(e) => setEditHours(e.target.value)}
                            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-white font-mono"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        value={editRecommendedBy}
                        onChange={(e) => setEditRecommendedBy(e.target.value)}
                        placeholder="¿Quién te la recomendó? (opcional)"
                        className="w-full bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-500"
                      />

                      <textarea
                        rows={2}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Nota rápida..."
                        className="w-full bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-500 resize-none"
                      />

                      <div className="flex flex-wrap gap-1">
                        {WATCHLIST_MOODS.map((m) => {
                          const active = editMoods.includes(m);
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() =>
                                setEditMoods((prev) =>
                                  active ? prev.filter((x) => x !== m) : [...prev, m].slice(0, 6)
                                )
                              }
                              className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer ${
                                active
                                  ? "bg-amber-500/30 border-amber-400 text-white"
                                  : "bg-slate-900 border-white/10 text-slate-400"
                              }`}
                            >
                              {m}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleSaveEdit(item)}
                          className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Check size={12} /> Guardar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
