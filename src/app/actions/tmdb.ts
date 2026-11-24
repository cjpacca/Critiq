"use server";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const BASE_URL = "https://api.themoviedb.org/3";

export async function searchMedia(query: string, type: 'movie' | 'tv' | 'multi' = 'multi') {
  if (!query) return [];
  
  try {
    const res = await fetch(
      `${BASE_URL}/search/${type}?api_key=${TMDB_API_KEY}&language=es-ES&query=${encodeURIComponent(query)}&page=1`,
      { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) }
    );

    if (!res.ok) throw new Error("Failed to fetch from TMDB");
    
    const data = await res.json();
    return data.results.filter((item: any) => item.poster_path);
  } catch (e: any) {
    console.error("TMDB search error:", e);
    throw new Error(e.message || "Error al conectar con TMDB");
  }
}

export async function getMediaDetails(id: string, type: 'movie' | 'tv') {
  try {
    const res = await fetch(
      `${BASE_URL}/${type}/${id}?api_key=${TMDB_API_KEY}&language=es-ES&append_to_response=credits`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error("Failed to fetch details");
    return await res.json();
  } catch (e: any) {
    console.error("TMDB details error:", e);
    throw new Error(e.message || "Error al obtener detalles de la obra");
  }
}

export async function getTvSeasonDetails(id: string, seasonNumber: number) {
  try {
    const res = await fetch(
      `${BASE_URL}/tv/${id}/season/${seasonNumber}?api_key=${TMDB_API_KEY}&language=es-ES`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error("Failed to fetch season details");
    return await res.json();
  } catch (e: any) {
    console.error("TMDB season details error:", e);
    throw new Error(e.message || "Error al obtener episodios de la serie");
  }
}
