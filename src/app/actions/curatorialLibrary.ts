"use server";

import { prisma } from "@/lib/prisma";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import type { ClassicMediaKey } from "@/lib/classicMediaDefaults";
import type { CuratorialWorkDTO } from "@/lib/curatorial";
import { normalizeTmdbPoster, parseReleaseYear as parseYear } from "@/lib/serverHelpers";

/**
 * Devuelve un mapa rápido de todas las valoraciones existentes del usuario
 * indexadas por `${mediaType}::${externalId}`, usado tanto para la galería curatorial
 * como para hidratar en vivo los puntajes de las Colecciones.
 */
export async function getAllRatedWorksMap(): Promise<Map<string, CuratorialWorkDTO>> {
  const [
    classicConfigs,
    movieRatings,
    seriesRatings,
    gameRatings,
    musicRatings,
    bookRatings,
    customRatings,
  ] = await Promise.all([
    getAllClassicMediaConfigs(),
    prisma.movieRating.findMany({ include: { movie: true }, orderBy: { totalScore: "desc" } }),
    prisma.seriesRating.findMany({ include: { series: true }, orderBy: { totalScore: "desc" } }),
    prisma.gameRating.findMany({ include: { game: true }, orderBy: { totalScore: "desc" } }),
    prisma.musicRating.findMany({ include: { music: true }, orderBy: { totalScore: "desc" } }),
    prisma.bookRating.findMany({ include: { book: true }, orderBy: { totalScore: "desc" } }),
    prisma.customMediaRating.findMany({
      include: { item: { include: { module: true } } },
      orderBy: { totalScore: "desc" },
    }),
  ]);

  const cfgMap = new Map<ClassicMediaKey, (typeof classicConfigs)[number]>();
  for (const c of classicConfigs) cfgMap.set(c.mediaKey, c);

  const map = new Map<string, CuratorialWorkDTO>();

  const movieCfg = cfgMap.get("movie");
  for (const r of movieRatings) {
    const extId = String(r.movie.tmdbId);
    const maxScore = movieCfg?.maxScore || 1000;
    const uid = `movie::${extId}`;
    map.set(uid, {
      uid,
      mediaType: "movie",
      externalId: extId,
      title: r.movie.title,
      subtitle: null,
      posterUrl: normalizeTmdbPoster(r.movie.posterUrl),
      mediaLabel: movieCfg?.name || "Películas",
      colorHex: movieCfg?.colorHex || "#a855f7",
      rateUrl: `/rate/movie/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.movie.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  const tvCfg = cfgMap.get("tv");
  for (const r of seriesRatings) {
    const extId = String(r.series.tmdbId);
    const maxScore = tvCfg?.maxScore || 1000;
    const uid = `tv::${extId}`;
    map.set(uid, {
      uid,
      mediaType: "tv",
      externalId: extId,
      title: r.series.title,
      subtitle: null,
      posterUrl: normalizeTmdbPoster(r.series.posterUrl),
      mediaLabel: tvCfg?.name || "Series",
      colorHex: tvCfg?.colorHex || "#3b82f6",
      rateUrl: `/rate/tv/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.series.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  const gameCfg = cfgMap.get("game");
  for (const r of gameRatings) {
    const extId = r.game.externalId;
    const maxScore = gameCfg?.maxScore || 1500;
    const uid = `game::${extId}`;
    map.set(uid, {
      uid,
      mediaType: "game",
      externalId: extId,
      title: r.game.title,
      subtitle: null,
      posterUrl: r.game.posterUrl || null,
      mediaLabel: gameCfg?.name || "Videojuegos",
      colorHex: gameCfg?.colorHex || "#22c55e",
      rateUrl: `/rate/game/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.game.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  const bookCfg = cfgMap.get("book");
  for (const r of bookRatings) {
    const extId = r.book.externalId;
    const maxScore = bookCfg?.maxScore || 1000;
    const uid = `book::${extId}`;
    map.set(uid, {
      uid,
      mediaType: "book",
      externalId: extId,
      title: r.book.title,
      subtitle: r.book.author || null,
      posterUrl: r.book.posterUrl || null,
      mediaLabel: bookCfg?.name || "Libros",
      colorHex: bookCfg?.colorHex || "#f97316",
      rateUrl: `/rate/book/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.book.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  const musicCfg = cfgMap.get("track");
  for (const r of musicRatings) {
    const extId = r.music.externalId;
    const maxScore = musicCfg?.maxScore || 1000;
    const uid = `track::${extId}`;
    map.set(uid, {
      uid,
      mediaType: "track",
      externalId: extId,
      title: r.music.title,
      subtitle: r.music.artist || null,
      posterUrl: r.music.posterUrl || null,
      mediaLabel: musicCfg?.name || "Música",
      colorHex: musicCfg?.colorHex || "#eab308",
      rateUrl: `/rate/track/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.music.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  for (const r of customRatings) {
    const mod = r.item.module;
    const mediaType = `custom:${mod.slug}`;
    const extId = r.item.externalId;
    const maxScore = mod.maxScore || 1000;
    const uid = `${mediaType}::${extId}`;
    map.set(uid, {
      uid,
      mediaType,
      externalId: extId,
      title: r.item.title,
      subtitle: r.item.subtitle || null,
      posterUrl: r.item.posterUrl || null,
      mediaLabel: mod.name,
      colorHex: mod.colorHex,
      rateUrl: `/media/${mod.slug}/rate/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.item.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      sourceKind: "rated",
    });
  }

  return map;
}

/**
 * Devuelve la biblioteca completa unificada:
 * - includeUnrated = false (por defecto, ideal para Tier Lists y Topster)
 * - includeUnrated = true (añade también obras de Watchlist y En Curso para Colecciones)
 */
export async function getCuratorialLibrary(includeUnrated = false): Promise<CuratorialWorkDTO[]> {
  const ratedMap = await getAllRatedWorksMap();
  const list = Array.from(ratedMap.values());

  if (includeUnrated) {
    const [watchlist, trackers] = await Promise.all([
      prisma.watchlistItem.findMany({ orderBy: { addedAt: "desc" } }),
      prisma.consumptionTracker.findMany({ orderBy: { lastActivityAt: "desc" } }),
    ]);

    for (const t of trackers) {
      const uid = `${t.mediaType}::${t.externalId}`;
      if (ratedMap.has(uid)) continue;
      ratedMap.set(uid, {
        uid,
        mediaType: t.mediaType,
        externalId: t.externalId,
        title: t.title,
        subtitle: t.status,
        posterUrl: t.posterUrl || null,
        mediaLabel: t.mediaLabel,
        colorHex: t.colorHex,
        rateUrl: t.rateUrl,
        score: null,
        maxScore: t.mediaType === "game" ? 1500 : 1000,
        normalizedScore: null,
        releaseYear: null,
        ratedAt: null,
        sourceKind: "active",
      });
      list.push(ratedMap.get(uid)!);
    }

    for (const w of watchlist) {
      const uid = `${w.mediaType}::${w.externalId}`;
      if (ratedMap.has(uid)) continue;
      ratedMap.set(uid, {
        uid,
        mediaType: w.mediaType,
        externalId: w.externalId,
        title: w.title,
        subtitle: `Planeado · ${w.priority}`,
        posterUrl: w.posterUrl || null,
        mediaLabel: w.mediaLabel,
        colorHex: w.colorHex,
        rateUrl: w.rateUrl,
        score: null,
        maxScore: w.mediaType === "game" ? 1500 : 1000,
        normalizedScore: null,
        releaseYear: null,
        ratedAt: null,
        sourceKind: "watchlist",
      });
      list.push(ratedMap.get(uid)!);
    }
  }

  return list.sort((a, b) => {
    const sa = a.normalizedScore ?? -1;
    const sb = b.normalizedScore ?? -1;
    if (sb !== sa) return sb - sa;
    return a.title.localeCompare(b.title);
  });
}
