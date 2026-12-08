export interface WrappedRawWork {
  uid: string;
  mediaType: string;
  externalId: string;
  title: string;
  subtitle?: string | null;
  creator?: string | null;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  score: number;
  maxScore: number;
  normalizedScore: number; // 0-1000 (solo para el Campeón General y métricas de exigencia)
  dateIso: string; // fecha efectiva de consumo (endDate || createdAt)
  year: number;
  month: number; // 1..12
  playtimeHours?: number;
  totalPages?: number;
  bingeDays?: number;
  popularity?: number | null;
}

export interface WrappedMediaBreakdown {
  mediaType: string;
  mediaLabel: string;
  colorHex: string;
  maxScore: number;
  count: number;
  avgScore: number;
  avgNormalized: number;
  topWorks: WrappedRawWork[]; // Top 3 (anual) o Top 1-3 (mensual)
  winner: WrappedRawWork;
  hiddenGem: WrappedRawWork | null; // Solo en Anual (alta nota + menor popularidad o #2/#3 sorpresa)
  disappointment: WrappedRawWork | null; // Menor puntaje del periodo si hay >= 2 obras
  topCreator: { name: string; count: number; avgScore: number } | null;
  extraVolumeLabel: string | null; // ej. "84.5h jugadas", "1,420 páginas", "18 días de binge"
}

export interface WrappedMonthPulse {
  month: number; // 1..12
  label: string;
  totalCount: number;
  avgNormalized: number | null;
  byMedia: Record<string, number>;
}

export interface WrappedArchetype {
  title: string;
  emoji: string;
  description: string;
  accent: string;
}

export interface WrappedReportDTO {
  mode: "monthly" | "annual";
  year: number;
  month?: number; // 1..12 cuando mode === "monthly"
  periodTitle: string;
  prevPeriodTitle: string;
  totalWorks: number;
  avgNormalized: number;
  stdDevNormalized: number;
  masterpieceCount: number; // >= 850 normalizado
  masterpiecePct: number;
  diaryNotesCount: number;
  volume: {
    gameHours: number;
    bookPages: number;
    seriesBingeDays: number;
    moviesCount: number;
    seriesCount: number;
    musicCount: number;
    gamesCount: number;
    booksCount: number;
    customCount: number;
  };
  /** ÚNICO premio Cross-Media: Campeón General del periodo */
  overallChampion: WrappedRawWork | null;
  /** Todo lo demás es estrictamente INDIVIDUAL por medio */
  perMedia: WrappedMediaBreakdown[];
  /** Solo completo en Anual: 12 meses del año */
  monthlySeries: WrappedMonthPulse[];
  busiestMonth: { label: string; count: number } | null;
  strictestMonth: { label: string; avgNormalized: number; count: number } | null;
  generousMonth: { label: string; avgNormalized: number; count: number } | null;
  comparisonPrev: {
    prevCount: number;
    countDelta: number;
    prevAvgNormalized: number | null;
    avgDelta: number | null;
    prevGameHours: number;
    gameHoursDelta: number;
  };
  archetype: WrappedArchetype;
}

export const MONTH_NAMES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const MONTH_SHORT_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function computeArchetype(
  avgNorm: number,
  stdDev: number,
  total: number,
  masterpiecePct: number
): WrappedArchetype {
  if (total === 0) {
    return {
      title: "Lienzo en Blanco",
      emoji: "🌌",
      description: "Aún no hay valoraciones registradas en este periodo.",
      accent: "#94a3b8",
    };
  }
  if (avgNorm >= 820 && masterpiecePct >= 45) {
    return {
      title: "Cazador de Obras Maestras",
      emoji: "👑",
      description: "Tu radar curatorial fue impecable: elegiste casi puro oro durante el periodo.",
      accent: "#fbbf24",
    };
  }
  if (avgNorm <= 640) {
    return {
      title: "Oráculo Implacable",
      emoji: "⚔️",
      description: "Exigencia máxima: aquí nadie se lleva un puntaje alto por caridad.",
      accent: "#f43f5e",
    };
  }
  if (stdDev >= 165) {
    return {
      title: "Crítico Polarizado",
      emoji: "⚡",
      description: "Vives las obras al límite: o te enamoran perdidamente o las destruyes sin piedad.",
      accent: "#a855f7",
    };
  }
  if (total >= 60) {
    return {
      title: "Devorador Cultural",
      emoji: "🔥",
      description: "Ritmo imparable: consumiste y documentaste un volumen monumental de cultura.",
      accent: "#f97316",
    };
  }
  if (avgNorm >= 750) {
    return {
      title: "Entusiasta Refinado",
      emoji: "✨",
      description: "Sabes disfrutar cada experiencia manteniendo un ojo crítico fino y constante.",
      accent: "#22d3ee",
    };
  }
  return {
    title: "Analista Equilibrado",
    emoji: "⚖️",
    description: "Criterio sereno, balanceado y muy consistente a lo largo de todo el periodo.",
    accent: "#38bdf8",
  };
}

function buildPerMediaBreakdowns(
  works: WrappedRawWork[],
  detailed: boolean
): WrappedMediaBreakdown[] {
  const groups = new Map<string, WrappedRawWork[]>();
  for (const w of works) {
    const arr = groups.get(w.mediaType) || [];
    arr.push(w);
    groups.set(w.mediaType, arr);
  }

  const breakdowns: WrappedMediaBreakdown[] = [];

  for (const [mediaType, list] of groups.entries()) {
    const sorted = [...list].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.dateIso.localeCompare(a.dateIso);
    });
    const first = sorted[0];
    const avgScore = Math.round(sorted.reduce((s, x) => s + x.score, 0) / sorted.length);
    const avgNormalized = Math.round(
      sorted.reduce((s, x) => s + x.normalizedScore, 0) / sorted.length
    );

    // Joya oculta (solo en detallado cuando hay >= 3 obras): nota alta (>= 78% de maxScore)
    // excluyendo el #1, priorizando menor popularidad si existe o la 2da/3ra sorpresa
    let hiddenGem: WrappedRawWork | null = null;
    if (detailed && sorted.length >= 3) {
      const strongCandidates = sorted
        .slice(1)
        .filter((w) => w.normalizedScore >= 780);
      if (strongCandidates.length > 0) {
        const withPop = strongCandidates.filter((w) => typeof w.popularity === "number" && w.popularity > 0);
        if (withPop.length > 0) {
          hiddenGem = [...withPop].sort((a, b) => (a.popularity || 9999) - (b.popularity || 9999))[0];
        } else {
          hiddenGem = strongCandidates[strongCandidates.length - 1];
        }
      }
    }

    // Mayor decepción (solo si hay >= 2 obras y la más baja está por debajo de 720 normalizado o es claramente inferior al promedio)
    let disappointment: WrappedRawWork | null = null;
    if (sorted.length >= 2) {
      const lowest = sorted[sorted.length - 1];
      if (lowest.uid !== first.uid && (lowest.normalizedScore < 720 || first.normalizedScore - lowest.normalizedScore >= 120)) {
        disappointment = lowest;
      }
    }

    // Creador / Artista favorito individual de este medio
    let topCreator: { name: string; count: number; avgScore: number } | null = null;
    if (detailed) {
      const creatorMap = new Map<string, { name: string; count: number; sumScore: number }>();
      for (const w of sorted) {
        const cName = (w.creator || "").trim();
        if (!cName || cName === "Desconocido" || cName === "Autor desconocido") continue;
        const key = cName.toLowerCase();
        const prev = creatorMap.get(key);
        if (prev) {
          prev.count += 1;
          prev.sumScore += w.score;
        } else {
          creatorMap.set(key, { name: cName, count: 1, sumScore: w.score });
        }
      }
      const rankedCreators = Array.from(creatorMap.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return b.sumScore / b.count - a.sumScore / a.count;
      });
      if (rankedCreators.length > 0) {
        const top = rankedCreators[0];
        topCreator = {
          name: top.name,
          count: top.count,
          avgScore: Math.round(top.sumScore / top.count),
        };
      }
    }

    // Volumen extra específico del medio
    let extraVolumeLabel: string | null = null;
    if (mediaType === "game") {
      const hrs = sorted.reduce((s, x) => s + (x.playtimeHours || 0), 0);
      if (hrs > 0) extraVolumeLabel = `${hrs.toFixed(1)}h jugadas`;
    } else if (mediaType === "book") {
      const pgs = sorted.reduce((s, x) => s + (x.totalPages || 0), 0);
      if (pgs > 0) extraVolumeLabel = `${pgs.toLocaleString("es-ES")} páginas`;
    } else if (mediaType === "tv") {
      const days = sorted.reduce((s, x) => s + (x.bingeDays || 0), 0);
      if (days > 0) extraVolumeLabel = `${days} días de maratón`;
    }

    breakdowns.push({
      mediaType,
      mediaLabel: first.mediaLabel,
      colorHex: first.colorHex,
      maxScore: first.maxScore,
      count: sorted.length,
      avgScore,
      avgNormalized,
      topWorks: sorted.slice(0, detailed ? 3 : 2),
      winner: first,
      hiddenGem,
      disappointment,
      topCreator,
      extraVolumeLabel,
    });
  }

  return breakdowns.sort((a, b) => b.count - a.count);
}

export function buildWrappedReport(
  allWorks: WrappedRawWork[],
  diaryDates: { year: number; month: number }[],
  mode: "monthly" | "annual",
  year: number,
  month?: number
): WrappedReportDTO {
  const safeMonth = month && month >= 1 && month <= 12 ? month : new Date().getMonth() + 1;

  const currentWorks =
    mode === "monthly"
      ? allWorks.filter((w) => w.year === year && w.month === safeMonth)
      : allWorks.filter((w) => w.year === year);

  const prevYear = mode === "monthly" ? (safeMonth === 1 ? year - 1 : year) : year - 1;
  const prevMonth = mode === "monthly" ? (safeMonth === 1 ? 12 : safeMonth - 1) : undefined;

  const prevWorks =
    mode === "monthly"
      ? allWorks.filter((w) => w.year === prevYear && w.month === prevMonth)
      : allWorks.filter((w) => w.year === prevYear);

  const diaryNotesCount =
    mode === "monthly"
      ? diaryDates.filter((d) => d.year === year && d.month === safeMonth).length
      : diaryDates.filter((d) => d.year === year).length;

  const totalWorks = currentWorks.length;
  const avgNormalized =
    totalWorks > 0
      ? Math.round(currentWorks.reduce((s, w) => s + w.normalizedScore, 0) / totalWorks)
      : 0;

  const variance =
    totalWorks > 1
      ? currentWorks.reduce((s, w) => s + Math.pow(w.normalizedScore - avgNormalized, 2), 0) /
        totalWorks
      : 0;
  const stdDevNormalized = Math.round(Math.sqrt(variance));

  const masterpieceCount = currentWorks.filter((w) => w.normalizedScore >= 850).length;
  const masterpiecePct = totalWorks > 0 ? Math.round((masterpieceCount / totalWorks) * 100) : 0;

  // ÚNICO premio Cross-Media: Campeón General del periodo
  const overallChampion =
    currentWorks.length > 0
      ? [...currentWorks].sort((a, b) => {
          if (b.normalizedScore !== a.normalizedScore) return b.normalizedScore - a.normalizedScore;
          return b.score - a.score;
        })[0]
      : null;

  const perMedia = buildPerMediaBreakdowns(currentWorks, mode === "annual");

  // Volumen
  const gameHours = Number(
    currentWorks.reduce((s, w) => s + (w.playtimeHours || 0), 0).toFixed(1)
  );
  const bookPages = Math.round(
    currentWorks.reduce((s, w) => s + (w.totalPages || 0), 0)
  );
  const seriesBingeDays = Math.round(
    currentWorks.reduce((s, w) => s + (w.bingeDays || 0), 0)
  );

  const volume = {
    gameHours,
    bookPages,
    seriesBingeDays,
    moviesCount: currentWorks.filter((w) => w.mediaType === "movie").length,
    seriesCount: currentWorks.filter((w) => w.mediaType === "tv").length,
    musicCount: currentWorks.filter((w) => w.mediaType === "track").length,
    gamesCount: currentWorks.filter((w) => w.mediaType === "game").length,
    booksCount: currentWorks.filter((w) => w.mediaType === "book").length,
    customCount: currentWorks.filter((w) => w.mediaType.startsWith("custom:")).length,
  };

  // Serie mensual (12 meses para Anual)
  const monthlySeries: WrappedMonthPulse[] = MONTH_SHORT_ES.map((label, idx) => {
    const mNum = idx + 1;
    const inM = allWorks.filter((w) => w.year === year && w.month === mNum);
    const byMedia: Record<string, number> = {};
    for (const w of inM) {
      byMedia[w.mediaLabel] = (byMedia[w.mediaLabel] || 0) + 1;
    }
    return {
      month: mNum,
      label,
      totalCount: inM.length,
      avgNormalized:
        inM.length > 0
          ? Math.round(inM.reduce((s, w) => s + w.normalizedScore, 0) / inM.length)
          : null,
      byMedia,
    };
  });

  const nonEmptyMonths = monthlySeries.filter((m) => m.totalCount > 0);
  const busiest =
    nonEmptyMonths.length > 0
      ? [...nonEmptyMonths].sort((a, b) => b.totalCount - a.totalCount)[0]
      : null;
  const withAvg = nonEmptyMonths.filter((m) => m.avgNormalized !== null && m.totalCount >= 2);
  const strictest =
    withAvg.length > 0
      ? [...withAvg].sort((a, b) => (a.avgNormalized || 0) - (b.avgNormalized || 0))[0]
      : null;
  const generous =
    withAvg.length > 0
      ? [...withAvg].sort((a, b) => (b.avgNormalized || 0) - (a.avgNormalized || 0))[0]
      : null;

  const prevAvg =
    prevWorks.length > 0
      ? Math.round(prevWorks.reduce((s, w) => s + w.normalizedScore, 0) / prevWorks.length)
      : null;
  const prevGameHours = Number(
    prevWorks.reduce((s, w) => s + (w.playtimeHours || 0), 0).toFixed(1)
  );

  const periodTitle =
    mode === "monthly" ? `${MONTH_NAMES_ES[safeMonth - 1]} ${year}` : `Año ${year}`;
  const prevPeriodTitle =
    mode === "monthly" && prevMonth
      ? `${MONTH_NAMES_ES[prevMonth - 1]} ${prevYear}`
      : `Año ${prevYear}`;

  return {
    mode,
    year,
    month: mode === "monthly" ? safeMonth : undefined,
    periodTitle,
    prevPeriodTitle,
    totalWorks,
    avgNormalized,
    stdDevNormalized,
    masterpieceCount,
    masterpiecePct,
    diaryNotesCount,
    volume,
    overallChampion,
    perMedia,
    monthlySeries,
    busiestMonth: busiest
      ? { label: MONTH_NAMES_ES[busiest.month - 1], count: busiest.totalCount }
      : null,
    strictestMonth: strictest
      ? {
          label: MONTH_NAMES_ES[strictest.month - 1],
          avgNormalized: strictest.avgNormalized || 0,
          count: strictest.totalCount,
        }
      : null,
    generousMonth: generous
      ? {
          label: MONTH_NAMES_ES[generous.month - 1],
          avgNormalized: generous.avgNormalized || 0,
          count: generous.totalCount,
        }
      : null,
    comparisonPrev: {
      prevCount: prevWorks.length,
      countDelta: totalWorks - prevWorks.length,
      prevAvgNormalized: prevAvg,
      avgDelta: prevAvg !== null && totalWorks > 0 ? avgNormalized - prevAvg : null,
      prevGameHours,
      gameHoursDelta: Number((gameHours - prevGameHours).toFixed(1)),
    },
    archetype: computeArchetype(avgNormalized, stdDevNormalized, totalWorks, masterpiecePct),
  };
}
