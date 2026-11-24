"use server";

export async function searchMusic(query: string) {
  if (!query) return [];
  
  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=12`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to search Music");
    const data = await res.json();
    
    return data.results.map((item: any) => ({
      id: item.trackId.toString(),
      name: item.trackName,
      artists: [{ name: item.artistName }],
      album: {
        name: item.collectionName,
        duration_ms: item.trackTimeMillis,
        images: [{ url: item.artworkUrl100?.replace("100x100bb", "600x600bb") }],
        release_date: item.releaseDate
      }
    }));
  } catch (e: any) {
    console.error("Music search error:", e);
    throw new Error(e.message || "Error al buscar canciones");
  }
}

export async function getMusicTrackDetails(id: string) {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${id}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to fetch Music details");
    const data = await res.json();
    
    const item = data.results?.[0];
    if (!item) throw new Error("Canción no encontrada");

    return {
      id: item.trackId.toString(),
      name: item.trackName,
      duration_ms: item.trackTimeMillis,
      artists: [{ name: item.artistName }],
      album: {
        name: item.collectionName,
        images: [{ url: item.artworkUrl100?.replace("100x100bb", "600x600bb") }],
        release_date: item.releaseDate
      }
    };
  } catch (e: any) {
    console.error("Music details error:", e);
    throw new Error(e.message || "Error al obtener detalles de la canción");
  }
}

export async function searchAlbums(query: string) {
  if (!query) return [];
  
  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=12`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to search Albums");
    const data = await res.json();
    
    return data.results.map((item: any) => ({
      id: item.collectionId.toString(),
      name: item.collectionName,
      duration_ms: item.trackTimeMillis,
      artists: [{ name: item.artistName }],
      album: {
        name: item.collectionName,
        duration_ms: item.trackTimeMillis,
        images: [{ url: item.artworkUrl100?.replace("100x100bb", "600x600bb") }],
        release_date: item.releaseDate
      }
    }));
  } catch (e: any) {
    console.error("Album search error:", e);
    throw new Error(e.message || "Error al buscar álbumes");
  }
}

export async function getAlbumTracks(collectionId: string) {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${collectionId}&entity=song`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to fetch Album Tracks");
    const data = await res.json();
    
    const albumInfo = data.results?.find((r: any) => r.wrapperType === "collection");
    const tracks = data.results?.filter((r: any) => r.wrapperType === "track") || [];
    
    if (!albumInfo) throw new Error("Álbum no encontrado");

    return {
      id: albumInfo.collectionId.toString(),
      name: albumInfo.collectionName,
      artists: [{ name: albumInfo.artistName }],
      posterUrl: albumInfo.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
      release_date: albumInfo.releaseDate,
      raw_metadata: albumInfo ? JSON.stringify(albumInfo) : null,
      tracks: tracks.map((t: any) => ({
        id: t.trackId.toString(),
        name: t.trackName,
        trackNumber: t.trackNumber,
        duration_ms: t.trackTimeMillis,
      })).sort((a: any, b: any) => a.trackNumber - b.trackNumber)
    };
  } catch (e: any) {
    console.error("Album tracks error:", e);
    throw new Error(e.message || "Error al obtener pistas del álbum");
  }
}
