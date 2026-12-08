"use server";

import { prisma } from "@/lib/prisma";

export async function searchGames(query: string) {
  if (!query) return [];
  
  try {
    const res = await fetch(`https://www.speedrun.com/api/v1/games?name=${encodeURIComponent(query)}&max=12`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to search Games");
    const data = await res.json();
    
    if (!data.data) return [];

    return data.data.map((item: any) => ({
      id: item.id,
      title: item.names?.international || "Unknown",
      poster: item.assets?.["cover-large"]?.uri || null,
      year: item.released ? item.released.toString() : "Unknown",
      type: 'game'
    }));
  } catch (e: any) {
    console.error("Games search error:", e);
    throw new Error(e.message || "Error al buscar videojuegos");
  }
}

async function enrichWithWikidata(title: string) {
  try {
    const searchRes = await fetch(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(title)}&language=es&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    const searchData = await searchRes.json();
    if (!searchData.search || searchData.search.length === 0) return null;
    
    const entity = searchData.search.find((s: any) => s.description && (s.description.toLowerCase().includes("videojuego") || s.description.toLowerCase().includes("juego"))) || searchData.search[0];
    const entityId = entity.id;
    
    const entityRes = await fetch(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${entityId}&format=json&props=claims`,
      { signal: AbortSignal.timeout(5000) }
    );
    const entityData = await entityRes.json();
    const claims = entityData.entities[entityId].claims;
    
    const devId = claims.P178?.[0]?.mainsnak?.datavalue?.value?.id;
    const genreId = claims.P136?.[0]?.mainsnak?.datavalue?.value?.id;
    
    let developer = null;
    let genre = null;
    
    const idsToFetch = [devId, genreId].filter(Boolean).join("|");
    if (idsToFetch) {
      const labelsRes = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${idsToFetch}&format=json&props=labels`,
        { signal: AbortSignal.timeout(5000) }
      );
      const labelsData = await labelsRes.json();
      
      if (devId && labelsData.entities[devId]) {
        developer = labelsData.entities[devId].labels.es?.value || labelsData.entities[devId].labels.en?.value;
      }
      if (genreId && labelsData.entities[genreId]) {
        genre = labelsData.entities[genreId].labels.es?.value || labelsData.entities[genreId].labels.en?.value;
      }
    }
    
    return { developer, genre };
  } catch {
    return null;
  }
}

export async function getGameDetails(id: string) {
  if (id.startsWith("manual_")) {
    const local = await prisma.game.findUnique({ where: { externalId: id } });
    if (local) {
      let parsed: any = {};
      try { parsed = local.raw_metadata ? JSON.parse(local.raw_metadata) : {}; } catch {}
      return {
        id: local.externalId,
        title: local.title,
        posterUrl: local.posterUrl || "",
        year: parsed.year || "",
        description: parsed.description || "Videojuego registrado manualmente.",
        raw_metadata: local.raw_metadata,
      };
    }
  }
  try {
    const res = await fetch(`https://www.speedrun.com/api/v1/games/${id}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to fetch Game details");
    const data = await res.json();
    const item = data.data;

    const title = item.names?.international || "Unknown";
    const extra = await enrichWithWikidata(title);
    
    return {
      id,
      title,
      posterUrl: item.assets?.["cover-large"]?.uri || "",
      year: item.released ? item.released.toString() : "Unknown",
      description: `Videojuego oficial lanzado en ${item.released}.`,
      raw_metadata: JSON.stringify({...item,
        enriched_developer: extra?.developer || null,
        enriched_genre: extra?.genre || null})
    };
  } catch (e: any) {
    console.error("Game details error:", e);
    throw new Error(e.message || "Error al obtener detalles del videojuego");
  }
}
