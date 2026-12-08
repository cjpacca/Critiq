"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAlbumTracks } from "./music";
import { getLocalUserId } from "@/lib/serverHelpers";
import { buildMusicMatchKey } from "@/lib/musicMatch";
import {
  computeAlbumProgress,
  type AlbumProgressSummary,
  type AlbumTrackInput,
} from "@/lib/albumProgress";

export async function saveAlbumTrackRating(albumId: string, trackNum: number, score: number) {
  try {
    const userId = await getLocalUserId();
    const clampedScore = Math.max(0, Math.min(10, Number(score) || 0));

    let album = await prisma.music.findUnique({
      where: { externalId: albumId },
    });

    if (!album) {
      const albumData = await getAlbumTracks(albumId);
      album = await prisma.music.create({
        data: {
          externalId: albumId,
          type: "album",
          title: albumData.name || "Unknown Album",
          artist: albumData.artists?.[0]?.name || "Unknown Artist",
          posterUrl: albumData.posterUrl || "",
          releaseDate: albumData.release_date ? new Date(albumData.release_date) : null,
          raw_metadata: albumData.raw_metadata ? String(albumData.raw_metadata) : null,
        },
      });
    }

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

    revalidatePath(`/rate/album/${albumId}`);
    revalidatePath(`/trackgraph/${albumId}`);
    revalidatePath("/albums");

    return { success: true };
  } catch (e: unknown) {
    console.error("Album Track save error:", e);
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
