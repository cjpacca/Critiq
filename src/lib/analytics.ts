import {
  BOOK_CATEGORIES,
  GAME_CATEGORIES,
  MOVIE_CATEGORIES,
  MUSIC_CATEGORIES,
  TV_CATEGORIES,
  type Category,
} from "./categories";

export type AnalyticsMediaType = "movie" | "tv" | "game" | "music" | "book";
export type MediaFilter = "all" | AnalyticsMediaType;
export type TimeGranularity = "week" | "month" | "quarter" | "year";

export interface EntityTag {
  name: string;
  kind: "creator" | "genre";
  role: string; // "Director", "Artista", "Estudio", "Género", "Autor", "Creador", "Elenco"
}

export interface AnalyticsRatingItem {
  id: string;
  externalId: string;
  rateType: "movie" | "tv" | "game" | "track" | "book";
  mediaType: AnalyticsMediaType;
  title: string;
  poster: string;
  rawScore: number;
  maxScore: number;
  /** Puntaje normalizado en escala 0..1000 para comparaciones cross-media */
  normalizedScore: number;
  /** ISO date string (endDate || createdAt) */
  dateIso: string;
  createdAtIso: string;
  categoryScores: Record<string, number>;
  entities: EntityTag[];
}

export const MEDIA_LABELS: Record<MediaFilter, string> = {
  all: "Todos los Medios",
  movie: "Películas",
  tv: "Series",
  game: "Videojuegos",
  music: "Música",
  book: "Libros",
};

export const MEDIA_COLORS: Record<AnalyticsMediaType, string> = {
  movie: "#a855f7",
  tv: "#3b82f6",
  game: "#22c55e",
  music: "#eab308",
  book: "#f97316",
};

export function getAnalyticsCategories(mediaType: AnalyticsMediaType): {
  categories: Category[];
  maxScore: number;
} {
  switch (mediaType) {
    case "movie":
      return { categories: MOVIE_CATEGORIES, maxScore: 1000 };
    case "tv":
      return { categories: TV_CATEGORIES, maxScore: 1000 };
    case "game":
      return { categories: GAME_CATEGORIES, maxScore: 1500 };
    case "music":
      return { categories: MUSIC_CATEGORIES, maxScore: 1000 };
    case "book":
      return { categories: BOOK_CATEGORIES, maxScore: 1000 };
  }
}

export function safeParseJson(raw: string | null | undefined): any {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Separa artistas en colaboraciones (ej. "Bizarrap & YSY A", "Feid, Icon")
 * preservando nombres conocidos con & como "Zion & Lennox".
 */
const PRESERVED_AMPERSAND_ARTISTS = new Set([
  "zion & lennox",
  "wisin & yandel",
  "alexis & fido",
  "jowell & randy",
  "simon & garfunkel",
  "hall & oates",
  "florence + the machine",
  "above & beyond",
  "chase & status",
  "earth, wind & fire",
  "king gizzard & the lizard wizard",
  "crosby, stills & nash",
]);

export function splitMusicArtists(artistField: string | null | undefined, rawMeta: any): string[] {
  const names = new Set<string>();

  if (Array.isArray(rawMeta?.artists)) {
    for (const a of rawMeta.artists) {
      const n = typeof a === "string" ? a : a?.name;
      if (n && typeof n === "string") {
        addSplitArtist(n, names);
      }
    }
  }

  if (artistField) {
    addSplitArtist(artistField, names);
  }

  return Array.from(names).filter((n) => n.length > 1 && n.toLowerCase() !== "unknown artist");
}

function addSplitArtist(raw: string, target: Set<string>) {
  const cleaned = raw.trim();
  if (!cleaned) return;
  if (PRESERVED_AMPERSAND_ARTISTS.has(cleaned.toLowerCase())) {
    target.add(cleaned);
    return;
  }
  const parts = cleaned
    .split(/\s*(?:,|&|\/|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\bx\b)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 1);

  if (parts.length === 0) {
    target.add(cleaned);
  } else {
    for (const p of parts) {
      target.add(p);
    }
  }
}

export function splitCommaTags(value: string | null | undefined): string[] {
  if (!value || typeof value !== "string") return [];
  return value
    .split(/[,;/|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

// ============================================================
// 1. CURVA DE CAMPANA Y SEVERIDAD CRÍTICA
// ============================================================

export interface BellCurveBin {
  rangeLabel: string;
  midpoint: number;
  count: number;
  percentage: number;
  normalExpected: number;
  normalizedMidpoint: number; // 0..1000 para color
}

export interface SeverityArchetype {
  title: string;
  subtitle: string;
  description: string;
  badgeColor: string;
}

export interface BellCurveResult {
  scaleMax: number;
  count: number;
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
  masterpieceRate: number; // % >= 85%
  solidRate: number; // % >= 70% y < 85%
  belowHalfRate: number; // % < 50%
  archetype: SeverityArchetype;
  bins: BellCurveBin[];
}

export function computeBellCurveAnalysis(
  items: AnalyticsRatingItem[],
  mediaFilter: MediaFilter
): BellCurveResult {
  const useRawScale = mediaFilter === "game";
  const scaleMax = useRawScale ? 1500 : 1000;
  const binSize = useRawScale ? 75 : 50; // 20 bins exactos
  const numBins = Math.round(scaleMax / binSize);

  const values = items
    .map((i) => (useRawScale ? i.rawScore : i.normalizedScore))
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);

  const n = values.length;
  if (n === 0) {
    return {
      scaleMax,
      count: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      min: 0,
      max: 0,
      masterpieceRate: 0,
      solidRate: 0,
      belowHalfRate: 0,
      archetype: {
        title: "Sin Datos Suficientes",
        subtitle: "Comienza a valorar obras",
        description: "Valora algunas obras en esta categoría para revelar tu curva de severidad.",
        badgeColor: "#9ca3af",
      },
      bins: [],
    };
  }

  const mean = values.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 === 0 ? (values[n / 2 - 1] + values[n / 2]) / 2 : values[Math.floor(n / 2)];
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const min = values[0];
  const max = values[n - 1];

  const masterpieceThreshold = scaleMax * 0.85;
  const solidThreshold = scaleMax * 0.7;
  const halfThreshold = scaleMax * 0.5;

  const masterpieceRate = (values.filter((v) => v >= masterpieceThreshold).length / n) * 100;
  const solidRate =
    (values.filter((v) => v >= solidThreshold && v < masterpieceThreshold).length / n) * 100;
  const belowHalfRate = (values.filter((v) => v < halfThreshold).length / n) * 100;

  const counts = new Array(numBins).fill(0);
  for (const v of values) {
    const idx = Math.min(numBins - 1, Math.max(0, Math.floor(v / binSize)));
    counts[idx]++;
  }

  const effectiveStd = Math.max(stdDev, binSize * 0.6);
  const bins: BellCurveBin[] = counts.map((count, i) => {
    const low = i * binSize;
    const high = (i + 1) * binSize;
    const midpoint = low + binSize / 2;
    const pdf =
      (1 / (effectiveStd * Math.sqrt(2 * Math.PI))) *
      Math.exp(-0.5 * Math.pow((midpoint - mean) / effectiveStd, 2));
    const expected = Number((pdf * n * binSize).toFixed(2));
    return {
      rangeLabel: `${low}`,
      midpoint,
      count,
      percentage: Number(((count / n) * 100).toFixed(1)),
      normalExpected: expected,
      normalizedMidpoint: (midpoint / scaleMax) * 1000,
    };
  });

  // Arquetipo basado en promedio normalizado (0..1000) y dispersión normalizada
  const normMean = (mean / scaleMax) * 1000;
  const normStd = (stdDev / scaleMax) * 1000;
  const archetype = classifySeverityArchetype(normMean, normStd, masterpieceRate);

  return {
    scaleMax,
    count: n,
    mean: Math.round(mean),
    median: Math.round(median),
    stdDev: Math.round(stdDev),
    min: Math.round(min),
    max: Math.round(max),
    masterpieceRate: Number(masterpieceRate.toFixed(1)),
    solidRate: Number(solidRate.toFixed(1)),
    belowHalfRate: Number(belowHalfRate.toFixed(1)),
    archetype,
    bins,
  };
}

function classifySeverityArchetype(
  normMean: number,
  normStd: number,
  masterpieceRate: number
): SeverityArchetype {
  if (normMean < 580) {
    return {
      title: "El Juez Implacable",
      subtitle: "Exigencia extrema · Escala estricta",
      description:
        "No regalas puntos. Superar los 800 contigo es un logro reservado para obras verdaderamente excepcionales.",
      badgeColor: "#ef4444",
    };
  }
  if (normMean < 680 && normStd >= 145) {
    return {
      title: "El Purista Polarizado",
      subtitle: "Sin medias tintas · Alta amplitud",
      description:
        "Usas toda la escala sin miedo: premias con entusiasmo lo que te conquista y castigas con firmeza lo que te decepciona.",
      badgeColor: "#a855f7",
    };
  }
  if (normMean >= 680 && normMean < 780 && normStd < 120) {
    return {
      title: "El Analista Calibrado",
      subtitle: "Criterio quirúrgico · Alta consistencia",
      description:
        "Mantienes una campana muy estable y coherente. Tus diferencias de 20 o 30 puntos reflejan matices reales.",
      badgeColor: "#3b82f6",
    };
  }
  if (normMean >= 780 && masterpieceRate >= 28) {
    return {
      title: "El Coleccionista de Joyas",
      subtitle: "Curaduría fina · Alto disfrute",
      description:
        "Tu promedio alto revela que sabes elegir muy bien qué consumir y valoras intensamente las obras que conectan contigo.",
      badgeColor: "#22c55e",
    };
  }
  if (normMean >= 750) {
    return {
      title: "El Sibarita Entusiasta",
      subtitle: "Mirada generosa · Alta apreciación",
      description:
        "Tiendes a destacar las virtudes de cada obra, concentrando tus calificaciones en el cuadrante superior de la tabla.",
      badgeColor: "#00e5ff",
    };
  }
  return {
    title: "El Crítico Equilibrado",
    subtitle: "Balance natural · Criterio versátil",
    description:
      "Distribuyes tus notas de forma orgánica alrededor de una vara saludable, diferenciando claramente lo bueno de lo brillante.",
    badgeColor: "#eab308",
  };
}

// ============================================================
// 2. CORRELACIÓN DE CATEGORÍAS ("QUÉ DECIDE REALMENTE TU NOTA")
// ============================================================

export interface CategoryCorrelationRow {
  id: string;
  label: string;
  maxPoints: number;
  theoreticalWeightPct: number;
  realImpactPct: number;
  /** Correlación de Pearson con el puntaje total */
  pearsonTotal: number;
  /** Correlación de Pearson con el resto del puntaje (sin auto-correlación mecánica) */
  pearsonRest: number;
  avgPct: number;
  masterpieceAvgPct: number | null;
  lowAvgPct: number | null;
  /** Diferencia en puntos porcentuales entre impacto real y peso teórico */
  weightDelta: number;
}

export interface CategoryCorrelationResult {
  mediaType: AnalyticsMediaType;
  sampleSize: number;
  rows: CategoryCorrelationRow[];
  topDriver: CategoryCorrelationRow | null;
  leastDriver: CategoryCorrelationRow | null;
  insightText: string;
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return 0;
  return num / den;
}

export function computeCategoryCorrelations(
  items: AnalyticsRatingItem[],
  mediaType: AnalyticsMediaType
): CategoryCorrelationResult {
  const filtered = items.filter((i) => i.mediaType === mediaType);
  const { categories, maxScore } = getAnalyticsCategories(mediaType);
  const n = filtered.length;

  if (n < 3) {
    return {
      mediaType,
      sampleSize: n,
      rows: categories.map((cat) => ({
        id: cat.id,
        label: cat.label,
        maxPoints: cat.max,
        theoreticalWeightPct: Number(((cat.max / maxScore) * 100).toFixed(1)),
        realImpactPct: Number(((cat.max / maxScore) * 100).toFixed(1)),
        pearsonTotal: 0,
        pearsonRest: 0,
        avgPct:
          n > 0
            ? Number(
                (
                  (filtered.reduce((acc, item) => acc + (item.categoryScores[cat.id] ?? 0), 0) /
                    n /
                    cat.max) *
                  100
                ).toFixed(1)
              )
            : 0,
        masterpieceAvgPct: null,
        lowAvgPct: null,
        weightDelta: 0,
      })),
      topDriver: null,
      leastDriver: null,
      insightText: `Necesitas al menos 3 valoraciones en ${MEDIA_LABELS[mediaType]} para calcular correlaciones estadísticas confiables (actualmente tienes ${n}).`,
    };
  }

  const totals = filtered.map((i) => i.rawScore);
  const masterpieceItems = filtered.filter((i) => i.normalizedScore >= 850);
  const lowItems = filtered.filter((i) => i.normalizedScore < 700);

  const rawRows = categories.map((cat) => {
    const catVals = filtered.map((i) => i.categoryScores[cat.id] ?? 0);
    const restVals = filtered.map((i) => i.rawScore - (i.categoryScores[cat.id] ?? 0));

    const pearsonTotal = pearsonCorrelation(catVals, totals);
    const pearsonRest = pearsonCorrelation(catVals, restVals);
    const avgPct = (catVals.reduce((a, b) => a + b, 0) / n / cat.max) * 100;

    const masterpieceAvgPct =
      masterpieceItems.length > 0
        ? (masterpieceItems.reduce((acc, i) => acc + (i.categoryScores[cat.id] ?? 0), 0) /
            masterpieceItems.length /
            cat.max) *
          100
        : null;

    const lowAvgPct =
      lowItems.length > 0
        ? (lowItems.reduce((acc, i) => acc + (i.categoryScores[cat.id] ?? 0), 0) /
            lowItems.length /
            cat.max) *
          100
        : null;

    const theoreticalWeightPct = (cat.max / maxScore) * 100;
    // Usamos el positivo de pearsonTotal ponderado con pearsonRest para medir influencia real
    const rawInfluence = Math.max(0, pearsonTotal * 0.6 + Math.max(0, pearsonRest) * 0.4);

    return {
      id: cat.id,
      label: cat.label,
      maxPoints: cat.max,
      theoreticalWeightPct,
      pearsonTotal,
      pearsonRest,
      avgPct,
      masterpieceAvgPct,
      lowAvgPct,
      rawInfluence,
    };
  });

  const sumInfluence = rawRows.reduce((acc, r) => acc + r.rawInfluence, 0) || 1;

  const rows: CategoryCorrelationRow[] = rawRows
    .map((r) => {
      const realImpactPct = (r.rawInfluence / sumInfluence) * 100;
      return {
        id: r.id,
        label: r.label,
        maxPoints: r.maxPoints,
        theoreticalWeightPct: Number(r.theoreticalWeightPct.toFixed(1)),
        realImpactPct: Number(realImpactPct.toFixed(1)),
        pearsonTotal: Number(r.pearsonTotal.toFixed(2)),
        pearsonRest: Number(r.pearsonRest.toFixed(2)),
        avgPct: Number(r.avgPct.toFixed(1)),
        masterpieceAvgPct: r.masterpieceAvgPct !== null ? Number(r.masterpieceAvgPct.toFixed(1)) : null,
        lowAvgPct: r.lowAvgPct !== null ? Number(r.lowAvgPct.toFixed(1)) : null,
        weightDelta: Number((realImpactPct - r.theoreticalWeightPct).toFixed(1)),
      };
    })
    .sort((a, b) => b.pearsonTotal - a.pearsonTotal);

  const topDriver = rows[0] || null;
  const leastDriver = rows[rows.length - 1] || null;

  let insightText = "";
  if (topDriver && leastDriver) {
    insightText = `En ${MEDIA_LABELS[mediaType]}, el factor que más decide tu nota final es "${topDriver.label}" (r = ${topDriver.pearsonTotal.toFixed(2)}, peso real ${topDriver.realImpactPct}% vs. ${topDriver.theoreticalWeightPct}% teórico). En el extremo opuesto, "${leastDriver.label}" (r = ${leastDriver.pearsonTotal.toFixed(2)}) es la categoría que menos altera tu veredicto.`;
  }

  return {
    mediaType,
    sampleSize: n,
    rows,
    topDriver,
    leastDriver,
    insightText,
  };
}

// ============================================================
// 3. INFLACIÓN TEMPORAL (SEMANAL / MENSUAL / TRIMESTRAL / ANUAL)
// ============================================================

export interface TemporalBucket {
  key: string;
  label: string;
  count: number;
  avgScore: number;
  medianScore: number;
  trendScore: number;
  masterpieceRate: number;
}

export interface TemporalInflationResult {
  granularity: TimeGranularity;
  scaleMax: number;
  buckets: TemporalBucket[];
  slopePerPeriod: number;
  totalDelta: number;
  verdict: "inflation" | "deflation" | "stable" | "insufficient";
  verdictLabel: string;
  verdictDescription: string;
}

const MONTH_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function getIsoWeekKey(d: Date): { key: string; label: string } {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const yr = date.getUTCFullYear();
  const key = `${yr}-W${String(weekNo).padStart(2, "0")}`;
  // Fecha inicio aproximada para label amigable
  const label = `S${weekNo} ${MONTH_SHORT[d.getUTCMonth()]}`;
  return { key, label };
}

function getBucketInfo(iso: string, granularity: TimeGranularity): { key: string; label: string } {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { key: "unknown", label: "Sin fecha" };
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();

  if (granularity === "year") {
    return { key: `${y}`, label: `${y}` };
  }
  if (granularity === "quarter") {
    const q = Math.floor(m / 3) + 1;
    return { key: `${y}-Q${q}`, label: `Q${q} ${y}` };
  }
  if (granularity === "week") {
    return getIsoWeekKey(d);
  }
  // month
  return {
    key: `${y}-${String(m + 1).padStart(2, "0")}`,
    label: `${MONTH_SHORT[m]} ${String(y).slice(2)}`,
  };
}

export function computeTemporalInflation(
  items: AnalyticsRatingItem[],
  granularity: TimeGranularity,
  mediaFilter: MediaFilter
): TemporalInflationResult {
  const useRawScale = mediaFilter === "game";
  const scaleMax = useRawScale ? 1500 : 1000;

  const grouped = new Map<string, { label: string; scores: number[] }>();
  for (const item of items) {
    const { key, label } = getBucketInfo(item.dateIso, granularity);
    if (key === "unknown") continue;
    const score = useRawScale ? item.rawScore : item.normalizedScore;
    if (!grouped.has(key)) {
      grouped.set(key, { label, scores: [] });
    }
    grouped.get(key)!.scores.push(score);
  }

  const sortedEntries = Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b));
  const rawBuckets = sortedEntries.map(([key, { label, scores }]) => {
    const sorted = [...scores].sort((a, b) => a - b);
    const count = sorted.length;
    const avgScore = sorted.reduce((a, b) => a + b, 0) / count;
    const medianScore =
      count % 2 === 0
        ? (sorted[count / 2 - 1] + sorted[count / 2]) / 2
        : sorted[Math.floor(count / 2)];
    const masterpieceRate = (sorted.filter((v) => v >= scaleMax * 0.85).length / count) * 100;
    return {
      key,
      label,
      count,
      avgScore: Math.round(avgScore),
      medianScore: Math.round(medianScore),
      masterpieceRate: Number(masterpieceRate.toFixed(1)),
    };
  });

  // Regresión lineal simple sobre (index, avgScore)
  const k = rawBuckets.length;
  let slope = 0;
  let intercept = k > 0 ? rawBuckets[0].avgScore : 0;

  if (k >= 2) {
    const meanX = (k - 1) / 2;
    const meanY = rawBuckets.reduce((a, b) => a + b.avgScore, 0) / k;
    let num = 0;
    let den = 0;
    for (let i = 0; i < k; i++) {
      num += (i - meanX) * (rawBuckets[i].avgScore - meanY);
      den += (i - meanX) * (i - meanX);
    }
    slope = den === 0 ? 0 : num / den;
    intercept = meanY - slope * meanX;
  }

  const buckets: TemporalBucket[] = rawBuckets.map((b, i) => ({
    ...b,
    trendScore: Math.round(intercept + slope * i),
  }));

  const totalDelta = k >= 2 ? Math.round(slope * (k - 1)) : 0;
  const periodName =
    granularity === "week"
      ? "semana"
      : granularity === "month"
      ? "mes"
      : granularity === "quarter"
      ? "trimestre"
      : "año";

  let verdict: TemporalInflationResult["verdict"] = "insufficient";
  let verdictLabel = "Historial en construcción";
  let verdictDescription =
    "Necesitas al menos 2 periodos con actividad para detectar inflación o rigor temporal. Prueba cambiar la granularidad a Semanal o Mensual.";

  if (k >= 2) {
    const threshold = scaleMax * 0.015; // 15 pts en escala 1000
    if (totalDelta > threshold) {
      verdict = "inflation";
      verdictLabel = `Inflación de Notas (+${totalDelta} pts)`;
      verdictDescription = `Tu promedio tiende a subir ~${Math.round(slope)} pts por ${periodName}. Puede significar que te estás volviendo más generoso o que estás filtrando mejor lo que eliges consumir.`;
    } else if (totalDelta < -threshold) {
      verdict = "deflation";
      verdictLabel = `Mayor Rigor Crítico (${totalDelta} pts)`;
      verdictDescription = `Tu promedio tiende a bajar ~${Math.abs(Math.round(slope))} pts por ${periodName}. Tu exigencia está aumentando conforme amplías tu archivo de referencias.`;
    } else {
      verdict = "stable";
      verdictLabel = "Criterio Estable";
      verdictDescription = `Tu nota promedio apenas varía (${totalDelta >= 0 ? "+" : ""}${totalDelta} pts acumulados). Tu escala interna se mantiene notablemente consistente.`;
    }
  }

  return {
    granularity,
    scaleMax,
    buckets,
    slopePerPeriod: Number(slope.toFixed(1)),
    totalDelta,
    verdict,
    verdictLabel,
    verdictDescription,
  };
}

// ============================================================
// 4. CONSTELACIÓN DE CREADORES Y GÉNEROS
// ============================================================

export interface ConstellationWorkRef {
  id: string;
  externalId: string;
  rateType: AnalyticsRatingItem["rateType"];
  mediaType: AnalyticsMediaType;
  title: string;
  poster: string;
  rawScore: number;
  maxScore: number;
  normalizedScore: number;
}

export interface ConstellationNode {
  id: string;
  name: string;
  kind: "creator" | "genre";
  role: string;
  mediaTypes: AnalyticsMediaType[];
  count: number;
  avgScore: number; // normalizado 0..1000
  bestWork: ConstellationWorkRef;
  works: ConstellationWorkRef[];
  // Coordenadas normalizadas en el canvas SVG (0..1000 x 0..600)
  x: number;
  y: number;
  radius: number;
}

export interface ConstellationEdge {
  source: string;
  target: string;
  weight: number; // obras compartidas
  sharedTitles: string[];
}

export interface ConstellationResult {
  allEntities: ConstellationNode[];
  graphNodes: ConstellationNode[];
  graphEdges: ConstellationEdge[];
}

/**
 * Layout determinístico de fuerzas ligeras para posicionar la constelación en un lienzo 1000×580
 * sin librerías pesadas y sin saltos aleatorios entre renders.
 */
function layoutConstellationNodes(
  nodes: Omit<ConstellationNode, "x" | "y" | "radius">[],
  edges: ConstellationEdge[]
): ConstellationNode[] {
  const W = 1000;
  const H = 580;
  const cx = W / 2;
  const cy = H / 2;
  const n = nodes.length;
  if (n === 0) return [];

  const maxCount = Math.max(...nodes.map((nd) => nd.count), 1);

  // Posición inicial en espiral áurea determinística
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const positioned: ConstellationNode[] = nodes.map((nd, idx) => {
    const rNorm = Math.sqrt((idx + 0.5) / n);
    const angle = idx * goldenAngle;
    const radius = 11 + Math.min(20, Math.sqrt(nd.count / maxCount) * 20);
    return {
      ...nd,
      x: cx + Math.cos(angle) * rNorm * (W * 0.38),
      y: cy + Math.sin(angle) * rNorm * (H * 0.38),
      radius,
    };
  });

  const indexById = new Map(positioned.map((p, idx) => [p.id, idx]));

  // 70 iteraciones de relajación de fuerzas (repulsión + atracción por aristas + gravedad al centro)
  for (let iter = 0; iter < 70; iter++) {
    const fx = new Array(n).fill(0);
    const fy = new Array(n).fill(0);

    // Repulsión entre pares
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = positioned[i].x - positioned[j].x;
        const dy = positioned[i].y - positioned[j].y;
        const distSq = dx * dx + dy * dy + 0.01;
        const dist = Math.sqrt(distSq);
        const minDist = positioned[i].radius + positioned[j].radius + 44;
        const force = dist < minDist ? (minDist - dist) * 0.35 : 2200 / distSq;
        const ux = dx / dist;
        const uy = dy / dist;
        fx[i] += ux * force;
        fy[i] += uy * force;
        fx[j] -= ux * force;
        fy[j] -= uy * force;
      }
    }

    // Atracción a lo largo de aristas
    for (const edge of edges) {
      const si = indexById.get(edge.source);
      const ti = indexById.get(edge.target);
      if (si === undefined || ti === undefined) continue;
      const dx = positioned[ti].x - positioned[si].x;
      const dy = positioned[ti].y - positioned[si].y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetDist = 115;
      const pull = (dist - targetDist) * 0.045 * Math.min(2.5, 1 + edge.weight * 0.25);
      const ux = dx / dist;
      const uy = dy / dist;
      fx[si] += ux * pull;
      fy[si] += uy * pull;
      fx[ti] -= ux * pull;
      fy[ti] -= uy * pull;
    }

    // Gravedad suave al centro y límites del canvas
    const damping = 0.65 * (1 - iter / 90);
    for (let i = 0; i < n; i++) {
      fx[i] += (cx - positioned[i].x) * 0.018;
      fy[i] += (cy - positioned[i].y) * 0.025;
      positioned[i].x = Math.max(
        positioned[i].radius + 36,
        Math.min(W - positioned[i].radius - 36, positioned[i].x + fx[i] * damping)
      );
      positioned[i].y = Math.max(
        positioned[i].radius + 30,
        Math.min(H - positioned[i].radius - 34, positioned[i].y + fy[i] * damping)
      );
    }
  }

  return positioned;
}

export function computeConstellationData(
  items: AnalyticsRatingItem[],
  options: {
    kindFilter: "all" | "creator" | "genre";
    minWorks: number;
    sortBy: "avg" | "count";
    maxGraphNodes?: number;
  }
): ConstellationResult {
  const { kindFilter, minWorks, sortBy, maxGraphNodes = 32 } = options;

  const entityMap = new Map<
    string,
    {
      id: string;
      name: string;
      kind: "creator" | "genre";
      role: string;
      mediaTypes: Set<AnalyticsMediaType>;
      works: ConstellationWorkRef[];
      workIds: Set<string>;
    }
  >();

  for (const item of items) {
    const workRef: ConstellationWorkRef = {
      id: item.id,
      externalId: item.externalId,
      rateType: item.rateType,
      mediaType: item.mediaType,
      title: item.title,
      poster: item.poster,
      rawScore: item.rawScore,
      maxScore: item.maxScore,
      normalizedScore: item.normalizedScore,
    };

    for (const ent of item.entities) {
      if (kindFilter !== "all" && ent.kind !== kindFilter) continue;
      const cleanName = ent.name.trim();
      if (!cleanName) continue;
      const key = `${ent.kind}::${cleanName.toLowerCase()}`;

      if (!entityMap.has(key)) {
        entityMap.set(key, {
          id: key,
          name: cleanName,
          kind: ent.kind,
          role: ent.role,
          mediaTypes: new Set(),
          works: [],
          workIds: new Set(),
        });
      }
      const bucket = entityMap.get(key)!;
      bucket.mediaTypes.add(item.mediaType);
      if (!bucket.workIds.has(item.id)) {
        bucket.workIds.add(item.id);
        bucket.works.push(workRef);
      }
    }
  }

  const qualified = Array.from(entityMap.values())
    .filter((e) => e.works.length >= minWorks)
    .map((e) => {
      const sortedWorks = [...e.works].sort((a, b) => b.normalizedScore - a.normalizedScore);
      const avgScore = Math.round(
        sortedWorks.reduce((acc, w) => acc + w.normalizedScore, 0) / sortedWorks.length
      );
      return {
        id: e.id,
        name: e.name,
        kind: e.kind,
        role: e.role,
        mediaTypes: Array.from(e.mediaTypes),
        count: sortedWorks.length,
        avgScore,
        bestWork: sortedWorks[0],
        works: sortedWorks,
      };
    });

  const allSorted = [...qualified].sort((a, b) => {
    if (sortBy === "count") {
      return b.count - a.count || b.avgScore - a.avgScore;
    }
    return b.avgScore - a.avgScore || b.count - a.count;
  });

  // Para el grafo visual, priorizamos nodos con más conexiones/obras para que la constelación sea densa e informativa
  const graphCandidates = [...qualified]
    .sort((a, b) => b.count - a.count || b.avgScore - a.avgScore)
    .slice(0, maxGraphNodes);

  const graphIdSet = new Set(graphCandidates.map((n) => n.id));
  const edgeMap = new Map<string, ConstellationEdge>();

  // Construir aristas entre nodos que comparten al menos una obra
  for (const item of items) {
    const presentIds = Array.from(
      new Set(
        item.entities
          .map((e) => `${e.kind}::${e.name.trim().toLowerCase()}`)
          .filter((id) => graphIdSet.has(id))
      )
    );
    for (let i = 0; i < presentIds.length; i++) {
      for (let j = i + 1; j < presentIds.length; j++) {
        const [a, b] = presentIds[i] < presentIds[j] ? [presentIds[i], presentIds[j]] : [presentIds[j], presentIds[i]];
        const edgeKey = `${a}__${b}`;
        if (!edgeMap.has(edgeKey)) {
          edgeMap.set(edgeKey, { source: a, target: b, weight: 0, sharedTitles: [] });
        }
        const edge = edgeMap.get(edgeKey)!;
        edge.weight += 1;
        if (edge.sharedTitles.length < 5) {
          edge.sharedTitles.push(item.title);
        }
      }
    }
  }

  const graphEdges = Array.from(edgeMap.values());
  const graphNodes = layoutConstellationNodes(graphCandidates, graphEdges);

  const allEntities: ConstellationNode[] = allSorted.map((e) => ({
    ...e,
    x: 0,
    y: 0,
    radius: 14,
  }));

  return {
    allEntities,
    graphNodes,
    graphEdges,
  };
}
