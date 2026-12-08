"use client";

import { useState, useMemo } from "react";
import {
  LayoutGrid,
  Download,
  Wand2,
  RotateCcw,
  Search,
  Loader2,
  X,
  Palette,
  Square,
  RectangleVertical,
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

interface ThemePreset {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  cssBg: string;
}

const THEME_PRESETS: ThemePreset[] = [
  {
    id: "obsidian",
    label: "Obsidian Night",
    bgFrom: "#060812",
    bgTo: "#11182d",
    accent: "#38bdf8",
    cssBg: "linear-gradient(145deg, #060812, #11182d)",
  },
  {
    id: "aurora",
    label: "Aurora Cosmic",
    bgFrom: "#090c1d",
    bgTo: "#1f1137",
    accent: "#c084fc",
    cssBg: "linear-gradient(145deg, #090c1d, #1f1137)",
  },
  {
    id: "rose",
    label: "Neon Velvet",
    bgFrom: "#150716",
    bgTo: "#2b0d24",
    accent: "#fb7185",
    cssBg: "linear-gradient(145deg, #150716, #2b0d24)",
  },
  {
    id: "vinyl",
    label: "Warm Vinyl",
    bgFrom: "#16100a",
    bgTo: "#281a10",
    accent: "#f59e0b",
    cssBg: "linear-gradient(145deg, #16100a, #281a10)",
  },
  {
    id: "pure",
    label: "Pure Black",
    bgFrom: "#000000",
    bgTo: "#080808",
    accent: "#e2e8f0",
    cssBg: "#030305",
  },
];

const GRID_PRESETS = [
  { label: "3×3", cols: 3, rows: 3 },
  { label: "4×4", cols: 4, rows: 4 },
  { label: "5×5", cols: 5, rows: 5 },
  { label: "Top 10 (5×2)", cols: 5, rows: 2 },
];

interface Props {
  works: CuratorialWorkDTO[];
  collections: CollectionDTO[];
  initialCollectionId?: string | null;
}

export function TopsterClient({ works, collections, initialCollectionId = null }: Props) {
  const initialCol = initialCollectionId
    ? collections.find((c) => c.id === initialCollectionId) || null
    : null;

  const [posterTitle, setPosterTitle] = useState(
    initialCol ? initialCol.name : "Mi Estantería Top — Critiq"
  );
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(3);
  const [aspectMode, setAspectMode] = useState<"square" | "poster">("poster");
  const [themeId, setThemeId] = useState<string>("obsidian");
  const [showScores, setShowScores] = useState(true);
  const [showUnderTitles, setShowUnderTitles] = useState(false);
  const [showSideList, setShowSideList] = useState(true);
  const [gapMode, setGapMode] = useState<"tight" | "normal" | "wide">("normal");

  const [sourceMedia, setSourceMedia] = useState("all");
  const [sourceCollectionId, setSourceCollectionId] = useState(initialCollectionId || "none");
  const [searchQuery, setSearchQuery] = useState("");

  // Celdas iniciales prellenadas con Top 9 (o la colección pasada en URL)
  const [cells, setCells] = useState<(string | null)[]>(() => {
    const next = Array(9).fill(null) as (string | null)[];
    const seedPool = initialCol
      ? works.filter((w) =>
          initialCol.items.some((i) => `${i.mediaType}::${i.externalId}` === w.uid)
        )
      : works;
    for (let i = 0; i < Math.min(9, seedPool.length); i++) {
      next[i] = seedPool[i].uid;
    }
    return next;
  });
  const [selectedCell, setSelectedCell] = useState<number | null>(0);
  const [dragCellIdx, setDragCellIdx] = useState<number | null>(null);
  const [dragWorkUid, setDragWorkUid] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const totalCells = cols * rows;
  const activeTheme = THEME_PRESETS.find((t) => t.id === themeId) || THEME_PRESETS[0];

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
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter(
        (w) => w.title.toLowerCase().includes(q) || (w.subtitle || "").toLowerCase().includes(q)
      );
    }
    return pool;
  }, [works, collections, sourceCollectionId, sourceMedia, searchQuery]);

  // Ajustar tamaño de array al cambiar cols/rows preservando celdas existentes
  const resizeGrid = (nextCols: number, nextRows: number) => {
    const c = Math.max(2, Math.min(7, nextCols));
    const r = Math.max(1, Math.min(7, nextRows));
    setCols(c);
    setRows(r);
    const nextLen = c * r;
    setCells((prev) => {
      if (prev.length === nextLen) return prev;
      if (prev.length > nextLen) return prev.slice(0, nextLen);
      return [...prev, ...Array(nextLen - prev.length).fill(null)];
    });
    setSelectedCell((cur) => (cur !== null && cur >= nextLen ? 0 : cur));
  };

  const handleAutoFillTop = (poolToUse: CuratorialWorkDTO[] = filteredPool, count = totalCells) => {
    const next = Array(count).fill(null) as (string | null)[];
    for (let i = 0; i < Math.min(count, poolToUse.length); i++) {
      next[i] = poolToUse[i].uid;
    }
    setCells(next);
  };

  const placeWorkInCell = (cellIdx: number, uid: string) => {
    setCells((prev) => {
      const next = [...prev];
      next[cellIdx] = uid;
      return next;
    });
    // Avanzar selección a la siguiente celda vacía si existe
    const nextEmpty = cells.findIndex((c, idx) => idx > cellIdx && !c);
    if (nextEmpty >= 0) setSelectedCell(nextEmpty);
  };

  const swapCells = (idxA: number, idxB: number) => {
    if (idxA === idxB) return;
    setCells((prev) => {
      const next = [...prev];
      [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
      return next;
    });
  };

  const filledCount = cells.filter(Boolean).length;

  // --- EXPORTAR PÓSTER / ESTANTERÍA EN PNG ALTA RESOLUCIÓN ---
  const handleExportPng = async () => {
    setExporting(true);
    try {
      const pad = 48;
      const headerH = posterTitle.trim() ? 86 : 24;
      const footerH = 42;
      const gap = gapMode === "tight" ? 10 : gapMode === "wide" ? 26 : 18;
      const cellW = cols <= 3 ? 280 : cols === 4 ? 230 : 190;
      const cellH = aspectMode === "square" ? cellW : Math.round(cellW * 1.45);
      const underTitleH = showUnderTitles ? 30 : 0;

      const gridW = cols * cellW + (cols - 1) * gap;
      const gridH = rows * (cellH + underTitleH) + (rows - 1) * gap;
      const sideW = showSideList ? 360 : 0;
      const sideGap = showSideList ? 36 : 0;

      const canvasW = pad * 2 + gridW + sideGap + sideW;
      const canvasH = pad * 2 + headerH + gridH + footerH;

      const canvas = document.createElement("canvas");
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fondo temático
      const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
      grad.addColorStop(0, activeTheme.bgFrom);
      grad.addColorStop(1, activeTheme.bgTo);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Halo sutil superior
      const radial = ctx.createRadialGradient(canvasW * 0.25, 0, 20, canvasW * 0.25, 0, canvasW * 0.65);
      radial.addColorStop(0, `${activeTheme.accent}24`);
      radial.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Título
      if (posterTitle.trim()) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = "900 40px Inter, system-ui, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(posterTitle.trim(), pad, pad + 30);

        ctx.fillStyle = activeTheme.accent;
        ctx.font = "700 15px monospace";
        ctx.textAlign = "right";
        ctx.fillText(`CRITIQ · ${cols}×${rows}`, canvasW - pad, pad + 32);
        ctx.textAlign = "left";
      }

      // Precargar imágenes de celdas ocupadas
      const uniqueUids = Array.from(new Set(cells.filter(Boolean) as string[]));
      const imgMap = new Map<string, HTMLImageElement | null>();
      await Promise.all(
        uniqueUids.map(async (uid) => {
          const w = workByUid.get(uid);
          imgMap.set(uid, await loadSafeCanvasImage(w?.posterUrl));
        })
      );

      // Dibujar celdas de la cuadrícula
      const gridStartY = pad + headerH;
      cells.forEach((uid, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const x = pad + c * (cellW + gap);
        const y = gridStartY + r * (cellH + underTitleH + gap);

        const w = uid ? workByUid.get(uid) : null;
        const img = uid ? imgMap.get(uid) : null;

        if (img) {
          drawCoverImage(ctx, img, x, y, cellW, cellH, 12);
        } else {
          ctx.save();
          drawRoundedRect(ctx, x, y, cellW, cellH, 12);
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          ctx.fill();
          ctx.restore();
          if (w) {
            ctx.fillStyle = "#cbd5e1";
            ctx.font = "700 16px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(w.title.slice(0, 18), x + cellW / 2, y + cellH / 2);
            ctx.textAlign = "left";
          }
        }

        // Borde sutil
        ctx.save();
        drawRoundedRect(ctx, x, y, cellW, cellH, 12);
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Badge de puntaje Critiq
        if (showScores && w && w.score !== null) {
          const scColor = getColorForScore(w.score, w.maxScore);
          ctx.save();
          drawRoundedRect(ctx, x + cellW - 58, y + 10, 48, 26, 8);
          ctx.fillStyle = "rgba(4, 6, 14, 0.88)";
          ctx.fill();
          ctx.strokeStyle = scColor;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = scColor;
          ctx.font = "900 13px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(w.score), x + cellW - 34, y + 23);
          ctx.restore();
          ctx.textAlign = "left";
        }

        // Título debajo opcional
        if (showUnderTitles && w) {
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "700 14px Inter, system-ui, sans-serif";
          ctx.textBaseline = "top";
          const maxChars = Math.max(12, Math.floor(cellW / 9));
          const label = w.title.length > maxChars ? `${w.title.slice(0, maxChars - 1)}…` : w.title;
          ctx.fillText(label, x + 2, y + cellH + 8);
        }
      });

      // Columna lateral clásica estilo Topster
      if (showSideList) {
        const listX = pad + gridW + sideGap;
        let listY = gridStartY + 8;
        const lineH = Math.min(28, Math.max(18, Math.floor((gridH - 16) / Math.max(1, cells.length))));

        ctx.textBaseline = "middle";
        cells.forEach((uid, idx) => {
          if (listY > gridStartY + gridH - 6) return;
          const w = uid ? workByUid.get(uid) : null;
          if (!w) return;

          ctx.fillStyle = activeTheme.accent;
          ctx.font = "900 13px monospace";
          ctx.fillText(`${String(idx + 1).padStart(2, "0")}.`, listX, listY);

          ctx.fillStyle = "#f1f5f9";
          ctx.font = "600 14px Inter, system-ui, sans-serif";
          const cleanText = w.subtitle ? `${w.title} — ${w.subtitle}` : w.title;
          const trimmed = cleanText.length > 36 ? `${cleanText.slice(0, 35)}…` : cleanText;
          ctx.fillText(trimmed, listX + 34, listY);

          listY += lineH;
        });
      }

      // Pie de página
      ctx.fillStyle = "#64748b";
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      ctx.fillText("Estantería / Collage generado en Critiq", pad, canvasH - pad / 2);

      const safeName = (posterTitle || "critiq-topster")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      triggerPngDownload(canvas, `${safeName || "critiq-topster"}.png`);
    } finally {
      setExporting(false);
    }
  };

  const gapClass =
    gapMode === "tight" ? "gap-1.5" : gapMode === "wide" ? "gap-4" : "gap-2.5";

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      {/* Header */}
      <header className="rounded-3xl p-6 md:p-8 border border-cyan-500/30 bg-gradient-to-br from-cyan-950/35 via-slate-950/85 to-purple-950/35 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold uppercase tracking-widest mb-2.5">
            <LayoutGrid size={14} />
            Collage & Póster Personalizable
          </div>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-white to-pink-200 tracking-tight">
            Estantería / Topster
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-1.5 max-w-2xl">
            Arma cuadrículas visuales 3×3, 4×4, 5×5 o personalizadas con tus obras favoritas, elige tema oscuro, badges de nota y descárgalo en PNG listo para compartir.
          </p>
        </div>

        <button
          type="button"
          disabled={exporting || filledCount === 0}
          onClick={handleExportPng}
          className="shrink-0 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 hover:brightness-110 text-white font-black text-sm flex items-center gap-2 shadow-lg disabled:opacity-40 cursor-pointer"
        >
          {exporting ? <Loader2 size={17} className="animate-spin" /> : <Download size={17} />}
          {exporting ? "Generando PNG..." : "Exportar Póster PNG"}
        </button>
      </header>

      {/* Panel de Personalización */}
      <section className="rounded-2xl p-5 border border-white/10 bg-slate-950/75 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Título del Collage
            </label>
            <input
              type="text"
              value={posterTitle}
              onChange={(e) => setPosterTitle(e.target.value)}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-semibold"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Cuadrícula (Cols × Filas)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {GRID_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => resizeGrid(p.cols, p.rows)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    cols === p.cols && rows === p.rows
                      ? "bg-cyan-500/25 border-cyan-400 text-white"
                      : "bg-slate-900 border-white/10 text-slate-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <input
                type="number"
                min={2}
                max={7}
                value={cols}
                onChange={(e) => resizeGrid(parseInt(e.target.value, 10) || 3, rows)}
                className="w-10 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-center font-mono text-xs text-white"
                title="Columnas"
              />
              <span className="text-slate-500 text-xs">×</span>
              <input
                type="number"
                min={1}
                max={7}
                value={rows}
                onChange={(e) => resizeGrid(cols, parseInt(e.target.value, 10) || 3)}
                className="w-10 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-center font-mono text-xs text-white"
                title="Filas"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Formato & Tema
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAspectMode("poster")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                  aspectMode === "poster"
                    ? "bg-purple-500/25 border-purple-400 text-white"
                    : "bg-slate-900 border-white/10 text-slate-400"
                }`}
              >
                <RectangleVertical size={12} /> 2:3
              </button>
              <button
                type="button"
                onClick={() => setAspectMode("square")}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                  aspectMode === "square"
                    ? "bg-purple-500/25 border-purple-400 text-white"
                    : "bg-slate-900 border-white/10 text-slate-400"
                }`}
              >
                <Square size={12} /> 1:1
              </button>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="flex-1 bg-slate-900 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-white"
              >
                {THEME_PRESETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Opciones Visuales
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setShowScores((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  showScores
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                    : "bg-slate-900 border-white/10 text-slate-400"
                }`}
              >
                Notas
              </button>
              <button
                type="button"
                onClick={() => setShowSideList((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  showSideList
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-slate-900 border-white/10 text-slate-400"
                }`}
              >
                Lista lateral
              </button>
              <button
                type="button"
                onClick={() => setShowUnderTitles((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  showUnderTitles
                    ? "bg-purple-500/20 border-purple-400/50 text-purple-200"
                    : "bg-slate-900 border-white/10 text-slate-400"
                }`}
              >
                Títulos abajo
              </button>
              <select
                value={gapMode}
                onChange={(e) => setGapMode(e.target.value as any)}
                className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white"
              >
                <option value="tight">Gap: Sutil</option>
                <option value="normal">Gap: Medio</option>
                <option value="wide">Gap: Amplio</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceMedia}
              onChange={(e) => setSourceMedia(e.target.value)}
              className="bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="all">Todos los medios</option>
              {mediaFilters.map((m) => (
                <option key={m.label} value={m.label}>
                  {m.label} ({m.count})
                </option>
              ))}
            </select>

            <select
              value={sourceCollectionId}
              onChange={(e) => {
                setSourceCollectionId(e.target.value);
                const col = collections.find((c) => c.id === e.target.value);
                if (col) setPosterTitle(col.name);
              }}
              className="bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="none">Toda mi biblioteca</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  Colección: {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleAutoFillTop()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Wand2 size={14} /> Rellenar con Top {totalCells}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCells(Array(totalCells).fill(null))}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} /> Limpiar Estantería
          </button>
        </div>
      </section>

      {/* LIENZO DE VISTA PREVIA + SELECTOR LATERAL */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Vista previa interactiva del Topster */}
        <section
          className="xl:col-span-8 rounded-3xl p-5 md:p-7 border border-white/15 shadow-2xl space-y-5"
          style={{ background: activeTheme.cssBg }}
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl md:text-2xl font-black text-white truncate">
              {posterTitle || "Mi Estantería"}
            </h2>
            <span
              className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-black/40 border"
              style={{ color: activeTheme.accent, borderColor: `${activeTheme.accent}50` }}
            >
              {filledCount}/{totalCells} · {cols}×{rows}
            </span>
          </div>

          <div className={`flex flex-col lg:flex-row gap-6 items-start`}>
            {/* Cuadrícula */}
            <div
              className={`grid flex-1 w-full ${gapClass}`}
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {cells.map((uid, idx) => {
                const w = uid ? workByUid.get(uid) : null;
                const isSelected = selectedCell === idx;
                const scoreColor =
                  w && w.score !== null ? getColorForScore(w.score, w.maxScore) : "#94a3b8";

                return (
                  <div key={idx} className="space-y-1">
                    <div
                      draggable={Boolean(uid)}
                      onDragStart={() => setDragCellIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragCellIdx !== null) {
                          swapCells(dragCellIdx, idx);
                          setDragCellIdx(null);
                        } else if (dragWorkUid) {
                          placeWorkInCell(idx, dragWorkUid);
                          setDragWorkUid(null);
                        }
                      }}
                      onClick={() => setSelectedCell(idx)}
                      className={`relative w-full rounded-xl overflow-hidden border transition-all group cursor-pointer ${
                        aspectMode === "square" ? "aspect-square" : "aspect-[2/3]"
                      } ${
                        isSelected
                          ? "border-cyan-400 ring-2 ring-cyan-400/50"
                          : "border-white/15 hover:border-white/40"
                      } bg-white/[0.04]`}
                    >
                      {w ? (
                        <>
                          {w.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={w.posterUrl}
                              alt={w.title}
                              draggable={false}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full p-2 flex items-center justify-center text-center text-xs font-bold text-slate-200">
                              {w.title}
                            </div>
                          )}

                          {showScores && w.score !== null && (
                            <span
                              className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 border font-mono font-black text-[10px]"
                              style={{ color: scoreColor, borderColor: `${scoreColor}70` }}
                            >
                              {w.score}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCells((prev) => prev.map((c, i) => (i === idx ? null : c)));
                            }}
                            className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer"
                            title="Vaciar celda"
                          >
                            <X size={11} />
                          </button>
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 text-xs font-mono">
                          <span>#{idx + 1}</span>
                        </div>
                      )}
                    </div>

                    {showUnderTitles && w && (
                      <p className="text-[10px] font-semibold text-slate-200 truncate text-center">
                        {w.title}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Lista lateral clásica estilo Topster */}
            {showSideList && (
              <div className="w-full lg:w-60 shrink-0 space-y-1 text-xs border-t lg:border-t-0 lg:border-l border-white/10 pt-4 lg:pt-0 lg:pl-4">
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5">
                  <Palette size={11} style={{ color: activeTheme.accent }} /> Índice Topster
                </div>
                {cells.map((uid, idx) => {
                  const w = uid ? workByUid.get(uid) : null;
                  if (!w) return null;
                  return (
                    <div key={idx} className="flex items-baseline gap-2 truncate">
                      <span className="font-mono font-black text-[10px]" style={{ color: activeTheme.accent }}>
                        {String(idx + 1).padStart(2, "0")}.
                      </span>
                      <span className="text-slate-200 truncate">{w.title}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Selector lateral de obras */}
        <aside className="xl:col-span-4 rounded-3xl p-5 border border-white/10 bg-slate-950/75 space-y-4">
          <div>
            <h3 className="text-sm font-black text-white">
              Selector de Obras {selectedCell !== null ? `(Celda #${selectedCell + 1})` : ""}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Haz clic en una obra para ponerla en la celda seleccionada, o arrástrala directo al póster.
            </p>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar en tus obras valoradas..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredPool.slice(0, 90).map((w) => {
              const inGrid = cells.includes(w.uid);
              return (
                <button
                  key={w.uid}
                  type="button"
                  draggable
                  onDragStart={() => {
                    setDragCellIdx(null);
                    setDragWorkUid(w.uid);
                  }}
                  onClick={() => {
                    const target = selectedCell !== null ? selectedCell : cells.findIndex((c) => !c);
                    if (target >= 0) placeWorkInCell(target, w.uid);
                  }}
                  className={`relative aspect-[2/3] rounded-xl overflow-hidden border text-left group cursor-pointer transition-transform hover:scale-105 ${
                    inGrid ? "border-emerald-400/70 opacity-85" : "border-white/15"
                  }`}
                  title={`${w.title} (${w.score}/${w.maxScore})`}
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
                    <div className="w-full h-full bg-slate-900 p-1.5 flex items-center justify-center text-center text-[10px] font-bold text-slate-300">
                      {w.title}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-1 text-[9px] font-bold text-white truncate">
                    {w.title}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
