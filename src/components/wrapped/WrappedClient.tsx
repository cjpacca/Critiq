"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Crown,
  ChevronLeft,
  ChevronRight,
  Download,
  Calendar,
  Flame,
  Gem,
  TrendingUp,
  TrendingDown,
  Award,
  UserCheck,
  Loader2,
  ArrowUpRight,
  BarChart3,
  Dna,
} from "lucide-react";
import {
  MONTH_NAMES_ES,
  buildWrappedReport,
  type WrappedRawWork,
  type WrappedReportDTO,
} from "@/lib/wrapped";
import {
  drawCoverImage,
  drawRoundedRect,
  loadSafeCanvasImage,
  triggerPngDownload,
} from "@/lib/curatorial";
import { getColorForScore } from "@/lib/colors";

interface Props {
  allWorks: WrappedRawWork[];
  diaryDates: { year: number; month: number }[];
  availableYears: number[];
  defaultYear: number;
  defaultMonth: number;
}

interface SlideDef {
  id: string;
  label: string;
}

const MONTHLY_SLIDES: SlideDef[] = [
  { id: "m-pulse", label: "Pulso del Mes" },
  { id: "m-champion", label: "Campeón General" },
  { id: "m-winners", label: "Ganadores por Medio" },
  { id: "m-archetype", label: "Arquetipo" },
  { id: "m-card", label: "Tarjeta PNG" },
];

const ANNUAL_SLIDES: SlideDef[] = [
  { id: "a-volume", label: "Resumen & Volumen" },
  { id: "a-champion", label: "Campeón del Año" },
  { id: "a-podiums", label: "Podios por Medio" },
  { id: "a-months", label: "Ritmo Mensual" },
  { id: "a-awards", label: "Premios por Medio" },
  { id: "a-creators", label: "Creadores por Medio" },
  { id: "a-archetype", label: "Arquetipo & Comparativa" },
  { id: "a-card", label: "Póster Anual PNG" },
];

export function WrappedClient({
  allWorks,
  diaryDates,
  availableYears,
  defaultYear,
  defaultMonth,
}: Props) {
  const [mode, setMode] = useState<"monthly" | "annual">("annual");
  const [year, setYear] = useState<number>(defaultYear);
  const [month, setMonth] = useState<number>(defaultMonth);
  const [slideIdx, setSlideIdx] = useState<number>(0);
  const [selectedMediaTab, setSelectedMediaTab] = useState<string>("");
  const [monthChartMedia, setMonthChartMedia] = useState<string>("all");
  const [exporting, setExporting] = useState(false);

  const report: WrappedReportDTO = useMemo(
    () => buildWrappedReport(allWorks, diaryDates, mode, year, month),
    [allWorks, diaryDates, mode, year, month]
  );

  const slides = mode === "monthly" ? MONTHLY_SLIDES : ANNUAL_SLIDES;
  const activeSlide = slides[Math.min(slideIdx, slides.length - 1)] || slides[0];

  const handleModeChange = (nextMode: "monthly" | "annual") => {
    setMode(nextMode);
    setSlideIdx(0);
    setMonthChartMedia("all");
  };

  const handleYearChange = (nextYear: number) => {
    setYear(nextYear);
    setSlideIdx(0);
    setMonthChartMedia("all");
  };

  const handleMonthChange = (nextMonth: number) => {
    setMonth(nextMonth);
    setSlideIdx(0);
    setMonthChartMedia("all");
  };

  const goNext = useCallback(() => {
    setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIdx((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev]);

  // --- EXPORTACIÓN PNG ALTA RESOLUCIÓN (MENSUAL 1080×1350 / ANUAL 1080×1560) ---
  const handleExportWrappedPng = async () => {
    if (report.totalWorks === 0) return;
    setExporting(true);
    try {
      const W = 1080;
      const isAnnual = report.mode === "annual";
      const H = isAnnual ? 1560 : 1350;
      const pad = 64;

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Fondo cinematográfico Dark Aurora
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#060814");
      bg.addColorStop(0.45, isAnnual ? "#120c28" : "#0b1428");
      bg.addColorStop(1, "#070914");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Halos de color
      const halo1 = ctx.createRadialGradient(220, 180, 20, 220, 180, 480);
      halo1.addColorStop(0, "rgba(236, 72, 153, 0.25)");
      halo1.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo1;
      ctx.fillRect(0, 0, W, H);

      const halo2 = ctx.createRadialGradient(W - 180, H - 220, 20, W - 180, H - 220, 520);
      halo2.addColorStop(0, "rgba(34, 211, 238, 0.2)");
      halo2.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo2;
      ctx.fillRect(0, 0, W, H);

      // Cabecera
      ctx.fillStyle = "#f472b6";
      ctx.font = "900 20px Inter, system-ui, sans-serif";
      ctx.fillText(
        isAnnual ? "CRITIQ WRAPPED ANUAL" : "CRITIQ WRAPPED MENSUAL",
        pad,
        92
      );

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 58px Inter, system-ui, sans-serif";
      ctx.fillText(report.periodTitle, pad, 156);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 22px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${report.totalWorks} OBRAS · MEDIA ${report.avgNormalized}/1000`, W - pad, 150);
      ctx.textAlign = "left";

      // Precargar póster del Campeón General + ganadores individuales por medio
      const champ = report.overallChampion;
      const topMedia = report.perMedia.slice(0, isAnnual ? 6 : 4);
      const [champImg, ...mediaImgs] = await Promise.all([
        loadSafeCanvasImage(champ?.posterUrl),
        ...topMedia.map((m) => loadSafeCanvasImage(m.winner.posterUrl)),
      ]);

      // Bloque Campeón General (Único Cross-Media)
      let y = 200;
      const champBoxH = 290;
      ctx.save();
      drawRoundedRect(ctx, pad, y, W - pad * 2, champBoxH, 28);
      ctx.fillStyle = "rgba(251, 191, 36, 0.12)";
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      if (champ) {
        const posterX = pad + 26;
        const posterY = y + 25;
        const posterW = 165;
        const posterH = 240;
        if (champImg) {
          drawCoverImage(ctx, champImg, posterX, posterY, posterW, posterH, 16);
        } else {
          ctx.save();
          drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 16);
          ctx.fillStyle = "#1e293b";
          ctx.fill();
          ctx.restore();
        }

        const textX = posterX + posterW + 32;
        ctx.fillStyle = "#fbbf24";
        ctx.font = "900 18px Inter, system-ui, sans-serif";
        ctx.fillText(
          isAnnual ? "🏆 CAMPEÓN GENERAL DEL AÑO" : "🏆 CAMPEÓN GENERAL DEL MES",
          textX,
          y + 62
        );

        ctx.fillStyle = "#ffffff";
        ctx.font = "900 38px Inter, system-ui, sans-serif";
        const cTitle = champ.title.length > 26 ? `${champ.title.slice(0, 25)}…` : champ.title;
        ctx.fillText(cTitle, textX, y + 118);

        ctx.fillStyle = champ.colorHex;
        ctx.font = "800 22px Inter, system-ui, sans-serif";
        ctx.fillText(
          `${champ.mediaLabel}${champ.subtitle ? ` · ${champ.subtitle.slice(0, 28)}` : ""}`,
          textX,
          y + 162
        );

        const scColor = getColorForScore(champ.score, champ.maxScore);
        ctx.fillStyle = scColor;
        ctx.font = "900 54px monospace";
        ctx.fillText(`${champ.score}`, textX, y + 236);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 24px monospace";
        ctx.fillText(`/${champ.maxScore} pts`, textX + 145, y + 234);
      }

      y += champBoxH + 40;

      // Bloque Ganadores Individuales por Medio (No Cross-Media)
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "900 22px Inter, system-ui, sans-serif";
      ctx.fillText("GANADORES INDIVIDUALES POR MEDIO", pad, y);
      y += 22;

      const colGap = 20;
      const cardW = (W - pad * 2 - colGap) / 2;
      const cardH = 128;

      topMedia.forEach((m, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = pad + col * (cardW + colGap);
        const cy = y + row * (cardH + 16);

        ctx.save();
        drawRoundedRect(ctx, cx, cy, cardW, cardH, 20);
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fill();
        ctx.strokeStyle = `${m.colorHex}80`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        const img = mediaImgs[idx];
        if (img) {
          drawCoverImage(ctx, img, cx + 14, cy + 14, 72, 100, 10);
        } else {
          ctx.save();
          drawRoundedRect(ctx, cx + 14, cy + 14, 72, 100, 10);
          ctx.fillStyle = `${m.colorHex}33`;
          ctx.fill();
          ctx.restore();
        }

        const tx = cx + 102;
        ctx.fillStyle = m.colorHex;
        ctx.font = "900 14px Inter, system-ui, sans-serif";
        ctx.fillText(`${m.mediaLabel.toUpperCase()} (${m.count})`, tx, cy + 36);

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 21px Inter, system-ui, sans-serif";
        const wTitle =
          m.winner.title.length > 21 ? `${m.winner.title.slice(0, 20)}…` : m.winner.title;
        ctx.fillText(wTitle, tx, cy + 68);

        ctx.fillStyle = getColorForScore(m.winner.score, m.winner.maxScore);
        ctx.font = "900 24px monospace";
        ctx.fillText(`${m.winner.score}/${m.winner.maxScore}`, tx, cy + 104);
      });

      const rowsUsed = Math.ceil(topMedia.length / 2);
      y += rowsUsed * (cardH + 16) + 28;

      // Bloque de Volumen (en Anual) + Arquetipo Crítico
      if (isAnnual) {
        const statsItems = [
          { label: "HORAS JUEGO", val: `${report.volume.gameHours}h`, color: "#22c55e" },
          { label: "PÁGINAS", val: `${report.volume.bookPages}`, color: "#f97316" },
          { label: "OBRAS +850", val: `${report.masterpiecePct}%`, color: "#fbbf24" },
          {
            label: "MES TOP",
            val: report.busiestMonth ? report.busiestMonth.label.slice(0, 3).toUpperCase() : "—",
            color: "#38bdf8",
          },
        ];
        const sw = (W - pad * 2 - 48) / 4;
        statsItems.forEach((st, i) => {
          const sx = pad + i * (sw + 16);
          ctx.save();
          drawRoundedRect(ctx, sx, y, sw, 104, 18);
          ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
          ctx.fill();
          ctx.strokeStyle = `${st.color}55`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = "#94a3b8";
          ctx.font = "800 13px Inter, system-ui, sans-serif";
          ctx.fillText(st.label, sx + 18, y + 34);

          ctx.fillStyle = st.color;
          ctx.font = "900 34px monospace";
          ctx.fillText(st.val, sx + 18, y + 80);
        });
        y += 132;
      }

      // Arquetipo Crítico del periodo
      ctx.save();
      drawRoundedRect(ctx, pad, y, W - pad * 2, 132, 24);
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fill();
      ctx.strokeStyle = `${report.archetype.accent}85`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = report.archetype.accent;
      ctx.font = "900 16px Inter, system-ui, sans-serif";
      ctx.fillText("ARQUETIPO CRÍTICO DEL PERIODO", pad + 28, y + 40);

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 34px Inter, system-ui, sans-serif";
      ctx.fillText(`${report.archetype.emoji} ${report.archetype.title}`, pad + 28, y + 82);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "500 17px Inter, system-ui, sans-serif";
      ctx.fillText(report.archetype.description.slice(0, 74), pad + 28, y + 114);

      // Footer
      ctx.fillStyle = "#64748b";
      ctx.font = "700 16px monospace";
      ctx.fillText("CRITIQ · TU UNIVERSO CULTURAL", pad, H - 34);

      const safeFile = `critiq-wrapped-${report.mode}-${report.year}${
        report.month ? `-${String(report.month).padStart(2, "0")}` : ""
      }.png`;
      triggerPngDownload(canvas, safeFile);
    } finally {
      setExporting(false);
    }
  };

  const activeMediaBreakdown =
    report.perMedia.find((m) => m.mediaType === selectedMediaTab) || report.perMedia[0] || null;

  // Datos para el gráfico de barras mensual (Anual) con filtro individual opcional
  const monthChartValues = useMemo(() => {
    return report.monthlySeries.map((m) => {
      const count =
        monthChartMedia === "all" ? m.totalCount : m.byMedia[monthChartMedia] || 0;
      return { ...m, displayCount: count };
    });
  }, [report.monthlySeries, monthChartMedia]);

  const maxMonthCount = Math.max(1, ...monthChartValues.map((m) => m.displayCount));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Barra Superior de Control: Modo (Mensual vs Anual), Periodo y Exportar PNG */}
      <header className="rounded-3xl p-5 md:p-6 border border-pink-500/30 bg-gradient-to-br from-pink-950/35 via-slate-950/85 to-purple-950/35 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/20 border border-pink-400/40 text-pink-200 text-xs font-bold uppercase tracking-widest mb-2">
            <Sparkles size={13} />
            Critiq Wrapped
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-200 via-white to-cyan-200 tracking-tight">
            {report.periodTitle}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {mode === "monthly"
              ? "Resumen mensual ágil · Campeón general cross-media + ganadores individuales por medio."
              : "Experiencia anual detallada · Campeón general cross-media + podios, premios y creadores individuales por medio."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Toggle Mensual / Anual */}
          <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-white/15 text-xs">
            <button
              type="button"
              onClick={() => handleModeChange("monthly")}
              className={`px-3.5 py-2 rounded-lg font-bold cursor-pointer transition-all ${
                mode === "monthly"
                  ? "bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Mensual
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("annual")}
              className={`px-3.5 py-2 rounded-lg font-bold cursor-pointer transition-all ${
                mode === "annual"
                  ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Anual (Detallado)
            </button>
          </div>

          {/* Selector de Mes (solo Mensual) */}
          {mode === "monthly" && (
            <select
              value={month}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              className="px-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white font-semibold"
            >
              {MONTH_NAMES_ES.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
          )}

          {/* Selector de Año */}
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="px-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white font-mono font-bold"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={exporting || report.totalWorks === 0}
            onClick={handleExportWrappedPng}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 hover:brightness-110 text-white font-black text-xs flex items-center gap-1.5 shadow-lg disabled:opacity-40 cursor-pointer"
          >
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Exportar PNG
          </button>
        </div>
      </header>

      {/* Si no hay datos en este periodo */}
      {report.totalWorks === 0 ? (
        <div className="rounded-3xl p-14 text-center border border-dashed border-pink-500/35 bg-slate-950/70 space-y-3">
          <Calendar size={38} className="mx-auto text-pink-400/50" />
          <h2 className="text-xl font-black text-white">
            No hay valoraciones registradas en {report.periodTitle}
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Prueba cambiando el mes o año arriba, o cambia al Wrapped Anual para ver tu resumen completo.
          </p>
        </div>
      ) : (
        /* ESCENARIO CINEMATOGRÁFICO DE SLIDES (ESTILO STORIES) */
        <section className="rounded-3xl border border-white/15 bg-gradient-to-br from-[#080c1c] via-[#100d24] to-[#070a15] shadow-2xl overflow-hidden">
          {/* Barra de Progreso de Slides */}
          <div className="px-6 pt-5 pb-3 space-y-3 border-b border-white/10">
            <div className="flex gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className="flex-1 h-1.5 rounded-full overflow-hidden bg-white/10 cursor-pointer group"
                  title={s.label}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx < slideIdx
                        ? "w-full bg-pink-400/80"
                        : idx === slideIdx
                        ? "w-full bg-gradient-to-r from-pink-400 via-purple-400 to-cyan-400"
                        : "w-0"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-pink-300">
                  {slideIdx + 1} / {slides.length}
                </span>
                <span className="text-slate-300 font-bold">{activeSlide.label}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={goPrev}
                  className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-white font-bold inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={14} /> Anterior
                </button>
                <button
                  type="button"
                  disabled={slideIdx === slides.length - 1}
                  onClick={goNext}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer"
                >
                  Siguiente <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* CONTENIDO DEL SLIDE ACTIVO */}
          <div className="p-6 md:p-10 min-h-[470px] flex flex-col justify-center">
            {/* SLIDE: PULSO MENSUAL (compacto) o RESUMEN & VOLUMEN ANUAL (detallado) */}
            {(activeSlide.id === "m-pulse" || activeSlide.id === "a-volume") && (
              <div className="space-y-7 animate-in fade-in duration-300">
                <div className="text-center space-y-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                    {mode === "monthly" ? "Tu Pulso Mensual" : "Tu Año Cultural en Cifras"}
                  </span>
                  <h2 className="text-4xl md:text-5xl font-black text-white">
                    {report.totalWorks}{" "}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-300 to-cyan-300">
                      {report.totalWorks === 1 ? "obra valorada" : "obras valoradas"}
                    </span>
                  </h2>
                  <p className="text-sm text-slate-300">
                    Nota media normalizada:{" "}
                    <strong className="font-mono text-white">{report.avgNormalized}/1000</strong>
                    {report.comparisonPrev.prevCount > 0 && (
                      <span className="ml-2 text-xs text-slate-400">
                        (vs. {report.prevPeriodTitle}:{" "}
                        <strong
                          className={
                            report.comparisonPrev.countDelta >= 0
                              ? "text-emerald-300"
                              : "text-rose-300"
                          }
                        >
                          {report.comparisonPrev.countDelta >= 0 ? "+" : ""}
                          {report.comparisonPrev.countDelta} obras
                        </strong>
                        )
                      </span>
                    )}
                  </p>
                </div>

                {/* Desglose de volumen detallado solo en Anual */}
                {mode === "annual" && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
                    <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 text-center">
                      <div className="text-[10px] font-bold uppercase text-emerald-300">Horas Jugadas</div>
                      <div className="text-3xl font-black text-white font-mono mt-1">
                        {report.volume.gameHours}h
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-orange-500/12 border border-orange-400/35 text-center">
                      <div className="text-[10px] font-bold uppercase text-orange-300">Páginas Leídas</div>
                      <div className="text-3xl font-black text-white font-mono mt-1">
                        {report.volume.bookPages.toLocaleString("es-ES")}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-blue-500/12 border border-blue-400/35 text-center">
                      <div className="text-[10px] font-bold uppercase text-blue-300">Días de Binge</div>
                      <div className="text-3xl font-black text-white font-mono mt-1">
                        {report.volume.seriesBingeDays}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-purple-500/12 border border-purple-400/35 text-center">
                      <div className="text-[10px] font-bold uppercase text-purple-300">Notas Bitácora</div>
                      <div className="text-3xl font-black text-white font-mono mt-1">
                        {report.diaryNotesCount}
                      </div>
                    </div>
                  </div>
                )}

                {/* Conteo individual por medio */}
                <div className="max-w-4xl mx-auto w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {report.perMedia.map((m) => (
                    <div
                      key={m.mediaType}
                      className="p-3.5 rounded-2xl border bg-slate-950/70"
                      style={{ borderColor: `${m.colorHex}50` }}
                    >
                      <div className="text-xs font-bold uppercase" style={{ color: m.colorHex }}>
                        {m.mediaLabel}
                      </div>
                      <div className="text-2xl font-black text-white mt-0.5">{m.count}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Media: {m.avgScore}/{m.maxScore}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SLIDE: CAMPEÓN GENERAL (ÚNICO CROSS-MEDIA) */}
            {(activeSlide.id === "m-champion" || activeSlide.id === "a-champion") &&
              report.overallChampion && (
                <div className="max-w-3xl mx-auto w-full text-center space-y-6 animate-in fade-in duration-300">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-200 text-xs font-black uppercase tracking-widest">
                    <Crown size={15} className="text-amber-300" />
                    {mode === "monthly"
                      ? "Campeón General del Mes (Cross-Media)"
                      : "Campeón General del Año (Cross-Media)"}
                  </div>

                  <div className="rounded-3xl p-6 md:p-8 border-2 border-amber-400/70 bg-gradient-to-br from-amber-950/45 via-slate-950/90 to-purple-950/35 shadow-[0_0_50px_rgba(251,191,36,0.22)] flex flex-col sm:flex-row items-center gap-7 text-left">
                    {report.overallChampion.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={report.overallChampion.posterUrl}
                        alt={report.overallChampion.title}
                        className="w-40 h-56 rounded-2xl object-cover border-2 border-amber-400 shadow-2xl shrink-0"
                      />
                    ) : (
                      <div className="w-40 h-56 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shrink-0">
                        <Crown size={44} />
                      </div>
                    )}

                    <div className="space-y-3 min-w-0">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-black uppercase border"
                        style={{
                          backgroundColor: `${report.overallChampion.colorHex}25`,
                          borderColor: `${report.overallChampion.colorHex}65`,
                          color: "#fff",
                        }}
                      >
                        {report.overallChampion.mediaLabel}
                      </span>

                      <h2 className="text-3xl md:text-4xl font-black text-white leading-tight">
                        {report.overallChampion.title}
                      </h2>

                      {report.overallChampion.subtitle && (
                        <p className="text-sm text-slate-300">{report.overallChampion.subtitle}</p>
                      )}

                      <div className="flex items-baseline gap-3 pt-1">
                        <span
                          className="font-mono font-black text-5xl"
                          style={{
                            color: getColorForScore(
                              report.overallChampion.score,
                              report.overallChampion.maxScore
                            ),
                          }}
                        >
                          {report.overallChampion.score}
                        </span>
                        <span className="font-mono text-lg text-slate-400">
                          /{report.overallChampion.maxScore} pts
                        </span>
                      </div>

                      <Link
                        href={report.overallChampion.rateUrl}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-white pt-1"
                      >
                        Abrir ficha completa <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

            {/* SLIDE MENSUAL: GANADORES INDIVIDUALES POR MEDIO (COMPACTO) */}
            {activeSlide.id === "m-winners" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-purple-300">
                    Individual por Medio · Sin Mezclar
                  </span>
                  <h2 className="text-3xl font-black text-white mt-1">
                    Lo Mejor de Cada Medio en {report.periodTitle}
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {report.perMedia.map((m) => (
                    <Link
                      key={m.mediaType}
                      href={m.winner.rateUrl}
                      className="rounded-2xl p-4 border bg-slate-950/80 hover:scale-[1.02] transition-all flex items-center gap-4 group"
                      style={{
                        borderColor: `${m.colorHex}55`,
                        background: `linear-gradient(150deg, ${m.colorHex}1c 0%, rgba(7,10,20,0.9) 65%)`,
                      }}
                    >
                      {m.winner.posterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.winner.posterUrl}
                          alt={m.winner.title}
                          className="w-16 h-24 rounded-xl object-cover border border-white/20 shrink-0"
                        />
                      ) : (
                        <div
                          className="w-16 h-24 rounded-xl flex items-center justify-center font-black text-xs shrink-0"
                          style={{ backgroundColor: `${m.colorHex}25`, color: m.colorHex }}
                        >
                          {m.mediaLabel.slice(0, 3).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[10px] font-black uppercase tracking-wider" style={{ color: m.colorHex }}>
                          🥇 Mejor en {m.mediaLabel} ({m.count})
                        </div>
                        <h3 className="font-black text-white text-base line-clamp-2 group-hover:text-cyan-200">
                          {m.winner.title}
                        </h3>
                        <div className="font-mono font-black text-lg" style={{ color: getColorForScore(m.winner.score, m.winner.maxScore) }}>
                          {m.winner.score}
                          <span className="text-xs text-slate-400 font-normal">/{m.winner.maxScore}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* SLIDE ANUAL: PODIOS INDIVIDUALES POR MEDIO (TOP 3 SEPARADO POR MEDIO) */}
            {activeSlide.id === "a-podiums" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                    Rankings Individuales · 100% Separados por Medio
                  </span>
                  <h2 className="text-3xl font-black text-white mt-1">
                    Podios por Medio en {report.year}
                  </h2>
                </div>

                {/* Selector de medio individual */}
                <div className="flex flex-wrap justify-center gap-2">
                  {report.perMedia.map((m) => {
                    const active = activeMediaBreakdown?.mediaType === m.mediaType;
                    return (
                      <button
                        key={m.mediaType}
                        type="button"
                        onClick={() => setSelectedMediaTab(m.mediaType)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: `${m.colorHex}2e`,
                                borderColor: m.colorHex,
                                color: "#ffffff",
                                boxShadow: `0 0 15px ${m.colorHex}35`,
                              }
                            : {
                                backgroundColor: "rgba(15,23,42,0.75)",
                                borderColor: "rgba(255,255,255,0.1)",
                                color: "#cbd5e1",
                              }
                        }
                      >
                        {m.mediaLabel} ({m.count})
                      </button>
                    );
                  })}
                </div>

                {activeMediaBreakdown && (
                  <div className="max-w-4xl mx-auto w-full space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-300">
                      <span>
                        Promedio en <strong style={{ color: activeMediaBreakdown.colorHex }}>{activeMediaBreakdown.mediaLabel}</strong>:{" "}
                        <strong className="font-mono text-white">
                          {activeMediaBreakdown.avgScore}/{activeMediaBreakdown.maxScore}
                        </strong>
                      </span>
                      {activeMediaBreakdown.extraVolumeLabel && (
                        <span className="font-mono text-cyan-300 font-bold">
                          {activeMediaBreakdown.extraVolumeLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {activeMediaBreakdown.topWorks.map((w, idx) => {
                        const medal = idx === 0 ? "🥇 #1" : idx === 1 ? "🥈 #2" : "🥉 #3";
                        return (
                          <Link
                            key={w.uid}
                            href={w.rateUrl}
                            className={`rounded-2xl p-4 border flex flex-col gap-3 transition-all hover:scale-[1.02] ${
                              idx === 0
                                ? "bg-amber-400/10 border-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.16)]"
                                : "bg-slate-950/80 border-white/15"
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-black">
                              <span className={idx === 0 ? "text-amber-300" : "text-slate-300"}>
                                {medal}
                              </span>
                              <span
                                className="font-mono text-base"
                                style={{ color: getColorForScore(w.score, w.maxScore) }}
                              >
                                {w.score}/{w.maxScore}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              {w.posterUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={w.posterUrl}
                                  alt={w.title}
                                  className="w-16 h-24 rounded-xl object-cover border border-white/15 shrink-0"
                                />
                              ) : (
                                <div className="w-16 h-24 rounded-xl bg-slate-900 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <h3 className="font-black text-white text-sm line-clamp-3">
                                  {w.title}
                                </h3>
                                {w.subtitle && (
                                  <p className="text-[11px] text-slate-400 truncate mt-1">
                                    {w.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SLIDE ANUAL: RITMO MENSUAL & MES MÁS INTENSO */}
            {activeSlide.id === "a-months" && (
              <div className="space-y-6 max-w-4xl mx-auto w-full animate-in fade-in duration-300">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
                      <BarChart3 size={14} /> Ritmo Mes a Mes ({report.year})
                    </span>
                    <h2 className="text-3xl font-black text-white mt-0.5">
                      Tu Actividad a lo Largo del Año
                    </h2>
                  </div>

                  <select
                    value={monthChartMedia}
                    onChange={(e) => setMonthChartMedia(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
                  >
                    <option value="all">Total de obras ({report.totalWorks})</option>
                    {report.perMedia.map((m) => (
                      <option key={m.mediaType} value={m.mediaLabel}>
                        Solo {m.mediaLabel} ({m.count})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Barras de los 12 meses */}
                <div className="rounded-2xl p-5 bg-slate-950/75 border border-white/10">
                  <div className="grid grid-cols-12 gap-2 items-end h-48">
                    {monthChartValues.map((m) => {
                      const pct = Math.max(4, Math.round((m.displayCount / maxMonthCount) * 100));
                      const isPeak = m.displayCount === maxMonthCount && m.displayCount > 0;
                      return (
                        <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="font-mono text-[10px] font-bold text-slate-300">
                            {m.displayCount > 0 ? m.displayCount : ""}
                          </span>
                          <div
                            className={`w-full rounded-t-lg transition-all ${
                              isPeak
                                ? "bg-gradient-to-t from-pink-500 to-amber-400 shadow-[0_0_16px_rgba(236,72,153,0.45)]"
                                : m.displayCount > 0
                                ? "bg-gradient-to-t from-indigo-600 to-cyan-400/85"
                                : "bg-white/5"
                            }`}
                            style={{ height: `${m.displayCount > 0 ? pct : 4}%` }}
                          />
                          <span className="text-[10px] font-bold text-slate-400">{m.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Meses destacados */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-pink-500/12 border border-pink-400/35">
                    <div className="text-[10px] font-bold uppercase text-pink-300 flex items-center gap-1">
                      <Flame size={12} /> Mes Más Intenso
                    </div>
                    <div className="text-2xl font-black text-white mt-1">
                      {report.busiestMonth ? report.busiestMonth.label : "—"}
                    </div>
                    <div className="text-xs text-slate-300">
                      {report.busiestMonth ? `${report.busiestMonth.count} obras valoradas` : ""}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-400/35">
                    <div className="text-[10px] font-bold uppercase text-emerald-300">
                      Mes Más Generoso
                    </div>
                    <div className="text-2xl font-black text-white mt-1">
                      {report.generousMonth ? report.generousMonth.label : "—"}
                    </div>
                    <div className="text-xs text-slate-300 font-mono">
                      {report.generousMonth ? `Media ${report.generousMonth.avgNormalized}/1000` : "Requiere ≥ 2 obras"}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-500/12 border border-rose-400/35">
                    <div className="text-[10px] font-bold uppercase text-rose-300">
                      Mes Más Exigente
                    </div>
                    <div className="text-2xl font-black text-white mt-1">
                      {report.strictestMonth ? report.strictestMonth.label : "—"}
                    </div>
                    <div className="text-xs text-slate-300 font-mono">
                      {report.strictestMonth ? `Media ${report.strictestMonth.avgNormalized}/1000` : "Requiere ≥ 2 obras"}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SLIDE ANUAL: PREMIOS ESPECIALES INDIVIDUALES POR MEDIO (OBRA DEL AÑO, JOYA OCULTA, DECEPCIÓN) */}
            {activeSlide.id === "a-awards" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-300 flex items-center justify-center gap-1.5">
                    <Award size={14} /> Premios Individuales por Medio
                  </span>
                  <h2 className="text-3xl font-black text-white mt-1">
                    Obra del Año, Joya Oculta & Mayor Decepción
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {report.perMedia.map((m) => (
                    <div
                      key={m.mediaType}
                      className="rounded-2xl p-5 border bg-slate-950/80 space-y-3"
                      style={{ borderColor: `${m.colorHex}50` }}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <span className="font-black text-sm uppercase tracking-wider" style={{ color: m.colorHex }}>
                          {m.mediaLabel}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {m.count} obras · Media {m.avgScore}/{m.maxScore}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs">
                        <Link
                          href={m.winner.rateUrl}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30 hover:bg-amber-400/15"
                        >
                          <span className="text-amber-200 font-bold shrink-0">🏆 Obra del Año</span>
                          <span className="font-black text-white truncate">{m.winner.title}</span>
                          <span className="font-mono font-black text-amber-300 shrink-0">
                            {m.winner.score}/{m.maxScore}
                          </span>
                        </Link>

                        {m.hiddenGem && (
                          <Link
                            href={m.hiddenGem.rateUrl}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-cyan-400/10 border border-cyan-400/30 hover:bg-cyan-400/15"
                          >
                            <span className="text-cyan-200 font-bold shrink-0 inline-flex items-center gap-1">
                              <Gem size={12} /> Joya Oculta
                            </span>
                            <span className="font-bold text-white truncate">{m.hiddenGem.title}</span>
                            <span className="font-mono font-black text-cyan-300 shrink-0">
                              {m.hiddenGem.score}/{m.maxScore}
                            </span>
                          </Link>
                        )}

                        {m.disappointment && (
                          <Link
                            href={m.disappointment.rateUrl}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-400/30 hover:bg-rose-500/15"
                          >
                            <span className="text-rose-200 font-bold shrink-0">💔 Decepción</span>
                            <span className="font-bold text-white truncate">{m.disappointment.title}</span>
                            <span className="font-mono font-black text-rose-300 shrink-0">
                              {m.disappointment.score}/{m.maxScore}
                            </span>
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SLIDE ANUAL: CREADORES & ARTISTAS FAVORITOS INDIVIDUALES POR MEDIO */}
            {activeSlide.id === "a-creators" && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="text-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-purple-300 flex items-center justify-center gap-1.5">
                    <UserCheck size={14} /> Creadores Favoritos por Medio
                  </span>
                  <h2 className="text-3xl font-black text-white mt-1">
                    Quienes Dominaron Tu {report.year}
                  </h2>
                </div>

                {report.perMedia.filter((m) => m.topCreator).length === 0 ? (
                  <p className="text-center text-sm text-slate-400">
                    No se encontraron metadatos suficientes de creadores en este año.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
                    {report.perMedia
                      .filter((m) => m.topCreator)
                      .map((m) => (
                        <div
                          key={m.mediaType}
                          className="rounded-2xl p-5 border bg-slate-950/80 space-y-2"
                          style={{
                            borderColor: `${m.colorHex}55`,
                            background: `linear-gradient(155deg, ${m.colorHex}1c 0%, rgba(10,14,28,0.92) 65%)`,
                          }}
                        >
                          <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: m.colorHex }}>
                            Top en {m.mediaLabel}
                          </div>
                          <div className="text-xl font-black text-white truncate">
                            {m.topCreator!.name}
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                            <span>
                              <strong className="font-mono text-white">{m.topCreator!.count}</strong>{" "}
                              {m.topCreator!.count === 1 ? "obra" : "obras"}
                            </span>
                            <span className="font-mono font-bold text-amber-300">
                              Media {m.topCreator!.avgScore}/{m.maxScore}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* SLIDE: ARQUETIPO CRÍTICO & COMPARATIVA CONTRA PERIODO ANTERIOR */}
            {(activeSlide.id === "m-archetype" || activeSlide.id === "a-archetype") && (
              <div className="max-w-3xl mx-auto w-full space-y-6 text-center animate-in fade-in duration-300">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-widest text-slate-200">
                  <Dna size={14} style={{ color: report.archetype.accent }} />
                  Tu Arquetipo Crítico · {report.periodTitle}
                </div>

                <div
                  className="rounded-3xl p-8 border-2 space-y-3 shadow-2xl"
                  style={{
                    borderColor: `${report.archetype.accent}80`,
                    background: `radial-gradient(circle at top, ${report.archetype.accent}24, rgba(8,11,24,0.95) 70%)`,
                  }}
                >
                  <div className="text-6xl">{report.archetype.emoji}</div>
                  <h2 className="text-3xl md:text-4xl font-black text-white">
                    {report.archetype.title}
                  </h2>
                  <p className="text-sm md:text-base text-slate-300 max-w-xl mx-auto">
                    {report.archetype.description}
                  </p>

                  <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg mx-auto">
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[10px] uppercase text-slate-400">Media</div>
                      <div className="text-xl font-black font-mono text-white">
                        {report.avgNormalized}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[10px] uppercase text-slate-400">Obras +850</div>
                      <div className="text-xl font-black font-mono text-amber-300">
                        {report.masterpiecePct}%
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[10px] uppercase text-slate-400">Desv. Est.</div>
                      <div className="text-xl font-black font-mono text-cyan-300">
                        ±{report.stdDevNormalized}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Comparativa contra el periodo anterior */}
                {report.comparisonPrev.prevCount > 0 && (
                  <div className="rounded-2xl p-4 bg-slate-950/75 border border-white/10 flex flex-wrap items-center justify-center gap-6 text-xs">
                    <span className="text-slate-400 font-semibold">
                      Comparativa vs. {report.prevPeriodTitle}:
                    </span>
                    <span
                      className={`font-mono font-bold inline-flex items-center gap-1 ${
                        report.comparisonPrev.countDelta >= 0 ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {report.comparisonPrev.countDelta >= 0 ? (
                        <TrendingUp size={13} />
                      ) : (
                        <TrendingDown size={13} />
                      )}
                      {report.comparisonPrev.countDelta >= 0 ? "+" : ""}
                      {report.comparisonPrev.countDelta} obras
                    </span>
                    {report.comparisonPrev.avgDelta !== null && (
                      <span
                        className={`font-mono font-bold ${
                          report.comparisonPrev.avgDelta >= 0 ? "text-cyan-300" : "text-amber-300"
                        }`}
                      >
                        Exigencia: {report.comparisonPrev.avgDelta >= 0 ? "+" : ""}
                        {report.comparisonPrev.avgDelta} pts de media
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SLIDE FINAL: TARJETA RESUMEN EXPORTABLE EN PNG HD */}
            {(activeSlide.id === "m-card" || activeSlide.id === "a-card") && (
              <div className="max-w-2xl mx-auto w-full space-y-6 animate-in fade-in duration-300">
                <div className="rounded-3xl p-6 md:p-7 border-2 border-pink-400/50 bg-gradient-to-br from-[#0a0e22] via-[#170f2e] to-[#081322] shadow-2xl space-y-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-widest text-pink-300">
                        Critiq Wrapped {mode === "annual" ? "Anual" : "Mensual"}
                      </div>
                      <h2 className="text-2xl font-black text-white">{report.periodTitle}</h2>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-black font-mono text-cyan-300">
                        {report.totalWorks} obras
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {report.archetype.emoji} {report.archetype.title}
                      </div>
                    </div>
                  </div>

                  {report.overallChampion && (
                    <div className="p-4 rounded-2xl bg-amber-400/12 border border-amber-400/45 flex items-center gap-4">
                      {report.overallChampion.posterUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={report.overallChampion.posterUrl}
                          alt={report.overallChampion.title}
                          className="w-14 h-20 rounded-xl object-cover border border-amber-400"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-black uppercase text-amber-300">
                          🏆 Campeón General (Cross-Media)
                        </div>
                        <div className="font-black text-white text-lg truncate">
                          {report.overallChampion.title}
                        </div>
                        <div className="text-xs text-slate-300">
                          {report.overallChampion.mediaLabel} ·{" "}
                          <strong className="font-mono text-amber-300">
                            {report.overallChampion.score}/{report.overallChampion.maxScore}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Ganadores Individuales por Medio
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {report.perMedia.slice(0, mode === "annual" ? 6 : 4).map((m) => (
                        <div
                          key={m.mediaType}
                          className="p-2.5 rounded-xl bg-slate-950/75 border flex items-center justify-between gap-2 text-xs"
                          style={{ borderColor: `${m.colorHex}45` }}
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase" style={{ color: m.colorHex }}>
                              {m.mediaLabel}
                            </div>
                            <div className="font-bold text-white truncate">{m.winner.title}</div>
                          </div>
                          <span className="font-mono font-black text-slate-200 shrink-0">
                            {m.winner.score}/{m.maxScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportWrappedPng}
                    className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 hover:brightness-110 text-white font-black text-sm inline-flex items-center gap-2 shadow-[0_0_30px_rgba(236,72,153,0.35)] cursor-pointer"
                  >
                    {exporting ? <Loader2 size={17} className="animate-spin" /> : <Download size={17} />}
                    {exporting ? "Renderizando PNG HD..." : "Descargar Tarjeta Wrapped en PNG HD"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
