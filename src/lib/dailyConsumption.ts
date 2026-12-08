export const REWATCH_MIN_DAYS = 14;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const TRACKER_STATUSES = [
  "En Curso",
  "En Pausa",
  "Completado",
  "Abandonado",
  "Planeado",
] as const;

export type TrackerStatus = (typeof TRACKER_STATUSES)[number];

export const DIARY_MOODS = [
  "🔥 Épico",
  "🤯 Plot Twist",
  "😭 Emotivo",
  "😂 Genial",
  "🤔 Reflexivo",
  "⚡ Adictivo",
  "😬 Tenso",
  "💔 Duro",
] as const;

export const PROGRESS_UNITS = [
  "Episodios",
  "Capítulos",
  "Páginas",
  "Horas",
  "Volúmenes",
  "Minutos",
  "Escuchas",
  "%",
] as const;

export interface ConsumptionTrackerDTO {
  id: string;
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  status: string;
  progressCurrent: number;
  progressTotal: number | null;
  progressUnit: string;
  progressLabel: string | null;
  startedAt: string;
  lastActivityAt: string;
}

export interface DiaryEntryDTO {
  id: string;
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  progressMarker: string | null;
  content: string;
  isSpoiler: boolean;
  mood: string | null;
  entryDate: string;
  createdAt: string;
}

export interface RewatchSnapshotDTO {
  id: string;
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  maxScore: number;
  passNumber: number;
  totalScore: number;
  scores: Record<string, number> | null;
  note: string | null;
  recordedAt: string;
}

export interface WorkConsumptionBundle {
  tracker: ConsumptionTrackerDTO | null;
  diaryEntries: DiaryEntryDTO[];
  rewatchSnapshots: RewatchSnapshotDTO[];
}

export function getDefaultProgressConfig(mediaType: string): {
  unit: string;
  step: number;
  placeholder: string;
  verb: string;
} {
  if (mediaType === "tv" || mediaType === "custom:anime" || mediaType === "custom:podcasts") {
    return {
      unit: "Episodios",
      step: 1,
      placeholder: "Ej. Temp 2 · Ep 4",
      verb: "Rewatch",
    };
  }
  if (mediaType === "book") {
    return {
      unit: "Páginas",
      step: 10,
      placeholder: "Ej. Pág. 180",
      verb: "Re-lectura",
    };
  }
  if (mediaType === "custom:manga" || mediaType === "custom:comics") {
    return {
      unit: "Capítulos",
      step: 1,
      placeholder: "Ej. Cap. 42 · Vol. 5",
      verb: "Re-lectura",
    };
  }
  if (mediaType === "game") {
    return {
      unit: "Horas",
      step: 1,
      placeholder: "Ej. 15h jugadas · Acto 2",
      verb: "Re-jugado",
    };
  }
  if (mediaType === "movie" || mediaType === "custom:documentales" || mediaType === "custom:standup") {
    return {
      unit: "Minutos",
      step: 15,
      placeholder: "Ej. 01:05:00",
      verb: "Rewatch",
    };
  }
  if (mediaType === "track" || mediaType === "album") {
    return {
      unit: "Escuchas",
      step: 1,
      placeholder: "Ej. Escucha nocturna #3",
      verb: "Re-escucha",
    };
  }
  return {
    unit: "Capítulos",
    step: 1,
    placeholder: "Ej. Parte 2",
    verb: "Revisión",
  };
}

export function checkRewatchEligibility(
  snapshots: { recordedAt: string }[],
  candidateDate: Date = new Date()
): {
  allowed: boolean;
  daysRemaining: number;
  closestDate: string | null;
  nextEligibleDate: string | null;
} {
  if (snapshots.length === 0) {
    return { allowed: true, daysRemaining: 0, closestDate: null, nextEligibleDate: null };
  }

  const candidateMs = candidateDate.getTime();
  let minDiffDays = Infinity;
  let closestMs = 0;

  for (const s of snapshots) {
    const ms = new Date(s.recordedAt).getTime();
    if (!Number.isFinite(ms)) continue;
    const diffDays = Math.abs(candidateMs - ms) / MS_PER_DAY;
    if (diffDays < minDiffDays) {
      minDiffDays = diffDays;
      closestMs = ms;
    }
  }

  if (minDiffDays >= REWATCH_MIN_DAYS - 0.001) {
    return { allowed: true, daysRemaining: 0, closestDate: null, nextEligibleDate: null };
  }

  const daysRemaining = Math.max(1, Math.ceil(REWATCH_MIN_DAYS - minDiffDays));
  const nextEligible = new Date(closestMs + REWATCH_MIN_DAYS * MS_PER_DAY);

  return {
    allowed: false,
    daysRemaining,
    closestDate: new Date(closestMs).toISOString(),
    nextEligibleDate: nextEligible.toISOString(),
  };
}
