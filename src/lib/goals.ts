export type GoalTargetType = "count" | "hours" | "pages" | "masterpieces";

export interface CulturalGoalDTO {
  id: string;
  title: string;
  year: number;
  targetType: GoalTargetType;
  mediaScope: string; // "all" | "movie" | "tv" | "game" | "track" | "book" | "custom:<slug>"
  targetValue: number;
  colorHex: string;
  icon: string;
  // Calculado en vivo desde tus valoraciones de ese año:
  currentValue: number;
  percentage: number;
  isCompleted: boolean;
  paceStatus: "ahead" | "on_track" | "behind" | "completed";
  paceMessage: string;
}

export interface BingoCellDTO {
  prompt: string;
  completed: boolean;
  linkedTitle?: string | null;
  linkedPoster?: string | null;
  linkedRateUrl?: string | null;
  completedAt?: string | null;
}

export interface CulturalBingoDTO {
  id: string;
  title: string;
  year: number;
  size: 3 | 4 | 5;
  colorHex: string;
  cells: BingoCellDTO[];
  completedCount: number;
  bingoLines: number[][]; // índices de cada fila/columna/diagonal completada
}

export const GOAL_PRESETS: {
  title: string;
  targetType: GoalTargetType;
  mediaScope: string;
  targetValue: number;
  colorHex: string;
  icon: string;
}[] = [
  { title: "Ver 24 Películas", targetType: "count", mediaScope: "movie", targetValue: 24, colorHex: "#a855f7", icon: "Film" },
  { title: "Terminar 10 Series", targetType: "count", mediaScope: "tv", targetValue: 10, colorHex: "#3b82f6", icon: "Tv" },
  { title: "Completar 12 Videojuegos", targetType: "count", mediaScope: "game", targetValue: 12, colorHex: "#22c55e", icon: "Gamepad2" },
  { title: "Jugar 120 Horas", targetType: "hours", mediaScope: "game", targetValue: 120, colorHex: "#10b981", icon: "Gamepad2" },
  { title: "Leer 12 Libros", targetType: "count", mediaScope: "book", targetValue: 12, colorHex: "#f97316", icon: "BookOpen" },
  { title: "Leer 3,000 Páginas", targetType: "pages", mediaScope: "book", targetValue: 3000, colorHex: "#fb923c", icon: "BookOpen" },
  { title: "Descubrir 10 Obras Maestras (+850)", targetType: "masterpieces", mediaScope: "all", targetValue: 10, colorHex: "#fbbf24", icon: "Star" },
  { title: "Ver 12 Animes", targetType: "count", mediaScope: "custom:anime", targetValue: 12, colorHex: "#f43f5e", icon: "Sparkles" },
];

export const BINGO_TEMPLATES: {
  id: string;
  name: string;
  colorHex: string;
  prompts: string[];
}[] = [
  {
    id: "cultural_mix",
    name: "Bingo Cultural Variado",
    colorHex: "#a855f7",
    prompts: [
      "Un clásico anterior a 1990",
      "Una obra recomendada por un amigo",
      "Un indie o joya poco conocida",
      "Obra de un país que casi no exploras",
      "Una obra maestra (+900 pts)",
      "Un rewatch o re-lectura tras años",
      "Álbum completo de inicio a fin",
      "Un libro de más de 350 páginas",
      "Un género fuera de tu zona de confort",
      "Obra lanzada este mismo año",
      "Una miniserie o anime corto (≤ 12 eps)",
      "Un documental que te cambie la perspectiva",
      "Saldar la obra más vieja de tu Watchlist",
      "Un videojuego narrativo o atmosférico",
      "Una novela gráfica o cómic aclamado",
      "Una obra de más de 3 horas / +40h",
      "Banda sonora inolvidable",
      "Adaptación de libro a cine o serie",
      "Una comedia o especial de stand-up",
      "Obra dirigida por una directora",
      "Un thriller o misterio adictivo",
      "Ciencia ficción filosófica",
      "Un debut de director/autor/estudio",
      "Una obra ganadora de premio importante",
      "Tu descubrimiento sorpresa del año",
    ],
  },
  {
    id: "cinefilo",
    name: "Bingo Cinéfilo & Series",
    colorHex: "#3b82f6",
    prompts: [
      "Cine en blanco y negro",
      "Película de animación para adultos",
      "Cine asiático aclamado",
      "Película de menos de 95 minutos",
      "Épica de más de 2h 45min",
      "Cine latinoamericano o europeo",
      "Trilogía o saga completa",
      "Película dirigida antes de 1980",
      "Thriller con giro inesperado",
      "Película con fotografía espectacular",
      "Ópera prima de un gran director",
      "Miniserie de una sola temporada",
      "Documental musical o histórico",
      "Sci-Fi de culto",
      "Drama que te haga emocionar",
      "Comedia clásica de los 90/2000",
    ],
  },
  {
    id: "gamer",
    name: "Bingo Gamer",
    colorHex: "#22c55e",
    prompts: [
      "Un indie terminado al 100%",
      "Un RPG largo (+30h)",
      "Un juego retro / clásico",
      "Un juego corto de 1 tarde (< 6h)",
      "Un Metroidvania o Plataformas",
      "Un juego con narrativa inolvidable",
      "Un juego cooperativo con amigos",
      "Un título de estrategia o puzles",
      "Un juego con OST obra maestra",
      "Un lanzamiento de este año",
      "Un juego que llevabas años posponiendo",
      "Superar un jefe o reto difícil",
      "Un juego de terror o suspenso",
      "Un mundo abierto explorado a fondo",
      "Un re-jugado nostálgico",
      "Una joya oculta de estudio pequeño",
    ],
  },
  {
    id: "melomano",
    name: "Bingo Musical",
    colorHex: "#eab308",
    prompts: [
      "Álbum conceptual completo",
      "Disco clásico de los 70 u 80",
      "Artista totalmente nuevo para ti",
      "Música en un idioma que no hablas",
      "Álbum en vivo o Unplugged",
      "Banda sonora (OST) de cine o juego",
      "Un disco de los 90 imprescindible",
      "Canción de más de 7 minutos",
      "Lanzamiento reciente de este año",
      "Un EP corto y contundente",
      "Género opuesto a tu favorito",
      "Un disco debut legendario",
      "Rock / Indie alternativo",
      "Electrónica o Synthwave nocturno",
      "Jazz, Soul o Blues",
      "Tu canción del año (+900 pts)",
    ],
  },
];

export function detectBingoLines(cells: BingoCellDTO[], size: number): number[][] {
  const lines: number[][] = [];
  if (cells.length < size * size) return lines;

  // Filas horizontales
  for (let r = 0; r < size; r++) {
    const row = Array.from({ length: size }, (_, c) => r * size + c);
    if (row.every((idx) => cells[idx]?.completed)) lines.push(row);
  }
  // Columnas verticales
  for (let c = 0; c < size; c++) {
    const col = Array.from({ length: size }, (_, r) => r * size + c);
    if (col.every((idx) => cells[idx]?.completed)) lines.push(col);
  }
  // Diagonal principal
  const diag1 = Array.from({ length: size }, (_, i) => i * size + i);
  if (diag1.every((idx) => cells[idx]?.completed)) lines.push(diag1);
  // Diagonal secundaria
  const diag2 = Array.from({ length: size }, (_, i) => i * size + (size - 1 - i));
  if (diag2.every((idx) => cells[idx]?.completed)) lines.push(diag2);

  return lines;
}

export function computeGoalPace(
  currentValue: number,
  targetValue: number,
  year: number,
  targetType: GoalTargetType
): {
  paceStatus: CulturalGoalDTO["paceStatus"];
  paceMessage: string;
} {
  if (currentValue >= targetValue) {
    return { paceStatus: "completed", paceMessage: "¡Meta alcanzada!" };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const unit =
    targetType === "hours" ? "h" : targetType === "pages" ? "págs" : "obras";

  if (year < currentYear) {
    return {
      paceStatus: "behind",
      paceMessage: `Faltaron ${Math.max(0, Math.round(targetValue - currentValue))} ${unit}`,
    };
  }
  if (year > currentYear) {
    return {
      paceStatus: "on_track",
      paceMessage: `Planificado para ${year}`,
    };
  }

  const startOfYear = new Date(year, 0, 1).getTime();
  const endOfYear = new Date(year + 1, 0, 1).getTime();
  const elapsedFraction = Math.max(
    0.02,
    Math.min(1, (now.getTime() - startOfYear) / (endOfYear - startOfYear))
  );
  const expectedByNow = targetValue * elapsedFraction;
  const diff = currentValue - expectedByNow;
  const remaining = Math.max(0, targetValue - currentValue);
  const monthsLeft = Math.max(1, 12 - now.getMonth());
  const perMonth = (remaining / monthsLeft).toFixed(1);

  if (diff >= targetValue * 0.05) {
    return {
      paceStatus: "ahead",
      paceMessage: `Adelantado (+${Math.round(diff)} ${unit}) · Ritmo excelente`,
    };
  }
  if (diff >= -targetValue * 0.08) {
    return {
      paceStatus: "on_track",
      paceMessage: `A tiempo · ~${perMonth} ${unit}/mes restantes`,
    };
  }
  return {
    paceStatus: "behind",
    paceMessage: `Necesitas ~${perMonth} ${unit}/mes para lograrlo`,
  };
}
