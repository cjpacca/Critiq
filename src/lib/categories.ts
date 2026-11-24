export type MediaType = 'movie' | 'tv' | 'track' | 'book' | 'game' | 'album';

export interface Category {
  id: string;
  label: string;
  max: number;
}

export const MOVIE_CATEGORIES: Category[] = [
  { id: "inmersion", label: "Inmersión", max: 150 },
  { id: "impacto", label: "Impacto", max: 150 },
  { id: "ritmo", label: "Ritmo", max: 100 },
  { id: "personajes", label: "Personajes", max: 150 },
  { id: "rewatch", label: "Re-Watch", max: 100 },
  { id: "satisfaccion", label: "Satisfacción", max: 100 },
  { id: "audiovisual", label: "Audiovisual", max: 100 },
  { id: "trama", label: "Trama", max: 150 },
];

export const TV_CATEGORIES: Category[] = [
  { id: "enganche", label: "Enganche", max: 150 },
  { id: "personajes", label: "Personajes", max: 150 },
  { id: "impacto", label: "Impacto", max: 100 },
  { id: "diversion", label: "Diversión", max: 150 },
  { id: "consistencia", label: "Consistencia", max: 100 },
  { id: "historia", label: "Historia", max: 100 },
  { id: "final", label: "Final", max: 75 },
  { id: "ritmo", label: "Ritmo", max: 75 },
  { id: "soundtrack", label: "Soundtrack", max: 50 },
  { id: "escenografia", label: "Escenografía", max: 50 },
];

export const MUSIC_CATEGORIES: Category[] = [
  { id: "impactoEmocional", label: "Impacto Emocional", max: 250 },
  { id: "replay", label: "Replay", max: 200 },
  { id: "melodia", label: "Melodía", max: 200 },
  { id: "letra", label: "Letra", max: 150 },
  { id: "vocesInstrumental", label: "Voces/Instrumental", max: 100 },
  { id: "originalidad", label: "Originalidad", max: 100 },
];

export const BOOK_CATEGORIES: Category[] = [
  { id: "adiccion", label: "Adicción", max: 200 },
  { id: "conexionPersonajes", label: "Conexión Personajes", max: 175 },
  { id: "fluidezLectura", label: "Fluidez Lectura", max: 125 },
  { id: "historia", label: "Historia", max: 125 },
  { id: "mundo", label: "Construcción de Mundo", max: 75 },
  { id: "ritmo", label: "Ritmo", max: 100 },
  { id: "impacto", label: "Impacto", max: 100 },
  { id: "final", label: "Final", max: 100 },
];

export const GAME_CATEGORIES: Category[] = [
  { id: "jugabilidad", label: "Jugabilidad", max: 125 },
  { id: "adiccion", label: "Adicción", max: 100 },
  { id: "disenoNiveles", label: "Diseño Niveles", max: 100 },
  { id: "arte", label: "Arte visual", max: 75 },
  { id: "graficos", label: "Gráficos", max: 75 },
  { id: "historia", label: "Historia", max: 75 },
  { id: "inmersion", label: "Inmersión", max: 75 },
  { id: "sonido", label: "Efectos de sonido", max: 75 },
  { id: "musica", label: "Música", max: 100 },
  { id: "impacto", label: "Impacto", max: 75 },
  { id: "gustoPersonal", label: "Gusto personal", max: 150 },
  { id: "dificultad", label: "Dificultad", max: 75 },
  { id: "rejugabilidad", label: "Rejugabilidad", max: 50 },
  { id: "rendimiento", label: "Rendimiento", max: 75 },
  { id: "personajes", label: "Personajes", max: 50 },
  { id: "detalle", label: "Detalle y pulido", max: 75 },
  { id: "mecanicas", label: "Mecánicas", max: 75 },
  { id: "ia", label: "IA", max: 75 },
];

export function getCategoriesForType(type: MediaType): Category[] {
  switch (type) {
    case 'movie':
      return MOVIE_CATEGORIES;
    case 'tv':
      return TV_CATEGORIES;
    case 'track':
    case 'album':
      return MUSIC_CATEGORIES;
    case 'game':
      return GAME_CATEGORIES;
    case 'book':
      return BOOK_CATEGORIES;
    default:
      return MOVIE_CATEGORIES;
  }
}

export function getMaxScoreForType(type: MediaType): number {
  return type === 'game' ? 1500 : 1000;
}

export function getMediaTheme(type: MediaType) {
  switch (type) {
    case 'movie':
      return {
        accentColor: 'accent-purple-500',
        buttonColor: 'from-purple-600 to-pink-600',
        colorHex: '#a855f7',
      };
    case 'tv':
      return {
        accentColor: 'accent-blue-500',
        buttonColor: 'from-blue-600 to-cyan-600',
        colorHex: '#3b82f6',
      };
    case 'track':
    case 'album':
      return {
        accentColor: 'accent-yellow-500',
        buttonColor: 'from-yellow-600 to-orange-600',
        colorHex: '#eab308',
      };
    case 'game':
      return {
        accentColor: 'accent-green-500',
        buttonColor: 'from-green-600 to-emerald-600',
        colorHex: '#22c55e',
      };
    case 'book':
      return {
        accentColor: 'accent-orange-500',
        buttonColor: 'from-orange-600 to-amber-600',
        colorHex: '#f97316',
      };
  }
}
