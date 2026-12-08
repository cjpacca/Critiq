import type { Category } from "./categories";

export type CustomProviderId =
  | "anilist_anime"
  | "anilist_manga"
  | "podcasts"
  | "tmdb_doc"
  | "tmdb_standup"
  | "osm_places"
  | "comics"
  | "manual";

export interface CustomModuleDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  colorHex: string;
  maxScore: number;
  provider: CustomProviderId;
  categories: Category[];
  visualType: string;
  isBuiltIn: boolean;
  showInSidebar: boolean;
  sortOrder: number;
  ratedCount?: number;
}

export interface CustomSearchResultItem {
  externalId: string;
  title: string;
  subtitle?: string;
  posterUrl: string;
  releaseDate?: string;
  description?: string;
  tags?: string[];
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  raw_metadata?: any;
}

export const PROVIDER_OPTIONS: {
  id: CustomProviderId;
  label: string;
  description: string;
}[] = [
  { id: "manual", label: "Solo Manual (Libre)", description: "Crea cualquier obra o experiencia manualmente con foto o URL." },
  { id: "anilist_anime", label: "AniList — Anime", description: "Catálogo actualizado al día de anime (series, OVAs, películas)." },
  { id: "anilist_manga", label: "AniList — Manga / Manhwa", description: "Catálogo completo de manga, manhwa y novelas ligeras." },
  { id: "podcasts", label: "Apple Podcasts", description: "Directorio global de podcasts con portadas HD y episodios." },
  { id: "tmdb_doc", label: "TMDB — Documentales", description: "Documentales de cine y miniseries documentales." },
  { id: "tmdb_standup", label: "TMDB — Stand-up & Especiales", description: "Especiales de comedia y stand-up en cine y TV." },
  { id: "osm_places", label: "OpenStreetMap — Lugares & Mapa", description: "Restaurantes, cafés, ciudades y lugares con coordenadas para Mapa Interactivo." },
  { id: "comics", label: "Cómics — OpenLibrary & Wikipedia", description: "Cómics, novelas gráficas, volúmenes y arcos de Marvel, DC, Image y cómic independiente." },
];

export const STUDIO_ICON_NAMES = [
  "Film",
  "Tv",
  "Gamepad2",
  "Music",
  "BookOpen",
  "Disc",
  "Sparkles",
  "BookMarked",
  "Mic",
  "Clapperboard",
  "Laugh",
  "Utensils",
  "MapPin",
  "Trophy",
  "Flame",
  "Compass",
  "Coffee",
  "Wine",
  "Swords",
  "Cpu",
  "Palette",
  "Camera",
  "Headphones",
  "Newspaper",
  "Star",
  "Heart",
  "Zap",
  "Medal",
] as const;

export type StudioIconName = (typeof STUDIO_ICON_NAMES)[number];

export const STUDIO_COLOR_PRESETS = [
  "#f43f5e", // Rose
  "#ec4899", // Pink
  "#a855f7", // Purple
  "#6366f1", // Indigo
  "#3b82f6", // Blue
  "#06b6d4", // Cyan
  "#14b8a6", // Teal
  "#22c55e", // Green
  "#eab308", // Yellow
  "#f59e0b", // Amber
  "#f97316", // Orange
  "#ef4444", // Red
];

export interface BuiltInModuleSeed {
  slug: string;
  name: string;
  description: string;
  icon: StudioIconName;
  colorHex: string;
  maxScore: number;
  provider: CustomProviderId;
  visualType: "radar" | "heartbeat" | "map";
  sortOrder: number;
  categories: Category[];
}

export const BUILT_IN_MODULES: BuiltInModuleSeed[] = [
  {
    slug: "anime",
    name: "Anime",
    description: "Series y películas de animación japonesa conectadas a AniList.",
    icon: "Sparkles",
    colorHex: "#f43f5e",
    maxScore: 1000,
    provider: "anilist_anime",
    visualType: "radar",
    sortOrder: 10,
    categories: [
      { id: "historia", label: "Historia & Trama", max: 150 },
      { id: "personajes", label: "Personajes", max: 150 },
      { id: "animacion", label: "Animación & Arte", max: 150 },
      { id: "enganche", label: "Enganche", max: 125 },
      { id: "soundtrack", label: "OST / OP & ED", max: 100 },
      { id: "ritmo", label: "Ritmo", max: 100 },
      { id: "impacto", label: "Impacto Emocional", max: 125 },
      { id: "final", label: "Desenlace / Arcos", max: 100 },
    ],
  },
  {
    slug: "manga",
    name: "Manga",
    description: "Manga, manhwa y novelas ligeras con catálogo de AniList.",
    icon: "BookMarked",
    colorHex: "#ec4899",
    maxScore: 1000,
    provider: "anilist_manga",
    visualType: "radar",
    sortOrder: 20,
    categories: [
      { id: "historia", label: "Historia", max: 175 },
      { id: "personajes", label: "Personajes", max: 150 },
      { id: "dibujo", label: "Dibujo & Paneling", max: 175 },
      { id: "mundo", label: "Construcción de Mundo", max: 100 },
      { id: "fluidez", label: "Fluidez de Lectura", max: 100 },
      { id: "ritmo", label: "Ritmo", max: 100 },
      { id: "impacto", label: "Impacto", max: 100 },
      { id: "final", label: "Final / Clímax", max: 100 },
    ],
  },
  {
    slug: "podcasts",
    name: "Podcasts",
    description: "Programas de audio, entrevistas y series documentales sonoras.",
    icon: "Mic",
    colorHex: "#14b8a6",
    maxScore: 1000,
    provider: "podcasts",
    visualType: "radar",
    sortOrder: 30,
    categories: [
      { id: "contenido", label: "Contenido & Valor", max: 250 },
      { id: "carisma", label: "Carisma / Hosts", max: 200 },
      { id: "produccion", label: "Producción & Audio", max: 150 },
      { id: "ritmo", label: "Ritmo & Dinámica", max: 150 },
      { id: "originalidad", label: "Originalidad", max: 125 },
      { id: "replay", label: "Recomendabilidad", max: 125 },
    ],
  },
  {
    slug: "documentales",
    name: "Documentales",
    description: "Cine documental y docuseries conectadas a TMDB.",
    icon: "Clapperboard",
    colorHex: "#06b6d4",
    maxScore: 1000,
    provider: "tmdb_doc",
    visualType: "radar",
    sortOrder: 40,
    categories: [
      { id: "investigacion", label: "Investigación & Rigor", max: 200 },
      { id: "narrativa", label: "Narrativa", max: 200 },
      { id: "impacto", label: "Impacto", max: 175 },
      { id: "cinematografia", label: "Cinematografía", max: 150 },
      { id: "ritmo", label: "Ritmo", max: 125 },
      { id: "aprendizaje", label: "Reflexión / Aporte", max: 150 },
    ],
  },
  {
    slug: "standup",
    name: "Stand-up",
    description: "Especiales de comedia y shows en vivo.",
    icon: "Laugh",
    colorHex: "#f59e0b",
    maxScore: 1000,
    provider: "tmdb_standup",
    visualType: "radar",
    sortOrder: 50,
    categories: [
      { id: "carcajadas", label: "Carcajadas / Humor", max: 250 },
      { id: "escritura", label: "Escritura & Remates", max: 200 },
      { id: "presencia", label: "Delivery & Presencia", max: 175 },
      { id: "originalidad", label: "Originalidad", max: 150 },
      { id: "ritmo", label: "Ritmo del Show", max: 125 },
      { id: "replay", label: "Rewatch / Clips", max: 100 },
    ],
  },
  {
    slug: "gastronomia",
    name: "Gastronomía",
    description: "Restaurantes, cafés, bares y platos memorables con mapa interactivo.",
    icon: "Utensils",
    colorHex: "#fb7185",
    maxScore: 1000,
    provider: "osm_places",
    visualType: "map",
    sortOrder: 60,
    categories: [
      { id: "sabor", label: "Sabor & Calidad", max: 250 },
      { id: "ambiente", label: "Ambiente & Estética", max: 150 },
      { id: "servicio", label: "Servicio & Atención", max: 150 },
      { id: "calidadPrecio", label: "Calidad / Precio", max: 150 },
      { id: "originalidad", label: "Propuesta / Originalidad", max: 150 },
      { id: "volveria", label: "Volvería / Recomendaría", max: 150 },
    ],
  },
  {
    slug: "viajes",
    name: "Viajes & Lugares",
    description: "Ciudades, paisajes, monumentos y destinos geolocalizados en tu mapa mundial.",
    icon: "MapPin",
    colorHex: "#0ea5e9",
    maxScore: 1000,
    provider: "osm_places",
    visualType: "map",
    sortOrder: 70,
    categories: [
      { id: "paisajes", label: "Paisajes & Belleza", max: 200 },
      { id: "cultura", label: "Cultura & Historia", max: 175 },
      { id: "gastronomiaLocal", label: "Gastronomía Local", max: 150 },
      { id: "ambiente", label: "Ambiente & Gente", max: 150 },
      { id: "actividades", label: "Actividades & Experiencia", max: 175 },
      { id: "memorabilidad", label: "Memorabilidad / Volvería", max: 150 },
    ],
  },
  {
    slug: "comics",
    name: "Cómics",
    description: "Cómics, novelas gráficas, volúmenes y arcos de DC, Marvel, Image e indies.",
    icon: "Zap",
    colorHex: "#f97316",
    maxScore: 1000,
    provider: "comics",
    visualType: "radar",
    sortOrder: 80,
    categories: [
      { id: "guion", label: "Guion & Historia", max: 200 },
      { id: "arte", label: "Arte & Dibujo", max: 200 },
      { id: "personajes", label: "Personajes", max: 150 },
      { id: "paneling", label: "Narrativa Visual / Paneling", max: 150 },
      { id: "ritmo", label: "Ritmo & Fluidez", max: 100 },
      { id: "impacto", label: "Impacto & Memorabilidad", max: 100 },
      { id: "desenlace", label: "Cierre / Arco", max: 100 },
    ],
  },
];

export function slugifyModuleName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function parseCategoriesJson(raw: string): Category[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((c) => c && typeof c.id === "string" && typeof c.label === "string" && typeof c.max === "number");
    }
    return [];
  } catch {
    return [];
  }
}
