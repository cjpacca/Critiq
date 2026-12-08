"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLocalUser, normalizeTmdbPoster } from "@/lib/serverHelpers";

export interface SidebarUserProfile {
  name: string;
  username: string;
  avatarUrl: string | null;
}

export async function getSidebarUserProfile(): Promise<SidebarUserProfile> {
  try {
    const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
    if (!user) {
      return { name: "Mi Perfil", username: "CritiqAdmin", avatarUrl: null };
    }
    return {
      name: user.name || user.username || "Mi Perfil",
      username: user.username || "CritiqAdmin",
      avatarUrl: user.avatarUrl || user.image || null,
    };
  } catch {
    return { name: "Mi Perfil", username: "CritiqAdmin", avatarUrl: null };
  }
}

export async function getActiveProfileUser(username?: string) {
  try {
    if (username) {
      const decoded = decodeURIComponent(username);
      const exact = await prisma.user.findUnique({ where: { username: decoded } });
      if (exact) return exact;
    }
    return await getLocalUser();
  } catch {
    return null;
  }
}

export async function updateUserProfile(input: {
  username: string;
  avatarUrl?: string | null;
}) {
  const cleanName = input.username.trim().replace(/\s+/g, " ");
  if (cleanName.length < 2 || cleanName.length > 36) {
    throw new Error("El nombre de usuario debe tener entre 2 y 36 caracteres.");
  }

  let cleanAvatar: string | null = null;
  if (input.avatarUrl && input.avatarUrl.trim()) {
    const trimmed = input.avatarUrl.trim();
    const isDataImage = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed);
    const isHttpUrl = /^https?:\/\//i.test(trimmed);
    if (!isDataImage && !isHttpUrl) {
      throw new Error("La foto de perfil debe ser una imagen subida o una URL http(s) válida.");
    }
    if (trimmed.length > 700_000) {
      throw new Error("La imagen es demasiado pesada. Elige una foto más pequeña.");
    }
    cleanAvatar = trimmed;
  }

  const user = await getLocalUser();
  const previousUsername = user.username;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      name: cleanName,
      username: cleanName,
      avatarUrl: cleanAvatar,
      image: cleanAvatar,
    },
  });

  revalidatePath("/", "layout");
  if (previousUsername) {
    revalidatePath(`/user/${encodeURIComponent(previousUsername)}`);
  }
  revalidatePath(`/user/${encodeURIComponent(updated.username)}`);

  return {
    success: true,
    user: {
      id: updated.id,
      name: updated.name || updated.username,
      username: updated.username,
      avatarUrl: updated.avatarUrl || updated.image || null,
    },
  };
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
