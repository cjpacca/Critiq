"use server";

import { prisma } from "@/lib/prisma";
import { getLocalUser, normalizeTmdbPoster } from "@/lib/serverHelpers";

export async function getActiveProfileUser(username?: string) {
  try {
    if (username) {
      const exact = await prisma.user.findUnique({ where: { username } });
      if (exact) return exact;
    }
    return await getLocalUser();
  } catch {
    return null;
  }
}

export async function getUserStats(userId: string) {
  try {
    const [
      gameStats,
      bookStats,
      seriesStats,
      movieStats,
      musicStats,
      gameCount,
      bookCount,
      seriesCount,
      movieCount,
      trackCount,
      albumCount,
      customCount,
    ] = await Promise.all([
      prisma.gameRating.aggregate({ where: { userId }, _sum: { playtimeHours: true }, _avg: { totalScore: true } }),
      prisma.bookRating.aggregate({ where: { userId }, _sum: { totalPages: true }, _avg: { totalScore: true } }),
      prisma.seriesRating.aggregate({ where: { userId }, _sum: { bingeDays: true }, _avg: { totalScore: true } }),
      prisma.movieRating.aggregate({ where: { userId }, _avg: { totalScore: true } }),
      prisma.musicRating.aggregate({ where: { userId }, _avg: { totalScore: true } }),
      prisma.gameRating.count({ where: { userId } }),
      prisma.bookRating.count({ where: { userId } }),
      prisma.seriesRating.count({ where: { userId } }),
      prisma.movieRating.count({ where: { userId } }),
      prisma.musicRating.count({ where: { userId, music: { type: "track" } } }),
      prisma.musicRating.count({ where: { userId, music: { type: "album" } } }),
      prisma.customMediaRating.count({ where: { userId } }),
    ]);

    const musicCount = trackCount + albumCount;
    const totalRatings = gameCount + bookCount + seriesCount + movieCount + musicCount + customCount;

    return {
      totalRatings,
      gameStats,
      bookStats,
      seriesStats,
      movieStats,
      musicStats,
      gameCount,
      bookCount,
      seriesCount,
      movieCount,
      trackCount,
      albumCount,
      musicCount,
      customCount,
    };
  } catch (e) {
    console.error(e);
    return null;
  }
}

export async function getUserFavorites(userId: string) {
  try {
    const [movies, series, games, books, music, custom] = await Promise.all([
      prisma.movieRating.findMany({ where: { userId, totalScore: { gte: 850 } }, orderBy: { totalScore: "desc" }, take: 2, include: { movie: true } }),
      prisma.seriesRating.findMany({ where: { userId, totalScore: { gte: 850 } }, orderBy: { totalScore: "desc" }, take: 2, include: { series: true } }),
      prisma.gameRating.findMany({ where: { userId, totalScore: { gte: 1275 } }, orderBy: { totalScore: "desc" }, take: 2, include: { game: true } }),
      prisma.bookRating.findMany({ where: { userId, totalScore: { gte: 850 } }, orderBy: { totalScore: "desc" }, take: 2, include: { book: true } }),
      prisma.musicRating.findMany({ where: { userId, totalScore: { gte: 850 } }, orderBy: { totalScore: "desc" }, take: 2, include: { music: true } }),
      prisma.customMediaRating.findMany({ where: { userId }, orderBy: { totalScore: "desc" }, take: 4, include: { item: { include: { module: true } } } }),
    ]);

    const favorites = [
      ...movies.map((m) => ({
        href: `/rate/movie/${m.movie.tmdbId}`,
        title: m.movie.title,
        poster: normalizeTmdbPoster(m.movie.posterUrl, "w500"),
        score: m.totalScore,
        maxScore: 1000,
        normScore: m.totalScore,
        isSquare: false,
      })),
      ...series.map((s) => ({
        href: `/rate/tv/${s.series.tmdbId}`,
        title: s.series.title,
        poster: normalizeTmdbPoster(s.series.posterUrl, "w500"),
        score: s.totalScore,
        maxScore: 1000,
        normScore: s.totalScore,
        isSquare: false,
      })),
      ...games.map((g) => ({
        href: `/rate/game/${g.game.externalId}`,
        title: g.game.title,
        poster: g.game.posterUrl,
        score: g.totalScore,
        maxScore: 1500,
        normScore: Math.round((g.totalScore / 1500) * 1000),
        isSquare: false,
      })),
      ...books.map((b) => ({
        href: `/rate/book/${b.book.externalId}`,
        title: b.book.title,
        poster: b.book.posterUrl,
        score: b.totalScore,
        maxScore: 1000,
        normScore: b.totalScore,
        isSquare: false,
      })),
      ...music.map((m) => ({
        href: `/rate/${m.music.type === "album" ? "album" : "track"}/${m.music.externalId}`,
        title: m.music.title,
        poster: m.music.posterUrl,
        score: m.totalScore,
        maxScore: 1000,
        normScore: m.totalScore,
        isSquare: true,
      })),
      ...custom
        .filter((c) => c.item.module.maxScore > 0 && (c.totalScore / c.item.module.maxScore) * 1000 >= 850)
        .slice(0, 2)
        .map((c) => ({
          href: `/media/${c.item.module.slug}/rate/${encodeURIComponent(c.item.externalId)}`,
          title: c.item.title,
          poster: c.item.posterUrl,
          score: c.totalScore,
          maxScore: c.item.module.maxScore,
          normScore: Math.round((c.totalScore / c.item.module.maxScore) * 1000),
          isSquare: false,
        })),
    ];

    return favorites.sort((a, b) => b.normScore - a.normScore).slice(0, 6);
  } catch {
    return [];
  }
}
