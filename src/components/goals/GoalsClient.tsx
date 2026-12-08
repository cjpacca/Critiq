"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Target,
  Grid3x3,
  Plus,
  Trash2,
  CheckCircle2,
  Sparkles,
  Trophy,
  Search,
  X,
  ArrowUpRight,
  Flame,
} from "lucide-react";
import {
  BINGO_TEMPLATES,
  GOAL_PRESETS,
  detectBingoLines,
  type BingoCellDTO,
  type CulturalBingoDTO,
  type CulturalGoalDTO,
  type GoalTargetType,
} from "@/lib/goals";
import {
  createCulturalBingo,
  createCulturalGoal,
  deleteCulturalBingo,
  deleteCulturalGoal,
  updateCulturalBingoCells,
} from "@/app/actions/goals";
import { ModuleIcon } from "@/components/ModuleIcon";
import { STUDIO_COLOR_PRESETS } from "@/lib/customModules";
import type { CuratorialWorkDTO } from "@/lib/curatorial";

interface MediaScopeOption {
  value: string;
  label: string;
  color: string;
  icon: string;
}

interface Props {
  initialGoals: CulturalGoalDTO[];
  initialBingos: CulturalBingoDTO[];
  mediaOptions: MediaScopeOption[];
  library: CuratorialWorkDTO[];
}

export function GoalsClient({
  initialGoals,
  initialBingos,
  mediaOptions,
  library,
}: Props) {
  const router = useRouter();
  const currentYear = new Date().getFullYear();

  const [bingos, setBingos] = useState<CulturalBingoDTO[]>(initialBingos);
  const [activeBingoId, setActiveBingoId] = useState<string | null>(initialBingos[0]?.id || null);
  const [busy, setBusy] = useState(false);

  // Formulario nueva meta
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalYear, setGoalYear] = useState(currentYear);
  const [goalScope, setGoalScope] = useState("all");
  const [goalType, setGoalType] = useState<GoalTargetType>("count");
  const [goalTarget, setGoalTarget] = useState(20);
  const [goalColor, setGoalColor] = useState("#22c55e");

  // Formulario nuevo bingo
  const [bingoFormOpen, setBingoFormOpen] = useState(false);
  const [bingoTitle, setBingoTitle] = useState(`Bingo Cultural ${currentYear}`);
  const [bingoSize, setBingoSize] = useState<3 | 4 | 5>(3);
  const [bingoTemplateId, setBingoTemplateId] = useState<string>("cultural_mix");

  // Edición de una casilla de Bingo seleccionada
  const [editingCellIdx, setEditingCellIdx] = useState<number | null>(null);
  const [cellPromptDraft, setCellPromptDraft] = useState("");
  const [workSearch, setWorkSearch] = useState("");

  const activeBingo = useMemo(
    () => bingos.find((b) => b.id === activeBingoId) || bingos[0] || null,
    [bingos, activeBingoId]
  );

  const bingoWinningIndices = useMemo(() => {
    const set = new Set<number>();
    if (!activeBingo) return set;
    for (const line of activeBingo.bingoLines) {
      for (const idx of line) set.add(idx);
    }
    return set;
  }, [activeBingo]);

  const filteredLibrary = useMemo(() => {
    const q = workSearch.trim().toLowerCase();
    return library
      .filter((w) => {
        if (!q) return true;
        return w.title.toLowerCase().includes(q) || w.mediaLabel.toLowerCase().includes(q);
      })
      .slice(0, 24);
  }, [library, workSearch]);

  const handleQuickPresetGoal = async (preset: (typeof GOAL_PRESETS)[number]) => {
    setBusy(true);
    try {
      await createCulturalGoal({
        title: `${preset.title} (${currentYear})`,
        year: currentYear,
        targetType: preset.targetType,
        mediaScope: preset.mediaScope,
        targetValue: preset.targetValue,
        colorHex: preset.colorHex,
        icon: preset.icon,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setBusy(true);
    try {
      const scopeMeta = mediaOptions.find((o) => o.value === goalScope);
      await createCulturalGoal({
        title: goalTitle,
        year: goalYear,
        targetType: goalType,
        mediaScope: goalScope,
        targetValue: goalTarget,
        colorHex: goalColor,
        icon: scopeMeta?.icon || "Trophy",
      });
      setGoalTitle("");
      setGoalFormOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    setBusy(true);
    try {
      await deleteCulturalGoal(id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBingo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bingoTitle.trim()) return;
    setBusy(true);
    try {
      const tpl = BINGO_TEMPLATES.find((t) => t.id === bingoTemplateId);
      const { id } = await createCulturalBingo({
        title: bingoTitle,
        year: currentYear,
        size: bingoSize,
        colorHex: tpl?.colorHex || "#a855f7",
        templateId: bingoTemplateId === "blank" ? undefined : bingoTemplateId,
      });
      const total = bingoSize * bingoSize;
      const newCells: BingoCellDTO[] = Array.from({ length: total }, (_, idx) => ({
        prompt:
          bingoTemplateId === "blank"
            ? `Reto #${idx + 1}`
            : tpl?.prompts[idx] || `Reto cultural #${idx + 1}`,
        completed: false,
      }));
      const created: CulturalBingoDTO = {
        id,
        title: bingoTitle.trim(),
        year: currentYear,
        size: bingoSize,
        colorHex: tpl?.colorHex || "#a855f7",
        cells: newCells,
        completedCount: 0,
        bingoLines: [],
      };
      setBingos((prev) => [created, ...prev]);
      setActiveBingoId(id);
      setBingoFormOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const saveBingoCells = async (bingo: CulturalBingoDTO, nextCells: BingoCellDTO[]) => {
    const nextLines = detectBingoLines(nextCells, bingo.size);
    const updated: CulturalBingoDTO = {
      ...bingo,
      cells: nextCells,
      completedCount: nextCells.filter((c) => c.completed).length,
      bingoLines: nextLines,
    };
    setBingos((prev) => prev.map((b) => (b.id === bingo.id ? updated : b)));
    await updateCulturalBingoCells(bingo.id, nextCells);
  };

  const openCellEditor = (idx: number) => {
    if (!activeBingo) return;
    setEditingCellIdx(idx);
    setCellPromptDraft(activeBingo.cells[idx]?.prompt || "");
    setWorkSearch("");
  };

  const handleToggleCellCompleted = async (idx: number) => {
    if (!activeBingo) return;
    const nextCells = activeBingo.cells.map((c, i) =>
      i === idx
        ? {
            ...c,
            completed: !c.completed,
            completedAt: !c.completed ? new Date().toISOString() : null,
          }
        : c
    );
    await saveBingoCells(activeBingo, nextCells);
  };

  const handleSaveCellPrompt = async () => {
    if (!activeBingo || editingCellIdx === null) return;
    const nextCells = activeBingo.cells.map((c, i) =>
      i === editingCellIdx ? { ...c, prompt: cellPromptDraft.trim() || c.prompt } : c
    );
    await saveBingoCells(activeBingo, nextCells);
  };

  const handleLinkWorkToCell = async (work: CuratorialWorkDTO) => {
    if (!activeBingo || editingCellIdx === null) return;
    const nextCells = activeBingo.cells.map((c, i) =>
      i === editingCellIdx
        ? {
            ...c,
            prompt: cellPromptDraft.trim() || c.prompt,
            completed: true,
            linkedTitle: work.title,
            linkedPoster: work.posterUrl,
            linkedRateUrl: work.rateUrl,
            completedAt: new Date().toISOString(),
          }
        : c
    );
    await saveBingoCells(activeBingo, nextCells);
    setEditingCellIdx(null);
  };

  const handleUnlinkWork = async (idx: number) => {
    if (!activeBingo) return;
    const nextCells = activeBingo.cells.map((c, i) =>
      i === idx
        ? {
            ...c,
            completed: false,
            linkedTitle: null,
            linkedPoster: null,
            linkedRateUrl: null,
            completedAt: null,
          }
        : c
    );
    await saveBingoCells(activeBingo, nextCells);
  };

  const handleDeleteBingo = async (id: string) => {
    await deleteCulturalBingo(id);
    const next = bingos.filter((b) => b.id !== id);
    setBingos(next);
    setActiveBingoId(next[0]?.id || null);
    setEditingCellIdx(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <header className="rounded-3xl p-6 md:p-8 border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 via-slate-950/85 to-purple-950/35 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <Target size={14} />
            Retos, Metas & Gamificación Personal
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-200 via-white to-purple-300 tracking-tight">
            Metas Anuales & Bingos Culturales
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Define tus objetivos anuales con progreso automático en vivo desde tus valoraciones y completa tableros de Bingo Cultural vinculando las obras que los cumplen.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setGoalFormOpen((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Plus size={15} /> Nueva Meta
          </button>
          <button
            type="button"
            onClick={() => setBingoFormOpen((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:brightness-110 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Grid3x3 size={15} /> Nuevo Bingo
          </button>
        </div>
      </header>

      {/* FORMULARIO NUEVA META */}
      {goalFormOpen && (
        <form
          onSubmit={handleCreateGoal}
          className="rounded-3xl p-6 border border-emerald-400/35 bg-slate-950/90 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white">Crear Meta Anual Personalizada</h3>
            <button
              type="button"
              onClick={() => setGoalFormOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Título de la meta *
              </label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Ej. Ver 30 películas en 2026"
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Medio
              </label>
              <select
                value={goalScope}
                onChange={(e) => setGoalScope(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                {mediaOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Métrica
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalTargetType)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value="count">Cantidad de obras</option>
                <option value="hours">Horas jugadas</option>
                <option value="pages">Páginas leídas</option>
                <option value="masterpieces">Obras Maestras (+850)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Objetivo
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-28 bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Año
                </label>
                <input
                  type="number"
                  min={2020}
                  max={2035}
                  value={goalYear}
                  onChange={(e) => setGoalYear(parseInt(e.target.value, 10) || currentYear)}
                  className="w-24 bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Color
                </label>
                <div className="flex gap-1.5">
                  {STUDIO_COLOR_PRESETS.slice(0, 8).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setGoalColor(hex)}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        goalColor === hex ? "border-white scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !goalTitle.trim()}
              className="px-6 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
            >
              Guardar Meta
            </button>
          </div>
        </form>
      )}

      {/* SECCIÓN 1: METAS ANUALES EN VIVO */}
      <section className="rounded-3xl p-6 border border-white/10 bg-slate-950/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-white flex items-center gap-2">
              <Trophy size={21} className="text-emerald-400" />
              Metas Anuales ({initialGoals.length})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Se actualizan automáticamente cada vez que valoras una obra.
            </p>
          </div>
        </div>

        {/* Plantillas rápidas de metas en 1 clic */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-400 mr-1">Añadir rápido:</span>
          {GOAL_PRESETS.map((p) => (
            <button
              key={p.title}
              type="button"
              disabled={busy}
              onClick={() => handleQuickPresetGoal(p)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus size={11} style={{ color: p.colorHex }} />
              {p.title}
            </button>
          ))}
        </div>

        {initialGoals.length === 0 ? (
          <div className="rounded-2xl p-8 text-center border border-dashed border-emerald-500/30 bg-slate-900/40 text-xs text-slate-400">
            Elige una plantilla rápida arriba o pulsa <strong>«Nueva Meta»</strong> para iniciar tus objetivos de {currentYear}.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {initialGoals.map((g) => {
              const unit =
                g.targetType === "hours" ? "h" : g.targetType === "pages" ? "págs" : "";
              return (
                <div
                  key={g.id}
                  className={`rounded-2xl p-5 border flex flex-col gap-3 transition-all ${
                    g.isCompleted
                      ? "border-amber-400/70 bg-gradient-to-br from-amber-950/35 via-slate-950/90 to-emerald-950/30 shadow-[0_0_24px_rgba(251,191,36,0.18)]"
                      : "bg-slate-900/75"
                  }`}
                  style={!g.isCompleted ? { borderColor: `${g.colorHex}45` } : undefined}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${g.colorHex}22`,
                          borderColor: `${g.colorHex}55`,
                          color: g.colorHex,
                        }}
                      >
                        <ModuleIcon name={g.icon} size={19} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono font-bold uppercase text-slate-400">
                          Reto {g.year}
                        </div>
                        <h3 className="font-bold text-white text-sm truncate">{g.title}</h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(g.id)}
                      className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                      title="Eliminar meta"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <div className="font-mono font-black text-2xl text-white">
                      {g.currentValue}
                      {unit}{" "}
                      <span className="text-sm text-slate-400 font-normal">
                        / {g.targetValue}
                        {unit}
                      </span>
                    </div>
                    <span
                      className="font-mono font-black text-sm"
                      style={{ color: g.isCompleted ? "#fbbf24" : g.colorHex }}
                    >
                      {g.percentage}%
                    </span>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/5">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${g.percentage}%`,
                        backgroundColor: g.isCompleted ? "#fbbf24" : g.colorHex,
                      }}
                    />
                  </div>

                  <div className="text-[11px] font-semibold flex items-center gap-1.5">
                    {g.isCompleted ? (
                      <span className="text-amber-300 flex items-center gap-1 font-bold">
                        <CheckCircle2 size={13} /> 🏆 {g.paceMessage}
                      </span>
                    ) : g.paceStatus === "ahead" ? (
                      <span className="text-emerald-300 flex items-center gap-1">
                        <Flame size={12} /> {g.paceMessage}
                      </span>
                    ) : g.paceStatus === "on_track" ? (
                      <span className="text-cyan-300">{g.paceMessage}</span>
                    ) : (
                      <span className="text-amber-300/90">{g.paceMessage}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* FORMULARIO NUEVO BINGO */}
      {bingoFormOpen && (
        <form
          onSubmit={handleCreateBingo}
          className="rounded-3xl p-6 border border-purple-400/40 bg-slate-950/90 space-y-4 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white">Crear Tablero de Bingo Cultural</h3>
            <button
              type="button"
              onClick={() => setBingoFormOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Nombre del Bingo *
              </label>
              <input
                type="text"
                required
                value={bingoTitle}
                onChange={(e) => setBingoTitle(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Plantilla de Retos
              </label>
              <select
                value={bingoTemplateId}
                onChange={(e) => setBingoTemplateId(e.target.value)}
                className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                {BINGO_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
                <option value="blank">Tablero en Blanco (Personalizado)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Tamaño
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([3, 4, 5] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setBingoSize(sz)}
                    className={`py-2.5 rounded-xl font-mono font-black text-xs border cursor-pointer ${
                      bingoSize === sz
                        ? "bg-purple-500/30 border-purple-400 text-white"
                        : "bg-slate-900 border-white/10 text-slate-400"
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || !bingoTitle.trim()}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white font-black text-xs cursor-pointer"
            >
              Crear Bingo {bingoSize}×{bingoSize}
            </button>
          </div>
        </form>
      )}

      {/* SECCIÓN 2: BINGOS CULTURALES */}
      <section className="rounded-3xl p-6 border border-purple-500/25 bg-slate-950/70 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-white flex items-center gap-2">
              <Grid3x3 size={21} className="text-purple-400" />
              Bingos Culturales ({bingos.length})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Haz clic en cualquier casilla para editar el reto, marcarlo completado o vincular la obra que lo cumplió.
            </p>
          </div>

          {bingos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {bingos.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setActiveBingoId(b.id);
                    setEditingCellIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    activeBingo?.id === b.id
                      ? "bg-purple-500/25 border-purple-400 text-white"
                      : "bg-slate-900 border-white/10 text-slate-300"
                  }`}
                >
                  {b.title} ({b.completedCount}/{b.size * b.size})
                </button>
              ))}
            </div>
          )}
        </div>

        {!activeBingo ? (
          <div className="rounded-2xl p-10 text-center border border-dashed border-purple-500/35 bg-slate-900/40 space-y-3">
            <Sparkles size={30} className="mx-auto text-purple-400/60" />
            <p className="text-white font-bold text-sm">Aún no tienes un tablero de Bingo Cultural</p>
            <button
              type="button"
              onClick={() => setBingoFormOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Crear mi primer Bingo
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Cabecera del tablero activo */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/75 border border-white/10">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-black text-white">{activeBingo.title}</h3>
                <span className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 font-mono text-xs font-bold">
                  {activeBingo.completedCount}/{activeBingo.size * activeBingo.size} casillas
                </span>
                {activeBingo.bingoLines.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs animate-pulse">
                    🎉 ¡BINGO! ({activeBingo.bingoLines.length}{" "}
                    {activeBingo.bingoLines.length === 1 ? "línea" : "líneas"})
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleDeleteBingo(activeBingo.id)}
                className="text-xs text-slate-400 hover:text-red-400 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Eliminar tablero
              </button>
            </div>

            {/* Cuadrícula del Bingo */}
            <div
              className="grid gap-3 max-w-4xl mx-auto"
              style={{
                gridTemplateColumns: `repeat(${activeBingo.size}, minmax(0, 1fr))`,
              }}
            >
              {activeBingo.cells.map((cell, idx) => {
                const inWinningLine = bingoWinningIndices.has(idx);
                const isEditing = editingCellIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => openCellEditor(idx)}
                    className={`relative aspect-square rounded-2xl p-3 border-2 text-left overflow-hidden flex flex-col justify-between transition-all cursor-pointer group ${
                      inWinningLine
                        ? "border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.35)]"
                        : isEditing
                        ? "border-cyan-400 ring-2 ring-cyan-400/40"
                        : cell.completed
                        ? "border-emerald-400/70 bg-emerald-950/35"
                        : "border-white/12 bg-slate-900/75 hover:border-purple-400/60"
                    }`}
                  >
                    {cell.linkedPoster && (
                      <>
                        <img
                          src={cell.linkedPoster}
                          alt={cell.linkedTitle || cell.prompt}
                          className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:opacity-45 transition-opacity"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/40" />
                      </>
                    )}

                    <div className="relative z-10 flex items-center justify-between w-full">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      {cell.completed && (
                        <CheckCircle2
                          size={16}
                          className={inWinningLine ? "text-amber-300" : "text-emerald-400"}
                        />
                      )}
                    </div>

                    <div className="relative z-10 space-y-1">
                      <p
                        className={`text-xs sm:text-sm font-bold leading-snug line-clamp-3 ${
                          cell.completed ? "text-white" : "text-slate-200"
                        }`}
                      >
                        {cell.prompt}
                      </p>
                      {cell.linkedTitle && (
                        <span className="block text-[10px] font-semibold text-amber-200 truncate">
                          ✓ {cell.linkedTitle}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Editor de Casilla Seleccionada */}
            {editingCellIdx !== null && activeBingo.cells[editingCellIdx] && (() => {
              const cell = activeBingo.cells[editingCellIdx];
              return (
                <div className="max-w-4xl mx-auto rounded-2xl p-5 border border-cyan-400/40 bg-slate-900/90 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                      Editando Casilla #{editingCellIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingCellIdx(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={cellPromptDraft}
                      onChange={(e) => setCellPromptDraft(e.target.value)}
                      placeholder="Texto del reto..."
                      className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCellPrompt}
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      Guardar texto
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCellCompleted(editingCellIdx)}
                      className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                        cell.completed
                          ? "bg-amber-500/20 border border-amber-400/50 text-amber-200"
                          : "bg-emerald-400 text-slate-950"
                      }`}
                    >
                      {cell.completed ? "Desmarcar" : "✓ Marcar Completada"}
                    </button>
                  </div>

                  {cell.linkedTitle && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs">
                      <span className="text-emerald-200">
                        Obra vinculada: <strong>{cell.linkedTitle}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {cell.linkedRateUrl && (
                          <Link
                            href={cell.linkedRateUrl}
                            className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                          >
                            Ver ficha <ArrowUpRight size={12} />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUnlinkWork(editingCellIdx)}
                          className="text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                        >
                          Desvincular
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Vincular obra real desde tu biblioteca */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="text-[11px] font-bold text-slate-400">
                      Vincular una obra valorada a esta casilla (coloca su portada en el tablero):
                    </div>
                    <div className="relative">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={workSearch}
                        onChange={(e) => setWorkSearch(e.target.value)}
                        placeholder="Buscar en tus obras valoradas..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                      {filteredLibrary.map((w) => (
                        <button
                          key={w.uid}
                          type="button"
                          onClick={() => handleLinkWorkToCell(w)}
                          className="flex items-center gap-2 p-2 rounded-xl bg-slate-950/80 hover:bg-white/10 border border-white/10 text-left cursor-pointer"
                        >
                          {w.posterUrl && (
                            <img
                              src={w.posterUrl}
                              alt={w.title}
                              className="w-8 h-11 rounded object-cover shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-white truncate">{w.title}</div>
                            <div className="text-[10px] text-slate-400">
                              <span style={{ color: w.colorHex }}>{w.mediaLabel}</span> · {w.score}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </section>
    </div>
  );
}
