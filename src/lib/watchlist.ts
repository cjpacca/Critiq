export const WATCHLIST_PRIORITIES = [
  { id: "Imprescindible", label: "Imprescindible", weight: 4, color: "#f59e0b", bg: "rgba(245,158,11,0.18)" },
  { id: "Alta", label: "Alta", weight: 3, color: "#f43f5e", bg: "rgba(244,63,94,0.18)" },
  { id: "Media", label: "Media", weight: 2, color: "#38bdf8", bg: "rgba(56,189,248,0.18)" },
  { id: "Baja", label: "Baja", weight: 1, color: "#94a3b8", bg: "rgba(148,163,184,0.16)" },
] as const;

export type WatchlistPriority = (typeof WATCHLIST_PRIORITIES)[number]["id"];

export const WATCHLIST_MOODS = [
  "Corto",
  "Denso",
  "Relax",
  "Obra Maestra",
  "Adrenalina",
  "Emotivo",
  "Comedia",
  "Oscuro / Thriller",
  "Sci-Fi / Fantasía",
  "Con Amigos",
  "Para Maratón",
  "Nostalgia",
] as const;

export const DURATION_BUCKETS = [
  { id: "all", label: "Cualquier duración" },
  { id: "short", label: "≤ 2h (Hoy)" },
  { id: "medium", label: "≤ 5h (Tarde / Finde)" },
  { id: "long", label: "≤ 15h (Semana)" },
  { id: "epic", label: "> 15h (Proyecto largo)" },
] as const;

export type DurationBucketId = (typeof DURATION_BUCKETS)[number]["id"];

export interface WatchlistItemDTO {
  id: string;
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  priority: WatchlistPriority;
  moods: string[];
  estimatedHours: number | null;
  recommendedBy: string | null;
  notes: string | null;
  addedAt: string;
}

export interface BacklogPaceStats {
  completedLast90Days: number;
  itemsPerMonth: number;
  hoursPerMonth: number;
}

export function getPriorityMeta(priority: string) {
  return (
    WATCHLIST_PRIORITIES.find((p) => p.id === priority) ||
    WATCHLIST_PRIORITIES[2]
  );
}

export function estimateDefaultHours(
  mediaType: string,
  suggestedTotal?: number | null
): number {
  const tot = suggestedTotal && suggestedTotal > 0 ? suggestedTotal : null;
  if (mediaType === "movie") {
    return tot ? Math.max(0.5, Number((tot / 60).toFixed(1))) : 2;
  }
  if (mediaType === "tv") {
    return tot ? Math.max(1, Number((tot * 0.75).toFixed(1))) : 10;
  }
  if (mediaType === "game") {
    return 20;
  }
  if (mediaType === "book") {
    return tot ? Math.max(1, Number((tot / 40).toFixed(1))) : 8;
  }
  if (mediaType === "track") {
    return 0.1;
  }
  if (mediaType === "album") {
    return 1;
  }
  if (mediaType === "custom:anime") {
    return tot ? Math.max(0.5, Number((tot * 0.4).toFixed(1))) : 5;
  }
  if (mediaType === "custom:manga") {
    return tot ? Math.max(1, Number((tot * 0.15).toFixed(1))) : 6;
  }
  if (mediaType === "custom:comics") {
    return 3;
  }
  if (mediaType === "custom:podcasts") {
    return tot ? Math.min(40, Math.max(1, Number((tot * 0.75).toFixed(1)))) : 2;
  }
  if (mediaType === "custom:documentales" || mediaType === "custom:standup") {
    return 1.5;
  }
  if (mediaType === "custom:gastronomia") {
    return 2;
  }
  if (mediaType === "custom:viajes") {
    return 24;
  }
  return 3;
}

export function matchesDurationBucket(
  hours: number | null,
  bucket: DurationBucketId
): boolean {
  if (bucket === "all") return true;
  const h = hours ?? 3;
  if (bucket === "short") return h <= 2;
  if (bucket === "medium") return h <= 5;
  if (bucket === "long") return h <= 15;
  return h > 15;
}

/**
 * Sorteo sin reemplazo para elegir 1 o más ganadores desde la Watchlist.
 * - weightedByPriority = false: distribución 100% uniforme (Fisher-Yates).
 * - weightedByPriority = true: mayor probabilidad para Imprescindible (4x) y Alta (3x).
 */
export function drawWatchlistWinners(
  candidates: WatchlistItemDTO[],
  winnerCount: number,
  weightedByPriority: boolean
): WatchlistItemDTO[] {
  const k = Math.max(1, Math.min(candidates.length, Math.floor(winnerCount)));
  if (candidates.length === 0) return [];

  if (!weightedByPriority) {
    const pool = [...candidates];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, k);
  }

  const remaining = [...candidates];
  const winners: WatchlistItemDTO[] = [];

  for (let pick = 0; pick < k && remaining.length > 0; pick++) {
    const weights = remaining.map((item) => getPriorityMeta(item.priority).weight);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalWeight;
    let chosenIdx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    winners.push(remaining[chosenIdx]);
    remaining.splice(chosenIdx, 1);
  }

  return winners;
}
