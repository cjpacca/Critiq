"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getMediaDetails } from "./tmdb";
import { getLocalUserId } from "@/lib/serverHelpers";

export async function saveEpisodeRating(tmdbId: string, seasonNum: number, episodeNum: number, score: number) {
  try {
    const userId = await getLocalUserId();
    const clampedScore = Math.max(0, Math.min(10, Number(score) || 0));

    let series = await prisma.series.findUnique({
      where: { tmdbId: Number(tmdbId) },
    });

    if (!series) {
      const mediaData = await getMediaDetails(tmdbId, "tv");
      series = await prisma.series.create({
        data: {
          tmdbId: Number(tmdbId),
          title: mediaData.name || "Unknown TV Show",
          posterUrl: mediaData.poster_path ? `https://image.tmdb.org/t/p/w780${mediaData.poster_path}` : "",
          releaseDate: mediaData.first_air_date ? new Date(mediaData.first_air_date) : null,
          raw_metadata: mediaData ? JSON.stringify(mediaData) : null,
        },
      });
    }

    await prisma.episodeRating.upsert({
      where: {
        userId_seriesId_seasonNum_episodeNum: {
          userId,
          seriesId: series.id,
          seasonNum,
          episodeNum,
        },
      },
      update: { score: Math.round(clampedScore * 100) },
      create: {
        userId,
        seriesId: series.id,
        seasonNum,
        episodeNum,
        score: Math.round(clampedScore * 100),
      },
    });

    revalidatePath(`/seasonchart/${tmdbId}`);

    return { success: true };
  } catch (e: unknown) {
    console.error("Episode save error:", e);
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export async function getEpisodeRatings(tmdbId: string) {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) return [];

  const series = await prisma.series.findUnique({
    where: { tmdbId: Number(tmdbId) },
  });

  if (!series) return [];

  const ratings = await prisma.episodeRating.findMany({
    where: { userId: user.id, seriesId: series.id },
    orderBy: [{ seasonNum: "asc" }, { episodeNum: "asc" }],
  });

  return ratings.map((r) => ({ ...r, score: r.score / 100 }));
}
