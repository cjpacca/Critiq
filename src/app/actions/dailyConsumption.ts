"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLocalUserId } from "@/lib/serverHelpers";
import {
  checkRewatchEligibility,
  REWATCH_MIN_DAYS,
  type ConsumptionTrackerDTO,
  type DiaryEntryDTO,
  type RewatchSnapshotDTO,
  type WorkConsumptionBundle,
} from "@/lib/dailyConsumption";

function serializeTracker(row: any): ConsumptionTrackerDTO {
  return {
    id: row.id,
    mediaType: row.mediaType,
    externalId: row.externalId,
    title: row.title,
    posterUrl: row.posterUrl ?? null,
    mediaLabel: row.mediaLabel,
    colorHex: row.colorHex,
    rateUrl: row.rateUrl,
    status: row.status,
    progressCurrent: Number(row.progressCurrent ?? 0),
    progressTotal: row.progressTotal !== null && row.progressTotal !== undefined ? Number(row.progressTotal) : null,
    progressUnit: row.progressUnit || "Capítulos",
    progressLabel: row.progressLabel ?? null,
    startedAt: row.startedAt.toISOString(),
    lastActivityAt: row.lastActivityAt.toISOString(),
  };
}

function serializeDiary(row: any): DiaryEntryDTO {
  return {
    id: row.id,
    mediaType: row.mediaType,
    externalId: row.externalId,
    title: row.title,
    posterUrl: row.posterUrl ?? null,
    mediaLabel: row.mediaLabel,
    colorHex: row.colorHex,
    rateUrl: row.rateUrl,
    progressMarker: row.progressMarker ?? null,
    content: row.content,
    isSpoiler: Boolean(row.isSpoiler),
    mood: row.mood ?? null,
    entryDate: row.entryDate.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeRewatch(row: any): RewatchSnapshotDTO {
  let parsedScores: Record<string, number> | null = null;
  if (row.scoresJson) {
    try {
      parsedScores = JSON.parse(row.scoresJson);
    } catch {}
  }
  return {
    id: row.id,
    mediaType: row.mediaType,
    externalId: row.externalId,
    title: row.title,
    posterUrl: row.posterUrl ?? null,
    mediaLabel: row.mediaLabel,
    colorHex: row.colorHex,
    maxScore: row.maxScore,
    passNumber: row.passNumber,
    totalScore: row.totalScore,
    scores: parsedScores,
    note: row.note ?? null,
    recordedAt: row.recordedAt.toISOString(),
  };
}

export async function getActiveTrackers(): Promise<ConsumptionTrackerDTO[]> {
  const userId = await getLocalUserId();
  const rows = await prisma.consumptionTracker.findMany({
    where: {
      userId,
      status: { in: ["En Curso", "En Pausa"] },
    },
    orderBy: [{ status: "asc" }, { lastActivityAt: "desc" }],
  });
  return rows.map(serializeTracker);
}

export async function getAllTrackers(): Promise<ConsumptionTrackerDTO[]> {
  const userId = await getLocalUserId();
  const rows = await prisma.consumptionTracker.findMany({
    where: { userId },
    orderBy: { lastActivityAt: "desc" },
  });
  return rows.map(serializeTracker);
}

export async function getWorkConsumptionBundle(
  mediaType: string,
  externalId: string
): Promise<WorkConsumptionBundle> {
  const userId = await getLocalUserId();
  const [trackerRow, diaryRows, rewatchRows] = await Promise.all([
    prisma.consumptionTracker.findUnique({
      where: { userId_mediaType_externalId: { userId, mediaType, externalId } },
    }),
    prisma.diaryEntry.findMany({
      where: { userId, mediaType, externalId },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.rewatchSnapshot.findMany({
      where: { userId, mediaType, externalId },
      orderBy: { recordedAt: "asc" },
    }),
  ]);

  return {
    tracker: trackerRow ? serializeTracker(trackerRow) : null,
    diaryEntries: diaryRows.map(serializeDiary),
    rewatchSnapshots: rewatchRows.map(serializeRewatch),
  };
}

export async function upsertConsumptionTracker(input: {
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl?: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  status?: string;
  progressCurrent?: number;
  progressTotal?: number | null;
  progressUnit?: string;
  progressLabel?: string | null;
}): Promise<ConsumptionTrackerDTO> {
  const userId = await getLocalUserId();
  const now = new Date();
  const status = input.status || "En Curso";
  const progressCurrent = Number.isFinite(input.progressCurrent) ? Math.max(0, Number(input.progressCurrent)) : 0;
  const progressTotal =
    input.progressTotal !== undefined && input.progressTotal !== null && Number.isFinite(input.progressTotal) && input.progressTotal > 0
      ? Number(input.progressTotal)
      : null;

  const row = await prisma.consumptionTracker.upsert({
    where: {
      userId_mediaType_externalId: {
        userId,
        mediaType: input.mediaType,
        externalId: input.externalId,
      },
    },
    update: {
      title: input.title,
      posterUrl: input.posterUrl ?? null,
      mediaLabel: input.mediaLabel,
      colorHex: input.colorHex,
      rateUrl: input.rateUrl,
      status,
      progressCurrent,
      progressTotal,
      progressUnit: input.progressUnit || "Capítulos",
      progressLabel: input.progressLabel?.trim() || null,
      lastActivityAt: now,
    },
    create: {
      userId,
      mediaType: input.mediaType,
      externalId: input.externalId,
      title: input.title,
      posterUrl: input.posterUrl ?? null,
      mediaLabel: input.mediaLabel,
      colorHex: input.colorHex,
      rateUrl: input.rateUrl,
      status,
      progressCurrent,
      progressTotal,
      progressUnit: input.progressUnit || "Capítulos",
      progressLabel: input.progressLabel?.trim() || null,
      startedAt: now,
      lastActivityAt: now,
    },
  });

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(input.rateUrl);
  return serializeTracker(row);
}

export async function quickUpdateTrackerProgress(
  id: string,
  patch: {
    progressCurrent?: number;
    progressTotal?: number | null;
    progressUnit?: string;
    progressLabel?: string | null;
    status?: string;
  }
): Promise<ConsumptionTrackerDTO> {
  const data: any = { lastActivityAt: new Date() };
  if (patch.progressCurrent !== undefined) {
    data.progressCurrent = Math.max(0, Number(patch.progressCurrent));
  }
  if (patch.progressTotal !== undefined) {
    data.progressTotal = patch.progressTotal && patch.progressTotal > 0 ? Number(patch.progressTotal) : null;
  }
  if (patch.progressUnit !== undefined) {
    data.progressUnit = patch.progressUnit;
  }
  if (patch.progressLabel !== undefined) {
    data.progressLabel = patch.progressLabel?.trim() || null;
  }
  if (patch.status !== undefined) {
    data.status = patch.status;
  }

  const row = await prisma.consumptionTracker.update({
    where: { id },
    data,
  });

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(row.rateUrl);
  return serializeTracker(row);
}

export async function removeConsumptionTracker(id: string) {
  const existing = await prisma.consumptionTracker.findUnique({ where: { id } });
  if (!existing) return { success: true };
  await prisma.consumptionTracker.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(existing.rateUrl);
  return { success: true };
}

export async function getAllDiaryEntries(): Promise<DiaryEntryDTO[]> {
  const userId = await getLocalUserId();
  const rows = await prisma.diaryEntry.findMany({
    where: { userId },
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    take: 250,
  });
  return rows.map(serializeDiary);
}

export async function addDiaryEntry(input: {
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl?: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  progressMarker?: string | null;
  content: string;
  isSpoiler?: boolean;
  mood?: string | null;
  entryDate?: string | null;
}): Promise<DiaryEntryDTO> {
  const content = input.content.trim();
  if (!content) {
    throw new Error("Escribe una nota para la bitácora.");
  }

  const userId = await getLocalUserId();
  const parsedDate = input.entryDate ? new Date(`${input.entryDate}T12:00:00`) : new Date();
  const entryDate = Number.isFinite(parsedDate.getTime()) ? parsedDate : new Date();

  const row = await prisma.diaryEntry.create({
    data: {
      userId,
      mediaType: input.mediaType,
      externalId: input.externalId,
      title: input.title,
      posterUrl: input.posterUrl ?? null,
      mediaLabel: input.mediaLabel,
      colorHex: input.colorHex,
      rateUrl: input.rateUrl,
      progressMarker: input.progressMarker?.trim() || null,
      content,
      isSpoiler: Boolean(input.isSpoiler),
      mood: input.mood?.trim() || null,
      entryDate,
    },
  });

  // Si existe tracker activo para esta obra, actualizar su última actividad y opcionalmente la etiqueta de progreso
  await prisma.consumptionTracker
    .updateMany({
      where: { userId, mediaType: input.mediaType, externalId: input.externalId },
      data: {
        lastActivityAt: new Date(),
        ...(input.progressMarker?.trim() ? { progressLabel: input.progressMarker.trim() } : {}),
      },
    })
    .catch(() => {});

  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(input.rateUrl);
  return serializeDiary(row);
}

export async function deleteDiaryEntry(id: string) {
  const existing = await prisma.diaryEntry.findUnique({ where: { id } });
  if (!existing) return { success: true };
  await prisma.diaryEntry.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(existing.rateUrl);
  return { success: true };
}

async function renumberPasses(userId: string, mediaType: string, externalId: string) {
  const all = await prisma.rewatchSnapshot.findMany({
    where: { userId, mediaType, externalId },
    orderBy: { recordedAt: "asc" },
  });
  for (let i = 0; i < all.length; i++) {
    if (all[i].passNumber !== i + 1) {
      await prisma.rewatchSnapshot.update({
        where: { id: all[i].id },
        data: { passNumber: i + 1 },
      });
    }
  }
  const fresh = await prisma.rewatchSnapshot.findMany({
    where: { userId, mediaType, externalId },
    orderBy: { recordedAt: "asc" },
  });
  return fresh.map(serializeRewatch);
}

export async function recordRewatchSnapshot(input: {
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl?: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  maxScore: number;
  totalScore: number;
  scores?: Record<string, number> | null;
  note?: string | null;
  recordedAt?: string | null;
}): Promise<RewatchSnapshotDTO[]> {
  const userId = await getLocalUserId();
  const parsedDate = input.recordedAt ? new Date(`${input.recordedAt}T12:00:00`) : new Date();
  const recordedAt = Number.isFinite(parsedDate.getTime()) ? parsedDate : new Date();

  const existing = await prisma.rewatchSnapshot.findMany({
    where: { userId, mediaType: input.mediaType, externalId: input.externalId },
    orderBy: { recordedAt: "asc" },
  });

  // Regla estricta de >= 2 semanas (14 días) entre revisiones/pasadas
  const eligibility = checkRewatchEligibility(
    existing.map((e) => ({ recordedAt: e.recordedAt.toISOString() })),
    recordedAt
  );

  if (!eligibility.allowed) {
    throw new Error(
      `Debe haber al menos ${REWATCH_MIN_DAYS} días (2 semanas) entre revisiones. Faltan ${eligibility.daysRemaining} día(s) respecto a tu pasada más cercana.`
    );
  }

  await prisma.rewatchSnapshot.create({
    data: {
      userId,
      mediaType: input.mediaType,
      externalId: input.externalId,
      title: input.title,
      posterUrl: input.posterUrl ?? null,
      mediaLabel: input.mediaLabel,
      colorHex: input.colorHex,
      maxScore: Math.max(100, Math.round(input.maxScore)),
      passNumber: existing.length + 1,
      totalScore: Math.max(0, Math.round(input.totalScore)),
      scoresJson: input.scores ? JSON.stringify(input.scores) : null,
      note: input.note?.trim() || null,
      recordedAt,
    },
  });

  const updated = await renumberPasses(userId, input.mediaType, input.externalId);
  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(input.rateUrl);
  return updated;
}

export async function deleteRewatchSnapshot(
  id: string,
  rateUrl?: string
): Promise<RewatchSnapshotDTO[]> {
  const existing = await prisma.rewatchSnapshot.findUnique({ where: { id } });
  if (!existing) return [];
  await prisma.rewatchSnapshot.delete({ where: { id } });
  const updated = await renumberPasses(existing.userId, existing.mediaType, existing.externalId);
  revalidatePath("/");
  revalidatePath("/diary");
  if (rateUrl) revalidatePath(rateUrl);
  return updated;
}

export async function getAllRewatchHighlights(): Promise<
  {
    mediaType: string;
    externalId: string;
    title: string;
    posterUrl: string | null;
    mediaLabel: string;
    colorHex: string;
    maxScore: number;
    passes: RewatchSnapshotDTO[];
    delta: number;
  }[]
> {
  const userId = await getLocalUserId();
  const rows = await prisma.rewatchSnapshot.findMany({
    where: { userId },
    orderBy: { recordedAt: "asc" },
  });

  const groups = new Map<string, RewatchSnapshotDTO[]>();
  for (const r of rows) {
    const key = `${r.mediaType}::${r.externalId}`;
    const list = groups.get(key) || [];
    list.push(serializeRewatch(r));
    groups.set(key, list);
  }

  return Array.from(groups.values())
    .map((passes) => {
      const first = passes[0];
      const last = passes[passes.length - 1];
      return {
        mediaType: first.mediaType,
        externalId: first.externalId,
        title: last.title,
        posterUrl: last.posterUrl,
        mediaLabel: last.mediaLabel,
        colorHex: last.colorHex,
        maxScore: last.maxScore,
        passes,
        delta: last.totalScore - first.totalScore,
      };
    })
    .sort((a, b) => {
      const aTime = new Date(a.passes[a.passes.length - 1].recordedAt).getTime();
      const bTime = new Date(b.passes[b.passes.length - 1].recordedAt).getTime();
      return bTime - aTime;
    });
}
