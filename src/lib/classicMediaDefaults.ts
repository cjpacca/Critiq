import {
  BOOK_CATEGORIES,
  GAME_CATEGORIES,
  MOVIE_CATEGORIES,
  MUSIC_CATEGORIES,
  TV_CATEGORIES,
  type Category,
} from "./categories";

export type ClassicMediaKey = "tv" | "movie" | "game" | "track" | "book";

export interface ClassicMediaConfigDTO {
  mediaKey: ClassicMediaKey;
  routeSlug: "series" | "movies" | "games" | "music" | "books";
  name: string;
  description: string;
  icon: string;
  colorHex: string;
  maxScore: number;
  categories: Category[];
  showInSidebar: boolean;
  isCustomized: boolean;
  ratedCount?: number;
}

export const CLASSIC_MEDIA_ORDER: ClassicMediaKey[] = ["tv", "movie", "game", "track", "book"];

export const CLASSIC_MEDIA_DEFAULTS: Record<ClassicMediaKey, Omit<ClassicMediaConfigDTO, "isCustomized" | "ratedCount">> = {
  tv: {
    mediaKey: "tv",
    routeSlug: "series",
    name: "Series",
    description: "Series de televisión conectadas a TMDB + SeasonChart por episodios.",
    icon: "Tv",
    colorHex: "#3b82f6",
    maxScore: 1000,
    categories: TV_CATEGORIES,
    showInSidebar: true,
  },
  movie: {
    mediaKey: "movie",
    routeSlug: "movies",
    name: "Películas",
    description: "Cine conectado a TMDB con elenco y detalles completos.",
    icon: "Film",
    colorHex: "#a855f7",
    maxScore: 1000,
    categories: MOVIE_CATEGORIES,
    showInSidebar: true,
  },
  game: {
    mediaKey: "game",
    routeSlug: "games",
    name: "Videojuegos",
    description: "Videojuegos con escala extendida de 1500 pts y Game Scatter Plot.",
    icon: "Gamepad2",
    colorHex: "#22c55e",
    maxScore: 1500,
    categories: GAME_CATEGORIES,
    showInSidebar: true,
  },
  track: {
    mediaKey: "track",
    routeSlug: "music",
    name: "Música",
    description: "Canciones conectadas a Deezer + iTunes con BPM y portadas HD.",
    icon: "Music",
    colorHex: "#eab308",
    maxScore: 1000,
    categories: MUSIC_CATEGORIES,
    showInSidebar: true,
  },
  book: {
    mediaKey: "book",
    routeSlug: "books",
    name: "Libros",
    description: "Libros conectados a OpenLibrary con Heartbeat Chart.",
    icon: "BookOpen",
    colorHex: "#f97316",
    maxScore: 1000,
    categories: BOOK_CATEGORIES,
    showInSidebar: true,
  },
};

export function routeSlugToClassicKey(slug: string): ClassicMediaKey | null {
  switch (slug) {
    case "series":
      return "tv";
    case "movies":
      return "movie";
    case "games":
      return "game";
    case "music":
      return "track";
    case "books":
      return "book";
    default:
      return null;
  }
}
