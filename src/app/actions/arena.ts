"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import type { ClassicMediaKey } from "@/lib/classicMediaDefaults";
import { parseCategoriesJson } from "@/lib/customModules";
import {
  extractClassicCategoryScores,
  getLocalUserId,
  normalizeTmdbPoster,
  parseReleaseYear as parseYear,
} from "@/lib/serverHelpers";
import {
  computeEloUpdate,
  type ArenaWorkDTO,
  type DuelHistoryDTO,
  type TournamentRecordDTO,
  type WorkEloDTO,
} from "@/lib/arena";

/**
 * Carga todas las obras valoradas (clásicas + custom) CON el desglose completo
 * categoría a categoría para el Comparador (2-4 obras), Duelos 1v1 Elo y Brackets.
 */
export async function getArenaWorksWithCategories(): Promise<ArenaWorkDTO[]> {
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

  const list: ArenaWorkDTO[] = [];

  const movieCfg = cfgMap.get("movie")!;
  for (const r of movieRatings) {
    const extId = String(r.movie.tmdbId);
    const maxScore = movieCfg.maxScore || 1000;
    list.push({
      uid: `movie::${extId}`,
      mediaType: "movie",
      externalId: extId,
      title: r.movie.title,
      subtitle: null,
      posterUrl: normalizeTmdbPoster(r.movie.posterUrl),
      mediaLabel: movieCfg.name,
      colorHex: movieCfg.colorHex,
      rateUrl: `/rate/movie/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.movie.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      categoryScores: extractClassicCategoryScores(r as any, movieCfg.categories),
    });
  }

  const tvCfg = cfgMap.get("tv")!;
  for (const r of seriesRatings) {
    const extId = String(r.series.tmdbId);
    const maxScore = tvCfg.maxScore || 1000;
    list.push({
      uid: `tv::${extId}`,
      mediaType: "tv",
      externalId: extId,
      title: r.series.title,
      subtitle: null,
      posterUrl: normalizeTmdbPoster(r.series.posterUrl),
      mediaLabel: tvCfg.name,
      colorHex: tvCfg.colorHex,
      rateUrl: `/rate/tv/${extId}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.series.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      categoryScores: extractClassicCategoryScores(r as any, tvCfg.categories),
    });
  }

  const gameCfg = cfgMap.get("game")!;
  for (const r of gameRatings) {
    const extId = r.game.externalId;
    const maxScore = gameCfg.maxScore || 1500;
    list.push({
      uid: `game::${extId}`,
      mediaType: "game",
      externalId: extId,
      title: r.game.title,
      subtitle: null,
      posterUrl: r.game.posterUrl || null,
      mediaLabel: gameCfg.name,
      colorHex: gameCfg.colorHex,
      rateUrl: `/rate/game/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.game.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      categoryScores: extractClassicCategoryScores(r as any, gameCfg.categories),
    });
  }

  const bookCfg = cfgMap.get("book")!;
  for (const r of bookRatings) {
    const extId = r.book.externalId;
    const maxScore = bookCfg.maxScore || 1000;
    list.push({
      uid: `book::${extId}`,
      mediaType: "book",
      externalId: extId,
      title: r.book.title,
      subtitle: r.book.author || null,
      posterUrl: r.book.posterUrl || null,
      mediaLabel: bookCfg.name,
      colorHex: bookCfg.colorHex,
      rateUrl: `/rate/book/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.book.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      categoryScores: extractClassicCategoryScores(r as any, bookCfg.categories),
    });
  }

  const musicCfg = cfgMap.get("track")!;
  for (const r of musicRatings) {
    const extId = r.music.externalId;
    const maxScore = musicCfg.maxScore || 1000;
    list.push({
      uid: `track::${extId}`,
      mediaType: "track",
      externalId: extId,
      title: r.music.title,
      subtitle: r.music.artist || null,
      posterUrl: r.music.posterUrl || null,
      mediaLabel: musicCfg.name,
      colorHex: musicCfg.colorHex,
      rateUrl: `/rate/track/${encodeURIComponent(extId)}`,
      score: r.totalScore,
      maxScore,
      normalizedScore: Math.round((r.totalScore / maxScore) * 1000),
      releaseYear: parseYear(r.music.releaseDate),
      ratedAt: r.createdAt.toISOString(),
      categoryScores: extractClassicCategoryScores(r as any, musicCfg.categories),
    });
  }

  for (const r of customRatings) {
    const mod = r.item.module;
    const mediaType = `custom:${mod.slug}`;
    const extId = r.item.externalId;
    const maxScore = mod.maxScore || 1000;
    const cats = parseCategoriesJson(mod.categoriesJson);
    let scoreMap: Record<string, number> = {};
    try {
      scoreMap = JSON.parse(r.scoresJson);
    } catch {}

    list.push({
      uid: `${mediaType}::${extId}`,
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
      categoryScores: cats.map((c) => ({
        id: c.id,
        label: c.label,
        score: typeof scoreMap[c.id] === "number" ? Math.round(scoreMap[c.id]) : 0,
        max: c.max,
      })),
    });
  }

  return list.sort((a, b) => b.normalizedScore - a.normalizedScore);
}

export async function getArenaState(): Promise<{
  eloRatings: WorkEloDTO[];
  duelHistory: DuelHistoryDTO[];
  tournaments: TournamentRecordDTO[];
}> {
  const userId = await getLocalUserId();
  const [eloRows, duelRows, tournRows] = await Promise.all([
    prisma.workEloRating.findMany({ where: { userId }, orderBy: { elo: "desc" } }),
    prisma.duelHistory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.tournamentRecord.findMany({ where: { userId }, orderBy: { completedAt: "desc" }, take: 40 }),
  ]);

  return {
    eloRatings: eloRows.map((r) => ({
      uid: `${r.mediaType}::${r.externalId}`,
      mediaType: r.mediaType,
      externalId: r.externalId,
      title: r.title,
      posterUrl: r.posterUrl ?? null,
      mediaLabel: r.mediaLabel,
      colorHex: r.colorHex,
      rateUrl: r.rateUrl,
      elo: Number(r.elo.toFixed(1)),
      wins: r.wins,
      losses: r.losses,
      matches: r.matches,
    })),
    duelHistory: duelRows.map((d) => ({
      id: d.id,
      winnerUid: `${d.winnerMediaType}::${d.winnerExternalId}`,
      winnerTitle: d.winnerTitle,
      loserUid: `${d.loserMediaType}::${d.loserExternalId}`,
      loserTitle: d.loserTitle,
      scoreDiff: d.scoreDiff,
      eloDelta: Number(d.eloDelta.toFixed(1)),
      mode: d.mode,
      createdAt: d.createdAt.toISOString(),
    })),
    tournaments: tournRows.map((t) => ({
      id: t.id,
      name: t.name,
      size: t.size,
      filterLabel: t.filterLabel,
      seedingMode: t.seedingMode,
      championMediaType: t.championMediaType,
      championExternalId: t.championExternalId,
      championTitle: t.championTitle,
      championPosterUrl: t.championPosterUrl ?? null,
      championMediaLabel: t.championMediaLabel,
      championColorHex: t.championColorHex,
      championRateUrl: t.championRateUrl,
      runnerUpTitle: t.runnerUpTitle ?? null,
      completedAt: t.completedAt.toISOString(),
    })),
  };
}

export async function recordDuelResult(input: {
  winner: {
    mediaType: string;
    externalId: string;
    title: string;
    posterUrl?: string | null;
    mediaLabel: string;
    colorHex: string;
    rateUrl: string;
    normalizedScore: number;
  };
  loser: {
    mediaType: string;
    externalId: string;
    title: string;
    posterUrl?: string | null;
    mediaLabel: string;
    colorHex: string;
    rateUrl: string;
    normalizedScore: number;
  };
  scoreDiff: number;
  mode: "precision" | "free";
}): Promise<{
  winnerElo: WorkEloDTO;
  loserElo: WorkEloDTO;
  duel: DuelHistoryDTO;
}> {
  const userId = await getLocalUserId();

  const [existingWinner, existingLoser] = await Promise.all([
    prisma.workEloRating.findUnique({
      where: {
        userId_mediaType_externalId: {
          userId,
          mediaType: input.winner.mediaType,
          externalId: input.winner.externalId,
        },
      },
    }),
    prisma.workEloRating.findUnique({
      where: {
        userId_mediaType_externalId: {
          userId,
          mediaType: input.loser.mediaType,
          externalId: input.loser.externalId,
        },
      },
    }),
  ]);

  // Elo inicial suavemente calibrado con el puntaje Critiq (1200..1800) si es el primer duelo
  const baseWinnerElo = existingWinner?.elo ?? 1200 + input.winner.normalizedScore * 0.6;
  const baseLoserElo = existingLoser?.elo ?? 1200 + input.loser.normalizedScore * 0.6;

  const { nextWinnerElo, nextLoserElo, delta } = computeEloUpdate(baseWinnerElo, baseLoserElo, 32);

  const [wRow, lRow, dRow] = await Promise.all([
    prisma.workEloRating.upsert({
      where: {
        userId_mediaType_externalId: {
          userId,
          mediaType: input.winner.mediaType,
          externalId: input.winner.externalId,
        },
      },
      update: {
        title: input.winner.title,
        posterUrl: input.winner.posterUrl ?? null,
        mediaLabel: input.winner.mediaLabel,
        colorHex: input.winner.colorHex,
        rateUrl: input.winner.rateUrl,
        elo: nextWinnerElo,
        wins: { increment: 1 },
        matches: { increment: 1 },
      },
      create: {
        userId,
        mediaType: input.winner.mediaType,
        externalId: input.winner.externalId,
        title: input.winner.title,
        posterUrl: input.winner.posterUrl ?? null,
        mediaLabel: input.winner.mediaLabel,
        colorHex: input.winner.colorHex,
        rateUrl: input.winner.rateUrl,
        elo: nextWinnerElo,
        wins: 1,
        losses: 0,
        matches: 1,
      },
    }),
    prisma.workEloRating.upsert({
      where: {
        userId_mediaType_externalId: {
          userId,
          mediaType: input.loser.mediaType,
          externalId: input.loser.externalId,
        },
      },
      update: {
        title: input.loser.title,
        posterUrl: input.loser.posterUrl ?? null,
        mediaLabel: input.loser.mediaLabel,
        colorHex: input.loser.colorHex,
        rateUrl: input.loser.rateUrl,
        elo: nextLoserElo,
        losses: { increment: 1 },
        matches: { increment: 1 },
      },
      create: {
        userId,
        mediaType: input.loser.mediaType,
        externalId: input.loser.externalId,
        title: input.loser.title,
        posterUrl: input.loser.posterUrl ?? null,
        mediaLabel: input.loser.mediaLabel,
        colorHex: input.loser.colorHex,
        rateUrl: input.loser.rateUrl,
        elo: nextLoserElo,
        wins: 0,
        losses: 1,
        matches: 1,
      },
    }),
    prisma.duelHistory.create({
      data: {
        userId,
        winnerMediaType: input.winner.mediaType,
        winnerExternalId: input.winner.externalId,
        winnerTitle: input.winner.title,
        loserMediaType: input.loser.mediaType,
        loserExternalId: input.loser.externalId,
        loserTitle: input.loser.title,
        scoreDiff: Math.max(0, Math.round(input.scoreDiff)),
        eloDelta: delta,
        mode: input.mode,
      },
    }),
  ]);

  revalidatePath("/arena");

  return {
    winnerElo: {
      uid: `${wRow.mediaType}::${wRow.externalId}`,
      mediaType: wRow.mediaType,
      externalId: wRow.externalId,
      title: wRow.title,
      posterUrl: wRow.posterUrl ?? null,
      mediaLabel: wRow.mediaLabel,
      colorHex: wRow.colorHex,
      rateUrl: wRow.rateUrl,
      elo: Number(wRow.elo.toFixed(1)),
      wins: wRow.wins,
      losses: wRow.losses,
      matches: wRow.matches,
    },
    loserElo: {
      uid: `${lRow.mediaType}::${lRow.externalId}`,
      mediaType: lRow.mediaType,
      externalId: lRow.externalId,
      title: lRow.title,
      posterUrl: lRow.posterUrl ?? null,
      mediaLabel: lRow.mediaLabel,
      colorHex: lRow.colorHex,
      rateUrl: lRow.rateUrl,
      elo: Number(lRow.elo.toFixed(1)),
      wins: lRow.wins,
      losses: lRow.losses,
      matches: lRow.matches,
    },
    duel: {
      id: dRow.id,
      winnerUid: `${dRow.winnerMediaType}::${dRow.winnerExternalId}`,
      winnerTitle: dRow.winnerTitle,
      loserUid: `${dRow.loserMediaType}::${dRow.loserExternalId}`,
      loserTitle: dRow.loserTitle,
      scoreDiff: dRow.scoreDiff,
      eloDelta: Number(dRow.eloDelta.toFixed(1)),
      mode: dRow.mode,
      createdAt: dRow.createdAt.toISOString(),
    },
  };
}

export async function saveTournamentRecord(input: {
  name: string;
  size: number;
  filterLabel: string;
  seedingMode: string;
  champion: {
    mediaType: string;
    externalId: string;
    title: string;
    posterUrl?: string | null;
    mediaLabel: string;
    colorHex: string;
    rateUrl: string;
  };
  runnerUpTitle?: string | null;
  bracketJson?: string | null;
}): Promise<TournamentRecordDTO> {
  const userId = await getLocalUserId();
  const row = await prisma.tournamentRecord.create({
    data: {
      userId,
      name: input.name.trim() || `Torneo Top ${input.size}`,
      size: input.size,
      filterLabel: input.filterLabel,
      seedingMode: input.seedingMode,
      championMediaType: input.champion.mediaType,
      championExternalId: input.champion.externalId,
      championTitle: input.champion.title,
      championPosterUrl: input.champion.posterUrl ?? null,
      championMediaLabel: input.champion.mediaLabel,
      championColorHex: input.champion.colorHex,
      championRateUrl: input.champion.rateUrl,
      runnerUpTitle: input.runnerUpTitle ?? null,
      bracketJson: input.bracketJson ?? null,
    },
  });

  revalidatePath("/arena");
  revalidatePath(input.champion.rateUrl);

  return {
    id: row.id,
    name: row.name,
    size: row.size,
    filterLabel: row.filterLabel,
    seedingMode: row.seedingMode,
    championMediaType: row.championMediaType,
    championExternalId: row.championExternalId,
    championTitle: row.championTitle,
    championPosterUrl: row.championPosterUrl ?? null,
    championMediaLabel: row.championMediaLabel,
    championColorHex: row.championColorHex,
    championRateUrl: row.championRateUrl,
    runnerUpTitle: row.runnerUpTitle ?? null,
    completedAt: row.completedAt.toISOString(),
  };
}

export async function deleteTournamentRecord(id: string) {
  const existing = await prisma.tournamentRecord.findUnique({ where: { id } });
  if (!existing) return { success: true };
  await prisma.tournamentRecord.delete({ where: { id } });
  revalidatePath("/arena");
  revalidatePath(existing.championRateUrl);
  return { success: true };
}

export async function getWorkChampionTrophies(mediaType: string, externalId: string) {
  const userId = await getLocalUserId();
  const rows = await prisma.tournamentRecord.findMany({
    where: {
      userId,
      championMediaType: mediaType,
      championExternalId: externalId,
    },
    orderBy: { completedAt: "desc" },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    size: r.size,
    filterLabel: r.filterLabel,
    completedAt: r.completedAt.toISOString(),
  }));
}
