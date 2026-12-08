"use client";

import { useState, useMemo } from "react";
import {
  PlayCircle,
  BookOpenText,
  History,
  Plus,
  Minus,
  Eye,
  EyeOff,
  Trash2,
  Send,
  Calendar,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  Sparkles,
  SlidersHorizontal,
  X,
  Bookmark,
  BookmarkCheck,
  FolderKanban,
  Check,
} from "lucide-react";
import {
  WATCHLIST_MOODS,
  WATCHLIST_PRIORITIES,
  estimateDefaultHours,
  getPriorityMeta,
  type WatchlistItemDTO,
  type WatchlistPriority,
} from "@/lib/watchlist";
import { removeWatchlistItem, upsertWatchlistItem } from "@/app/actions/watchlist";
import {
  addWorkToCollection,
  createCollection,
  removeCollectionItem,
} from "@/app/actions/collections";

export interface WorkCollectionBadge {
  id: string;
  name: string;
  colorHex: string;
  icon: string;
  itemCount: number;
  containsWork: boolean;
  membershipItemId: string | null;
}
import {
  DIARY_MOODS,
  PROGRESS_UNITS,
  REWATCH_MIN_DAYS,
  TRACKER_STATUSES,
  checkRewatchEligibility,
  getDefaultProgressConfig,
  type ConsumptionTrackerDTO,
  type DiaryEntryDTO,
  type RewatchSnapshotDTO,
} from "@/lib/dailyConsumption";
import {
  addDiaryEntry,
  deleteDiaryEntry,
  deleteRewatchSnapshot,
  quickUpdateTrackerProgress,
  recordRewatchSnapshot,
  removeConsumptionTracker,
  upsertConsumptionTracker,
} from "@/app/actions/dailyConsumption";
import { getColorForScore } from "@/lib/colors";

export interface WorkMetaContext {
  mediaType: string;
  externalId: string;
  title: string;
  subtitle?: string | null;
  posterUrl?: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  maxScore: number;
  releaseYear?: number | null;
  suggestedTotal?: number | null;
}

// ---------------------------------------------------------------------------
// 1. BARRA RÁPIDA DE CONSUMO DIARIO ("EN CURSO")
// ---------------------------------------------------------------------------
export function QuickConsumeBar({
  work,
  initialTracker,
  initialWatchlistItem = null,
  initialCollections = [],
}: {
  work: WorkMetaContext;
  initialTracker: ConsumptionTrackerDTO | null;
  initialWatchlistItem?: WatchlistItemDTO | null;
  initialCollections?: WorkCollectionBadge[];
}) {
  const cfg = getDefaultProgressConfig(work.mediaType);
  const [tracker, setTracker] = useState<ConsumptionTrackerDTO | null>(initialTracker);
  const [watchlistItem, setWatchlistItem] = useState<WatchlistItemDTO | null>(initialWatchlistItem);
  const [watchlistFormOpen, setWatchlistFormOpen] = useState(false);
  const [collections, setCollections] = useState<WorkCollectionBadge[]>(initialCollections);
  const [collectionPanelOpen, setCollectionPanelOpen] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [wlPriority, setWlPriority] = useState<WatchlistPriority>(
    initialWatchlistItem?.priority || "Media"
  );
  const [wlHours, setWlHours] = useState(
    String(
      initialWatchlistItem?.estimatedHours ??
        estimateDefaultHours(work.mediaType, work.suggestedTotal)
    )
  );
  const [wlMoods, setWlMoods] = useState<string[]>(initialWatchlistItem?.moods || []);
  const [wlRecommendedBy, setWlRecommendedBy] = useState(
    initialWatchlistItem?.recommendedBy || ""
  );
  const [wlNotes, setWlNotes] = useState(initialWatchlistItem?.notes || "");

  const [status, setStatus] = useState(initialTracker?.status || "En Curso");
  const [current, setCurrent] = useState(String(initialTracker?.progressCurrent ?? 0));
  const [total, setTotal] = useState(
    initialTracker?.progressTotal
      ? String(initialTracker.progressTotal)
      : work.suggestedTotal
      ? String(work.suggestedTotal)
      : ""
  );
  const [unit, setUnit] = useState(initialTracker?.progressUnit || cfg.unit);
  const [label, setLabel] = useState(initialTracker?.progressLabel || "");

  const handleStartTracking = async () => {
    setBusy(true);
    try {
      const saved = await upsertConsumptionTracker({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        status: "En Curso",
        progressCurrent: 0,
        progressTotal: work.suggestedTotal ?? null,
        progressUnit: cfg.unit,
        progressLabel: null,
      });
      setTracker(saved);
      setStatus(saved.status);
      setCurrent(String(saved.progressCurrent));
      setTotal(saved.progressTotal ? String(saved.progressTotal) : "");
      setUnit(saved.progressUnit);
      setLabel(saved.progressLabel || "");
    } finally {
      setBusy(false);
    }
  };

  const handleStep = async (dir: 1 | -1) => {
    if (!tracker) return;
    const step = tracker.progressUnit === "Páginas" ? 10 : tracker.progressUnit === "Minutos" ? 15 : cfg.step;
    const rawNext = Math.max(0, Number((tracker.progressCurrent + dir * step).toFixed(1)));
    const nextCurrent = tracker.progressTotal ? Math.min(tracker.progressTotal, rawNext) : rawNext;
    setTracker({ ...tracker, progressCurrent: nextCurrent });
    setCurrent(String(nextCurrent));
    setBusy(true);
    try {
      const updated = await quickUpdateTrackerProgress(tracker.id, { progressCurrent: nextCurrent });
      setTracker(updated);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDetails = async () => {
    setBusy(true);
    try {
      const parsedCur = parseFloat(current);
      const parsedTot = total.trim() ? parseFloat(total) : null;
      const saved = await upsertConsumptionTracker({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        status,
        progressCurrent: Number.isFinite(parsedCur) ? parsedCur : 0,
        progressTotal: parsedTot && Number.isFinite(parsedTot) ? parsedTot : null,
        progressUnit: unit,
        progressLabel: label.trim() || null,
      });
      setTracker(saved);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!tracker) return;
    setBusy(true);
    try {
      await removeConsumptionTracker(tracker.id);
      setTracker(null);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWatchlist = async () => {
    setBusy(true);
    try {
      const parsedH = wlHours.trim() ? parseFloat(wlHours) : null;
      const saved = await upsertWatchlistItem({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        priority: wlPriority,
        moods: wlMoods,
        estimatedHours: parsedH && Number.isFinite(parsedH) ? parsedH : null,
        recommendedBy: wlRecommendedBy,
        notes: wlNotes,
      });
      setWatchlistItem(saved);
      setWatchlistFormOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveWatchlist = async () => {
    if (!watchlistItem) return;
    setBusy(true);
    try {
      await removeWatchlistItem(watchlistItem.id);
      setWatchlistItem(null);
      setWatchlistFormOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCollection = async (col: WorkCollectionBadge) => {
    setBusy(true);
    try {
      if (col.containsWork && col.membershipItemId) {
        await removeCollectionItem(col.membershipItemId);
        setCollections((prev) =>
          prev.map((c) =>
            c.id === col.id
              ? { ...c, containsWork: false, membershipItemId: null, itemCount: Math.max(0, c.itemCount - 1) }
              : c
          )
        );
      } else {
        const { id } = await addWorkToCollection(col.id, {
          mediaType: work.mediaType,
          externalId: work.externalId,
          title: work.title,
          subtitle: work.subtitle,
          posterUrl: work.posterUrl,
          mediaLabel: work.mediaLabel,
          colorHex: work.colorHex,
          rateUrl: work.rateUrl,
          releaseYear: work.releaseYear,
        });
        setCollections((prev) =>
          prev.map((c) =>
            c.id === col.id
              ? { ...c, containsWork: true, membershipItemId: id, itemCount: c.itemCount + 1 }
              : c
          )
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCreateCollection = async () => {
    if (!newColName.trim()) return;
    setBusy(true);
    try {
      const created = await createCollection({
        name: newColName.trim(),
        colorHex: work.colorHex,
      });
      const { id: membershipId } = await addWorkToCollection(created.id, {
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        subtitle: work.subtitle,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        releaseYear: work.releaseYear,
      });
      setCollections((prev) => [
        {
          id: created.id,
          name: created.name,
          colorHex: created.colorHex,
          icon: created.icon,
          itemCount: 1,
          containsWork: true,
          membershipItemId: membershipId,
        },
        ...prev,
      ]);
      setNewColName("");
    } finally {
      setBusy(false);
    }
  };

  const memberCount = collections.filter((c) => c.containsWork).length;

  const collectionsPopover = collectionPanelOpen && (
    <div className="mt-3 pt-3 border-t border-purple-400/25 space-y-2.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-purple-200 flex items-center gap-1.5">
          <FolderKanban size={13} /> Colecciones Cross-Media
        </span>
        <button
          type="button"
          onClick={() => setCollectionPanelOpen(false)}
          className="text-slate-400 hover:text-white cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      {collections.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() => handleToggleCollection(c)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all"
              style={
                c.containsWork
                  ? {
                      backgroundColor: `${c.colorHex}2e`,
                      borderColor: c.colorHex,
                      color: "#fff",
                    }
                  : {
                      backgroundColor: "rgba(15,23,42,0.75)",
                      borderColor: "rgba(255,255,255,0.12)",
                      color: "#cbd5e1",
                    }
              }
            >
              {c.containsWork ? <Check size={12} /> : <Plus size={12} />}
              {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={newColName}
          onChange={(e) => setNewColName(e.target.value)}
          placeholder="Crear nueva colección rápida (ej. Saga Dune)..."
          className="flex-1 bg-slate-950 border border-white/15 rounded-lg px-3 py-1.5 text-white placeholder:text-slate-500"
        />
        <button
          type="button"
          disabled={busy || !newColName.trim()}
          onClick={handleQuickCreateCollection}
          className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold disabled:opacity-40 cursor-pointer"
        >
          Crear y añadir
        </button>
      </div>
    </div>
  );

  const watchlistPopover = watchlistFormOpen && (
    <div className="mt-3 pt-3 border-t border-amber-400/25 space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-amber-200 flex items-center gap-1.5">
          <Bookmark size={13} />
          {watchlistItem ? "Editar en Watchlist (Planeado)" : "Añadir a Watchlist / Oráculo"}
        </span>
        <button
          type="button"
          onClick={() => setWatchlistFormOpen(false)}
          className="text-slate-400 hover:text-white cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="text-[10px] uppercase text-slate-400 block mb-1">Prioridad</label>
          <select
            value={wlPriority}
            onChange={(e) => setWlPriority(e.target.value as WatchlistPriority)}
            className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white"
          >
            {WATCHLIST_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase text-slate-400 block mb-1">Duración est. (h)</label>
          <input
            type="number"
            step="0.5"
            min="0.1"
            value={wlHours}
            onChange={(e) => setWlHours(e.target.value)}
            className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white font-mono"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase text-slate-400 block mb-1">Recomendado por</label>
          <input
            type="text"
            value={wlRecommendedBy}
            onChange={(e) => setWlRecommendedBy(e.target.value)}
            placeholder="Ej. Amigo, YouTube..."
            className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {WATCHLIST_MOODS.map((m) => {
          const active = wlMoods.includes(m);
          return (
            <button
              key={m}
              type="button"
              onClick={() =>
                setWlMoods((prev) =>
                  active ? prev.filter((x) => x !== m) : [...prev, m].slice(0, 6)
                )
              }
              className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                active
                  ? "bg-amber-500/30 border-amber-400 text-white"
                  : "bg-slate-950/70 border-white/10 text-slate-300 hover:text-white"
              }`}
            >
              {m}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
        <input
          type="text"
          value={wlNotes}
          onChange={(e) => setWlNotes(e.target.value)}
          placeholder="Nota breve (por qué te llama la atención)..."
          className="flex-1 bg-slate-950 border border-white/15 rounded-lg px-3 py-2 text-white placeholder:text-slate-500"
        />
        <div className="flex items-center gap-2 justify-end">
          {watchlistItem && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemoveWatchlist}
              className="px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-300 font-bold cursor-pointer"
            >
              Quitar
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveWatchlist}
            className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
          >
            {watchlistItem ? "Actualizar Watchlist" : "Guardar en Watchlist"}
          </button>
        </div>
      </div>
    </div>
  );

  if (!tracker) {
    const wlPrio = watchlistItem ? getPriorityMeta(watchlistItem.priority) : null;
    return (
      <div
        className="mb-6 rounded-2xl p-4 border"
        style={{
          borderColor: `${work.colorHex}40`,
          background: `linear-gradient(95deg, ${work.colorHex}18 0%, rgba(10,14,28,0.75) 70%)`,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
              <PlayCircle size={16} style={{ color: work.colorHex }} />
              ¿Lo estás consumiendo o lo planeas ver/jugar?
              {watchlistItem && wlPrio && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                  style={{
                    backgroundColor: wlPrio.bg,
                    borderColor: `${wlPrio.color}65`,
                    color: wlPrio.color,
                  }}
                >
                  En Watchlist · {wlPrio.label}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Márcalo <strong className="text-slate-200">En Curso</strong> para seguir tu progreso diario o guárdalo en <strong className="text-amber-300">Watchlist</strong> para el Oráculo de sorteos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setWatchlistFormOpen(false);
                setCollectionPanelOpen((v) => !v);
              }}
              className={`px-3 py-2.5 rounded-xl font-bold text-xs border flex items-center gap-1.5 cursor-pointer transition-all ${
                memberCount > 0
                  ? "bg-purple-500/25 border-purple-400/60 text-purple-200"
                  : "bg-slate-900/90 hover:bg-purple-500/20 border-purple-400/35 text-purple-200"
              }`}
            >
              <FolderKanban size={14} />
              {memberCount > 0 ? `Colecciones (${memberCount})` : "+ Colección"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCollectionPanelOpen(false);
                setWatchlistFormOpen((v) => !v);
              }}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs border flex items-center gap-1.5 cursor-pointer transition-all ${
                watchlistItem
                  ? "bg-amber-500/25 border-amber-400/60 text-amber-200"
                  : "bg-slate-900/90 hover:bg-amber-500/20 border-amber-400/40 text-amber-200"
              }`}
            >
              {watchlistItem ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              {watchlistItem ? "En Watchlist" : "A Watchlist"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleStartTracking}
              className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-950 hover:brightness-110 flex items-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: work.colorHex }}
            >
              <PlayCircle size={15} />
              Marcar En Curso
            </button>
          </div>
        </div>
        {watchlistPopover}
        {collectionsPopover}
      </div>
    );
  }

  const pct =
    tracker.progressTotal && tracker.progressTotal > 0
      ? Math.min(100, Math.round((tracker.progressCurrent / tracker.progressTotal) * 100))
      : null;
  const stepText =
    tracker.progressUnit === "Páginas" ? "+10" : tracker.progressUnit === "Minutos" ? "+15" : `+${cfg.step}`;

  return (
    <div
      className="mb-6 rounded-2xl p-4 border space-y-3"
      style={{
        borderColor: `${work.colorHex}50`,
        background: `linear-gradient(125deg, ${work.colorHex}1a 0%, rgba(10,14,28,0.85) 65%)`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider text-slate-950"
            style={{ backgroundColor: work.colorHex }}
          >
            {tracker.status}
          </span>
          <span className="font-mono font-bold text-sm text-white">
            {tracker.progressCurrent}
            {tracker.progressTotal ? ` / ${tracker.progressTotal}` : ""} {tracker.progressUnit}
          </span>
          {pct !== null && (
            <span className="font-mono text-xs font-bold" style={{ color: work.colorHex }}>
              ({pct}%)
            </span>
          )}
          {tracker.progressLabel && (
            <span className="text-xs text-cyan-200 font-medium px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30">
              📍 {tracker.progressLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy || tracker.progressCurrent <= 0}
            onClick={() => handleStep(-1)}
            className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleStep(1)}
            className="px-3 h-8 rounded-lg font-mono font-black text-xs text-slate-950 hover:brightness-110 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: work.colorHex }}
          >
            {stepText}
          </button>
          <button
            type="button"
            onClick={() => setCollectionPanelOpen((v) => !v)}
            className={`px-2.5 h-8 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
              memberCount > 0 || collectionPanelOpen
                ? "bg-purple-500/25 border-purple-400/60 text-purple-200"
                : "bg-slate-900/80 border-white/15 text-slate-300 hover:text-white"
            }`}
            title="Añadir a colecciones"
          >
            <FolderKanban size={13} />
            {memberCount > 0 ? memberCount : ""}
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`px-2.5 h-8 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
              editing
                ? "bg-white/15 border-white/30 text-white"
                : "bg-slate-900/80 border-white/15 text-slate-300 hover:text-white"
            }`}
          >
            {editing ? <X size={13} /> : <SlidersHorizontal size={13} />}
            {editing ? "Cerrar" : "Editar"}
          </button>
        </div>
      </div>

      {pct !== null && (
        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: work.colorHex }}
          />
        </div>
      )}

      {collectionsPopover}

      {editing && (
        <div className="pt-3 border-t border-white/10 space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="text-[10px] uppercase text-slate-400 block mb-1">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white"
              >
                {TRACKER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 block mb-1">Progreso actual</label>
              <input
                type="number"
                step="0.5"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 block mb-1">Total (opc.)</label>
              <input
                type="number"
                step="1"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                placeholder="Ej. 24"
                className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-400 block mb-1">Unidad</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-lg px-2.5 py-2 text-white"
              >
                {PROGRESS_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`Etiqueta de progreso (${cfg.placeholder})`}
              className="flex-1 bg-slate-950 border border-white/15 rounded-lg px-3 py-2 text-white placeholder:text-slate-500"
            />
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={handleRemove}
                disabled={busy}
                className="px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-300 font-bold cursor-pointer"
              >
                Quitar seguimiento
              </button>
              <button
                type="button"
                onClick={handleSaveDetails}
                disabled={busy}
                className="px-4 py-2 rounded-lg font-bold text-slate-950 cursor-pointer"
                style={{ backgroundColor: work.colorHex }}
              >
                Guardar Progreso
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. BITÁCORA EN VIVO + HISTORIAL DE REWATCH CON GRÁFICA DE EVOLUCIÓN
// ---------------------------------------------------------------------------
export function DiaryAndRewatchSection({
  work,
  initialDiary,
  initialRewatches,
  currentRatingScore,
  currentRatingDate,
  currentRatingScores,
  initialProgressMarker,
}: {
  work: WorkMetaContext;
  initialDiary: DiaryEntryDTO[];
  initialRewatches: RewatchSnapshotDTO[];
  currentRatingScore?: number | null;
  currentRatingDate?: string | null;
  currentRatingScores?: Record<string, number> | null;
  initialProgressMarker?: string | null;
}) {
  const cfg = getDefaultProgressConfig(work.mediaType);
  const [activeTab, setActiveTab] = useState<"diary" | "rewatch">("diary");

  // --- Estado Bitácora ---
  const [entries, setEntries] = useState<DiaryEntryDTO[]>(initialDiary);
  const [marker, setMarker] = useState(initialProgressMarker || "");
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [content, setContent] = useState("");
  const [mood, setMood] = useState("");
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  // --- Estado Rewatch ---
  const [snapshots, setSnapshots] = useState<RewatchSnapshotDTO[]>(initialRewatches);
  const [passScore, setPassScore] = useState(
    currentRatingScore !== null && currentRatingScore !== undefined ? String(currentRatingScore) : ""
  );
  const [passDate, setPassDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [passNote, setPassNote] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  const eligibility = useMemo(() => {
    const candidate = passDate ? new Date(`${passDate}T12:00:00`) : new Date();
    return checkRewatchEligibility(snapshots, Number.isFinite(candidate.getTime()) ? candidate : new Date());
  }, [snapshots, passDate]);

  const handleAddDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSavingEntry(true);
    try {
      const created = await addDiaryEntry({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        progressMarker: marker.trim() || null,
        content,
        isSpoiler,
        mood: mood || null,
        entryDate,
      });
      setEntries((prev) => [created, ...prev]);
      setContent("");
      setIsSpoiler(false);
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteDiary = async (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    await deleteDiaryEntry(id);
  };

  const handleRecordPass = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericScore = parseInt(passScore, 10);
    if (isNaN(numericScore) || numericScore < 0 || numericScore > work.maxScore) {
      setPassError(`Introduce una nota válida entre 0 y ${work.maxScore}.`);
      return;
    }
    setSavingPass(true);
    setPassError(null);
    try {
      const updated = await recordRewatchSnapshot({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        maxScore: work.maxScore,
        totalScore: numericScore,
        scores: currentRatingScores ?? null,
        note: passNote.trim() || null,
        recordedAt: passDate,
      });
      setSnapshots(updated);
      setPassNote("");
    } catch (err: any) {
      setPassError(err?.message || "No se pudo registrar la pasada.");
    } finally {
      setSavingPass(false);
    }
  };

  const handleSeedInitialPass = async () => {
    if (currentRatingScore === null || currentRatingScore === undefined) return;
    setSavingPass(true);
    setPassError(null);
    try {
      const baseDate = currentRatingDate
        ? currentRatingDate.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      const updated = await recordRewatchSnapshot({
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        maxScore: work.maxScore,
        totalScore: currentRatingScore,
        scores: currentRatingScores ?? null,
        note: "Valoración original registrada como Pasada #1.",
        recordedAt: baseDate,
      });
      setSnapshots(updated);
    } catch (err: any) {
      setPassError(err?.message || "No se pudo guardar la Pasada #1.");
    } finally {
      setSavingPass(false);
    }
  };

  const handleDeletePass = async (id: string) => {
    const updated = await deleteRewatchSnapshot(id, work.rateUrl);
    setSnapshots(updated);
  };

  // --- Datos del gráfico SVG de evolución ---
  const chartGeom = useMemo(() => {
    if (snapshots.length === 0) return null;
    const width = 620;
    const height = 210;
    const padL = 46;
    const padR = 28;
    const padT = 28;
    const padB = 38;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const points = snapshots.map((s, idx) => {
      const x =
        snapshots.length === 1
          ? padL + innerW / 2
          : padL + (idx / (snapshots.length - 1)) * innerW;
      const ratio = Math.max(0, Math.min(1, s.totalScore / work.maxScore));
      const y = padT + (1 - ratio) * innerH;
      return {
        ...s,
        x,
        y,
        color: getColorForScore(s.totalScore, work.maxScore),
        shortDate: new Date(s.recordedAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "short",
          year: "2-digit",
        }),
      };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x} ${padT + innerH} L ${points[0].x} ${padT + innerH} Z`
        : "";

    const first = snapshots[0];
    const last = snapshots[snapshots.length - 1];
    const delta = last.totalScore - first.totalScore;

    return { width, height, padL, padR, padT, padB, innerW, innerH, points, linePath, areaPath, delta };
  }, [snapshots, work.maxScore]);

  return (
    <section className="mt-10 rounded-3xl border border-white/15 bg-slate-950/75 overflow-hidden shadow-2xl">
      {/* Selector de pestañas */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10 bg-gradient-to-r from-purple-950/40 via-slate-950/80 to-amber-950/30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("diary")}
            className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "diary"
                ? "bg-purple-500/25 border-purple-400 text-white shadow-[0_0_15px_rgba(168,85,247,0.3)]"
                : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            <BookOpenText size={15} className="text-purple-300" />
            Bitácora / Diario en Vivo
            <span className="px-1.5 py-0.5 rounded-full bg-white/10 font-mono text-[10px]">
              {entries.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("rewatch")}
            className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === "rewatch"
                ? "bg-amber-500/25 border-amber-400 text-white shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            <History size={15} className="text-amber-300" />
            Historial de {cfg.verb}
            <span className="px-1.5 py-0.5 rounded-full bg-white/10 font-mono text-[10px]">
              {snapshots.length}
            </span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          {activeTab === "diary"
            ? "Notas fechadas con modo anti-spoilers"
            : `Regla ≥ ${REWATCH_MIN_DAYS} días (2 semanas) entre revisiones`}
        </span>
      </div>

      {/* TAB 1: BITÁCORA EN VIVO */}
      {activeTab === "diary" && (
        <div className="p-6 space-y-6">
          <form onSubmit={handleAddDiary} className="rounded-2xl p-4 bg-slate-900/70 border border-purple-500/25 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Punto de progreso (opcional)
                </label>
                <input
                  type="text"
                  value={marker}
                  onChange={(e) => setMarker(e.target.value)}
                  placeholder={cfg.placeholder}
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-400/40"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Fecha de la nota
                </label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-400/40"
                />
              </div>
            </div>

            <div>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Anota tus impresiones, teorías, citas o reacciones en este punto..."
                className="w-full bg-slate-950 border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-400/40"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DIARY_MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(mood === m ? "" : m)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition-all cursor-pointer ${
                    mood === m
                      ? "bg-purple-500/30 border-purple-300 text-white"
                      : "bg-slate-950/70 border-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isSpoiler}
                  onChange={(e) => setIsSpoiler(e.target.checked)}
                  className="accent-amber-400 w-4 h-4"
                />
                <EyeOff size={14} />
                Ocultar como Spoiler (requiere clic para leer)
              </label>

              <button
                type="submit"
                disabled={savingEntry || !content.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 hover:brightness-110 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-40 cursor-pointer shadow-lg"
              >
                <Send size={13} />
                {savingEntry ? "Guardando..." : "Añadir a la Bitácora"}
              </button>
            </div>
          </form>

          {entries.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">
              <Sparkles size={24} className="mx-auto text-purple-400/50 mb-2" />
              Aún no hay notas en la bitácora de esta obra.
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => {
                const hidden = entry.isSpoiler && !revealedSpoilers[entry.id];
                const dLabel = new Date(entry.entryDate).toLocaleDateString("es-ES", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                });
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl p-4 bg-slate-900/60 border border-white/10 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.progressMarker && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                            📍 {entry.progressMarker}
                          </span>
                        )}
                        {entry.mood && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/20 border border-purple-400/35 text-purple-200">
                            {entry.mood}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Calendar size={11} /> {dLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteDiary(entry.id)}
                        className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                        title="Eliminar nota"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {hidden ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedSpoilers((prev) => ({ ...prev, [entry.id]: true }))
                        }
                        className="w-full text-left p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs font-semibold flex items-center justify-between hover:bg-amber-500/15 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <EyeOff size={14} /> Spoiler oculto — haz clic para ver la nota
                        </span>
                        <Eye size={14} />
                      </button>
                    ) : (
                      <div>
                        <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {entry.content}
                        </p>
                        {entry.isSpoiler && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSpoilers((prev) => ({ ...prev, [entry.id]: false }))
                            }
                            className="mt-1.5 text-[11px] text-amber-300/80 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <EyeOff size={11} /> Ocultar spoiler
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HISTORIAL DE REWATCH & GRÁFICA DE EVOLUCIÓN */}
      {activeTab === "rewatch" && (
        <div className="p-6 space-y-6">
          {/* Atajo inteligente si la obra ya tiene valoración pero aún no tiene Pasada #1 */}
          {snapshots.length === 0 && currentRatingScore !== null && currentRatingScore !== undefined && (
            <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-amber-200">
                  Inicia tu historial desde tu valoración actual ({currentRatingScore}/{work.maxScore})
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Guarda tu nota existente como <strong>Pasada #1</strong> (con su fecha original) para poder comparar futuros {cfg.verb.toLowerCase()}s separados por ≥ 2 semanas.
                </p>
              </div>
              <button
                type="button"
                disabled={savingPass}
                onClick={handleSeedInitialPass}
                className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Guardar como Pasada #1
              </button>
            </div>
          )}

          {/* Gráfica SVG de Evolución de Opinión */}
          {chartGeom && (
            <div className="rounded-2xl p-5 bg-slate-900/75 border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    Evolución de tu Opinión
                  </h3>
                  <p className="text-xs text-slate-400">
                    {snapshots.length} {snapshots.length === 1 ? "pasada registrada" : "pasadas registradas"} sobre {work.maxScore} pts
                  </p>
                </div>

                {snapshots.length > 1 && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-black border ${
                      chartGeom.delta > 0
                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                        : chartGeom.delta < 0
                        ? "bg-rose-500/20 border-rose-400/40 text-rose-300"
                        : "bg-slate-800 border-white/15 text-slate-200"
                    }`}
                  >
                    {chartGeom.delta > 0 ? (
                      <TrendingUp size={14} />
                    ) : chartGeom.delta < 0 ? (
                      <TrendingDown size={14} />
                    ) : null}
                    Cambio neto: {chartGeom.delta > 0 ? `+${chartGeom.delta}` : chartGeom.delta} pts
                  </div>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartGeom.width} ${chartGeom.height}`}
                  className="w-full min-w-[360px] h-auto"
                >
                  <defs>
                    <linearGradient id="rewatchAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={work.colorHex} stopOpacity="0.35" />
                      <stop offset="100%" stopColor={work.colorHex} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {/* Líneas de guía Y */}
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const y = chartGeom.padT + (1 - frac) * chartGeom.innerH;
                    const val = Math.round(frac * work.maxScore);
                    return (
                      <g key={frac}>
                        <line
                          x1={chartGeom.padL}
                          y1={y}
                          x2={chartGeom.width - chartGeom.padR}
                          y2={y}
                          stroke="rgba(255,255,255,0.08)"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={chartGeom.padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fill="#94a3b8"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Área y línea de evolución */}
                  {chartGeom.areaPath && (
                    <path d={chartGeom.areaPath} fill="url(#rewatchAreaGrad)" />
                  )}
                  {chartGeom.points.length > 1 && (
                    <path
                      d={chartGeom.linePath}
                      fill="none"
                      stroke={work.colorHex}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Puntos coloreados por nota Critiq */}
                  {chartGeom.points.map((p) => (
                    <g key={p.id}>
                      <circle cx={p.x} cy={p.y} r="10" fill={p.color} opacity="0.22" />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="5.5"
                        fill={p.color}
                        stroke="#05070e"
                        strokeWidth="2"
                      />
                      <text
                        x={p.x}
                        y={p.y - 12}
                        textAnchor="middle"
                        fill={p.color}
                        fontSize="12"
                        fontWeight="900"
                        fontFamily="monospace"
                      >
                        {p.totalScore}
                      </text>
                      <text
                        x={p.x}
                        y={chartGeom.height - 16}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize="10"
                        fontWeight="700"
                      >
                        #{p.passNumber}
                      </text>
                      <text
                        x={p.x}
                        y={chartGeom.height - 4}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="9"
                      >
                        {p.shortDate}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          )}

          {/* Formulario para registrar nueva pasada / rewatch */}
          <form onSubmit={handleRecordPass} className="rounded-2xl p-4 bg-slate-900/70 border border-amber-500/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                <Plus size={14} /> Registrar Pasada #{snapshots.length + 1} ({cfg.verb})
              </div>

              {eligibility.allowed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 size={12} /> Elegible para esta fecha
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 bg-amber-500/15 border border-amber-400/35 px-2.5 py-0.5 rounded-full">
                  <Clock size={12} /> Faltan {eligibility.daysRemaining} día(s) (regla ≥ 2 semanas)
                </span>
              )}
            </div>

            {passError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/35 text-red-200 text-xs font-semibold">
                {passError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Puntaje en esta pasada (0 – {work.maxScore})
                </label>
                <input
                  type="number"
                  min={0}
                  max={work.maxScore}
                  required
                  value={passScore}
                  onChange={(e) => setPassScore(e.target.value)}
                  placeholder={`Ej. ${Math.round(work.maxScore * 0.85)}`}
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Fecha de la pasada
                </label>
                <input
                  type="date"
                  required
                  value={passDate}
                  onChange={(e) => setPassDate(e.target.value)}
                  className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={passNote}
              onChange={(e) => setPassNote(e.target.value)}
              placeholder="¿Qué cambió en tu percepción esta vez? (ej. envejeció increíble, entendí detalles nuevos...)"
              className="w-full bg-slate-950 border border-white/15 rounded-xl p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                Puedes registrar fechas pasadas si ya revisaste esta obra anteriormente.
              </p>
              <button
                type="submit"
                disabled={savingPass || !eligibility.allowed || !passScore.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-black text-xs disabled:opacity-40 cursor-pointer shadow-lg"
              >
                {savingPass ? "Guardando..." : `Registrar Pasada #${snapshots.length + 1}`}
              </button>
            </div>
          </form>

          {/* Lista detallada de pasadas */}
          {snapshots.length > 0 && (
            <div className="space-y-2.5">
              {[...snapshots].reverse().map((s, revIdx) => {
                const origIdx = snapshots.length - 1 - revIdx;
                const prev = origIdx > 0 ? snapshots[origIdx - 1] : null;
                const delta = prev ? s.totalScore - prev.totalScore : null;
                const color = getColorForScore(s.totalScore, work.maxScore);
                const dateText = new Date(s.recordedAt).toLocaleDateString("es-ES", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                });

                return (
                  <div
                    key={s.id}
                    className="rounded-2xl p-4 bg-slate-900/60 border border-white/10 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-white/10 font-mono text-xs font-bold text-white">
                          Pasada #{s.passNumber}
                        </span>
                        <span className="font-mono font-black text-lg" style={{ color }}>
                          {s.totalScore}
                          <span className="text-xs text-slate-400 font-normal">/{work.maxScore}</span>
                        </span>
                        {delta !== null && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                              delta > 0
                                ? "bg-emerald-500/20 text-emerald-300"
                                : delta < 0
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta} pts
                          </span>
                        )}
                        <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                          <Calendar size={11} /> {dateText}
                        </span>
                      </div>
                      {s.note && <p className="text-sm text-slate-300 leading-relaxed">{s.note}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePass(s.id)}
                      className="text-slate-500 hover:text-red-400 p-1 shrink-0 cursor-pointer"
                      title="Eliminar pasada"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
