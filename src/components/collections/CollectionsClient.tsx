"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  Check,
  X,
  Calendar,
  Trophy,
  ListOrdered,
  ArrowUpRight,
  Layers,
  LayoutGrid,
  SlidersHorizontal,
} from "lucide-react";
import { ModuleIcon } from "@/components/ModuleIcon";
import { STUDIO_COLOR_PRESETS, STUDIO_ICON_NAMES } from "@/lib/customModules";
import { getColorForScore } from "@/lib/colors";
import type { CollectionDTO, CollectionItemDTO, CuratorialWorkDTO } from "@/lib/curatorial";
import {
  addWorkToCollection,
  createCollection,
  deleteCollection,
  removeCollectionItem,
  reorderCollectionItems,
  updateCollection,
} from "@/app/actions/collections";

interface Props {
  initialCollections: CollectionDTO[];
  library: CuratorialWorkDTO[];
}

export function CollectionsClient({ initialCollections, library }: Props) {
  const [collections, setCollections] = useState<CollectionDTO[]>(initialCollections);
  const [selectedId, setSelectedId] = useState<string | null>(initialCollections[0]?.id || null);
  const [creating, setCreating] = useState(false);
  const [editingCol, setEditingCol] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Form crear / editar colección
  const [colName, setColName] = useState("");
  const [colDesc, setColDesc] = useState("");
  const [colIcon, setColIcon] = useState<string>("Sparkles");
  const [colColor, setColColor] = useState<string>("#a855f7");

  // Picker de obras de biblioteca
  const [pickQuery, setPickQuery] = useState("");
  const [pickMedia, setPickMedia] = useState("all");

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === selectedId) || collections[0] || null,
    [collections, selectedId]
  );

  const mediaLabels = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number }>();
    for (const w of library) {
      const prev = map.get(w.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(w.mediaLabel, { label: w.mediaLabel, color: w.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [library]);

  const sortedItems = useMemo(() => {
    if (!activeCollection) return [];
    const list = [...activeCollection.items];
    if (activeCollection.sortMode === "chronological") {
      return list.sort((a, b) => (a.releaseYear ?? 9999) - (b.releaseYear ?? 9999));
    }
    if (activeCollection.sortMode === "score") {
      return list.sort((a, b) => (b.normalizedScore ?? -1) - (a.normalizedScore ?? -1));
    }
    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeCollection]);

  const existingUids = useMemo(() => {
    const set = new Set<string>();
    if (!activeCollection) return set;
    for (const i of activeCollection.items) {
      set.add(`${i.mediaType}::${i.externalId}`);
    }
    return set;
  }, [activeCollection]);

  const pickerResults = useMemo(() => {
    const q = pickQuery.trim().toLowerCase();
    return library
      .filter((w) => {
        if (pickMedia !== "all" && w.mediaLabel !== pickMedia) return false;
        if (!q) return true;
        return (
          w.title.toLowerCase().includes(q) ||
          (w.subtitle || "").toLowerCase().includes(q) ||
          w.mediaLabel.toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [library, pickQuery, pickMedia]);

  const openCreateForm = () => {
    setEditingCol(false);
    setColName("");
    setColDesc("");
    setColIcon("Sparkles");
    setColColor("#a855f7");
    setCreating(true);
  };

  const openEditForm = (col: CollectionDTO) => {
    setCreating(false);
    setColName(col.name);
    setColDesc(col.description || "");
    setColIcon(col.icon);
    setColColor(col.colorHex);
    setEditingCol(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colName.trim()) return;
    setBusy(true);
    try {
      const created = await createCollection({
        name: colName,
        description: colDesc,
        icon: colIcon,
        colorHex: colColor,
      });
      setCollections((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setCreating(false);
      setPickerOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditCol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCollection || !colName.trim()) return;
    setBusy(true);
    try {
      await updateCollection(activeCollection.id, {
        name: colName,
        description: colDesc,
        icon: colIcon,
        colorHex: colColor,
      });
      setCollections((prev) =>
        prev.map((c) =>
          c.id === activeCollection.id
            ? {
                ...c,
                name: colName.trim(),
                description: colDesc.trim() || null,
                icon: colIcon,
                colorHex: colColor,
              }
            : c
        )
      );
      setEditingCol(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCollection = async (col: CollectionDTO) => {
    setBusy(true);
    try {
      await deleteCollection(col.id);
      const next = collections.filter((c) => c.id !== col.id);
      setCollections(next);
      setSelectedId(next[0]?.id || null);
      setEditingCol(false);
    } finally {
      setBusy(false);
    }
  };

  const recomputeCollectionStats = (col: CollectionDTO, nextItems: CollectionItemDTO[]): CollectionDTO => {
    const rated = nextItems.filter((i) => i.isRated && i.normalizedScore !== null);
    const avg =
      rated.length > 0
        ? Math.round(rated.reduce((s, i) => s + (i.normalizedScore || 0), 0) / rated.length)
        : null;
    return {
      ...col,
      items: nextItems,
      ratedCount: rated.length,
      totalCount: nextItems.length,
      avgNormalizedScore: avg,
    };
  };

  const handleAddWork = async (work: CuratorialWorkDTO) => {
    if (!activeCollection) return;
    setBusy(true);
    try {
      const { id } = await addWorkToCollection(activeCollection.id, {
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

      const newItem: CollectionItemDTO = {
        id,
        collectionId: activeCollection.id,
        mediaType: work.mediaType,
        externalId: work.externalId,
        title: work.title,
        subtitle: work.subtitle ?? null,
        posterUrl: work.posterUrl,
        mediaLabel: work.mediaLabel,
        colorHex: work.colorHex,
        rateUrl: work.rateUrl,
        releaseYear: work.releaseYear,
        sortOrder: activeCollection.items.length,
        note: null,
        addedAt: new Date().toISOString(),
        score: work.score,
        maxScore: work.maxScore,
        normalizedScore: work.normalizedScore,
        isRated: work.score !== null,
      };

      setCollections((prev) =>
        prev.map((c) => {
          if (c.id !== activeCollection.id) return c;
          const filtered = c.items.filter(
            (x) => !(x.mediaType === work.mediaType && x.externalId === work.externalId)
          );
          return recomputeCollectionStats(c, [...filtered, newItem]);
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!activeCollection) return;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === activeCollection.id
          ? recomputeCollectionStats(
              c,
              c.items.filter((i) => i.id !== itemId)
            )
          : c
      )
    );
    await removeCollectionItem(itemId);
  };

  const handleChangeSortMode = async (mode: CollectionDTO["sortMode"]) => {
    if (!activeCollection) return;
    setCollections((prev) =>
      prev.map((c) => (c.id === activeCollection.id ? { ...c, sortMode: mode } : c))
    );
    await updateCollection(activeCollection.id, { sortMode: mode });
  };

  const handleMoveItem = async (itemId: string, dir: -1 | 1) => {
    if (!activeCollection) return;
    const base = [...activeCollection.items].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = base.findIndex((i) => i.id === itemId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= base.length) return;
    [base[idx], base[target]] = [base[target], base[idx]];
    const reindexed = base.map((item, i) => ({ ...item, sortOrder: i }));

    setCollections((prev) =>
      prev.map((c) =>
        c.id === activeCollection.id ? { ...c, sortMode: "manual", items: reindexed } : c
      )
    );
    await reorderCollectionItems(
      activeCollection.id,
      reindexed.map((i) => i.id)
    );
  };

  const renderFormBox = (isEdit: boolean) => (
    <form
      onSubmit={isEdit ? handleSaveEditCol : handleCreate}
      className="rounded-3xl p-6 border border-purple-500/35 bg-slate-950/90 space-y-4 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black text-white">
          {isEdit ? "Editar Colección" : "Nueva Colección / Saga Cross-Media"}
        </h3>
        <button
          type="button"
          onClick={() => {
            setCreating(false);
            setEditingCol(false);
          }}
          className="text-slate-400 hover:text-white cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
            Nombre de la colección *
          </label>
          <input
            type="text"
            required
            value={colName}
            onChange={(e) => setColName(e.target.value)}
            placeholder="Ej. Saga Dune, Estética Cyberpunk, Studio Ghibli..."
            className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
            Descripción curatorial (Opcional)
          </label>
          <input
            type="text"
            value={colDesc}
            onChange={(e) => setColDesc(e.target.value)}
            placeholder="Libros + películas + bandas sonoras de este universo..."
            className="w-full bg-slate-900 border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1.5">Color</label>
          <div className="flex flex-wrap gap-2">
            {STUDIO_COLOR_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColColor(hex)}
                className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                  colColor === hex ? "scale-115 border-white" : "border-transparent"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1.5">Ícono</label>
          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
            {STUDIO_ICON_NAMES.slice(0, 18).map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setColIcon(ic)}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                  colIcon === ic
                    ? "bg-white/15 border-white text-white"
                    : "bg-slate-900 border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                <ModuleIcon name={ic} size={15} style={colIcon === ic ? { color: colColor } : undefined} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        {isEdit && activeCollection ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDeleteCollection(activeCollection)}
            className="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 size={14} /> Eliminar Colección
          </button>
        ) : (
          <div />
        )}
        <button
          type="submit"
          disabled={busy || !colName.trim()}
          className="px-6 py-2.5 rounded-xl text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-lg"
          style={{ backgroundColor: colColor }}
        >
          <Check size={14} /> {isEdit ? "Guardar Cambios" : "Crear Colección"}
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <header className="rounded-3xl p-6 md:p-8 border border-purple-500/30 bg-gradient-to-br from-purple-950/40 via-slate-950/85 to-cyan-950/30 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <FolderKanban size={14} />
            Curaduría Cross-Media
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-white to-cyan-200 tracking-tight">
            Colecciones & Sagas
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Combina películas, libros, series, videojuegos, música, anime y cómics en universos temáticos con puntaje promedio, progreso de completado y orden manual o cronológico.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="shrink-0 px-5 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 hover:brightness-110 text-white font-black text-sm flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <Plus size={17} />
          Nueva Colección
        </button>
      </header>

      {creating && renderFormBox(false)}
      {editingCol && activeCollection && renderFormBox(true)}

      {collections.length === 0 && !creating ? (
        <div className="rounded-3xl p-12 text-center border border-dashed border-purple-500/35 bg-slate-950/60 space-y-4">
          <FolderKanban size={40} className="mx-auto text-purple-400/60" />
          <h2 className="text-xl font-black text-white">Crea tu primera colección cross-media</h2>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Agrupa sagas completas (ej. <em>«Universo Dune»</em> con libros, películas y OST) o estéticas temáticas (<em>«Cyberpunk»</em>, <em>«Obras Maestras de los 90»</em>) mezclando cualquier medio.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="px-6 py-3 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus size={16} /> Crear Colección
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Lista de Colecciones */}
          <aside className="lg:col-span-4 space-y-2.5">
            {collections.map((col) => {
              const selected = activeCollection?.id === col.id;
              const pct = col.totalCount > 0 ? Math.round((col.ratedCount / col.totalCount) * 100) : 0;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(col.id);
                    setEditingCol(false);
                  }}
                  className="w-full text-left p-4 rounded-2xl border transition-all cursor-pointer"
                  style={
                    selected
                      ? {
                          borderColor: col.colorHex,
                          background: `linear-gradient(145deg, ${col.colorHex}26 0%, rgba(10,14,28,0.92) 70%)`,
                          boxShadow: `0 0 20px ${col.colorHex}25`,
                        }
                      : {
                          borderColor: "rgba(255,255,255,0.1)",
                          backgroundColor: "rgba(10,14,28,0.65)",
                        }
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${col.colorHex}24`,
                          borderColor: `${col.colorHex}55`,
                          color: col.colorHex,
                        }}
                      >
                        <ModuleIcon name={col.icon} size={20} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-white text-sm truncate">{col.name}</h3>
                        <p className="text-[11px] text-slate-400">
                          {col.totalCount} {col.totalCount === 1 ? "obra" : "obras"} · {pct}% valoradas
                        </p>
                      </div>
                    </div>

                    {col.avgNormalizedScore !== null && (
                      <span
                        className="font-mono font-black text-sm px-2 py-0.5 rounded-lg bg-black/50 border"
                        style={{
                          color: getColorForScore(col.avgNormalizedScore, 1000),
                          borderColor: getColorForScore(col.avgNormalizedScore, 1000, 0.45),
                        }}
                      >
                        {col.avgNormalizedScore}
                      </span>
                    )}
                  </div>

                  {col.totalCount > 0 && (
                    <div className="mt-3 h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: col.colorHex }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Vista Curatorial de la Colección Activa */}
          {activeCollection && (
            <section
              className="lg:col-span-8 rounded-3xl p-6 border bg-slate-950/75 space-y-6"
              style={{ borderColor: `${activeCollection.colorHex}45` }}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-white/10">
                <div className="flex items-start gap-3.5">
                  <div
                    className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${activeCollection.colorHex}25`,
                      borderColor: `${activeCollection.colorHex}60`,
                      color: activeCollection.colorHex,
                    }}
                  >
                    <ModuleIcon name={activeCollection.icon} size={24} />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white">{activeCollection.name}</h2>
                    {activeCollection.description && (
                      <p className="text-sm text-slate-300 mt-0.5">{activeCollection.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-white/8 border border-white/10 text-slate-200 font-semibold">
                        Progreso: <strong>{activeCollection.ratedCount}/{activeCollection.totalCount}</strong> valoradas
                      </span>
                      {activeCollection.avgNormalizedScore !== null && (
                        <span
                          className="px-2.5 py-1 rounded-full font-mono font-bold border"
                          style={{
                            color: getColorForScore(activeCollection.avgNormalizedScore, 1000),
                            borderColor: getColorForScore(activeCollection.avgNormalizedScore, 1000, 0.5),
                            backgroundColor: getColorForScore(activeCollection.avgNormalizedScore, 1000, 0.14),
                          }}
                        >
                          Media: {activeCollection.avgNormalizedScore}/1000
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPickerOpen((v) => !v)}
                    className="px-3.5 py-2 rounded-xl font-bold text-xs text-slate-950 flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: activeCollection.colorHex }}
                  >
                    <Plus size={14} /> Añadir Obras
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(activeCollection)}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                    title="Editar colección"
                  >
                    <SlidersHorizontal size={15} />
                  </button>
                </div>
              </div>

              {/* Barra de Orden + Accesos a Tier List y Topster */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10 text-xs">
                  {(
                    [
                      { id: "manual", label: "Manual", icon: ListOrdered },
                      { id: "chronological", label: "Cronológico", icon: Calendar },
                      { id: "score", label: "Puntaje", icon: Trophy },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = activeCollection.sortMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleChangeSortMode(m.id)}
                        className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                          active ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
                        }`}
                      >
                        <Icon size={13} /> {m.label}
                      </button>
                    );
                  })}
                </div>

                {activeCollection.ratedCount > 0 && (
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/tierlist?collection=${activeCollection.id}`}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Layers size={13} /> Abrir en Tier List
                    </Link>
                    <Link
                      href={`/topster?collection=${activeCollection.id}`}
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <LayoutGrid size={13} /> Abrir en Topster
                    </Link>
                  </div>
                )}
              </div>

              {/* Picker de Obras desde toda tu Biblioteca */}
              {pickerOpen && (
                <div className="p-4 rounded-2xl bg-slate-900/85 border border-cyan-400/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-cyan-200">
                      Añadir obras desde tu biblioteca ({library.length} disponibles)
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(false)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={pickQuery}
                        onChange={(e) => setPickQuery(e.target.value)}
                        placeholder="Filtrar tus películas, series, juegos, música, libros, anime..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>
                    <select
                      value={pickMedia}
                      onChange={(e) => setPickMedia(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
                    >
                      <option value="all">Todos los medios</option>
                      {mediaLabels.map((m) => (
                        <option key={m.label} value={m.label}>
                          {m.label} ({m.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {pickerResults.map((w) => {
                      const alreadyIn = existingUids.has(w.uid);
                      return (
                        <button
                          key={w.uid}
                          type="button"
                          disabled={alreadyIn || busy}
                          onClick={() => handleAddWork(w)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                            alreadyIn
                              ? "bg-emerald-500/10 border-emerald-400/35 opacity-70 cursor-default"
                              : "bg-slate-950/80 hover:bg-white/10 border-white/10 cursor-pointer"
                          }`}
                        >
                          {w.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={w.posterUrl} alt={w.title} className="w-9 h-12 rounded-lg object-cover shrink-0" />
                          ) : (
                            <div
                              className="w-9 h-12 rounded-lg shrink-0 flex items-center justify-center text-[9px] font-black"
                              style={{ backgroundColor: `${w.colorHex}25`, color: w.colorHex }}
                            >
                              {w.mediaLabel.slice(0, 3).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-white truncate">{w.title}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                              <span style={{ color: w.colorHex }}>{w.mediaLabel}</span>
                              {w.score !== null && (
                                <span className="font-mono text-slate-200">{w.score}/{w.maxScore}</span>
                              )}
                            </div>
                          </div>
                          {alreadyIn ? (
                            <Check size={14} className="text-emerald-400 shrink-0" />
                          ) : (
                            <Plus size={14} className="text-cyan-300 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Obras en la Colección */}
              {sortedItems.length === 0 ? (
                <div className="rounded-2xl p-10 text-center border border-dashed border-white/15 bg-slate-900/35 space-y-2">
                  <p className="text-white font-bold text-sm">Esta colección aún no tiene obras</p>
                  <p className="text-xs text-slate-400">
                    Pulsa <strong>«Añadir Obras»</strong> arriba o usa el botón <strong>«+ Colección»</strong> desde cualquier ficha.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedItems.map((item, idx) => {
                    const scoreColor =
                      item.score !== null
                        ? getColorForScore(item.score, item.maxScore)
                        : "#94a3b8";
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl p-3.5 border border-white/10 bg-slate-900/65 hover:bg-slate-900/90 flex items-center gap-3.5 transition-all"
                      >
                        <span className="font-mono font-black text-xs text-slate-400 w-6 text-center shrink-0">
                          #{idx + 1}
                        </span>

                        <Link href={item.rateUrl} className="shrink-0">
                          {item.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.posterUrl}
                              alt={item.title}
                              className="w-11 h-16 rounded-xl object-cover border border-white/15"
                            />
                          ) : (
                            <div
                              className="w-11 h-16 rounded-xl border border-white/15 flex items-center justify-center text-[10px] font-black"
                              style={{ backgroundColor: `${item.colorHex}25`, color: item.colorHex }}
                            >
                              {item.mediaLabel.slice(0, 3).toUpperCase()}
                            </div>
                          )}
                        </Link>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                              style={{
                                backgroundColor: `${item.colorHex}20`,
                                borderColor: `${item.colorHex}50`,
                                color: "#fff",
                              }}
                            >
                              {item.mediaLabel}
                            </span>
                            {item.releaseYear && (
                              <span className="text-[11px] font-mono text-slate-400">{item.releaseYear}</span>
                            )}
                          </div>
                          <Link
                            href={item.rateUrl}
                            className="font-bold text-white text-sm hover:text-cyan-300 transition-colors inline-flex items-center gap-1 truncate max-w-full"
                          >
                            <span className="truncate">{item.title}</span>
                            <ArrowUpRight size={12} className="shrink-0 opacity-60" />
                          </Link>
                          {item.subtitle && (
                            <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {item.score !== null ? (
                            <div
                              className="px-2.5 py-1 rounded-xl bg-black/50 border font-mono font-black text-sm"
                              style={{ color: scoreColor, borderColor: `${scoreColor}60` }}
                            >
                              {item.score}
                              <span className="text-[10px] text-slate-400 font-normal">/{item.maxScore}</span>
                            </div>
                          ) : (
                            <Link
                              href={item.rateUrl}
                              className="px-2.5 py-1 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-bold text-slate-300"
                            >
                              Sin valorar
                            </Link>
                          )}

                          {activeCollection.sortMode === "manual" && (
                            <div className="flex flex-col gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveItem(item.id, -1)}
                                className="p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300 disabled:opacity-25 cursor-pointer"
                                title="Subir"
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === sortedItems.length - 1}
                                onClick={() => handleMoveItem(item.id, 1)}
                                className="p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300 disabled:opacity-25 cursor-pointer"
                                title="Bajar"
                              >
                                <ArrowDown size={11} />
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            title="Quitar de colección"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
