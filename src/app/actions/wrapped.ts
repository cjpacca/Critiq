"use server";

import { prisma } from "@/lib/prisma";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import type { ClassicMediaKey } from "@/lib/classicMediaDefaults";
import type { WrappedRawWork } from "@/lib/wrapped";
import { normalizeTmdbPoster, parseJsonSafe } from "@/lib/serverHelpers";

interface WrappedRawMeta {
  credits?: { crew?: { job?: string; name?: string }[] };
  created_by?: { name?: string }[];
  networks?: { name?: string }[];
  enriched_developer?: string;
  developers?: { name?: string }[];
  publishers?: { name?: string }[];
  popularity?: number;
  ratings_count?: number;
  rank?: number;
}

function getEffectiveDate(endDate: Date | null | undefined, createdAt: Date): Date {
  if (endDate && Number.isFinite(endDate.getTime())) return endDate;
  return createdAt;
}

export async function getWrappedDataset(): Promise<{
  allWorks: WrappedRawWork[];
  diaryDates: { year: number; month: number }[];
  availableYears: number[];
  defaultYear: number;
  defaultMonth: number;
}> {
  const [
    classicConfigs,
    movieRatings,
    seriesRatings,
    gameRatings,
    musicRatings,
    bookRatings,
    customRatings,
    diaryEntries,
  ] = await Promise.all([
    getAllClassicMediaConfigs(),
    prisma.movieRating.findMany({ include: { movie: true } }),
    prisma.seriesRating.findMany({ include: { series: true } }),
    prisma.gameRating.findMany({ include: { game: true } }),
    prisma.musicRating.findMany({ include: { music: true } }),
    prisma.bookRating.findMany({ include: { book: true } }),
    prisma.customMediaRating.findMany({
      include: { item: { include: { module: true } } },
    }),
    prisma.diaryEntry.findMany({ select: { entryDate: true } }),
  ]);

  const cfgMap = new Map<ClassicMediaKey, (typeof classicConfigs)[number]>();
  for (const c of classicConfigs) cfgMap.set(c.mediaKey, c);

  const works: WrappedRawWork[] = [];

  // Películas
  const movieCfg = cfgMap.get("movie")!;
  for (const r of movieRatings) {
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const meta = parseJsonSafe<WrappedRawMeta>(r.movie.raw_metadata);
    const director =
      meta?.credits?.crew?.find((c) => c.job === "Director")?.name || null;
    const extId = String(r.movie.tmdbId);
    const maxScore = movieCfg.maxScore || 1000;
    works.push({
      uid: `movie::${extId}`,
      mediaType: "movie",
      externalId: extId,
      title: r.movie.title,
      subtitle: director,
      creator: director,
      posterUrl: normalizeTmdbPoster(r.movie.posterUrl),
      mediaLabel: movieCfg.name,
      colorHex: movieCfg.colorHex,
      rateUrl: `/rate/movie/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      popularity: typeof meta?.popularity === "number" ? meta.popularity : null,
    });
  }

  // Series
  const tvCfg = cfgMap.get("tv")!;
  for (const r of seriesRatings) {
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const meta = parseJsonSafe<WrappedRawMeta>(r.series.raw_metadata);
    const creator = meta?.created_by?.[0]?.name || meta?.networks?.[0]?.name || null;
    const extId = String(r.series.tmdbId);
    const maxScore = tvCfg.maxScore || 1000;
    works.push({
      uid: `tv::${extId}`,
      mediaType: "tv",
      externalId: extId,
      title: r.series.title,
      subtitle: creator,
      creator,
      posterUrl: normalizeTmdbPoster(r.series.posterUrl),
      mediaLabel: tvCfg.name,
      colorHex: tvCfg.colorHex,
      rateUrl: `/rate/tv/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      bingeDays: r.bingeDays || 0,
      popularity: typeof meta?.popularity === "number" ? meta.popularity : null,
    });
  }

  // Videojuegos
  const gameCfg = cfgMap.get("game")!;
  for (const r of gameRatings) {
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const meta = parseJsonSafe<WrappedRawMeta>(r.game.raw_metadata);
    const dev =
      meta?.enriched_developer ||
      meta?.developers?.[0]?.name ||
      meta?.publishers?.[0]?.name ||
      null;
    const extId = r.game.externalId;
    const maxScore = gameCfg.maxScore || 1500;
    works.push({
      uid: `game::${extId}`,
      mediaType: "game",
      externalId: extId,
      title: r.game.title,
      subtitle: dev,
      creator: dev,
      posterUrl: r.game.posterUrl || null,
      mediaLabel: gameCfg.name,
      colorHex: gameCfg.colorHex,
      rateUrl: `/rate/game/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      playtimeHours: r.playtimeHours || 0,
      popularity: typeof meta?.ratings_count === "number" ? meta.ratings_count : null,
    });
  }

  // Libros
  const bookCfg = cfgMap.get("book")!;
  for (const r of bookRatings) {
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const extId = r.book.externalId;
    const maxScore = bookCfg.maxScore || 1000;
    works.push({
      uid: `book::${extId}`,
      mediaType: "book",
      externalId: extId,
      title: r.book.title,
      subtitle: r.book.author || null,
      creator: r.book.author || null,
      posterUrl: r.book.posterUrl || null,
      mediaLabel: bookCfg.name,
      colorHex: bookCfg.colorHex,
      rateUrl: `/rate/book/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      totalPages: r.totalPages || 0,
    });
  }

  // Música
  const musicCfg = cfgMap.get("track")!;
  for (const r of musicRatings) {
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const meta = parseJsonSafe<WrappedRawMeta>(r.music.raw_metadata);
    const extId = r.music.externalId;
    const maxScore = musicCfg.maxScore || 1000;
    works.push({
      uid: `track::${extId}`,
      mediaType: "track",
      externalId: extId,
      title: r.music.title,
      subtitle: r.music.artist || null,
      creator: r.music.artist || null,
      posterUrl: r.music.posterUrl || null,
      mediaLabel: musicCfg.name,
      colorHex: musicCfg.colorHex,
      rateUrl: `/rate/track/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      popularity: typeof meta?.rank === "number" ? meta.rank : null,
    });
  }

  // Módulos Custom (Anime, Manga, Cómics, Podcasts, Documentales, Stand-up, Gastronomía, Viajes...)
  for (const r of customRatings) {
    const mod = r.item.module;
    const dt = getEffectiveDate(r.endDate, r.createdAt);
    const mediaType = `custom:${mod.slug}`;
    const extId = r.item.externalId;
    const maxScore = mod.maxScore || 1000;
    const creator = r.item.subtitle?.split("·")[0]?.trim() || null;
    works.push({
      uid: `${mediaType}::${extId}`,
      mediaType,
      externalId: extId,
      title: r.item.title,
      subtitle: r.item.subtitle || null,
      creator,
      posterUrl: r.item.posterUrl || null,
      mediaLabel: mod.name,
      colorHex: mod.colorHex,
      rateUrl: `/media/${mod.slug}/rate/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      dateIso: dt.toISOString(),
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
    });
  }

  const diaryDates = diaryEntries.map((d) => ({
    year: d.entryDate.getFullYear(),
    month: d.entryDate.getMonth() + 1,
  }));

  const yearSet = new Set<number>();
  const now = new Date();
  yearSet.add(now.getFullYear());
  for (const w of works) yearSet.add(w.year);

  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  // Elegir el mes/año más reciente con actividad real como valor inicial
  let defaultYear = availableYears[0] || now.getFullYear();
  let defaultMonth = now.getMonth() + 1;
  if (works.length > 0) {
    const latest = [...works].sort((a, b) => b.dateIso.localeCompare(a.dateIso))[0];
    defaultYear = latest.year;
    defaultMonth = latest.month;
  }

  return {
    allWorks: works,
    diaryDates,
    availableYears,
    defaultYear,
    defaultMonth,
  };
}
