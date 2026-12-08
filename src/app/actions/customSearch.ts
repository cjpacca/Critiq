"use server";

import { prisma } from "@/lib/prisma";
import type { CustomProviderId, CustomSearchResultItem } from "@/lib/customModules";

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_BASE = "https://api.themoviedb.org/3";

function ensureTmdbKey() {
  if (!TMDB_API_KEY || TMDB_API_KEY.includes("tu_api_key")) {
    throw new Error(
      "Configura TMDB_API_KEY en tu archivo .env para buscar Documentales y Stand-up (gratis en themoviedb.org/settings/api)."
    );
  }
}

function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

async function queryAniList(query: string, variables: Record<string, any>) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
  const data = await res.json();
  if (data.errors?.length) throw new Error(data.errors[0].message);
  return data.data;
}

async function searchAniList(search: string, mediaType: "ANIME" | "MANGA"): Promise<CustomSearchResultItem[]> {
  const gql = `
    query ($search: String, $type: MediaType) {
      Page(perPage: 18) {
        media(search: $search, type: $type, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
          id
          title { romaji english native }
          coverImage { extraLarge large }
          startDate { year month day }
          episodes
          chapters
          volumes
          genres
          format
          description(asHtml: false)
          studios(isMain: true) { nodes { name } }
          staff(perPage: 2) { nodes { name { full } } }
        }
      }
    }
  `;
  const data = await queryAniList(gql, { search, type: mediaType });
  const list = data?.Page?.media || [];

  return list.map((m: any) => {
    const title = m.title?.english || m.title?.romaji || m.title?.native || "Sin título";
    const studio = m.studios?.nodes?.[0]?.name;
    const author = m.staff?.nodes?.[0]?.name?.full;
    const year = m.startDate?.year ? String(m.startDate.year) : "";
    const extra =
      mediaType === "ANIME"
        ? [studio, m.episodes ? `${m.episodes} eps` : null, year].filter(Boolean).join(" · ")
        : [author, m.volumes ? `${m.volumes} vols` : m.chapters ? `${m.chapters} caps` : null, year]
            .filter(Boolean)
            .join(" · ");

    return {
      externalId: `al_${m.id}`,
      title,
      subtitle: extra || m.format || mediaType,
      posterUrl: m.coverImage?.extraLarge || m.coverImage?.large || "",
      releaseDate: year,
      description: stripHtml(m.description).slice(0, 600),
      tags: Array.isArray(m.genres) ? m.genres.slice(0, 4) : [],
      raw_metadata: m,
    };
  });
}

async function getAniListDetails(externalId: string, mediaType: "ANIME" | "MANGA"): Promise<CustomSearchResultItem> {
  const numericId = parseInt(externalId.replace(/^al_/, ""), 10);
  if (isNaN(numericId)) throw new Error("ID de AniList inválido");

  const gql = `
    query ($id: Int, $type: MediaType) {
      Media(id: $id, type: $type) {
        id
        title { romaji english native }
        coverImage { extraLarge large }
        bannerImage
        startDate { year month day }
        episodes
        chapters
        volumes
        genres
        format
        status
        description(asHtml: false)
        studios(isMain: true) { nodes { name } }
        staff(perPage: 3) { nodes { name { full } } }
      }
    }
  `;
  const data = await queryAniList(gql, { id: numericId, type: mediaType });
  const m = data?.Media;
  if (!m) throw new Error("Obra no encontrada en AniList");

  const title = m.title?.english || m.title?.romaji || m.title?.native || "Sin título";
  const studio = m.studios?.nodes?.[0]?.name;
  const author = m.staff?.nodes?.[0]?.name?.full;
  const year = m.startDate?.year ? String(m.startDate.year) : "";
  const tags: string[] = [];
  if (Array.isArray(m.genres)) tags.push(...m.genres.slice(0, 3));
  if (mediaType === "ANIME" && m.episodes) tags.push(`${m.episodes} Episodios`);
  if (mediaType === "MANGA" && m.volumes) tags.push(`${m.volumes} Volúmenes`);
  if (mediaType === "MANGA" && !m.volumes && m.chapters) tags.push(`${m.chapters} Capítulos`);

  return {
    externalId: `al_${m.id}`,
    title,
    subtitle: mediaType === "ANIME" ? studio || m.format || "Anime" : author || m.format || "Manga",
    posterUrl: m.coverImage?.extraLarge || m.coverImage?.large || "",
    releaseDate: year,
    description: stripHtml(m.description).slice(0, 800),
    tags,
    raw_metadata: m,
  };
}

async function searchPodcasts(query: string): Promise<CustomSearchResultItem[]> {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&limit=18`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new Error(`Podcasts HTTP ${res.status}`);
  const data = await res.json();

  return (data.results || []).map((p: any) => ({
    externalId: `pod_${p.collectionId}`,
    title: p.collectionName || p.trackName || "Podcast sin nombre",
    subtitle: p.artistName || "Host desconocido",
    posterUrl: p.artworkUrl600 || p.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
    releaseDate: p.releaseDate ? String(p.releaseDate).slice(0, 4) : "",
    description: `${p.collectionName} presentado por ${p.artistName || "varios hosts"}${p.trackCount ? ` · ${p.trackCount} episodios` : ""}.`,
    tags: [p.primaryGenreName, p.trackCount ? `${p.trackCount} Episodios` : null].filter(Boolean) as string[],
    raw_metadata: p,
  }));
}

async function getPodcastDetails(externalId: string): Promise<CustomSearchResultItem> {
  const numericId = externalId.replace(/^pod_/, "");
  const res = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(numericId)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Podcast lookup HTTP ${res.status}`);
  const data = await res.json();
  const p = data.results?.[0];
  if (!p) throw new Error("Podcast no encontrado");

  return {
    externalId: `pod_${p.collectionId}`,
    title: p.collectionName || p.trackName,
    subtitle: p.artistName || "Host desconocido",
    posterUrl: p.artworkUrl600 || p.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
    releaseDate: p.releaseDate ? String(p.releaseDate).slice(0, 4) : "",
    description: `Podcast presentado por ${p.artistName || "varios hosts"}. Género principal: ${p.primaryGenreName || "General"}${p.trackCount ? ` (${p.trackCount} episodios publicados)` : ""}.`,
    tags: [p.primaryGenreName, p.trackCount ? `${p.trackCount} Episodios` : null].filter(Boolean) as string[],
    raw_metadata: p,
  };
}

async function searchTMDBFiltered(query: string, mode: "doc" | "standup"): Promise<CustomSearchResultItem[]> {
  ensureTmdbKey();

  const [moviesRes, tvRes] = await Promise.allSettled([
    fetch(`${TMDB_BASE}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=es-ES`, {
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.json() : { results: [] })),
    fetch(`${TMDB_BASE}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=es-ES`, {
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.json() : { results: [] })),
  ]);

  const movies = (moviesRes.status === "fulfilled" ? moviesRes.value.results || [] : []).map((m: any) => ({
    ...m,
    _mediaKind: "movie",
  }));
  const tvs = (tvRes.status === "fulfilled" ? tvRes.value.results || [] : []).map((t: any) => ({
    ...t,
    _mediaKind: "tv",
  }));

  const combined = [...movies, ...tvs].filter((item) => item.poster_path);

  const targetGenre = mode === "doc" ? 99 : 35; // 99 = Documentary, 35 = Comedy
  const exactGenre = combined.filter((item) => Array.isArray(item.genre_ids) && item.genre_ids.includes(targetGenre));
  const finalPool = exactGenre.length > 0 ? exactGenre : combined;

  return finalPool
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 18)
    .map((item) => {
      const title = item.title || item.name || "Sin título";
      const dateStr = item.release_date || item.first_air_date || "";
      const year = dateStr ? dateStr.slice(0, 4) : "";
      const kindLabel = item._mediaKind === "tv" ? "Serie" : "Especial / Película";
      return {
        externalId: `tmdb_${item._mediaKind}_${item.id}`,
        title,
        subtitle: [kindLabel, year].filter(Boolean).join(" · "),
        posterUrl: `https://image.tmdb.org/t/p/w500${item.poster_path}`,
        releaseDate: year,
        description: item.overview || "",
        tags: [kindLabel, mode === "doc" ? "Documental" : "Stand-up / Comedia"],
        raw_metadata: item,
      };
    });
}

async function getTMDBCustomDetails(externalId: string): Promise<CustomSearchResultItem> {
  ensureTmdbKey();
  const match = externalId.match(/^tmdb_(movie|tv)_(\d+)$/);
  if (!match) throw new Error("ID TMDB inválido");
  const [, kind, tmdbId] = match;

  const res = await fetch(
    `${TMDB_BASE}/${kind}/${tmdbId}?api_key=${TMDB_API_KEY}&language=es-ES&append_to_response=credits`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
  const data = await res.json();

  const title = data.title || data.name || "Sin título";
  const dateStr = data.release_date || data.first_air_date || "";
  const year = dateStr ? dateStr.slice(0, 4) : "";
  const director =
    kind === "movie"
      ? data.credits?.crew?.find((c: any) => c.job === "Director")?.name
      : data.created_by?.[0]?.name;
  const tags: string[] = [];
  if (Array.isArray(data.genres)) tags.push(...data.genres.slice(0, 3).map((g: any) => g.name));
  if (data.runtime) tags.push(`${data.runtime} min`);
  if (data.number_of_seasons) tags.push(`${data.number_of_seasons} Temporadas`);

  return {
    externalId,
    title,
    subtitle: director || (kind === "tv" ? "Serie" : "Película"),
    posterUrl: data.poster_path ? `https://image.tmdb.org/t/p/w780${data.poster_path}` : "",
    releaseDate: year,
    description: data.overview || "",
    tags,
    raw_metadata: data,
  };
}

const OSM_HEADERS = {
  "User-Agent": "CritiqApp/1.0 (desktop personal media tracker)",
  "Accept-Language": "es,en;q=0.8",
};

function osmTypeLetter(osmType: string | undefined): "N" | "W" | "R" {
  const t = (osmType || "").toLowerCase();
  if (t === "way" || t === "w") return "W";
  if (t === "relation" || t === "r") return "R";
  return "N";
}

function formatOsmLocation(addr: any, displayName?: string): string {
  if (addr) {
    const city = addr.city || addr.town || addr.village || addr.municipality || addr.state;
    const country = addr.country;
    const parts = [city, country].filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
  }
  if (displayName) {
    return displayName.split(",").slice(1, 3).map((s) => s.trim()).filter(Boolean).join(", ");
  }
  return "";
}

async function fetchWikipediaPreview(placeName: string): Promise<{ image?: string; extract?: string }> {
  const clean = placeName.trim();
  if (!clean) return {};
  for (const lang of ["es", "en"]) {
    try {
      const slug = encodeURIComponent(clean.replace(/\s+/g, "_"));
      const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
        headers: OSM_HEADERS,
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.type === "disambiguation") continue;
      const img = data?.originalimage?.source || data?.thumbnail?.source;
      const extract = data?.extract;
      if (img || extract) return { image: img, extract };
    } catch {
      // Silencioso: Wikipedia es solo enriquecimiento opcional
    }
  }
  return {};
}

async function searchOsmPlaces(query: string): Promise<CustomSearchResultItem[]> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&extratags=1&limit=15`,
      { headers: OSM_HEADERS, signal: AbortSignal.timeout(8000) }
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        // Enriquecer en paralelo los primeros 6 resultados con foto de Wikipedia si existe
        const top = data.slice(0, 15);
        const wikiPreviews = await Promise.allSettled(
          top.slice(0, 6).map((item: any) => {
            const name = item.name || String(item.display_name || "").split(",")[0];
            return fetchWikipediaPreview(name);
          })
        );

        return top.map((item: any, idx: number) => {
          const title = item.name || String(item.display_name || "Lugar").split(",")[0].trim();
          const locationName = formatOsmLocation(item.address, item.display_name);
          const letter = osmTypeLetter(item.osm_type);
          const lat = parseFloat(item.lat);
          const lon = parseFloat(item.lon);
          const wiki = idx < 6 && wikiPreviews[idx]?.status === "fulfilled" ? wikiPreviews[idx].value : {};
          const placeType = item.type && item.type !== "yes" ? item.type.replace(/_/g, " ") : item.class;
          const cuisine = item.extratags?.cuisine;
          const tags = [placeType, cuisine, item.address?.country].filter(Boolean).slice(0, 3) as string[];

          return {
            externalId: `osm_${letter}${item.osm_id}`,
            title,
            subtitle: locationName || item.display_name,
            posterUrl: wiki.image || "",
            description: wiki.extract || item.display_name,
            tags,
            latitude: Number.isFinite(lat) ? lat : null,
            longitude: Number.isFinite(lon) ? lon : null,
            locationName: locationName || item.display_name,
            raw_metadata: item,
          };
        });
      }
    }
  } catch (err) {
    console.warn("Nominatim search failed, trying Photon fallback:", err);
  }

  // Fallback a Photon (Komoot / OpenStreetMap)
  const phRes = await fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=15`,
    { headers: OSM_HEADERS, signal: AbortSignal.timeout(8000) }
  );
  if (!phRes.ok) throw new Error(`OpenStreetMap HTTP ${phRes.status}`);
  const phData = await phRes.json();

  return (phData.features || []).map((f: any) => {
    const props = f.properties || {};
    const [lon, lat] = f.geometry?.coordinates || [null, null];
    const title = props.name || props.city || props.country || "Lugar";
    const loc = [props.city || props.state, props.country].filter(Boolean).join(", ");
    const letter = osmTypeLetter(props.osm_type);
    return {
      externalId: `osm_${letter}${props.osm_id || Math.round((lat || 0) * 10000)}`,
      title,
      subtitle: loc || props.osm_value || "OpenStreetMap",
      posterUrl: "",
      description: [props.street, props.city, props.state, props.country].filter(Boolean).join(", "),
      tags: [props.osm_value, props.country].filter(Boolean) as string[],
      latitude: typeof lat === "number" ? lat : null,
      longitude: typeof lon === "number" ? lon : null,
      locationName: loc || title,
      raw_metadata: f,
    };
  });
}

async function getOsmPlaceDetails(externalId: string): Promise<CustomSearchResultItem> {
  const osmCode = externalId.replace(/^osm_/, "");
  const res = await fetch(
    `https://nominatim.openstreetmap.org/lookup?osm_ids=${encodeURIComponent(osmCode)}&format=json&addressdetails=1&extratags=1`,
    { headers: OSM_HEADERS, signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new Error(`Nominatim lookup HTTP ${res.status}`);
  const data = await res.json();
  const item = Array.isArray(data) ? data[0] : null;
  if (!item) throw new Error("Lugar no encontrado en OpenStreetMap");

  const title = item.name || String(item.display_name || "Lugar").split(",")[0].trim();
  const locationName = formatOsmLocation(item.address, item.display_name);
  const lat = parseFloat(item.lat);
  const lon = parseFloat(item.lon);
  const wiki = await fetchWikipediaPreview(title);
  const placeType = item.type && item.type !== "yes" ? item.type.replace(/_/g, " ") : item.class;
  const cuisine = item.extratags?.cuisine;
  const tags = [placeType, cuisine, item.address?.country].filter(Boolean).slice(0, 4) as string[];

  return {
    externalId,
    title,
    subtitle: locationName || item.display_name,
    posterUrl: wiki.image || "",
    description: wiki.extract || item.display_name,
    tags,
    latitude: Number.isFinite(lat) ? lat : null,
    longitude: Number.isFinite(lon) ? lon : null,
    locationName: locationName || item.display_name,
    raw_metadata: item,
  };
}

export async function searchLocationSuggestions(query: string) {
  if (!query?.trim() || query.trim().length < 2) return [];
  const list = await searchOsmPlaces(query.trim());
  return list.slice(0, 6).map((p) => ({
    title: p.title,
    locationName: p.locationName || p.subtitle || p.title,
    latitude: p.latitude,
    longitude: p.longitude,
    posterUrl: p.posterUrl,
  }));
}

// ---------------------------------------------------------------------------
// Helpers compartidos de Wikipedia (para Cómics y Deportes)
// ---------------------------------------------------------------------------
function normalizeTitleKey(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractYearFromText(text: string | undefined | null): string {
  if (!text) return "";
  const m = text.match(/\b(19\d{2}|20\d{2})\b/);
  return m ? m[1] : "";
}

async function searchWikipediaPages(
  lang: "es" | "en",
  searchQuery: string,
  limit = 6
): Promise<
  {
    pageid: number;
    lang: "es" | "en";
    title: string;
    extract: string;
    image: string;
    index: number;
  }[]
> {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      searchQuery
    )}&gsrlimit=${limit}&prop=pageimages|extracts&piprop=thumbnail&pithumbsize=600&exintro=1&explaintext=1&exsentences=3&format=json`;
    const res = await fetch(url, {
      headers: OSM_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}) as any[];
    return pages
      .filter((p) => p && p.pageid && p.title)
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .map((p) => ({
        pageid: Number(p.pageid),
        lang,
        title: String(p.title),
        extract: String(p.extract || "").trim(),
        image: p.thumbnail?.source || "",
        index: Number(p.index ?? 99),
      }));
  } catch {
    return [];
  }
}

async function getWikipediaPageById(
  lang: "es" | "en",
  pageid: string
): Promise<{ title: string; extract: string; image: string; categories: string[] } | null> {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&pageids=${encodeURIComponent(
      pageid
    )}&prop=pageimages|extracts|categories&piprop=original|thumbnail&pithumbsize=800&exintro=1&explaintext=1&exsentences=5&cllimit=6&format=json`;
    const res = await fetch(url, {
      headers: OSM_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const page = data?.query?.pages?.[pageid];
    if (!page || page.missing) return null;
    const cats = Array.isArray(page.categories)
      ? page.categories
          .map((c: any) => String(c.title || "").replace(/^(Categoría:|Category:)/i, "").trim())
          .filter((c: string) => c && !/wikipedia|articles|artículos|wikidata|stub/i.test(c))
          .slice(0, 3)
      : [];
    return {
      title: String(page.title || ""),
      extract: String(page.extract || "").trim(),
      image: page.original?.source || page.thumbnail?.source || "",
      categories: cats,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// CÓMICS — OpenLibrary (principal con portadas HD) + Wikipedia (complemento)
// ---------------------------------------------------------------------------
async function searchOpenLibraryComics(query: string): Promise<CustomSearchResultItem[]> {
  const fetchOl = async (url: string) => {
    const res = await fetch(url, {
      headers: OSM_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.docs) ? data.docs : [];
  };

  const docs = await fetchOl(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&subject=comics&limit=16`
  );
  if (docs.length < 5) {
    const fallbackDocs = await fetchOl(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(`${query} comic`)}&limit=12`
    );
    const seenKeys = new Set(docs.map((d: any) => d.key));
    for (const d of fallbackDocs) {
      if (d?.key && !seenKeys.has(d.key)) {
        docs.push(d);
        seenKeys.add(d.key);
      }
    }
  }

  // Priorizar resultados con portada real
  docs.sort((a: any, b: any) => (b.cover_i ? 1 : 0) - (a.cover_i ? 1 : 0));

  return docs.slice(0, 14).map((d: any) => {
    const workId = String(d.key || "").replace(/^\/works\//, "") || `q_${d.cover_i || Math.random().toString(36).slice(2, 8)}`;
    const author = Array.isArray(d.author_name) ? d.author_name.slice(0, 2).join(", ") : "";
    const year = d.first_publish_year ? String(d.first_publish_year) : "";
    const publisher = Array.isArray(d.publisher) ? d.publisher[0] : "";
    const posterUrl = d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : "";
    const tags = [
      "Cómic",
      publisher ? String(publisher).slice(0, 28) : null,
      d.number_of_pages_median ? `${d.number_of_pages_median} págs` : null,
    ].filter(Boolean) as string[];

    return {
      externalId: `ol_comic_${workId}`,
      title: d.title || "Cómic sin título",
      subtitle: [author, year].filter(Boolean).join(" · ") || publisher || "Cómic / Novela Gráfica",
      posterUrl,
      releaseDate: year,
      description: [author ? `Por ${author}.` : "", publisher ? `Editorial: ${publisher}.` : ""]
        .filter(Boolean)
        .join(" "),
      tags,
      raw_metadata: {
        source: "openlibrary",
        workId,
        cover_i: d.cover_i,
        author_name: d.author_name,
        publisher: d.publisher?.slice(0, 3),
        first_publish_year: d.first_publish_year,
        number_of_pages_median: d.number_of_pages_median,
      },
    };
  });
}

async function searchComics(query: string): Promise<CustomSearchResultItem[]> {
  const [olRes, wikiEsRes, wikiEnRes] = await Promise.allSettled([
    searchOpenLibraryComics(query),
    searchWikipediaPages("es", `${query} historieta OR cómic`, 5),
    searchWikipediaPages("en", `${query} comics OR graphic novel`, 5),
  ]);

  const olItems = olRes.status === "fulfilled" ? olRes.value : [];
  const wikiPages = [
    ...(wikiEsRes.status === "fulfilled" ? wikiEsRes.value : []),
    ...(wikiEnRes.status === "fulfilled" ? wikiEnRes.value : []),
  ];

  const seen = new Set<string>(olItems.map((i) => normalizeTitleKey(i.title)));
  const combined: CustomSearchResultItem[] = [...olItems];

  for (const p of wikiPages) {
    // Evitar artículos puramente de películas/TV si no mencionan cómic en el título o extracto
    if (!/c[oó]mic|historieta|novela gr[aá]fica|graphic novel|manga|marvel|dc|superh[eé]roe|editorial/i.test(`${p.title} ${p.extract}`)) {
      continue;
    }
    const cleanTitle = p.title.replace(/\s*\((comics?|historieta|c[oó]mic)\)$/i, "").trim();
    const key = normalizeTitleKey(cleanTitle);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const year = extractYearFromText(p.extract);
    combined.push({
      externalId: `wikicomic_${p.lang}_${p.pageid}`,
      title: p.title,
      subtitle: ["Cómic / Arco", year].filter(Boolean).join(" · "),
      posterUrl: p.image,
      releaseDate: year,
      description: p.extract.slice(0, 500),
      tags: ["Cómic", p.lang === "es" ? "Wikipedia ES" : "Wikipedia EN"],
      raw_metadata: { source: "wikipedia", lang: p.lang, pageid: p.pageid },
    });
  }

  return combined.slice(0, 18);
}

async function getComicDetails(
  externalId: string,
  existing?: {
    title: string;
    subtitle: string | null;
    posterUrl: string | null;
    releaseDate: string | null;
    description: string | null;
    raw_metadata: string | null;
  } | null
): Promise<CustomSearchResultItem> {
  if (externalId.startsWith("ol_comic_")) {
    const workId = externalId.replace(/^ol_comic_/, "");
    const res = await fetch(`https://openlibrary.org/works/${encodeURIComponent(workId)}.json`, {
      headers: OSM_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`OpenLibrary HTTP ${res.status}`);
    const data = await res.json();

    const desc =
      typeof data.description === "string"
        ? data.description
        : typeof data.description?.value === "string"
        ? data.description.value
        : existing?.description || "";

    const coverId = Array.isArray(data.covers) ? data.covers.find((c: number) => c > 0) : null;
    const posterUrl = coverId
      ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
      : existing?.posterUrl || "";

    const subjects = Array.isArray(data.subjects)
      ? data.subjects.filter((s: string) => s.length < 28).slice(0, 4)
      : ["Cómic"];

    // Intentar resolver nombre del autor principal si viene la clave
    let authorName = existing?.subtitle || "";
    const authorKey = data.authors?.[0]?.author?.key;
    if (!authorName && authorKey) {
      try {
        const aRes = await fetch(`https://openlibrary.org${authorKey}.json`, {
          headers: OSM_HEADERS,
          signal: AbortSignal.timeout(4000),
        });
        if (aRes.ok) {
          const aData = await aRes.json();
          if (aData?.name) authorName = aData.name;
        }
      } catch {}
    }

    const year = extractYearFromText(data.first_publish_date) || existing?.releaseDate || "";

    return {
      externalId,
      title: data.title || existing?.title || "Cómic",
      subtitle: authorName || "Cómic / Novela Gráfica",
      posterUrl,
      releaseDate: year,
      description: desc.slice(0, 800),
      tags: subjects.length > 0 ? subjects : ["Cómic"],
      raw_metadata: data,
    };
  }

  const wikiMatch = externalId.match(/^wikicomic_(es|en)_(\d+)$/);
  if (wikiMatch) {
    const [, lang, pageid] = wikiMatch as [string, "es" | "en", string];
    const page = await getWikipediaPageById(lang, pageid);
    if (!page) throw new Error("Cómic no encontrado en Wikipedia");
    const year = extractYearFromText(page.extract);
    return {
      externalId,
      title: page.title,
      subtitle: ["Cómic / Novela Gráfica", year].filter(Boolean).join(" · "),
      posterUrl: existing?.posterUrl || page.image,
      releaseDate: year,
      description: page.extract.slice(0, 800),
      tags: page.categories.length > 0 ? page.categories : ["Cómic"],
      raw_metadata: { source: "wikipedia", lang, pageid },
    };
  }

  throw new Error("ID de cómic no reconocido");
}

export async function searchCustomProvider(
  provider: CustomProviderId,
  query: string,
  moduleId?: string
): Promise<CustomSearchResultItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  switch (provider) {
    case "anilist_anime":
      return searchAniList(trimmed, "ANIME");
    case "anilist_manga":
      return searchAniList(trimmed, "MANGA");
    case "podcasts":
      return searchPodcasts(trimmed);
    case "tmdb_doc":
      return searchTMDBFiltered(trimmed, "doc");
    case "tmdb_standup":
      return searchTMDBFiltered(trimmed, "standup");
    case "osm_places":
      return searchOsmPlaces(trimmed);
    case "comics":
      return searchComics(trimmed);
    case "manual":
    default: {
      if (!moduleId) return [];
      const locals = await prisma.customMediaItem.findMany({
        where: {
          moduleId,
          title: { contains: trimmed },
        },
        take: 18,
      });
      return locals.map((item) => ({
        externalId: item.externalId,
        title: item.title,
        subtitle: item.subtitle || undefined,
        posterUrl: item.posterUrl || "",
        releaseDate: item.releaseDate || undefined,
        description: item.description || undefined,
        latitude: item.latitude,
        longitude: item.longitude,
        locationName: item.locationName,
      }));
    }
  }
}

export async function getCustomProviderDetails(
  provider: CustomProviderId,
  externalId: string,
  moduleId: string
): Promise<CustomSearchResultItem> {
  // 1. Si ya existe en BD (fichas manuales o cacheadas), usarlo directamente
  const existing = await prisma.customMediaItem.findUnique({
    where: { moduleId_externalId: { moduleId, externalId } },
  });

  if (existing && (externalId.startsWith("manual_") || provider === "manual")) {
    let parsedMeta: any = null;
    if (existing.raw_metadata) {
      try {
        parsedMeta = JSON.parse(existing.raw_metadata);
      } catch {}
    }
    return {
      externalId: existing.externalId,
      title: existing.title,
      subtitle: existing.subtitle || undefined,
      posterUrl: existing.posterUrl || "",
      releaseDate: existing.releaseDate || undefined,
      description: existing.description || undefined,
      tags: Array.isArray(parsedMeta?.tags) ? parsedMeta.tags : [],
      latitude: existing.latitude,
      longitude: existing.longitude,
      locationName: existing.locationName,
      raw_metadata: parsedMeta,
    };
  }

  // 2. Consultar API en vivo (con fallback local si falla)
  try {
    if (externalId.startsWith("al_") || provider === "anilist_anime" || provider === "anilist_manga") {
      return await getAniListDetails(externalId, provider === "anilist_manga" ? "MANGA" : "ANIME");
    }
    if (externalId.startsWith("pod_") || provider === "podcasts") {
      return await getPodcastDetails(externalId);
    }
    if (externalId.startsWith("tmdb_") || provider === "tmdb_doc" || provider === "tmdb_standup") {
      return await getTMDBCustomDetails(externalId);
    }
    if (externalId.startsWith("osm_") || provider === "osm_places") {
      const fresh = await getOsmPlaceDetails(externalId);
      // Preservar foto personalizada o coordenadas editadas por el usuario si ya existía en BD
      if (existing) {
        return {
          ...fresh,
          posterUrl: existing.posterUrl || fresh.posterUrl,
          latitude: existing.latitude ?? fresh.latitude,
          longitude: existing.longitude ?? fresh.longitude,
          locationName: existing.locationName || fresh.locationName,
        };
      }
      return fresh;
    }
    if (externalId.startsWith("ol_comic_") || externalId.startsWith("wikicomic_") || provider === "comics") {
      return await getComicDetails(externalId, existing);
    }
  } catch (err) {
    console.warn("Custom provider detail lookup failed, trying local fallback:", err);
  }

  if (existing) {
    return {
      externalId: existing.externalId,
      title: existing.title,
      subtitle: existing.subtitle || undefined,
      posterUrl: existing.posterUrl || "",
      releaseDate: existing.releaseDate || undefined,
      description: existing.description || undefined,
      latitude: existing.latitude,
      longitude: existing.longitude,
      locationName: existing.locationName,
    };
  }

  throw new Error("No se encontró información para esta obra.");
}
