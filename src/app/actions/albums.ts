"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAlbumTracks } from "./music";
import { getLocalUserId, revalidateRatingViews } from "@/lib/serverHelpers";
import { buildMusicMatchKey } from "@/lib/musicMatch";
import {
  computeAlbumProgress,
  type AlbumProgressSummary,
  type AlbumTrackInput,
} from "@/lib/albumProgress";

async function ensureAlbumMusicRecord(albumId: string, providedAlbumData?: any) {
  let album = await prisma.music.findUnique({
    where: { externalId: albumId },
  });

  const albumData = providedAlbumData || (await getAlbumTracks(albumId));

  if (!album) {
    album = await prisma.music.create({
      data: {
        externalId: albumId,
        type: "album",
        title: albumData.name || "Unknown Album",
        artist: albumData.artists?.[0]?.name || "Unknown Artist",
        posterUrl: albumData.posterUrl || "",
        releaseDate: albumData.release_date ? new Date(String(albumData.release_date).substring(0, 10)) : null,
        raw_metadata: albumData.raw_metadata
          ? typeof albumData.raw_metadata === "string"
            ? albumData.raw_metadata
            : JSON.stringify(albumData.raw_metadata)
          : JSON.stringify(albumData),
      },
    });
  }

  return { album, albumData };
}

/**
 * Sincroniza automáticamente la valoración del álbum (MusicRating) únicamente
 * a partir del promedio de las canciones valoradas cuando se alcanza al menos la mitad.
 */
async function syncAlbumRatingFromAverage(
  userId: string,
  albumId: string,
  albumRecordId: string,
  tracks: AlbumTrackInput[],
  artistName?: string,
  meta?: {
    review?: string | null;
    status?: string;
    startDate?: string;
    endDate?: string;
    replayCount?: number;
  }
) {
  const progress = await getAlbumProgress(albumId, tracks, artistName);
  if (!progress.isUnlocked || progress.suggestedScore1000 === null) {
    return { synced: false, progress };
  }

  const existing = await prisma.musicRating.findUnique({
    where: { userId_musicId: { userId, musicId: albumRecordId } },
  });

  const totalScore = progress.suggestedScore1000;

  const basePayload = {
    impactoEmocional: 0,
    replay: 0,
    melodia: 0,
    letra: 0,
    vocesInstrumental: 0,
    originalidad: 0,
    totalScore,
    customScoresJson: null as string | null,
    status: meta?.status ?? existing?.status ?? "Completado",
    startDate:
      meta?.startDate !== undefined
        ? meta.startDate
          ? new Date(meta.startDate)
          : null
        : existing?.startDate ?? null,
    endDate:
      meta?.endDate !== undefined
        ? meta.endDate
          ? new Date(meta.endDate)
          : null
        : existing?.endDate ?? null,
    replayCount:
      meta?.replayCount !== undefined
        ? Number(meta.replayCount) || 0
        : existing?.replayCount ?? 0,
    review:
      meta?.review !== undefined
        ? meta.review || null
        : existing?.review ?? null,
  };

  await prisma.musicRating.upsert({
    where: { userId_musicId: { userId, musicId: albumRecordId } },
    update: basePayload,
    create: {
      userId,
      musicId: albumRecordId,
      ...basePayload,
    },
  });

  revalidateRatingViews(["/albums", "/music", `/rate/album/${albumId}`, `/trackgraph/${albumId}`]);
  return { synced: true, progress, totalScore };
}

export async function saveAlbumTrackRating(albumId: string, trackNum: number, score: number) {
  try {
    const userId = await getLocalUserId();
    const clampedScore = Math.max(0, Math.min(10, Number(score) || 0));

    const { album, albumData } = await ensureAlbumMusicRecord(albumId);

    await prisma.albumTrackRating.upsert({
      where: {
        userId_albumId_trackNum: {
          userId,
          albumId: album.id,
          trackNum,
        },
      },
      update: { score: Math.round(clampedScore * 100) },
      create: {
        userId,
        albumId: album.id,
        trackNum,
        score: Math.round(clampedScore * 100),
      },
    });

    const tracks: AlbumTrackInput[] = Array.isArray(albumData?.tracks) ? albumData.tracks : [];
    const artistName: string | undefined = albumData?.artists?.[0]?.name || album.artist || undefined;

    const syncResult = await syncAlbumRatingFromAverage(
      userId,
      albumId,
      album.id,
      tracks,
      artistName
    );

    if (!syncResult.synced) {
      revalidatePath(`/rate/album/${albumId}`);
      revalidatePath(`/trackgraph/${albumId}`);
      revalidatePath("/albums");
    }

    return {
      success: true,
      albumSynced: syncResult.synced,
      albumScore: syncResult.synced ? syncResult.totalScore : null,
      progress: syncResult.progress,
    };
  } catch (e: unknown) {
    console.error("Album Track save error:", e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

/**
 * Guarda explícitamente la valoración del álbum (promedio puro de canciones valoradas, sin categorías)
 * junto con reseña y metadatos opcionales.
 */
export async function saveAlbumAverageRating(
  albumId: string,
  albumData: any,
  meta: {
    review?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    replayCount?: number;
  } = {}
) {
  try {
    const userId = await getLocalUserId();
    const { album, albumData: resolvedData } = await ensureAlbumMusicRecord(albumId, albumData);
    const tracks: AlbumTrackInput[] = Array.isArray(resolvedData?.tracks) ? resolvedData.tracks : [];
    const artistName: string | undefined = resolvedData?.artists?.[0]?.name || album.artist || undefined;

    const progress = await getAlbumProgress(albumId, tracks, artistName);
    if (!progress.isUnlocked || progress.suggestedScore1000 === null) {
      throw new Error(
        `Necesitas valorar al menos la mitad de las canciones del álbum (${progress.minRequiredTracks} de ${progress.totalTracks}) para guardar su nota. Llevas ${progress.ratedTracksCount}.`
      );
    }

    const result = await syncAlbumRatingFromAverage(
      userId,
      albumId,
      album.id,
      tracks,
      artistName,
      meta
    );

    return {
      success: true,
      totalScore: result.totalScore ?? progress.suggestedScore1000,
      progress: result.progress,
    };
  } catch (e: unknown) {
    console.error("Album average save error:", e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export async function getAlbumTrackRatings(albumId: string) {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) return [];

  const album = await prisma.music.findUnique({
    where: { externalId: albumId },
  });

  if (!album) return [];

  const ratings = await prisma.albumTrackRating.findMany({
    where: { userId: user.id, albumId: album.id },
    orderBy: { trackNum: "asc" },
  });

  return ratings.map((r) => ({ ...r, score: r.score / 100 }));
}

/**
 * Calcula el progreso de pistas valoradas de un álbum combinando:
 * 1) Valoraciones de Trackgraph (AlbumTrackRating, 0-10)
 * 2) Canciones individuales ya valoradas en Música (MusicRating, 0-1000 -> 0-10)
 *    coincidiendo por externalId o por título+artista normalizado.
 */
export async function getAlbumProgress(
  albumId: string,
  tracks: AlbumTrackInput[],
  artistName?: string
): Promise<AlbumProgressSummary> {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) {
    return computeAlbumProgress(tracks, {}, {});
  }

  const [pastTrackRatings, userTrackRatings] = await Promise.all([
    getAlbumTrackRatings(albumId),
    prisma.musicRating.findMany({
      where: {
        userId: user.id,
        music: { type: "track" },
      },
      select: {
        totalScore: true,
        music: {
          select: {
            externalId: true,
            title: true,
            artist: true,
          },
        },
      },
    }),
  ]);

  const trackgraphScores: Record<number, number> = {};
  for (const r of pastTrackRatings) {
    trackgraphScores[r.trackNum] = r.score;
  }

  const byExternalId = new Map<string, number>();
  const byMatchKey = new Map<string, number>();

  for (const row of userTrackRatings) {
    const score10 = Number((row.totalScore / 100).toFixed(2));
    byExternalId.set(row.music.externalId, score10);
    const key = buildMusicMatchKey(row.music.title, row.music.artist);
    if (key && !byMatchKey.has(key)) {
      byMatchKey.set(key, score10);
    }
  }

  const matchedMusicScores10: Record<number, number> = {};
  tracks.forEach((t, idx) => {
    const trackNumber = Number(t.trackNumber) || idx + 1;
    const extId = String(t.id ?? "");
    const direct = extId ? byExternalId.get(extId) : undefined;
    if (direct !== undefined) {
      matchedMusicScores10[trackNumber] = direct;
      return;
    }
    if (artistName) {
      const key = buildMusicMatchKey(t.name, artistName);
      const matched = key ? byMatchKey.get(key) : undefined;
      if (matched !== undefined) {
        matchedMusicScores10[trackNumber] = matched;
      }
    }
  });

  return computeAlbumProgress(tracks, trackgraphScores, matchedMusicScores10);
}
