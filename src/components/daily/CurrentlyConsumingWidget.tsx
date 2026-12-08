"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Flame,
  Minus,
  BookOpenText,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  EyeOff,
  SlidersHorizontal,
  ArrowUpRight,
  Trash2,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  DIARY_MOODS,
  PROGRESS_UNITS,
  TRACKER_STATUSES,
  getDefaultProgressConfig,
  type ConsumptionTrackerDTO,
} from "@/lib/dailyConsumption";
import {
  addDiaryEntry,
  quickUpdateTrackerProgress,
  removeConsumptionTracker,
} from "@/app/actions/dailyConsumption";

interface Props {
  initialTrackers: ConsumptionTrackerDTO[];
  showDiaryLink?: boolean;
}

export function CurrentlyConsumingWidget({ initialTrackers, showDiaryLink = true }: Props) {
  const [trackers, setTrackers] = useState<ConsumptionTrackerDTO[]>(initialTrackers);
  const [showPaused, setShowPaused] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteOpenId, setNoteOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Estado para edición inline
  const [editCurrent, setEditCurrent] = useState("");
  const [editTotal, setEditTotal] = useState("");
  const [editUnit, setEditUnit] = useState("Capítulos");
  const [editLabel, setEditLabel] = useState("");
  const [editStatus, setEditStatus] = useState("En Curso");

  // Estado para nota rápida en bitácora
  const [noteContent, setNoteContent] = useState("");
  const [noteMarker, setNoteMarker] = useState("");
  const [noteSpoiler, setNoteSpoiler] = useState(false);
  const [noteMood, setNoteMood] = useState<string>("");
  const [noteToast, setNoteToast] = useState<string | null>(null);

  const activeList = trackers.filter((t) => t.status === "En Curso");
  const pausedList = trackers.filter((t) => t.status === "En Pausa");
  const visibleList = showPaused ? [...activeList, ...pausedList] : activeList;

  const openEditor = (t: ConsumptionTrackerDTO) => {
    setNoteOpenId(null);
    if (editingId === t.id) {
      setEditingId(null);
      return;
    }
    setEditingId(t.id);
    setEditCurrent(String(t.progressCurrent));
    setEditTotal(t.progressTotal ? String(t.progressTotal) : "");
    setEditUnit(t.progressUnit);
    setEditLabel(t.progressLabel || "");
    setEditStatus(t.status);
  };

  const openQuickNote = (t: ConsumptionTrackerDTO) => {
    setEditingId(null);
    if (noteOpenId === t.id) {
      setNoteOpenId(null);
      return;
    }
    setNoteOpenId(t.id);
    setNoteContent("");
    setNoteSpoiler(false);
    setNoteMood("");
    setNoteMarker(
      t.progressLabel ||
        (t.progressCurrent > 0 ? `${t.progressCurrent} ${t.progressUnit}` : "")
    );
  };

  const handleStep = async (t: ConsumptionTrackerDTO, dir: 1 | -1) => {
    const cfg = getDefaultProgressConfig(t.mediaType);
    const step = t.progressUnit === "Páginas" ? 10 : t.progressUnit === "Minutos" ? 15 : cfg.step;
    const rawNext = Math.max(0, Number((t.progressCurrent + dir * step).toFixed(1)));
    const nextCurrent = t.progressTotal ? Math.min(t.progressTotal, rawNext) : rawNext;

    setTrackers((prev) =>
      prev.map((item) =>
        item.id === t.id ? { ...item, progressCurrent: nextCurrent } : item
      )
    );
    setBusyId(t.id);
    try {
      const updated = await quickUpdateTrackerProgress(t.id, { progressCurrent: nextCurrent });
      setTrackers((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
    } catch {
      // Revert silently on error
      setTrackers((prev) => prev.map((item) => (item.id === t.id ? t : item)));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (t: ConsumptionTrackerDTO) => {
    setBusyId(t.id);
    try {
      const parsedCur = parseFloat(editCurrent);
      const parsedTot = editTotal.trim() ? parseFloat(editTotal) : null;
      const updated = await quickUpdateTrackerProgress(t.id, {
        progressCurrent: Number.isFinite(parsedCur) ? parsedCur : 0,
        progressTotal: parsedTot && Number.isFinite(parsedTot) ? parsedTot : null,
        progressUnit: editUnit,
        progressLabel: editLabel,
        status: editStatus,
      });
      if (updated.status === "Completado" || updated.status === "Abandonado" || updated.status === "Planeado") {
        setTrackers((prev) => prev.filter((item) => item.id !== t.id));
      } else {
        setTrackers((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
      }
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickStatus = async (t: ConsumptionTrackerDTO, nextStatus: string) => {
    setBusyId(t.id);
    try {
      const updated = await quickUpdateTrackerProgress(t.id, { status: nextStatus });
      if (nextStatus === "Completado" || nextStatus === "Abandonado") {
        setTrackers((prev) => prev.filter((item) => item.id !== t.id));
      } else {
        setTrackers((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (id: string) => {
    setBusyId(id);
    try {
      await removeConsumptionTracker(id);
      setTrackers((prev) => prev.filter((item) => item.id !== id));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuickNote = async (t: ConsumptionTrackerDTO) => {
    if (!noteContent.trim()) return;
    setBusyId(t.id);
    try {
      await addDiaryEntry({
        mediaType: t.mediaType,
        externalId: t.externalId,
        title: t.title,
        posterUrl: t.posterUrl,
        mediaLabel: t.mediaLabel,
        colorHex: t.colorHex,
        rateUrl: t.rateUrl,
        progressMarker: noteMarker.trim() || null,
        content: noteContent,
        isSpoiler: noteSpoiler,
        mood: noteMood || null,
      });
      setNoteOpenId(null);
      setNoteContent("");
      setNoteToast(`Nota guardada en tu bitácora de "${t.title}"`);
      setTimeout(() => setNoteToast(null), 3200);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-3xl p-6 md:p-7 border border-cyan-500/25 bg-gradient-to-br from-cyan-950/25 via-slate-950/80 to-indigo-950/25 shadow-2xl relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[11px] font-bold uppercase tracking-widest mb-2">
            <Flame size={13} className="text-amber-400" />
            Consumo Diario
          </div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            Actualmente Consumiendo
            <span className="text-sm font-mono font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
              {activeList.length}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pausedList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPaused((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                showPaused
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-slate-900/70 border-white/10 text-slate-300 hover:text-white"
              }`}
            >
              <PauseCircle size={14} />
              En Pausa ({pausedList.length})
            </button>
          )}
          {showDiaryLink && (
            <Link
              href="/diary"
              className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <BookOpenText size={14} />
              Ver Bitácora
            </Link>
          )}
          <Link
            href="/search"
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
          >
            <Search size={14} />
            Añadir Obra
          </Link>
        </div>
      </div>

      {noteToast && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-between">
          <span>✓ {noteToast}</span>
          <Link href="/diary" className="underline hover:text-white">
            Abrir Bitácora →
          </Link>
        </div>
      )}

      {visibleList.length === 0 ? (
        <div className="rounded-2xl p-6 border border-dashed border-cyan-500/30 bg-slate-950/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-white font-bold text-base">
              ¿Qué estás viendo, leyendo o jugando hoy?
            </p>
            <p className="text-slate-400 text-xs mt-1 max-w-xl">
              Abre cualquier serie, libro, videojuego, anime, manga o cómic desde el buscador y pulsa{" "}
              <span className="text-cyan-300 font-semibold">«Marcar En Curso»</span> para llevar tu progreso diario y notas sin spoilers aquí.
            </p>
          </div>
          <Link
            href="/search"
            className="shrink-0 px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-2"
          >
            <PlayCircle size={15} />
            Empezar una obra
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleList.map((t) => {
            const pct =
              t.progressTotal && t.progressTotal > 0
                ? Math.min(100, Math.round((t.progressCurrent / t.progressTotal) * 100))
                : null;
            const cfg = getDefaultProgressConfig(t.mediaType);
            const stepLabel =
              t.progressUnit === "Páginas" ? "+10" : t.progressUnit === "Minutos" ? "+15" : `+${cfg.step}`;
            const isPaused = t.status === "En Pausa";

            return (
              <div
                key={t.id}
                className="rounded-2xl p-4 border bg-slate-950/75 flex flex-col gap-3 transition-all hover:shadow-xl"
                style={{
                  borderColor: `${t.colorHex}45`,
                  background: `linear-gradient(155deg, ${t.colorHex}14 0%, rgba(7,10,20,0.88) 55%)`,
                }}
              >
                <div className="flex gap-3.5 items-start">
                  <Link href={t.rateUrl} className="shrink-0 group">
                    {t.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.posterUrl}
                        alt={t.title}
                        className="w-16 h-22 rounded-xl object-cover border border-white/15 shadow-md group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div
                        className="w-16 h-22 rounded-xl border border-white/15 flex items-center justify-center text-xs font-black"
                        style={{ backgroundColor: `${t.colorHex}25`, color: t.colorHex }}
                      >
                        {t.mediaLabel.slice(0, 3).toUpperCase()}
                      </div>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border truncate"
                        style={{
                          backgroundColor: `${t.colorHex}22`,
                          borderColor: `${t.colorHex}55`,
                          color: "#f8fafc",
                        }}
                      >
                        {t.mediaLabel}
                      </span>
                      {isPaused && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 border border-amber-400/40 text-amber-200">
                          En Pausa
                        </span>
                      )}
                    </div>

                    <Link
                      href={t.rateUrl}
                      className="font-bold text-white text-sm leading-snug line-clamp-2 hover:text-cyan-300 transition-colors flex items-center gap-1"
                    >
                      <span className="truncate">{t.title}</span>
                      <ArrowUpRight size={13} className="shrink-0 opacity-60" />
                    </Link>

                    <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-200">
                        {t.progressCurrent}
                        {t.progressTotal ? ` / ${t.progressTotal}` : ""} {t.progressUnit}
                      </span>
                      {pct !== null && (
                        <span className="font-mono font-bold text-[11px]" style={{ color: t.colorHex }}>
                          {pct}%
                        </span>
                      )}
                    </div>

                    {t.progressLabel && (
                      <p className="text-[11px] text-cyan-200/85 font-medium truncate mt-0.5">
                        📍 {t.progressLabel}
                      </p>
                    )}

                    {/* Barra de progreso */}
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct !== null ? pct : Math.min(100, Math.max(12, t.progressCurrent * 6))}%`,
                          backgroundColor: t.colorHex,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Controles rápidos */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === t.id || t.progressCurrent <= 0}
                      onClick={() => handleStep(t, -1)}
                      className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      title="Restar progreso"
                    >
                      <Minus size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleStep(t, 1)}
                      className="px-2.5 h-7 rounded-lg font-mono font-black text-xs text-slate-950 hover:brightness-110 flex items-center gap-0.5 shadow cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: t.colorHex }}
                      title="Avanzar progreso"
                    >
                      {stepLabel}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openQuickNote(t)}
                      className={`px-2.5 h-7 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition-all ${
                        noteOpenId === t.id
                          ? "bg-purple-500/30 border-purple-400 text-white"
                          : "bg-slate-900/80 border-white/10 text-slate-300 hover:text-white"
                      }`}
                      title="Añadir nota a la bitácora"
                    >
                      <BookOpenText size={12} />
                      Nota
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor(t)}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
                        editingId === t.id
                          ? "bg-cyan-500/30 border-cyan-400 text-white"
                          : "bg-slate-900/80 border-white/10 text-slate-300 hover:text-white"
                      }`}
                      title="Editar progreso o estado"
                    >
                      <SlidersHorizontal size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleQuickStatus(t, "Completado")}
                      className="w-7 h-7 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-300 flex items-center justify-center cursor-pointer"
                      title="Marcar como Completado"
                    >
                      <CheckCircle2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Panel inline de Edición Rápida */}
                {editingId === t.id && (
                  <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-400/30 space-y-2.5 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Actual</label>
                        <input
                          type="number"
                          step="0.5"
                          value={editCurrent}
                          onChange={(e) => setEditCurrent(e.target.value)}
                          className="w-full bg-slate-950 border border-white/15 rounded-lg px-2 py-1.5 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Total</label>
                        <input
                          type="number"
                          step="1"
                          value={editTotal}
                          onChange={(e) => setEditTotal(e.target.value)}
                          placeholder="—"
                          className="w-full bg-slate-950 border border-white/15 rounded-lg px-2 py-1.5 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">Unidad</label>
                        <select
                          value={editUnit}
                          onChange={(e) => setEditUnit(e.target.value)}
                          className="w-full bg-slate-950 border border-white/15 rounded-lg px-1.5 py-1.5 text-white"
                        >
                          {PROGRESS_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        placeholder={cfg.placeholder}
                        className="bg-slate-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-500"
                      />
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="bg-slate-950 border border-white/15 rounded-lg px-2 py-1.5 text-white"
                      >
                        {TRACKER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => handleRemove(t.id)}
                        className="text-red-400 hover:text-red-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={12} /> Quitar
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(t)}
                          disabled={busyId === t.id}
                          className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold cursor-pointer"
                        >
                          Guardar
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Panel inline de Nota Rápida de Bitácora */}
                {noteOpenId === t.id && (
                  <div className="p-3 rounded-xl bg-purple-950/35 border border-purple-400/35 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-200 flex items-center gap-1">
                        <BookOpenText size={12} /> Nota en Vivo
                      </span>
                      <button
                        type="button"
                        onClick={() => setNoteOpenId(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={noteMarker}
                      onChange={(e) => setNoteMarker(e.target.value)}
                      placeholder={cfg.placeholder}
                      className="w-full bg-slate-950/90 border border-white/15 rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-500"
                    />

                    <textarea
                      rows={2}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="¿Qué te pareció este tramo, capítulo o momento?"
                      className="w-full bg-slate-950/90 border border-white/15 rounded-lg px-2.5 py-1.5 text-white placeholder:text-slate-500 resize-none"
                    />

                    <div className="flex flex-wrap gap-1">
                      {DIARY_MOODS.slice(0, 5).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setNoteMood(noteMood === m ? "" : m)}
                          className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer ${
                            noteMood === m
                              ? "bg-purple-500/35 border-purple-300 text-white"
                              : "bg-slate-900/70 border-white/10 text-slate-300"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-200 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={noteSpoiler}
                          onChange={(e) => setNoteSpoiler(e.target.checked)}
                          className="accent-amber-400"
                        />
                        <EyeOff size={12} />
                        Anti-spoilers
                      </label>

                      <button
                        type="button"
                        disabled={busyId === t.id || !noteContent.trim()}
                        onClick={() => handleSaveQuickNote(t)}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-cyan-500 text-white font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <Send size={11} />
                        Guardar Nota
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
  );
}
