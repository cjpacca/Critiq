export interface AlbumTrackInput {
  id: string | number;
  name: string;
  trackNumber: number;
  duration_ms?: number;
}

export interface AlbumTrackProgressItem {
  id: string;
  name: string;
  trackNumber: number;
  duration_ms: number;
  score10: number | null; // Escala 0–10
  source: "trackgraph" | "music" | "none";
}

export interface AlbumProgressSummary {
  totalTracks: number;
  ratedTracksCount: number;
  minRequiredTracks: number;
  isUnlocked: boolean;
  remainingToUnlock: number;
  percentRated: number;
  averageScore10: number | null;
  suggestedScore1000: number | null;
  tracks: AlbumTrackProgressItem[];
}

/**
 * Regla de Critiq para álbumes:
 * No hace falta valorar todas las canciones del álbum; basta con valorar
 * al menos la mitad (ceil(N / 2)). Si el álbum no tiene tracklist (N === 0),
 * se permite valorarlo directamente.
 */
export function getMinTracksRequired(totalTracks: number): number {
  if (!Number.isFinite(totalTracks) || totalTracks <= 0) return 0;
  return Math.ceil(totalTracks / 2);
}

export function computeAlbumProgress(
  tracks: AlbumTrackInput[],
  trackgraphScores: Record<number, number>,
  matchedMusicScores10: Record<number, number> = {}
): AlbumProgressSummary {
  const enriched: AlbumTrackProgressItem[] = tracks.map((t, idx) => {
    const trackNumber = Number(t.trackNumber) || idx + 1;
    const tgScore = trackgraphScores[trackNumber];
    const musicScore = matchedMusicScores10[trackNumber];

    if (typeof tgScore === "number" && Number.isFinite(tgScore)) {
      return {
        id: String(t.id ?? trackNumber),
        name: t.name || `Pista ${trackNumber}`,
        trackNumber,
        duration_ms: Number(t.duration_ms) || 0,
        score10: Math.max(0, Math.min(10, tgScore)),
        source: "trackgraph",
      };
    }

    if (typeof musicScore === "number" && Number.isFinite(musicScore)) {
      return {
        id: String(t.id ?? trackNumber),
        name: t.name || `Pista ${trackNumber}`,
        trackNumber,
        duration_ms: Number(t.duration_ms) || 0,
        score10: Math.max(0, Math.min(10, musicScore)),
        source: "music",
      };
    }

    return {
      id: String(t.id ?? trackNumber),
      name: t.name || `Pista ${trackNumber}`,
      trackNumber,
      duration_ms: Number(t.duration_ms) || 0,
      score10: null,
      source: "none",
    };
  });

  const totalTracks = enriched.length;
  const ratedItems = enriched.filter((t) => t.score10 !== null);
  const ratedTracksCount = ratedItems.length;
  const minRequiredTracks = getMinTracksRequired(totalTracks);
  const isUnlocked = totalTracks === 0 || ratedTracksCount >= minRequiredTracks;
  const remainingToUnlock = Math.max(0, minRequiredTracks - ratedTracksCount);
  const percentRated = totalTracks > 0 ? Math.round((ratedTracksCount / totalTracks) * 100) : 100;

  const averageScore10 =
    ratedItems.length > 0
      ? Number(
          (
            ratedItems.reduce((acc, item) => acc + (item.score10 || 0), 0) / ratedItems.length
          ).toFixed(2)
        )
      : null;

  const suggestedScore1000 =
    averageScore10 !== null ? Math.round(averageScore10 * 100) : null;

  return {
    totalTracks,
    ratedTracksCount,
    minRequiredTracks,
    isUnlocked,
    remainingToUnlock,
    percentRated,
    averageScore10,
    suggestedScore1000,
    tracks: enriched,
  };
}
