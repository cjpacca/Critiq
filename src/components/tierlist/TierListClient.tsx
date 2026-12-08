"use client";

import { useState, useMemo } from "react";
import {
  Layers,
  Wand2,
  Download,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Search,
  Loader2,
  X,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  drawCoverImage,
  drawRoundedRect,
  loadSafeCanvasImage,
  triggerPngDownload,
  type CollectionDTO,
  type CuratorialWorkDTO,
} from "@/lib/curatorial";
import { getColorForScore } from "@/lib/colors";

interface TierRow {
  id: string;
  label: string;
  color: string;
  itemUids: string[];
}

const DEFAULT_TIERS: TierRow[] = [
  { id: "tier-s", label: "S", color: "#f43f5e", itemUids: [] },
  { id: "tier-a", label: "A", color: "#f97316", itemUids: [] },
  { id: "tier-b", label: "B", color: "#eab308", itemUids: [] },
  { id: "tier-c", label: "C", color: "#22c55e", itemUids: [] },
  { id: "tier-d", label: "D", color: "#3b82f6", itemUids: [] },
];

const TIER_COLORS = [
  "#f43f5e",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#a855f7",
  "#ec4899",
  "#64748b",
];

interface Props {
  works: CuratorialWorkDTO[];
  collections: CollectionDTO[];
  initialCollectionId?: string | null;
}

function buildAutoSuggestedTiers(
  baseTiers: TierRow[],
  poolToUse: CuratorialWorkDTO[],
  limit: number
): TierRow[] {
  const cleared = baseTiers.map((t) => ({ ...t, itemUids: [] as string[] }));
  const rowCount = cleared.length;
  if (rowCount === 0) return cleared;

  const thresholds =
    rowCount === 5
      ? [880, 750, 600, 450, 0]
      : Array.from({ length: rowCount }, (_, i) =>
          i === rowCount - 1 ? 0 : Math.round(920 - (i * 550) / Math.max(1, rowCount - 1))
        );

  for (const w of poolToUse.slice(0, limit)) {
    const s = w.normalizedScore ?? 500;
    let targetIdx = rowCount - 1;
    for (let i = 0; i < rowCount; i++) {
      if (s >= thresholds[i]) {
        targetIdx = i;
        break;
      }
    }
    cleared[targetIdx].itemUids.push(w.uid);
  }
  return cleared;
}

export function TierListClient({ works, collections, initialCollectionId = null }: Props) {
  const initialCol = initialCollectionId
    ? collections.find((c) => c.id === initialCollectionId) || null
    : null;

  const [title, setTitle] = useState(
    initialCol ? `Tier List — ${initialCol.name}` : "Mi Tier List — Critiq"
  );
  const [tiers, setTiers] = useState<TierRow[]>(() => {
    if (!initialCol) return DEFAULT_TIERS;
    const uidSet = new Set(initialCol.items.map((i) => `${i.mediaType}::${i.externalId}`));
    const colWorks = works.filter((w) => uidSet.has(w.uid));
    return colWorks.length > 0
      ? buildAutoSuggestedTiers(DEFAULT_TIERS, colWorks, Math.max(30, colWorks.length))
      : DEFAULT_TIERS;
  });
  const [sourceMedia, setSourceMedia] = useState<string>("all");
  const [sourceCollectionId, setSourceCollectionId] = useState<string>(initialCollectionId || "none");
  const [bankSearch, setBankSearch] = useState("");
  const [autoLimit, setAutoLimit] = useState<number>(30);
  const [showScores, setShowScores] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Drag & Drop state
  const [dragInfo, setDragInfo] = useState<{ uid: string; fromTierId: string | null } | null>(null);
  const [dragOverTierId, setDragOverTierId] = useState<string | null>(null);

  const workByUid = useMemo(() => {
    const map = new Map<string, CuratorialWorkDTO>();
    for (const w of works) map.set(w.uid, w);
    return map;
  }, [works]);

  const mediaFilters = useMemo(() => {
    const map = new Map<string, { label: string; color: string; count: number }>();
    for (const w of works) {
      const prev = map.get(w.mediaLabel);
      if (prev) prev.count += 1;
      else map.set(w.mediaLabel, { label: w.mediaLabel, color: w.colorHex, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [works]);

  const filteredPool = useMemo(() => {
    let pool = works;
    if (sourceCollectionId !== "none") {
      const col = collections.find((c) => c.id === sourceCollectionId);
      if (col) {
        const uidSet = new Set(col.items.map((i) => `${i.mediaType}::${i.externalId}`));
        pool = pool.filter((w) => uidSet.has(w.uid));
      }
    }
    if (sourceMedia !== "all") {
      pool = pool.filter((w) => w.mediaLabel === sourceMedia);
    }
    return pool;
  }, [works, collections, sourceCollectionId, sourceMedia]);

  const assignedUids = useMemo(() => {
    const set = new Set<string>();
    for (const t of tiers) {
      for (const uid of t.itemUids) set.add(uid);
    }
    return set;
  }, [tiers]);

  const bankWorks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return filteredPool
      .filter((w) => {
        if (assignedUids.has(w.uid)) return false;
        if (!q) return true;
        return w.title.toLowerCase().includes(q) || (w.subtitle || "").toLowerCase().includes(q);
      })
      .slice(0, 80);
  }, [filteredPool, assignedUids, bankSearch]);

  // Auto-sugerencia basada en los puntajes normalizados de Critiq
  const runAutoSuggest = (poolToUse: CuratorialWorkDTO[] = filteredPool, limit = autoLimit) => {
    setTiers((prev) => buildAutoSuggestedTiers(prev, poolToUse, limit));
  };

  const moveItemToTier = (uid: string, targetTierId: string, insertBeforeUid?: string) => {
    setTiers((prev) =>
      prev.map((row) => {
        const without = row.itemUids.filter((id) => id !== uid);
        if (row.id !== targetTierId) return { ...row, itemUids: without };
        if (insertBeforeUid) {
          const idx = without.indexOf(insertBeforeUid);
          if (idx >= 0) {
            const copy = [...without];
            copy.splice(idx, 0, uid);
            return { ...row, itemUids: copy };
          }
        }
        return { ...row, itemUids: [...without, uid] };
      })
    );
  };

  const removeItemFromTiers = (uid: string) => {
    setTiers((prev) =>
      prev.map((row) => ({
        ...row,
        itemUids: row.itemUids.filter((id) => id !== uid),
      }))
    );
  };

  const handleAddRow = () => {
    const idx = tiers.length;
    setTiers((prev) => [
      ...prev,
      {
        id: `tier-${Date.now()}`,
        label: String.fromCharCode(65 + Math.min(25, idx)),
        color: TIER_COLORS[idx % TIER_COLORS.length],
        itemUids: [],
      },
    ]);
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= tiers.length) return;
    setTiers((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleDeleteRow = (id: string) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearAll = () => {
    setTiers((prev) => prev.map((t) => ({ ...t, itemUids: [] })));
  };

  // --- EXPORTACIÓN PNG ALTA RESOLUCIÓN (Canvas 2D + /api/image-proxy) ---
  const handleExportPng = async () => {
    setExporting(true);
    try {
      const canvasW = 1600;
      const padX = 40;
      const headerH = 104;
      const footerH = 44;
      const labelW = 148;
      const cardW = 112;
      const cardH = 152;
      const cardGap = 10;
      const rowPad = 14;
      const rowGap = 10;
      const contentW = canvasW - padX * 2 - labelW - rowPad * 2;
      const cardsPerRow = Math.max(1, Math.floor((contentW + cardGap) / (cardW + cardGap)));

      const rowHeights = tiers.map((t) => {
        const lines = Math.max(1, Math.ceil(t.itemUids.length / cardsPerRow));
        return Math.max(cardH + rowPad * 2, lines * cardH + (lines - 1) * cardGap + rowPad * 2);
      });

      const totalH =
        headerH +
        rowHeights.reduce((a, b) => a + b, 0) +
        Math.max(0, tiers.length - 1) * rowGap +
        footerH;

      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = totalH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fondo degradado oscuro Slate-Night
      const bgGrad = ctx.createLinearGradient(0, 0, canvasW, totalH);
      bgGrad.addColorStop(0, "#070b16");
      bgGrad.addColorStop(0.5, "#0b1020");
      bgGrad.addColorStop(1, "#070812");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvasW, totalH);

      // Título
      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 38px Inter, system-ui, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText(title.trim() || "Mi Tier List", padX, 54);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 16px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`CRITIQ · ${assignedUids.size} OBRAS`, canvasW - padX, 56);
      ctx.textAlign = "left";

      // Precargar todas las imágenes asignadas en paralelo
      const uniqueWorks = Array.from(assignedUids)
        .map((uid) => workByUid.get(uid))
        .filter(Boolean) as CuratorialWorkDTO[];
      const loadedImgs = new Map<string, HTMLImageElement | null>();
      await Promise.all(
        uniqueWorks.map(async (w) => {
          const img = await loadSafeCanvasImage(w.posterUrl);
          loadedImgs.set(w.uid, img);
        })
      );

      let cursorY = headerH;
      for (let rIdx = 0; rIdx < tiers.length; rIdx++) {
        const tier = tiers[rIdx];
        const rowH = rowHeights[rIdx];

        // Fondo de fila
        ctx.save();
        drawRoundedRect(ctx, padX, cursorY, canvasW - padX * 2, rowH, 16);
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Bloque lateral de etiqueta Tier
        ctx.save();
        drawRoundedRect(ctx, padX, cursorY, labelW, rowH, 16);
        ctx.fillStyle = tier.color;
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = "#05070e";
        ctx.font = `900 ${tier.label.length > 3 ? 26 : 44}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tier.label.slice(0, 8), padX + labelW / 2, cursorY + rowH / 2);
        ctx.textAlign = "left";

        // Tarjetas de obras
        const startX = padX + labelW + rowPad;
        const startY = cursorY + rowPad;
        tier.itemUids.forEach((uid, i) => {
          const w = workByUid.get(uid);
          if (!w) return;
          const col = i % cardsPerRow;
          const line = Math.floor(i / cardsPerRow);
          const x = startX + col * (cardW + cardGap);
          const y = startY + line * (cardH + cardGap);

          const img = loadedImgs.get(uid);
          if (img) {
            drawCoverImage(ctx, img, x, y, cardW, cardH, 10);
          } else {
            ctx.save();
            drawRoundedRect(ctx, x, y, cardW, cardH, 10);
            ctx.fillStyle = "#1e293b";
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = "#e2e8f0";
            ctx.font = "700 12px Inter, system-ui, sans-serif";
            ctx.fillText(w.title.slice(0, 14), x + 8, y + cardH / 2);
          }

          // Borde sutil de la tarjeta
          ctx.save();
          drawRoundedRect(ctx, x, y, cardW, cardH, 10);
          ctx.strokeStyle = "rgba(255,255,255,0.18)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();

          // Badge de nota Critiq opcional
          if (showScores && w.score !== null) {
            const scColor = getColorForScore(w.score, w.maxScore);
            ctx.save();
            drawRoundedRect(ctx, x + cardW - 46, y + 6, 40, 22, 6);
            ctx.fillStyle = "rgba(5, 7, 14, 0.88)";
            ctx.fill();
            ctx.strokeStyle = scColor;
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = scColor;
            ctx.font = "900 11px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(w.score), x + cardW - 26, y + 17);
            ctx.restore();
            ctx.textAlign = "left";
          }
        });

        cursorY += rowH + rowGap;
      }

      // Pie de página sutil
      ctx.fillStyle = "#64748b";
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.fillText("Generado en Critiq · Tier List Personal", padX, totalH - 18);

      const safeName = (title || "critiq-tierlist")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      triggerPngDownload(canvas, `${safeName || "critiq-tierlist"}.png`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      {/* Cabecera */}
      <header className="rounded-3xl p-6 md:p-8 border border-amber-500/30 bg-gradient-to-br from-rose-950/35 via-slate-950/85 to-amber-950/30 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <Layers size={14} />
            Constructor Drag & Drop + PNG HD
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-200 via-amber-100 to-cyan-200 tracking-tight">
            Generador de Tier Lists
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Auto-clasifica tus obras según tus notas Critiq o arrastra libremente entre filas personalizadas y exporta tu Tier List en PNG de alta resolución.
          </p>
        </div>

        <button
          type="button"
          disabled={exporting || assignedUids.size === 0}
          onClick={handleExportPng}
          className="shrink-0 px-5 py-3 rounded-xl bg-gradient-to-r from-rose-500 via-amber-500 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center gap-2 shadow-lg disabled:opacity-40 cursor-pointer"
        >
          {exporting ? <Loader2 size={17} className="animate-spin" /> : <Download size={17} />}
          {exporting ? "Renderizando PNG..." : "Exportar PNG HD"}
        </button>
      </header>

      {/* Controles de Configuración y Auto-Sugerencia */}
      <section className="rounded-2xl p-4 md:p-5 border border-white/10 bg-slate-950/75 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Título del PNG
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-semibold"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Filtrar por Medio
            </label>
            <select
              value={sourceMedia}
              onChange={(e) => setSourceMedia(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="all">Todos los medios ({works.length})</option>
              {mediaFilters.map((m) => (
                <option key={m.label} value={m.label}>
                  {m.label} ({m.count})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Filtrar por Colección
            </label>
            <select
              value={sourceCollectionId}
              onChange={(e) => {
                setSourceCollectionId(e.target.value);
                const col = collections.find((c) => c.id === e.target.value);
                if (col) setTitle(`Tier List — ${col.name}`);
              }}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="none">Todas las obras valoradas</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.ratedCount} valoradas)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Cantidad para Auto-Sugerir
            </label>
            <select
              value={autoLimit}
              onChange={(e) => setAutoLimit(Number(e.target.value))}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value={15}>Top 15 obras filtradas</option>
              <option value={30}>Top 30 obras filtradas</option>
              <option value={50}>Top 50 obras filtradas</option>
              <option value={200}>Todas las filtradas (máx 200)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filteredPool.length === 0}
              onClick={() => runAutoSuggest()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-40"
            >
              <Wand2 size={14} />
              Auto-sugerir según Puntajes Critiq
            </button>
            <button
              type="button"
              onClick={handleAddRow}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Añadir Fila
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} /> Vaciar
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowScores((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              showScores
                ? "bg-cyan-500/20 border-cyan-400/45 text-cyan-200"
                : "bg-slate-900 border-white/10 text-slate-400"
            }`}
          >
            {showScores ? <Eye size={13} /> : <EyeOff size={13} />}
            Notas en portadas
          </button>
        </div>
      </section>

      {/* TABLERO DE FILAS TIER (DRAG & DROP) */}
      <section className="space-y-2.5">
        {tiers.map((row, rIdx) => {
          const isOver = dragOverTierId === row.id;
          return (
            <div
              key={row.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTierId(row.id);
              }}
              onDragLeave={() => setDragOverTierId((cur) => (cur === row.id ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverTierId(null);
                if (dragInfo) {
                  moveItemToTier(dragInfo.uid, row.id);
                  setDragInfo(null);
                }
              }}
              className={`rounded-2xl border overflow-hidden flex flex-col sm:flex-row transition-all ${
                isOver ? "border-cyan-400 ring-2 ring-cyan-400/35" : "border-white/12"
              } bg-slate-950/85`}
            >
              {/* Cabecera editable de la fila */}
              <div
                className="sm:w-32 shrink-0 p-3 flex sm:flex-col items-center justify-between sm:justify-center gap-2"
                style={{ backgroundColor: row.color }}
              >
                <input
                  type="text"
                  value={row.label}
                  maxLength={10}
                  onChange={(e) =>
                    setTiers((prev) =>
                      prev.map((t) => (t.id === row.id ? { ...t, label: e.target.value } : t))
                    )
                  }
                  className="w-20 sm:w-full text-center bg-black/15 hover:bg-black/25 focus:bg-black/30 rounded-lg px-1.5 py-1 font-black text-2xl text-slate-950 focus:outline-none"
                />

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const curIdx = TIER_COLORS.indexOf(row.color);
                      const nextColor = TIER_COLORS[(curIdx + 1) % TIER_COLORS.length];
                      setTiers((prev) =>
                        prev.map((t) => (t.id === row.id ? { ...t, color: nextColor } : t))
                      );
                    }}
                    className="w-5 h-5 rounded-full bg-black/25 hover:bg-black/40 border border-black/30 cursor-pointer"
                    title="Cambiar color de fila"
                  />
                  <button
                    type="button"
                    disabled={rIdx === 0}
                    onClick={() => handleMoveRow(rIdx, -1)}
                    className="p-1 rounded bg-black/20 hover:bg-black/35 text-slate-950 disabled:opacity-30 cursor-pointer"
                    title="Subir fila"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    type="button"
                    disabled={rIdx === tiers.length - 1}
                    onClick={() => handleMoveRow(rIdx, 1)}
                    className="p-1 rounded bg-black/20 hover:bg-black/35 text-slate-950 disabled:opacity-30 cursor-pointer"
                    title="Bajar fila"
                  >
                    <ArrowDown size={11} />
                  </button>
                  {tiers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row.id)}
                      className="p-1 rounded bg-black/20 hover:bg-black/40 text-slate-950 cursor-pointer"
                      title="Eliminar fila"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>

              {/* Zona de Portadas Arrastrables */}
              <div className="flex-1 p-3 min-h-[116px] flex flex-wrap gap-2.5 items-start content-start">
                {row.itemUids.length === 0 && (
                  <div className="w-full h-24 flex items-center justify-center text-xs text-slate-500 border border-dashed border-white/10 rounded-xl">
                    Arrastra portadas aquí o usa «Auto-sugerir»
                  </div>
                )}

                {row.itemUids.map((uid) => {
                  const w = workByUid.get(uid);
                  if (!w) return null;
                  const scoreColor =
                    w.score !== null ? getColorForScore(w.score, w.maxScore) : "#94a3b8";

                  return (
                    <div
                      key={uid}
                      draggable
                      onDragStart={() => setDragInfo({ uid, fromTierId: row.id })}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (dragInfo && dragInfo.uid !== uid) {
                          moveItemToTier(dragInfo.uid, row.id, uid);
                          setDragInfo(null);
                          setDragOverTierId(null);
                        }
                      }}
                      className="relative w-20 h-28 rounded-xl overflow-hidden border border-white/15 bg-slate-900 group cursor-grab active:cursor-grabbing shadow-md hover:scale-105 transition-transform"
                      title={`${w.title} (${w.score ?? "—"}/${w.maxScore})`}
                    >
                      {w.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={w.posterUrl}
                          alt={w.title}
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full p-1.5 flex items-center justify-center text-center text-[10px] font-bold text-slate-200">
                          {w.title}
                        </div>
                      )}

                      {showScores && w.score !== null && (
                        <span
                          className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/85 border font-mono font-black text-[9px]"
                          style={{ color: scoreColor, borderColor: `${scoreColor}70` }}
                        >
                          {w.score}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => removeItemFromTiers(uid)}
                        className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity"
                        title="Quitar de la fila"
                      >
                        <X size={11} />
                      </button>

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-1.5 py-1 text-[9px] font-bold text-white truncate">
                        {w.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* BANCO DE OBRAS SIN ASIGNAR */}
      <section className="rounded-3xl p-5 border border-white/10 bg-slate-950/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white">
              Banco de Obras Valoradas ({bankWorks.length} visibles)
            </h2>
            <p className="text-xs text-slate-400">
              Arrastra cualquier portada a una fila superior o haz clic en la letra de la fila para asignarla rápido.
            </p>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={bankSearch}
              onChange={(e) => setBankSearch(e.target.value)}
              placeholder="Buscar en el banco..."
              className="pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
          {bankWorks.map((w) => {
            const scoreColor = w.score !== null ? getColorForScore(w.score, w.maxScore) : "#94a3b8";
            return (
              <div
                key={w.uid}
                draggable
                onDragStart={() => setDragInfo({ uid: w.uid, fromTierId: null })}
                className="relative aspect-[2/3] rounded-xl overflow-hidden border border-white/15 bg-slate-900 group cursor-grab active:cursor-grabbing"
                title={`${w.title} · ${w.mediaLabel} (${w.score}/${w.maxScore})`}
              >
                {w.posterUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={w.posterUrl}
                    alt={w.title}
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full p-2 flex items-center justify-center text-center text-[10px] font-bold text-slate-300">
                    {w.title}
                  </div>
                )}

                {w.score !== null && (
                  <span
                    className="absolute top-1 right-1 px-1 py-0.5 rounded bg-black/80 font-mono font-black text-[9px]"
                    style={{ color: scoreColor }}
                  >
                    {w.score}
                  </span>
                )}

                {/* Botones rápidos de asignación en hover */}
                <div className="absolute inset-0 bg-black/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1.5">
                  <div className="text-[9px] font-bold text-white line-clamp-2 leading-tight">
                    {w.title}
                  </div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {tiers.slice(0, 5).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => moveItemToTier(w.uid, t.id)}
                        className="px-1.5 py-0.5 rounded text-[9px] font-black text-slate-950 cursor-pointer"
                        style={{ backgroundColor: t.color }}
                        title={`Enviar a ${t.label}`}
                      >
                        {t.label.slice(0, 2)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
