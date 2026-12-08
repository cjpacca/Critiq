"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLocalUserId } from "@/lib/serverHelpers";
import {
  estimateDefaultHours,
  getPriorityMeta,
  type BacklogPaceStats,
  type WatchlistItemDTO,
  type WatchlistPriority,
} from "@/lib/watchlist";
import { getDefaultProgressConfig } from "@/lib/dailyConsumption";

function serializeWatchlist(row: any): WatchlistItemDTO {
  let moods: string[] = [];
  if (row.moodsJson) {
    try {
      const parsed = JSON.parse(row.moodsJson);
      if (Array.isArray(parsed)) {
        moods = parsed.filter((m) => typeof m === "string" && m.trim().length > 0);
      }
    } catch {}
  }
  const priority = getPriorityMeta(row.priority).id as WatchlistPriority;
  return {
    id: row.id,
    mediaType: row.mediaType,
    externalId: row.externalId,
    title: row.title,
    posterUrl: row.posterUrl ?? null,
    mediaLabel: row.mediaLabel,
    colorHex: row.colorHex,
    rateUrl: row.rateUrl,
    priority,
    moods,
    estimatedHours:
      row.estimatedHours !== null && row.estimatedHours !== undefined
        ? Number(row.estimatedHours)
        : null,
    recommendedBy: row.recommendedBy ?? null,
    notes: row.notes ?? null,
    addedAt: row.addedAt.toISOString(),
  };
}

export async function getWatchlistItems(): Promise<WatchlistItemDTO[]> {
  const userId = await getLocalUserId();
  const rows = await prisma.watchlistItem.findMany({
    where: { userId },
    orderBy: { addedAt: "desc" },
  });
  return rows
    .map(serializeWatchlist)
    .sort((a, b) => {
      const wDiff = getPriorityMeta(b.priority).weight - getPriorityMeta(a.priority).weight;
      if (wDiff !== 0) return wDiff;
      return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
    });
}

export async function getWatchlistItemForWork(
  mediaType: string,
  externalId: string
): Promise<WatchlistItemDTO | null> {
  const userId = await getLocalUserId();
  const row = await prisma.watchlistItem.findUnique({
    where: { userId_mediaType_externalId: { userId, mediaType, externalId } },
  });
  return row ? serializeWatchlist(row) : null;
}

export async function upsertWatchlistItem(input: {
  mediaType: string;
  externalId: string;
  title: string;
  posterUrl?: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  priority?: WatchlistPriority;
  moods?: string[];
  estimatedHours?: number | null;
  recommendedBy?: string | null;
  notes?: string | null;
}): Promise<WatchlistItemDTO> {
  const userId = await getLocalUserId();
  const priority = getPriorityMeta(input.priority || "Media").id;
  const cleanMoods = Array.from(
    new Set((input.moods || []).map((m) => m.trim()).filter(Boolean))
  ).slice(0, 6);

  const estimatedHours =
    input.estimatedHours !== undefined &&
    input.estimatedHours !== null &&
    Number.isFinite(input.estimatedHours) &&
    input.estimatedHours > 0
      ? Number(Number(input.estimatedHours).toFixed(1))
      : estimateDefaultHours(input.mediaType);

  const row = await prisma.watchlistItem.upsert({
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
      priority,
      moodsJson: JSON.stringify(cleanMoods),
      estimatedHours,
      recommendedBy: input.recommendedBy?.trim() || null,
      notes: input.notes?.trim() || null,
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
      priority,
      moodsJson: JSON.stringify(cleanMoods),
      estimatedHours,
      recommendedBy: input.recommendedBy?.trim() || null,
      notes: input.notes?.trim() || null,
    },
  });

  revalidatePath("/watchlist");
  revalidatePath("/");
  revalidatePath(input.rateUrl);
  return serializeWatchlist(row);
}

export async function removeWatchlistItem(id: string) {
  const existing = await prisma.watchlistItem.findUnique({ where: { id } });
  if (!existing) return { success: true };
  await prisma.watchlistItem.delete({ where: { id } });
  revalidatePath("/watchlist");
  revalidatePath("/");
  revalidatePath(existing.rateUrl);
  return { success: true };
}

/**
 * Mueve una obra de la Watchlist directamente a "Actualmente Consumiendo" (En Curso).
 */
export async function promoteWatchlistToActive(id: string) {
  const existing = await prisma.watchlistItem.findUnique({ where: { id } });
  if (!existing) throw new Error("Obra no encontrada en la Watchlist.");

  const cfg = getDefaultProgressConfig(existing.mediaType);
  const now = new Date();

  await prisma.consumptionTracker.upsert({
    where: {
      userId_mediaType_externalId: {
        userId: existing.userId,
        mediaType: existing.mediaType,
        externalId: existing.externalId,
      },
    },
    update: {
      status: "En Curso",
      title: existing.title,
      posterUrl: existing.posterUrl,
      mediaLabel: existing.mediaLabel,
      colorHex: existing.colorHex,
      rateUrl: existing.rateUrl,
      lastActivityAt: now,
    },
    create: {
      userId: existing.userId,
      mediaType: existing.mediaType,
      externalId: existing.externalId,
      title: existing.title,
      posterUrl: existing.posterUrl,
      mediaLabel: existing.mediaLabel,
      colorHex: existing.colorHex,
      rateUrl: existing.rateUrl,
      status: "En Curso",
      progressCurrent: 0,
      progressTotal: null,
      progressUnit: cfg.unit,
      startedAt: now,
      lastActivityAt: now,
    },
  });

  await prisma.watchlistItem.delete({ where: { id } });

  revalidatePath("/watchlist");
  revalidatePath("/");
  revalidatePath("/diary");
  revalidatePath(existing.rateUrl);
  return { success: true, rateUrl: existing.rateUrl };
}

/**
 * Calcula el ritmo real del usuario en los últimos 90 días para estimar
 * cuánto tardaría en saldar su Deuda de Backlog.
 */
export async function getBacklogPaceStats(): Promise<BacklogPaceStats> {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const [movies, series, games, books, customs] = await Promise.all([
    prisma.movieRating.findMany({ where: { createdAt: { gte: since } }, select: { id: true } }),
    prisma.seriesRating.findMany({
      where: { createdAt: { gte: since } },
      select: { bingeDays: true },
    }),
    prisma.gameRating.findMany({
      where: { createdAt: { gte: since } },
      select: { playtimeHours: true },
    }),
    prisma.bookRating.findMany({
      where: { createdAt: { gte: since } },
      select: { totalPages: true },
    }),
    prisma.customMediaRating.findMany({
      where: { createdAt: { gte: since } },
      select: { id: true },
    }),
  ]);

  const completedLast90Days =
    movies.length + series.length + games.length + books.length + customs.length;

  let totalHours90d = 0;
  totalHours90d += movies.length * 2;
  for (const s of series) {
    totalHours90d += s.bingeDays && s.bingeDays > 0 ? Math.min(40, s.bingeDays * 2.5) : 10;
  }
  for (const g of games) {
    totalHours90d += g.playtimeHours && g.playtimeHours > 0 ? g.playtimeHours : 15;
  }
  for (const b of books) {
    totalHours90d += b.totalPages && b.totalPages > 0 ? b.totalPages / 40 : 8;
  }
  totalHours90d += customs.length * 4;

  const itemsPerMonth = Number((completedLast90Days / 3).toFixed(1));
  const hoursPerMonth = Number((totalHours90d / 3).toFixed(1));

  return {
    completedLast90Days,
    itemsPerMonth,
    hoursPerMonth,
  };
}
