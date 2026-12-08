"use server";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const BASE_URL = "https://api.themoviedb.org/3";

function ensureTmdbKey() {
  if (!TMDB_API_KEY || TMDB_API_KEY.includes("tu_api_key")) {
    throw new Error(
      "Configura TMDB_API_KEY en tu archivo .env para buscar Películas y Series (gratis en themoviedb.org/settings/api)."
    );
  }
}

export async function searchMedia(query: string, type: 'movie' | 'tv' | 'multi' = 'multi') {
  if (!query) return [];
  ensureTmdbKey();
  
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
  ensureTmdbKey();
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
  ensureTmdbKey();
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
