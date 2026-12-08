"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wand2,
  Plus,
  Trash2,
  Edit3,
  Save,
  Loader2,
  ExternalLink,
  CheckCircle2,
  Eye,
  EyeOff,
  Sliders,
  RotateCcw,
} from "lucide-react";
import {
  PROVIDER_OPTIONS,
  STUDIO_COLOR_PRESETS,
  STUDIO_ICON_NAMES,
  type CustomModuleDTO,
  type CustomProviderId,
} from "@/lib/customModules";
import type { ClassicMediaConfigDTO, ClassicMediaKey } from "@/lib/classicMediaDefaults";
import type { Category } from "@/lib/categories";
import { saveCustomModule, deleteCustomModule } from "@/app/actions/customModules";
import {
  saveClassicMediaConfig,
  resetClassicMediaConfig,
} from "@/app/actions/classicMediaConfig";
import { ModuleIcon } from "@/components/ModuleIcon";

interface Props {
  initialModules: CustomModuleDTO[];
  initialClassicConfigs: ClassicMediaConfigDTO[];
  initialEditKey?: string;
}

const DEFAULT_NEW_CATEGORIES: Category[] = [
  { id: "calidad", label: "Calidad General", max: 250 },
  { id: "disfrute", label: "Disfrute / Enganche", max: 250 },
  { id: "originalidad", label: "Originalidad", max: 200 },
  { id: "ejecucion", label: "Ejecución / Detalle", max: 150 },
  { id: "impacto", label: "Impacto / Recuerdo", max: 150 },
];

type EditTarget =
  | { kind: "new" }
  | { kind: "custom"; id: string; slug: string }
  | { kind: "classic"; mediaKey: ClassicMediaKey; isCustomized: boolean };

export function MediaStudioClient({
  initialModules,
  initialClassicConfigs,
  initialEditKey,
}: Props) {
  const router = useRouter();
  const [modules, setModules] = useState<CustomModuleDTO[]>(initialModules);
  const [classicConfigs, setClassicConfigs] =
    useState<ClassicMediaConfigDTO[]>(initialClassicConfigs);

  const initialClassicMatch = initialEditKey
    ? initialClassicConfigs.find(
        (c) => c.mediaKey === initialEditKey || c.routeSlug === initialEditKey
      ) || null
    : null;
  const initialCustomMatch =
    initialEditKey && !initialClassicMatch
      ? initialModules.find((m) => m.slug === initialEditKey) || null
      : null;

  const [editTarget, setEditTarget] = useState<EditTarget>(() => {
    if (initialClassicMatch) {
      return {
        kind: "classic",
        mediaKey: initialClassicMatch.mediaKey,
        isCustomized: initialClassicMatch.isCustomized,
      };
    }
    if (initialCustomMatch) {
      return {
        kind: "custom",
        id: initialCustomMatch.id,
        slug: initialCustomMatch.slug,
      };
    }
    return { kind: "new" };
  });

  const [name, setName] = useState(
    initialClassicMatch?.name ?? initialCustomMatch?.name ?? ""
  );
  const [description, setDescription] = useState(
    initialClassicMatch?.description ?? initialCustomMatch?.description ?? ""
  );
  const [icon, setIcon] = useState<string>(
    initialClassicMatch?.icon ?? initialCustomMatch?.icon ?? "Sparkles"
  );
  const [colorHex, setColorHex] = useState<string>(
    initialClassicMatch?.colorHex ?? initialCustomMatch?.colorHex ?? "#06b6d4"
  );
  const [provider, setProvider] = useState<CustomProviderId>(
    initialCustomMatch?.provider ?? "manual"
  );
  const [showInSidebar, setShowInSidebar] = useState<boolean>(
    initialClassicMatch?.showInSidebar ?? initialCustomMatch?.showInSidebar ?? true
  );
  const [categories, setCategories] = useState<Category[]>(
    initialClassicMatch?.categories ??
      (initialCustomMatch && initialCustomMatch.categories.length > 0
        ? initialCustomMatch.categories
        : DEFAULT_NEW_CATEGORIES)
  );

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalMaxScore = categories.reduce((acc, c) => acc + (Number(c.max) || 0), 0);

  const resetForm = () => {
    setEditTarget({ kind: "new" });
    setName("");
    setDescription("");
    setIcon("Sparkles");
    setColorHex("#06b6d4");
    setProvider("manual");
    setShowInSidebar(true);
    setCategories(DEFAULT_NEW_CATEGORIES);
    setFeedback(null);
  };

  const loadCustomForEdit = (mod: CustomModuleDTO) => {
    setEditTarget({ kind: "custom", id: mod.id, slug: mod.slug });
    setName(mod.name);
    setDescription(mod.description || "");
    setIcon(mod.icon);
    setColorHex(mod.colorHex);
    setProvider(mod.provider);
    setShowInSidebar(mod.showInSidebar);
    setCategories(mod.categories.length > 0 ? mod.categories : DEFAULT_NEW_CATEGORIES);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const loadClassicForEdit = (cfg: ClassicMediaConfigDTO) => {
    setEditTarget({
      kind: "classic",
      mediaKey: cfg.mediaKey,
      isCustomized: cfg.isCustomized,
    });
    setName(cfg.name);
    setDescription(cfg.description || "");
    setIcon(cfg.icon);
    setColorHex(cfg.colorHex);
    setShowInSidebar(cfg.showInSidebar);
    setCategories(cfg.categories);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addCategory = () => {
    setCategories((prev) => [
      ...prev,
      { id: `custom_${Date.now().toString(36)}_${prev.length + 1}`, label: "", max: 100 },
    ]);
  };

  const updateCategory = (index: number, field: "label" | "max", value: string | number) => {
    setCategories((prev) =>
      prev.map((cat, idx) => (idx === index ? { ...cat, [field]: value } : cat))
    );
  };

  const removeCategory = (index: number) => {
    if (categories.length <= 2) return;
    setCategories((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      if (editTarget.kind === "classic") {
        const saved = await saveClassicMediaConfig({
          mediaKey: editTarget.mediaKey,
          name,
          description,
          icon,
          colorHex,
          categories,
          showInSidebar,
        });
        setClassicConfigs((prev) =>
          prev.map((c) =>
            c.mediaKey === saved.mediaKey ? { ...saved, ratedCount: c.ratedCount } : c
          )
        );
        setEditTarget({
          kind: "classic",
          mediaKey: saved.mediaKey,
          isCustomized: true,
        });
        setFeedback({
          type: "ok",
          text: `Personalización de "${saved.name}" guardada. Todas tus valoraciones previas siguen intactas.`,
        });
        router.refresh();
      } else {
        const saved = await saveCustomModule({
          id: editTarget.kind === "custom" ? editTarget.id : undefined,
          name,
          description,
          icon,
          colorHex,
          provider,
          categories,
          showInSidebar,
        });

        setModules((prev) => {
          const exists = prev.some((m) => m.id === saved.id);
          if (exists) {
            return prev.map((m) => (m.id === saved.id ? { ...saved, ratedCount: m.ratedCount } : m));
          }
          return [...prev, { ...saved, ratedCount: 0 }];
        });

        setFeedback({
          type: "ok",
          text:
            editTarget.kind === "custom"
              ? `Módulo "${saved.name}" actualizado correctamente.`
              : `Módulo "${saved.name}" creado y añadido al menú lateral.`,
        });
        if (editTarget.kind === "new") resetForm();
        router.refresh();
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "No se pudo guardar el módulo." });
    } finally {
      setSaving(false);
    }
  };

  const handleResetClassic = async () => {
    if (editTarget.kind !== "classic") return;
    setResetting(true);
    setFeedback(null);
    try {
      const restored = await resetClassicMediaConfig(editTarget.mediaKey);
      setClassicConfigs((prev) =>
        prev.map((c) =>
          c.mediaKey === restored.mediaKey ? { ...restored, ratedCount: c.ratedCount } : c
        )
      );
      loadClassicForEdit(restored);
      setFeedback({
        type: "ok",
        text: `Valores originales de "${restored.name}" restaurados correctamente.`,
      });
      router.refresh();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "No se pudo restaurar." });
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCustomModule(id);
      setModules((prev) => prev.filter((m) => m.id !== id));
      if (editTarget.kind === "custom" && editTarget.id === id) resetForm();
      setConfirmDeleteId(null);
      router.refresh();
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "No se pudo eliminar." });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <header className="relative rounded-3xl p-6 md:p-8 border border-fuchsia-500/30 bg-gradient-to-br from-fuchsia-950/30 via-slate-950/80 to-cyan-950/30 overflow-hidden">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-xs font-bold uppercase tracking-widest mb-3">
          <Wand2 size={14} />
          Custom Media Studio
        </div>
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-200 via-purple-200 to-cyan-300">
          Estudio de Medios
        </h1>
        <p className="text-slate-300 text-base md:text-lg mt-2 max-w-3xl">
          Personaliza <strong className="text-white">todas las medias</strong> de Critiq (Películas, Series, Videojuegos, Música, Libros, Anime, Manga, Podcasts, Documentales y Stand-up) o crea módulos completamente nuevos desde cero.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Constructor / Editor Universal */}
        <form
          onSubmit={handleSave}
          className="xl:col-span-7 glass-card p-6 md:p-8 border space-y-6"
          style={{
            borderColor: `${colorHex}50`,
            background: `linear-gradient(155deg, ${colorHex}14 0%, rgba(10,14,28,0.88) 50%)`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center border"
                style={{
                  backgroundColor: `${colorHex}26`,
                  borderColor: `${colorHex}70`,
                  color: colorHex,
                  boxShadow: `0 0 20px ${colorHex}35`,
                }}
              >
                <ModuleIcon name={icon} size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-black text-white">
                    {editTarget.kind === "new" ? "Crear Nuevo Módulo" : `Personalizando: ${name}`}
                  </h2>
                  {editTarget.kind === "classic" && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                      Medio Clásico
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Escala total actual: <strong className="font-mono text-white">{totalMaxScore} pts</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {editTarget.kind === "classic" && editTarget.isCustomized && (
                <button
                  type="button"
                  onClick={handleResetClassic}
                  disabled={resetting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer"
                  title="Restaurar categorías, color e ícono originales"
                >
                  {resetting ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                  Restaurar Original
                </button>
              )}
              {editTarget.kind !== "new" && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  + Nuevo módulo
                </button>
              )}
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-semibold flex items-center gap-2 ${
                feedback.type === "ok"
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                  : "bg-red-500/15 border-red-400/40 text-red-300"
              }`}
            >
              {feedback.type === "ok" && <CheckCircle2 size={16} />}
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                Nombre del Módulo *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Cafés de Especialidad, Cómics, F1..."
                className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
              />
            </div>

            {editTarget.kind !== "classic" ? (
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Motor de Búsqueda (API)
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as CustomProviderId)}
                  className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
                >
                  {PROVIDER_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Motor de Búsqueda (API)
                </label>
                <div className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-cyan-200 font-semibold">
                  API Nativa Integrada (TMDB / Deezer / OpenLibrary / Speedrun)
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
              Descripción breve
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Qué vas a rankear en este espacio..."
              className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
            />
          </div>

          {/* Selector de Color */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-2">
              Color Identidad
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {STUDIO_COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorHex(c)}
                  className={`w-8 h-8 rounded-xl border-2 transition-transform cursor-pointer ${
                    colorHex === c ? "scale-115 border-white shadow-lg" : "border-transparent opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="w-9 h-8 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                title="Elegir color personalizado"
              />
            </div>
          </div>

          {/* Selector de Ícono */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-2">
              Ícono
            </label>
            <div className="grid grid-cols-6 sm:grid-cols-13 gap-2">
              {STUDIO_ICON_NAMES.map((iconName) => {
                const active = icon === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setIcon(iconName)}
                    className={`p-2 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                      active ? "scale-105 text-white" : "bg-slate-900/70 border-white/10 text-slate-400 hover:text-white"
                    }`}
                    style={
                      active
                        ? { backgroundColor: `${colorHex}30`, borderColor: colorHex, color: colorHex }
                        : undefined
                    }
                    title={iconName}
                  >
                    <ModuleIcon name={iconName} size={17} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visibilidad en Sidebar */}
          <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-white/10 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showInSidebar}
              onChange={(e) => setShowInSidebar(e.target.checked)}
              className="w-4 h-4 accent-cyan-400"
            />
            <span className="text-sm text-slate-200 font-semibold flex items-center gap-2">
              {showInSidebar ? <Eye size={16} className="text-cyan-400" /> : <EyeOff size={16} className="text-slate-500" />}
              Mostrar como botón directo en el menú lateral (Sidebar)
            </span>
          </label>

          {/* Constructor de Categorías */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Sliders size={16} style={{ color: colorHex }} />
                <span className="text-sm font-black text-white">Categorías de Valoración</span>
                <span
                  className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border"
                  style={{ color: colorHex, borderColor: `${colorHex}55`, backgroundColor: `${colorHex}1a` }}
                >
                  Total: {totalMaxScore} pts
                </span>
              </div>
              <button
                type="button"
                onClick={addCategory}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
              >
                <Plus size={14} /> Añadir criterio
              </button>
            </div>

            {editTarget.kind === "classic" && (
              <p className="text-[11px] text-slate-400">
                Puedes renombrar etiquetas, ajustar puntajes máximos, quitar o añadir criterios nuevos sin perder ninguna de tus valoraciones ya guardadas.
              </p>
            )}

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {categories.map((cat, idx) => (
                <div key={`${cat.id}-${idx}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={cat.label}
                    onChange={(e) => updateCategory(idx, "label", e.target.value)}
                    placeholder={`Nombre criterio #${idx + 1}`}
                    required
                    className="flex-1 bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400/50"
                  />
                  <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/15 rounded-xl px-3 py-2">
                    <span className="text-[11px] text-slate-400 font-bold">Máx:</span>
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      step={5}
                      value={cat.max}
                      onChange={(e) => updateCategory(idx, "max", parseInt(e.target.value, 10) || 0)}
                      className="w-16 bg-transparent text-sm font-mono font-bold text-white text-right focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCategory(idx)}
                    disabled={categories.length <= 2}
                    className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 disabled:opacity-30 cursor-pointer"
                    title="Eliminar criterio"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-4 rounded-2xl font-black text-white text-base flex items-center justify-center gap-2 transition-all hover:brightness-110 cursor-pointer shadow-lg disabled:opacity-50"
            style={{ background: `linear-gradient(90deg, ${colorHex}, #6366f1)` }}
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            {editTarget.kind === "new" ? "Crear Módulo" : "Guardar Personalización"}
          </button>
        </form>

        {/* Columna derecha: Medios Clásicos + Nuevos & Custom */}
        <div className="xl:col-span-5 space-y-6">
          {/* 1. Medios Clásicos */}
          <div className="space-y-3">
            <h2 className="text-lg font-black text-cyan-200 flex items-center justify-between">
              <span>Medios Clásicos ({classicConfigs.length})</span>
              <span className="text-[11px] font-semibold text-slate-400">100% personalizables</span>
            </h2>

            {classicConfigs.map((cfg) => {
              const isEditingThis =
                editTarget.kind === "classic" && editTarget.mediaKey === cfg.mediaKey;
              return (
                <div
                  key={cfg.mediaKey}
                  className="p-4 rounded-2xl border backdrop-blur-md transition-all"
                  style={{
                    borderColor: isEditingThis ? cfg.colorHex : `${cfg.colorHex}45`,
                    background: `linear-gradient(125deg, ${cfg.colorHex}1c 0%, rgba(10,14,28,0.85) 65%)`,
                    boxShadow: isEditingThis ? `0 0 22px ${cfg.colorHex}35` : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: `${cfg.colorHex}26`,
                          borderColor: `${cfg.colorHex}65`,
                          color: cfg.colorHex,
                        }}
                      >
                        <ModuleIcon name={cfg.icon} size={20} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-black text-white truncate">{cfg.name}</h3>
                          {cfg.isCustomized && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
                              Personalizado
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {cfg.categories.length} criterios · {cfg.maxScore} pts · {cfg.ratedCount ?? 0} valoradas
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href={`/${cfg.routeSlug}`}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white"
                        title="Abrir catálogo"
                      >
                        <ExternalLink size={15} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => loadClassicForEdit(cfg)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-cyan-500/25 text-slate-300 hover:text-cyan-200 cursor-pointer"
                        title="Personalizar categorías, color e ícono"
                      >
                        <Edit3 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 2. Nuevos Medios & Custom */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <h2 className="text-lg font-black text-fuchsia-200">
              Nuevos Medios & Propios ({modules.length})
            </h2>

            {modules.map((mod) => {
              const isEditingThis =
                editTarget.kind === "custom" && editTarget.id === mod.id;
              return (
                <div
                  key={mod.id}
                  className="p-4 rounded-2xl border backdrop-blur-md space-y-3 transition-all"
                  style={{
                    borderColor: isEditingThis ? mod.colorHex : `${mod.colorHex}45`,
                    background: `linear-gradient(125deg, ${mod.colorHex}18 0%, rgba(10,14,28,0.85) 65%)`,
                    boxShadow: isEditingThis ? `0 0 22px ${mod.colorHex}35` : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: `${mod.colorHex}26`,
                          borderColor: `${mod.colorHex}65`,
                          color: mod.colorHex,
                        }}
                      >
                        <ModuleIcon name={mod.icon} size={20} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-black text-white truncate">{mod.name}</h3>
                          {mod.isBuiltIn && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                              Nativo
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {mod.categories.length} criterios · {mod.maxScore} pts · {mod.ratedCount ?? 0} valoradas
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href={`/media/${mod.slug}`}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white"
                        title="Abrir catálogo"
                      >
                        <ExternalLink size={15} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => loadCustomForEdit(mod)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-cyan-500/25 text-slate-300 hover:text-cyan-200 cursor-pointer"
                        title="Editar categorías y diseño"
                      >
                        <Edit3 size={15} />
                      </button>
                      {!mod.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(confirmDeleteId === mod.id ? null : mod.id)}
                          className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/25 text-red-400 cursor-pointer"
                          title="Eliminar módulo"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {confirmDeleteId === mod.id && (
                    <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 flex items-center justify-between gap-2 text-xs text-red-200">
                      <span>¿Eliminar &quot;{mod.name}&quot; y sus obras?</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 text-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(mod.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
