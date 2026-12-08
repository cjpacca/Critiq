"use server";

import { prisma } from "@/lib/prisma";
import { buildMusicMatchKey } from "@/lib/musicMatch";

const DEEZER_PREFIX = "dz_";

function pickDeezerCover(albumObj: any): string {
  return (
    albumObj?.cover_xl ||
    albumObj?.cover_big ||
    albumObj?.cover_medium ||
    albumObj?.cover ||
    ""
  );
}

function mapDeezerTrack(item: any) {
  const artistsList =
    Array.isArray(item.contributors) && item.contributors.length > 0
      ? item.contributors.map((c: any) => ({ name: c.name }))
      : item.artist?.name
      ? [{ name: item.artist.name }]
      : [{ name: "Artista desconocido" }];

  return {
    id: `${DEEZER_PREFIX}${item.id}`,
    name: item.title || item.title_short || "Canción desconocida",
    duration_ms: item.duration ? item.duration * 1000 : undefined,
    bpm: item.bpm && item.bpm > 0 ? Math.round(item.bpm) : undefined,
    preview_url: item.preview || undefined,
    isrc: item.isrc || undefined,
    provider: "deezer",
    artists: artistsList,
    album: {
      id: item.album?.id ? `${DEEZER_PREFIX}${item.album.id}` : undefined,
      name: item.album?.title || "",
      duration_ms: item.duration ? item.duration * 1000 : undefined,
      images: [{ url: pickDeezerCover(item.album) }],
      release_date: item.release_date || item.album?.release_date || undefined,
    },
  };
}

function mapITunesTrack(item: any) {
  return {
    id: String(item.trackId),
    name: item.trackName,
    duration_ms: item.trackTimeMillis,
    bpm: undefined as number | undefined,
    preview_url: item.previewUrl || undefined,
    isrc: undefined as string | undefined,
    provider: "itunes",
    artists: [{ name: item.artistName }],
    album: {
      id: item.collectionId ? String(item.collectionId) : undefined,
      name: item.collectionName,
      duration_ms: item.trackTimeMillis,
      images: [{ url: item.artworkUrl100?.replace("100x100bb", "600x600bb") || "" }],
      release_date: item.releaseDate,
    },
  };
}

function mapDeezerAlbum(item: any) {
  return {
    id: `${DEEZER_PREFIX}${item.id}`,
    name: item.title,
    provider: "deezer",
    artists: [{ name: item.artist?.name || "Artista desconocido" }],
    album: {
      name: item.title,
      images: [{ url: pickDeezerCover(item) }],
      release_date: item.release_date || undefined,
    },
  };
}

function mapITunesAlbum(item: any) {
  return {
    id: String(item.collectionId),
    name: item.collectionName,
    duration_ms: item.trackTimeMillis,
    provider: "itunes",
    artists: [{ name: item.artistName }],
    album: {
      name: item.collectionName,
      duration_ms: item.trackTimeMillis,
      images: [{ url: item.artworkUrl100?.replace("100x100bb", "600x600bb") || "" }],
      release_date: item.releaseDate,
    },
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function searchMusic(query: string) {
  if (!query?.trim()) return [];

  const [deezerRes, itunesRes] = await Promise.allSettled([
    fetchJsonWithTimeout(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=18`),
    fetchJsonWithTimeout(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=10`),
  ]);

  const combined: any[] = [];
  const seenKeys = new Set<string>();

  if (deezerRes.status === "fulfilled" && Array.isArray(deezerRes.value?.data)) {
    for (const raw of deezerRes.value.data) {
      if (!raw?.id || !raw?.title) continue;
      const mapped = mapDeezerTrack(raw);
      const key = buildMusicMatchKey(mapped.name, mapped.artists[0]?.name);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);
      combined.push(mapped);
    }
  }

  // Complemento/fallback con iTunes para rarezas no presentes en Deezer (deduplicado)
  if (itunesRes.status === "fulfilled" && Array.isArray(itunesRes.value?.results)) {
    for (const raw of itunesRes.value.results) {
      if (!raw?.trackId || !raw?.trackName) continue;
      const mapped = mapITunesTrack(raw);
      const key = buildMusicMatchKey(mapped.name, mapped.artists[0]?.name);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);
      combined.push(mapped);
    }
  }

  if (combined.length === 0 && deezerRes.status === "rejected" && itunesRes.status === "rejected") {
    throw new Error("No se pudo conectar con los servidores de música (Deezer / iTunes).");
  }

  return combined.slice(0, 24);
}

async function getTrackFromLocalDb(id: string) {
  const local = await prisma.music.findUnique({ where: { externalId: id } });
  if (!local) return null;

  let parsed: any = null;
  if (local.raw_metadata) {
    try {
      parsed = JSON.parse(local.raw_metadata);
    } catch {
      parsed = null;
    }
  }

  return {
    id: local.externalId,
    name: local.title,
    duration_ms: parsed?.duration_ms,
    bpm: parsed?.bpm as number | undefined,
    preview_url: parsed?.preview_url,
    isrc: parsed?.isrc as string | undefined,
    provider: local.externalId.startsWith(DEEZER_PREFIX) ? "deezer" : "itunes",
    artists: parsed?.artists?.length ? parsed.artists : [{ name: local.artist }],
    album: {
      id: parsed?.album?.id as string | undefined,
      name: parsed?.album?.name || "",
      duration_ms: parsed?.duration_ms,
      images: [{ url: local.posterUrl || parsed?.album?.images?.[0]?.url || "" }],
      release_date: local.releaseDate
        ? local.releaseDate.toISOString().substring(0, 10)
        : parsed?.album?.release_date,
    },
  };
}

export async function getMusicTrackDetails(id: string) {
  try {
    if (id.startsWith("manual_")) {
      const local = await getTrackFromLocalDb(id);
      if (local) return local;
    }
    if (id.startsWith(DEEZER_PREFIX)) {
      const rawId = id.slice(DEEZER_PREFIX.length);
      const data = await fetchJsonWithTimeout(`https://api.deezer.com/track/${encodeURIComponent(rawId)}`);
      if (data && !data.error && data.id) {
        return mapDeezerTrack(data);
      }
      const fallbackLocal = await getTrackFromLocalDb(id);
      if (fallbackLocal) return fallbackLocal;
      throw new Error("Canción no encontrada en Deezer");
    }

    // Retrocompatibilidad total con los IDs numéricos existentes de iTunes
    try {
      const data = await fetchJsonWithTimeout(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}`);
      const item = data.results?.[0];
      if (item && item.trackId) {
        return mapITunesTrack(item);
      }
    } catch (itunesErr) {
      console.warn("iTunes lookup failed, trying local DB fallback:", itunesErr);
    }

    const fallbackLocal = await getTrackFromLocalDb(id);
    if (fallbackLocal) return fallbackLocal;

    throw new Error("Canción no encontrada");
  } catch (e: any) {
    console.error("Music details error:", e);
    throw new Error(e.message || "Error al obtener detalles de la canción");
  }
}

export async function searchAlbums(query: string) {
  if (!query?.trim()) return [];

  const [deezerRes, itunesRes] = await Promise.allSettled([
    fetchJsonWithTimeout(`https://api.deezer.com/search/album?q=${encodeURIComponent(query)}&limit=18`),
    fetchJsonWithTimeout(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=10`),
  ]);

  const combined: any[] = [];
  const seenKeys = new Set<string>();

  if (deezerRes.status === "fulfilled" && Array.isArray(deezerRes.value?.data)) {
    for (const raw of deezerRes.value.data) {
      if (!raw?.id || !raw?.title) continue;
      const mapped = mapDeezerAlbum(raw);
      const key = buildMusicMatchKey(mapped.name, mapped.artists[0]?.name);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);
      combined.push(mapped);
    }
  }

  if (itunesRes.status === "fulfilled" && Array.isArray(itunesRes.value?.results)) {
    for (const raw of itunesRes.value.results) {
      if (!raw?.collectionId || !raw?.collectionName) continue;
      const mapped = mapITunesAlbum(raw);
      const key = buildMusicMatchKey(mapped.name, mapped.artists[0]?.name);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);
      combined.push(mapped);
    }
  }

  if (combined.length === 0 && deezerRes.status === "rejected" && itunesRes.status === "rejected") {
    throw new Error("No se pudo conectar con los servidores de álbumes (Deezer / iTunes).");
  }

  return combined.slice(0, 24);
}

export async function getAlbumTracks(collectionId: string) {
  try {
    if (collectionId.startsWith(DEEZER_PREFIX)) {
      const rawId = collectionId.slice(DEEZER_PREFIX.length);
      const albumInfo = await fetchJsonWithTimeout(`https://api.deezer.com/album/${encodeURIComponent(rawId)}`);

      if (!albumInfo || albumInfo.error || !albumInfo.id) {
        throw new Error("Álbum no encontrado en Deezer");
      }

      const rawTracks = Array.isArray(albumInfo.tracks?.data) ? albumInfo.tracks.data : [];

      return {
        id: `${DEEZER_PREFIX}${albumInfo.id}`,
        name: albumInfo.title,
        provider: "deezer",
        artists: [{ name: albumInfo.artist?.name || "Artista desconocido" }],
        posterUrl: pickDeezerCover(albumInfo),
        release_date: albumInfo.release_date || undefined,
        raw_metadata: JSON.stringify(albumInfo),
        tracks: rawTracks.map((t: any, idx: number) => ({
          id: `${DEEZER_PREFIX}${t.id}`,
          name: t.title || t.title_short,
          trackNumber: t.track_position || idx + 1,
          duration_ms: t.duration ? t.duration * 1000 : undefined,
        })),
      };
    }

    // Retrocompatibilidad con álbumes de iTunes
    const data = await fetchJsonWithTimeout(`https://itunes.apple.com/lookup?id=${encodeURIComponent(collectionId)}&entity=song`);

    const albumInfo = data.results?.find((r: any) => r.wrapperType === "collection");
    const tracks = data.results?.filter((r: any) => r.wrapperType === "track") || [];

    if (!albumInfo) throw new Error("Álbum no encontrado");

    return {
      id: albumInfo.collectionId.toString(),
      name: albumInfo.collectionName,
      provider: "itunes",
      artists: [{ name: albumInfo.artistName }],
      posterUrl: albumInfo.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
      release_date: albumInfo.releaseDate,
      raw_metadata: JSON.stringify(albumInfo),
      tracks: tracks
        .map((t: any) => ({
          id: t.trackId.toString(),
          name: t.trackName,
          trackNumber: t.trackNumber,
          duration_ms: t.trackTimeMillis,
        }))
        .sort((a: any, b: any) => a.trackNumber - b.trackNumber),
    };
  } catch (e: any) {
    console.error("Album tracks error:", e);
    throw new Error(e.message || "Error al obtener pistas del álbum");
  }
}
