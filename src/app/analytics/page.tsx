import { prisma } from "@/lib/prisma";
import {
  safeParseJson,
  splitCommaTags,
  splitMusicArtists,
  type AnalyticsRatingItem,
  type EntityTag,
} from "@/lib/analytics";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";

export const revalidate = 0;

function extractMovieEntities(rawMeta: any): EntityTag[] {
  const tags: EntityTag[] = [];
  if (!rawMeta) return tags;

  if (Array.isArray(rawMeta.genres)) {
    for (const g of rawMeta.genres) {
      if (g?.name) tags.push({ name: g.name, kind: "genre", role: "Género" });
    }
  }
  if (Array.isArray(rawMeta.credits?.crew)) {
    for (const member of rawMeta.credits.crew) {
      if (member?.job === "Director" && member?.name) {
        tags.push({ name: member.name, kind: "creator", role: "Director" });
      }
    }
  }
  if (Array.isArray(rawMeta.credits?.cast)) {
    for (const actor of rawMeta.credits.cast.slice(0, 3)) {
      if (actor?.name) {
        tags.push({ name: actor.name, kind: "creator", role: "Elenco" });
      }
    }
  }
  return tags;
}

function extractSeriesEntities(rawMeta: any): EntityTag[] {
  const tags: EntityTag[] = [];
  if (!rawMeta) return tags;

  if (Array.isArray(rawMeta.genres)) {
    for (const g of rawMeta.genres) {
      if (g?.name) tags.push({ name: g.name, kind: "genre", role: "Género" });
    }
  }
  if (Array.isArray(rawMeta.created_by)) {
    for (const c of rawMeta.created_by) {
      if (c?.name) tags.push({ name: c.name, kind: "creator", role: "Creador" });
    }
  }
  if (Array.isArray(rawMeta.credits?.cast)) {
    for (const actor of rawMeta.credits.cast.slice(0, 3)) {
      if (actor?.name) {
        tags.push({ name: actor.name, kind: "creator", role: "Elenco" });
      }
    }
  }
  return tags;
}

function extractGameEntities(rawMeta: any): EntityTag[] {
  const tags: EntityTag[] = [];
  if (!rawMeta) return tags;

  for (const dev of splitCommaTags(rawMeta.enriched_developer)) {
    tags.push({ name: dev, kind: "creator", role: "Estudio" });
  }
  for (const gen of splitCommaTags(rawMeta.enriched_genre)) {
    tags.push({ name: gen, kind: "genre", role: "Género" });
  }
  if (Array.isArray(rawMeta.genres)) {
    for (const g of rawMeta.genres) {
      const name = typeof g === "string" ? g : g?.name;
      if (name) tags.push({ name, kind: "genre", role: "Género" });
    }
  }
  if (Array.isArray(rawMeta.developers)) {
    for (const d of rawMeta.developers) {
      const name = typeof d === "string" ? d : d?.name;
      if (name) tags.push({ name, kind: "creator", role: "Estudio" });
    }
  }
  return tags;
}

function extractBookEntities(author: string | null | undefined, rawMeta: any): EntityTag[] {
  const tags: EntityTag[] = [];
  if (author && author.toLowerCase() !== "unknown author" && author.toLowerCase() !== "autor desconocido") {
    tags.push({ name: author.trim(), kind: "creator", role: "Autor" });
  }
  if (Array.isArray(rawMeta?.subjects)) {
    for (const s of rawMeta.subjects.slice(0, 3)) {
      if (typeof s === "string" && s.trim().length > 1) {
        tags.push({ name: s.trim(), kind: "genre", role: "Género" });
      }
    }
  }
  return tags;
}

function extractMusicEntities(artist: string | null | undefined, rawMeta: any): EntityTag[] {
  const tags: EntityTag[] = [];
  const artists = splitMusicArtists(artist, rawMeta);
  for (const a of artists) {
    tags.push({ name: a, kind: "creator", role: "Artista" });
  }
  if (rawMeta?.primaryGenreName && typeof rawMeta.primaryGenreName === "string") {
    tags.push({ name: rawMeta.primaryGenreName.trim(), kind: "genre", role: "Género" });
  }
  return tags;
}

export default async function AnalyticsPage() {
  const [movieRatings, seriesRatings, gameRatings, bookRatings, musicRatings] = await Promise.all([
    prisma.movieRating.findMany({ include: { movie: true } }),
    prisma.seriesRating.findMany({ include: { series: true } }),
    prisma.gameRating.findMany({ include: { game: true } }),
    prisma.bookRating.findMany({ include: { book: true } }),
    prisma.musicRating.findMany({ include: { music: true } }),
  ]);

  const items: AnalyticsRatingItem[] = [
    ...movieRatings.map((r) => {
      const meta = safeParseJson(r.movie.raw_metadata);
      return {
        id: r.id,
        externalId: String(r.movie.tmdbId),
        rateType: "movie" as const,
        mediaType: "movie" as const,
        title: r.movie.title,
        poster: r.movie.posterUrl ? `https://image.tmdb.org/t/p/w300${r.movie.posterUrl}` : "",
        rawScore: r.totalScore,
        maxScore: 1000,
        normalizedScore: r.totalScore,
        dateIso: (r.endDate ?? r.createdAt).toISOString(),
        createdAtIso: r.createdAt.toISOString(),
        categoryScores: {
          inmersion: r.inmersion,
          impacto: r.impacto,
          ritmo: r.ritmo,
          personajes: r.personajes,
          rewatch: r.rewatch,
          satisfaccion: r.satisfaccion,
          audiovisual: r.audiovisual,
          trama: r.trama,
        },
        entities: extractMovieEntities(meta),
      };
    }),
    ...seriesRatings.map((r) => {
      const meta = safeParseJson(r.series.raw_metadata);
      return {
        id: r.id,
        externalId: String(r.series.tmdbId),
        rateType: "tv" as const,
        mediaType: "tv" as const,
        title: r.series.title,
        poster: r.series.posterUrl ? `https://image.tmdb.org/t/p/w300${r.series.posterUrl}` : "",
        rawScore: r.totalScore,
        maxScore: 1000,
        normalizedScore: r.totalScore,
        dateIso: (r.endDate ?? r.createdAt).toISOString(),
        createdAtIso: r.createdAt.toISOString(),
        categoryScores: {
          enganche: r.enganche,
          personajes: r.personajes,
          impacto: r.impacto,
          diversion: r.diversion,
          consistencia: r.consistencia,
          historia: r.historia,
          final: r.final,
          ritmo: r.ritmo,
          soundtrack: r.soundtrack,
          escenografia: r.escenografia,
        },
        entities: extractSeriesEntities(meta),
      };
    }),
    ...gameRatings.map((r) => {
      const meta = safeParseJson(r.game.raw_metadata);
      return {
        id: r.id,
        externalId: r.game.externalId,
        rateType: "game" as const,
        mediaType: "game" as const,
        title: r.game.title,
        poster: r.game.posterUrl || "",
        rawScore: r.totalScore,
        maxScore: 1500,
        normalizedScore: Math.round((r.totalScore / 1500) * 1000),
        dateIso: (r.endDate ?? r.createdAt).toISOString(),
        createdAtIso: r.createdAt.toISOString(),
        categoryScores: {
          jugabilidad: r.jugabilidad,
          adiccion: r.adiccion,
          disenoNiveles: r.disenoNiveles,
          arte: r.arteEstetica,
          graficos: r.graficos,
          historia: r.historia,
          inmersion: r.inmersion,
          sonido: r.sonido,
          musica: r.musica,
          impacto: r.impacto,
          gustoPersonal: r.gustoPersonal,
          dificultad: r.dificultad,
          rejugabilidad: r.rejugabilidad,
          rendimiento: r.rendimiento,
          personajes: r.conexionPersonajes,
          detalle: r.detalle,
          mecanicas: r.mecanicas,
          ia: r.ia,
        },
        entities: extractGameEntities(meta),
      };
    }),
    ...bookRatings.map((r) => {
      const meta = safeParseJson(r.book.raw_metadata);
      return {
        id: r.id,
        externalId: r.book.externalId,
        rateType: "book" as const,
        mediaType: "book" as const,
        title: r.book.title,
        poster: r.book.posterUrl || "",
        rawScore: r.totalScore,
        maxScore: 1000,
        normalizedScore: r.totalScore,
        dateIso: (r.endDate ?? r.createdAt).toISOString(),
        createdAtIso: r.createdAt.toISOString(),
        categoryScores: {
          adiccion: r.adiccion,
          conexionPersonajes: r.conexionPersonajes,
          fluidezLectura: r.fluidezLectura,
          historia: r.historia,
          mundo: r.mundo,
          ritmo: r.ritmo,
          impacto: r.impacto,
          final: r.final,
        },
        entities: extractBookEntities(r.book.author, meta),
      };
    }),
    ...musicRatings.map((r) => {
      const meta = safeParseJson(r.music.raw_metadata);
      return {
        id: r.id,
        externalId: r.music.externalId,
        rateType: "track" as const,
        mediaType: "music" as const,
        title: r.music.title,
        poster: r.music.posterUrl || "",
        rawScore: r.totalScore,
        maxScore: 1000,
        normalizedScore: r.totalScore,
        dateIso: (r.endDate ?? r.createdAt).toISOString(),
        createdAtIso: r.createdAt.toISOString(),
        categoryScores: {
          impactoEmocional: r.impactoEmocional,
          replay: r.replay,
          melodia: r.melodia,
          letra: r.letra,
          vocesInstrumental: r.vocesInstrumental,
          originalidad: r.originalidad,
        },
        entities: extractMusicEntities(r.music.artist, meta),
      };
    }),
  ];

  return <AnalyticsDashboard items={items} />;
}
