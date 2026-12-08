
"use server";

import { prisma } from "@/lib/prisma";
import { buildMusicMatchKey } from "@/lib/musicMatch";
import { getLocalUserId, revalidateRatingViews } from "@/lib/serverHelpers";
import { getAlbumProgress } from "./albums";

async function findMusicByExternalOrMatch(
  externalId: string,
  title?: string,
  artist?: string,
  musicType: "track" | "album" = "track"
) {
  const exact = await prisma.music.findUnique({ where: { externalId } });
  if (exact) return exact;

  const targetKey = buildMusicMatchKey(title, artist);
  if (!targetKey) return null;

  const candidates = await prisma.music.findMany({
    where: { type: musicType },
    select: { id: true, externalId: true, title: true, artist: true, posterUrl: true, releaseDate: true, raw_metadata: true, type: true },
  });

  return candidates.find((c) => buildMusicMatchKey(c.title, c.artist) === targetKey) || null;
}

export async function saveRating(type: 'movie' | 'tv' | 'track' | 'album' | 'book' | 'game', mediaData: any, scores: Record<string, number>, extendedStats: any = {}) {
  try {
    const userId = await getLocalUserId();
    const user = { id: userId };

    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

    const globals = {
      status: extendedStats.status || "Completado",
      startDate: extendedStats.startDate ? new Date(extendedStats.startDate) : null,
      endDate: extendedStats.endDate ? new Date(extendedStats.endDate) : null,
      replayCount: extendedStats.replayCount ? parseInt(extendedStats.replayCount) : 0,
      review: extendedStats.review || null,
      customScoresJson: JSON.stringify(scores),
    };

    if (type === 'movie') {
      const movie = await prisma.movie.upsert({
        where: { tmdbId: mediaData.id },
        update: {},
        create: {
          tmdbId: mediaData.id,
          title: mediaData.title,
          posterUrl: mediaData.poster_path,
          releaseDate: mediaData.release_date ? new Date(mediaData.release_date) : null,
          raw_metadata: mediaData ? JSON.stringify(mediaData) : null
        }
      });

      const moviePayload = {
        inmersion: scores.inmersion ?? 0,
        impacto: scores.impacto ?? 0,
        ritmo: scores.ritmo ?? 0,
        personajes: scores.personajes ?? 0,
        rewatch: scores.rewatch ?? 0,
        satisfaccion: scores.satisfaccion ?? 0,
        audiovisual: scores.audiovisual ?? 0,
        trama: scores.trama ?? 0,
        totalScore,
        ...globals,
        bingeDays: extendedStats.bingeDays ? parseInt(extendedStats.bingeDays) : null,
        viewingMedium: extendedStats.viewingMedium || null,
        companions: extendedStats.companions || null,
      };

      await prisma.movieRating.upsert({
        where: { userId_movieId: { userId: user.id, movieId: movie.id } },
        update: moviePayload as any,
        create: { userId: user.id, movieId: movie.id, ...moviePayload } as any
      });

    } else if (type === 'tv') {
      const series = await prisma.series.upsert({
        where: { tmdbId: mediaData.id },
        update: {},
        create: {
          tmdbId: mediaData.id,
          title: mediaData.name,
          posterUrl: mediaData.poster_path,
          releaseDate: mediaData.first_air_date ? new Date(mediaData.first_air_date) : null,
          raw_metadata: mediaData ? JSON.stringify(mediaData) : null
        }
      });

      const seriesPayload = {
        enganche: scores.enganche ?? 0,
        personajes: scores.personajes ?? 0,
        impacto: scores.impacto ?? 0,
        diversion: scores.diversion ?? 0,
        consistencia: scores.consistencia ?? 0,
        historia: scores.historia ?? 0,
        final: scores.final ?? 0,
        ritmo: scores.ritmo ?? 0,
        soundtrack: scores.soundtrack ?? 0,
        escenografia: scores.escenografia ?? 0,
        totalScore,
        ...globals,
        bingeDays: extendedStats.bingeDays ? parseInt(extendedStats.bingeDays) : null,
        viewingMedium: extendedStats.viewingMedium || null,
        dropPoint: extendedStats.dropPoint || null,
        companions: extendedStats.companions || null,
      };

      await prisma.seriesRating.upsert({
        where: { userId_seriesId: { userId: user.id, seriesId: series.id } },
        update: seriesPayload as any,
        create: { userId: user.id, seriesId: series.id, ...seriesPayload } as any
      });

    } else if (type === 'track') {
      let releaseDateParsed: Date | null = null;
      try {
        if (mediaData.album?.release_date) {
          releaseDateParsed = new Date(mediaData.album.release_date.substring(0, 10));
        }
      } catch {}

      const incomingExternalId = String(mediaData.id);
      const incomingTitle = mediaData.name || "Unknown Track";
      const incomingArtist = mediaData.artists?.[0]?.name || "Unknown Artist";
      const incomingPoster = mediaData.album?.images?.[0]?.url || "";

      // Buscar primero por externalId exacto o por coincidencia normalizada (sincronización automática iTunes -> Deezer sin duplicar)
      const existingMusic = await findMusicByExternalOrMatch(
        incomingExternalId,
        incomingTitle,
        incomingArtist,
        "track"
      );

      let music;
      if (existingMusic) {
        const shouldMigrateId =
          existingMusic.externalId !== incomingExternalId &&
          incomingExternalId.startsWith("dz_");

        music = await prisma.music.update({
          where: { id: existingMusic.id },
          data: {
            ...(shouldMigrateId ? { externalId: incomingExternalId } : {}),
            posterUrl: incomingPoster || existingMusic.posterUrl,
            releaseDate: releaseDateParsed || existingMusic.releaseDate,
            raw_metadata: mediaData ? JSON.stringify(mediaData) : existingMusic.raw_metadata,
          },
        });
      } else {
        music = await prisma.music.create({
          data: {
            externalId: incomingExternalId,
            title: incomingTitle,
            type: 'track',
            artist: incomingArtist,
            posterUrl: incomingPoster,
            releaseDate: releaseDateParsed,
            raw_metadata: mediaData ? JSON.stringify(mediaData) : null
          }
        });
      }

      const trackPayload = {
        impactoEmocional: scores.impactoEmocional || 0,
        replay: scores.replay || 0,
        melodia: scores.melodia || 0,
        letra: scores.letra || 0,
        vocesInstrumental: scores.vocesInstrumental || 0,
        originalidad: scores.originalidad || 0,
        totalScore: totalScore || 0,
        ...globals,
        playCount: extendedStats.playCount ? parseInt(extendedStats.playCount) : null,
        bpm: extendedStats.bpm ? parseInt(extendedStats.bpm) : null,
        valence: extendedStats.valence || null,
        discoveryMonth: extendedStats.discoveryMonth ? new Date(extendedStats.discoveryMonth) : null,
      };

      await prisma.musicRating.upsert({
        where: { userId_musicId: { userId: user.id, musicId: music.id } },
        update: trackPayload,
        create: { userId: user.id, musicId: music.id, ...trackPayload }
      });

    } else if (type === 'album') {
      const albumExternalId = String(mediaData.id);
      const albumTitle = mediaData.name || "Unknown Album";
      const albumArtist = mediaData.artists?.[0]?.name || "Unknown Artist";
      const albumTracks = Array.isArray(mediaData.tracks) ? mediaData.tracks : [];

      if (albumTracks.length > 0) {
        const progress = await getAlbumProgress(albumExternalId, albumTracks, albumArtist);
        if (!progress.isUnlocked) {
          throw new Error(
            `Necesitas valorar al menos la mitad de las canciones del álbum (${progress.minRequiredTracks} de ${progress.totalTracks}). Llevas ${progress.ratedTracksCount}.`
          );
        }
      }

      let releaseDateParsed: Date | null = null;
      try {
        if (mediaData.release_date) {
          releaseDateParsed = new Date(String(mediaData.release_date).substring(0, 10));
        }
      } catch {}

      const incomingPoster = mediaData.posterUrl || mediaData.images?.[0]?.url || "";
      const existingAlbum = await findMusicByExternalOrMatch(
        albumExternalId,
        albumTitle,
        albumArtist,
        "album"
      );

      let albumRecord;
      if (existingAlbum) {
        albumRecord = await prisma.music.update({
          where: { id: existingAlbum.id },
          data: {
            posterUrl: incomingPoster || existingAlbum.posterUrl,
            releaseDate: releaseDateParsed || existingAlbum.releaseDate,
            raw_metadata: mediaData.raw_metadata
              ? typeof mediaData.raw_metadata === "string"
                ? mediaData.raw_metadata
                : JSON.stringify(mediaData.raw_metadata)
              : existingAlbum.raw_metadata,
          },
        });
      } else {
        albumRecord = await prisma.music.create({
          data: {
            externalId: albumExternalId,
            title: albumTitle,
            type: "album",
            artist: albumArtist,
            posterUrl: incomingPoster,
            releaseDate: releaseDateParsed,
            raw_metadata: mediaData.raw_metadata
              ? typeof mediaData.raw_metadata === "string"
                ? mediaData.raw_metadata
                : JSON.stringify(mediaData.raw_metadata)
              : JSON.stringify(mediaData),
          },
        });
      }

      const albumPayload = {
        impactoEmocional: scores.impactoEmocional || 0,
        replay: scores.replay || 0,
        melodia: scores.melodia || 0,
        letra: scores.letra || 0,
        vocesInstrumental: scores.vocesInstrumental || 0,
        originalidad: scores.originalidad || 0,
        totalScore: totalScore || 0,
        ...globals,
        playCount: extendedStats.playCount ? parseInt(extendedStats.playCount) : null,
        bpm: extendedStats.bpm ? parseInt(extendedStats.bpm) : null,
        valence: extendedStats.valence || null,
        discoveryMonth: extendedStats.discoveryMonth ? new Date(extendedStats.discoveryMonth) : null,
      };

      await prisma.musicRating.upsert({
        where: { userId_musicId: { userId: user.id, musicId: albumRecord.id } },
        update: albumPayload,
        create: { userId: user.id, musicId: albumRecord.id, ...albumPayload },
      });

    } else if (type === 'book') {
      const book = await prisma.book.upsert({
        where: { externalId: String(mediaData.id) },
        update: {},
        create: {
          externalId: String(mediaData.id),
          title: mediaData.title || "Unknown Book",
          author: mediaData.author || "Unknown Author",
          posterUrl: mediaData.posterUrl || "",
          releaseDate: null,
          raw_metadata: mediaData.raw_metadata ? (typeof mediaData.raw_metadata === "string" ? mediaData.raw_metadata : JSON.stringify(mediaData.raw_metadata)) : null,
        }
      });

      const bookPayload = {
        adiccion: scores.adiccion || 0,
        conexionPersonajes: scores.conexionPersonajes || 0,
        fluidezLectura: scores.fluidezLectura || 0,
        historia: scores.historia || 0,
        mundo: scores.mundo || 0,
        ritmo: scores.ritmo || 0,
        impacto: scores.impacto || 0,
        final: scores.final || 0,
        totalScore: totalScore || 0,
        ...globals,
        totalPages: extendedStats.totalPages ? parseInt(extendedStats.totalPages) : null,
        pagesPerDay: extendedStats.pagesPerDay ? parseFloat(extendedStats.pagesPerDay) : null,
        bookFormat: extendedStats.bookFormat || null,
        language: extendedStats.language || null
      };

      await prisma.bookRating.upsert({
        where: { userId_bookId: { userId: user.id, bookId: book.id } },
        update: bookPayload as any,
        create: { userId: user.id, bookId: book.id, ...bookPayload } as any
      });

    } else if (type === 'game') {
      const game = await prisma.game.upsert({
        where: { externalId: String(mediaData.id) },
        update: {},
        create: {
          externalId: String(mediaData.id),
          title: mediaData.title || "Unknown Game",
          posterUrl: mediaData.posterUrl || "",
          releaseDate: null,
          raw_metadata: mediaData.raw_metadata ? (typeof mediaData.raw_metadata === "string" ? mediaData.raw_metadata : JSON.stringify(mediaData.raw_metadata)) : null,
        }
      });

      const gamePayload = {
        jugabilidad: scores.jugabilidad || 0,
        adiccion: scores.adiccion || 0,
        disenoNiveles: scores.disenoNiveles || 0,
        arteEstetica: scores.arte || 0,
        graficos: scores.graficos || 0,
        historia: scores.historia || 0,
        inmersion: scores.inmersion || 0,
        sonido: scores.sonido || 0,
        musica: scores.musica || 0,
        impacto: scores.impacto || 0,
        gustoPersonal: scores.gustoPersonal || 0,
        dificultad: scores.dificultad || 0,
        rejugabilidad: scores.rejugabilidad || 0,
        rendimiento: scores.rendimiento || 0,
        conexionPersonajes: scores.personajes || 0,
        detalle: scores.detalle || 0,
        mecanicas: scores.mecanicas || 0,
        ia: scores.ia || 0,
        totalScore: totalScore || 0,
        ...globals,
        playtimeHours: extendedStats.playtimeHours ? parseFloat(extendedStats.playtimeHours) : null,
        completionTier: extendedStats.completionTier || null,
        platform: extendedStats.platform || null,
        playDays: extendedStats.playDays ? parseInt(extendedStats.playDays) : null,
        difficulty_meta: extendedStats.difficulty || null, // renamed because 'dificultad' is already a rating score
        achievementsPct: extendedStats.achievementsPct ? parseInt(extendedStats.achievementsPct) : null
      };

      await prisma.gameRating.upsert({
        where: { userId_gameId: { userId: user.id, gameId: game.id } },
        update: gamePayload as any,
        create: { userId: user.id, gameId: game.id, ...gamePayload } as any
      });
    }

    const moduleMap: Record<string, string> = {
      movie: "/movies",
      tv: "/series",
      track: "/music",
      album: "/albums",
      book: "/books",
      game: "/games",
    };
    revalidateRatingViews(moduleMap[type] ? [moduleMap[type]] : []);

    return { success: true };
  } catch (e: any) { 
    console.error("SAVE ERROR:", e); 
    throw new Error(e.message || String(e)); 
  }
}

export async function deleteRating(
  type: 'movie' | 'tv' | 'track' | 'album' | 'book' | 'game',
  mediaId: string,
  mediaData?: any
) {
  try {
    const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
    if (!user) return { success: false, deleted: 0 };

    let deleted = 0;

    if (type === 'movie') {
      const media = await prisma.movie.findUnique({ where: { tmdbId: parseInt(mediaId) } });
      if (media) {
        const res = await prisma.movieRating.deleteMany({ where: { userId: user.id, movieId: media.id } });
        deleted = res.count;
      }
    } else if (type === 'tv') {
      const media = await prisma.series.findUnique({ where: { tmdbId: parseInt(mediaId) } });
      if (media) {
        const res = await prisma.seriesRating.deleteMany({ where: { userId: user.id, seriesId: media.id } });
        deleted = res.count;
      }
    } else if (type === 'game') {
      const media = await prisma.game.findUnique({ where: { externalId: mediaId } });
      if (media) {
        const res = await prisma.gameRating.deleteMany({ where: { userId: user.id, gameId: media.id } });
        deleted = res.count;
      }
    } else if (type === 'book') {
      const media = await prisma.book.findUnique({ where: { externalId: mediaId } });
      if (media) {
        const res = await prisma.bookRating.deleteMany({ where: { userId: user.id, bookId: media.id } });
        deleted = res.count;
      }
    } else if (type === 'track' || type === 'album') {
      const media = await findMusicByExternalOrMatch(
        mediaId,
        mediaData?.name,
        mediaData?.artists?.[0]?.name,
        type === 'album' ? "album" : "track"
      );
      if (media) {
        const res = await prisma.musicRating.deleteMany({ where: { userId: user.id, musicId: media.id } });
        deleted = res.count;
      }
    }

    const moduleMap: Record<string, string> = {
      movie: "/movies",
      tv: "/series",
      track: "/music",
      album: "/albums",
      book: "/books",
      game: "/games",
    };
    revalidateRatingViews([
      ...(moduleMap[type] ? [moduleMap[type]] : []),
      `/rate/${type}/${mediaId}`,
    ]);

    return { success: true, deleted };
  } catch (e: any) {
    console.error("DELETE ERROR:", e);
    throw new Error(e.message || String(e));
  }
}

export async function getCommunityStatsDetailed(type: string, id: string, mediaData?: any) {
  try {
    let advanced = {};
    if (type === 'game') {
      const game = await prisma.game.findUnique({ where: { externalId: id } });
      if (!game) return null;
      const stats = await prisma.gameRating.aggregate({
        where: { gameId: game.id },
        _avg: { totalScore: true, playtimeHours: true, achievementsPct: true },
        _max: { playtimeHours: true },
        _min: { playtimeHours: true },
        _count: { id: true }
      });
      // Platform distribution
      const platforms = await prisma.gameRating.groupBy({
        by: ['platform'],
        where: { gameId: game.id, platform: { not: null } },
        _count: { platform: true },
        orderBy: { _count: { platform: 'desc' } },
        take: 1
      });
      // Tier distribution
      const tiers = await prisma.gameRating.groupBy({
        by: ['completionTier'],
        where: { gameId: game.id, completionTier: { not: "" } },
        _count: { completionTier: true },
        orderBy: { _count: { completionTier: 'desc' } },
        take: 1
      });
      
      advanced = {
        maxPlaytime: stats._max.playtimeHours,
        avgPlaytime: stats._avg.playtimeHours,
        avgAchievements: stats._avg.achievementsPct,
        topPlatform: platforms.length > 0 ? platforms[0].platform : 'N/A',
        topTier: tiers.length > 0 ? tiers[0].completionTier : 'N/A'
      };
      return { base: stats, advanced };
    } else if (type === 'tv') {
      const tv = await prisma.series.findUnique({ where: { tmdbId: parseInt(id) } });
      if (!tv) return null;
      const stats = await prisma.seriesRating.aggregate({
        where: { seriesId: tv.id },
        _avg: { totalScore: true, bingeDays: true },
        _max: { bingeDays: true },
        _count: { id: true }
      });
      const platforms = await prisma.seriesRating.groupBy({
        by: ['viewingMedium'],
        where: { seriesId: tv.id, viewingMedium: { not: "" } },
        _count: { viewingMedium: true },
        orderBy: { _count: { viewingMedium: 'desc' } },
        take: 1
      });
      advanced = {
        maxBingeDays: stats._max.bingeDays,
        avgBingeDays: stats._avg.bingeDays,
        topPlatform: platforms.length > 0 ? platforms[0].viewingMedium : 'N/A'
      };
      return { base: stats, advanced };
    } else if (type === 'movie') {
      const movie = await prisma.movie.findUnique({ where: { tmdbId: parseInt(id) } });
      if (!movie) return null;
      const stats = await prisma.movieRating.aggregate({
        where: { movieId: movie.id },
        _avg: { totalScore: true },
        _count: { id: true }
      });
      const platforms = await prisma.movieRating.groupBy({
        by: ['viewingMedium'],
        where: { movieId: movie.id, viewingMedium: { not: "" } },
        _count: { viewingMedium: true },
        orderBy: { _count: { viewingMedium: 'desc' } },
        take: 1
      });
      advanced = {
        topPlatform: platforms.length > 0 ? platforms[0].viewingMedium : 'N/A'
      };
      return { base: stats, advanced };
    } else if (type === 'book') {
      const book = await prisma.book.findUnique({ where: { externalId: id } });
      if (!book) return null;
      const stats = await prisma.bookRating.aggregate({
        where: { bookId: book.id },
        _avg: { totalScore: true, totalPages: true, pagesPerDay: true },
        _max: { pagesPerDay: true },
        _count: { id: true }
      });
      const formats = await prisma.bookRating.groupBy({
        by: ['bookFormat'],
        where: { bookId: book.id, bookFormat: { not: "" } },
        _count: { bookFormat: true },
        orderBy: { _count: { bookFormat: 'desc' } },
        take: 1
      });
      advanced = {
        avgPages: stats._avg.totalPages,
        maxPagesPerDay: stats._max.pagesPerDay,
        topFormat: formats.length > 0 ? formats[0].bookFormat : 'N/A'
      };
      return { base: stats, advanced };
    } else if (type === 'track' || type === 'album') {
      const track = await findMusicByExternalOrMatch(
        id,
        mediaData?.name,
        mediaData?.artists?.[0]?.name,
        type === 'album' ? "album" : "track"
      );
      if (!track) return null;
      const stats = await prisma.musicRating.aggregate({
        where: { musicId: track.id },
        _avg: { totalScore: true, playCount: true, bpm: true },
        _count: { id: true }
      });
      return stats._count.id > 0 ? { base: stats, advanced: {} } : null;
    }
    return null;
  } catch(e) {
    console.error(e);
    return null;
  }
}


function mergeCustomScores<T extends { customScoresJson?: string | null }>(rating: T | null): T | null {
  if (!rating) return null;
  if (!rating.customScoresJson) return rating;
  try {
    const parsed = JSON.parse(rating.customScoresJson);
    if (parsed && typeof parsed === "object") {
      return { ...rating, ...parsed };
    }
  } catch {}
  return rating;
}

export async function getUserRating(type: 'movie' | 'tv' | 'track' | 'album' | 'book' | 'game', mediaId: string, mediaData?: any) {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) return null;

  if (type === 'movie') {
    const media = await prisma.movie.findUnique({ where: { tmdbId: parseInt(mediaId) } });
    if (!media) return null;
    const rating = await prisma.movieRating.findFirst({ where: { userId: user.id, movieId: media.id } });
    return mergeCustomScores(rating);
  }
  if (type === 'tv') {
    const media = await prisma.series.findUnique({ where: { tmdbId: parseInt(mediaId) } });
    if (!media) return null;
    const rating = await prisma.seriesRating.findFirst({ where: { userId: user.id, seriesId: media.id } });
    return mergeCustomScores(rating);
  }
  if (type === 'game') {
    const media = await prisma.game.findUnique({ where: { externalId: mediaId } });
    if (!media) return null;
    const rating = await prisma.gameRating.findFirst({ where: { userId: user.id, gameId: media.id } });
    if (!rating) return null;

    return mergeCustomScores({
      ...rating,
      arte: rating.arteEstetica,
      personajes: rating.conexionPersonajes,
    });
  }
  if (type === 'book') {
    const media = await prisma.book.findUnique({ where: { externalId: mediaId } });
    if (!media) return null;
    const rating = await prisma.bookRating.findFirst({ where: { userId: user.id, bookId: media.id } });
    return mergeCustomScores(rating);
  }
  if (type === 'track' || type === 'album') {
    const media = await findMusicByExternalOrMatch(
      mediaId,
      mediaData?.name,
      mediaData?.artists?.[0]?.name,
      type === 'album' ? "album" : "track"
    );
    if (!media) return null;
    const rating = await prisma.musicRating.findFirst({ where: { userId: user.id, musicId: media.id } });
    return mergeCustomScores(rating);
  }
  return null;
}
