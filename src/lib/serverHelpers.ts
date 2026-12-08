import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { CategoryScoreEntry } from "@/lib/arena";

/**
 * Obtiene (o crea si la BD está vacía) el usuario local principal de Critiq.
 */
export async function getLocalUser() {
  let user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        name: "Usuario Local",
        username: "CritiqAdmin",
        email: "local@critiq.app",
      },
    });
  }
  return user;
}

export async function getLocalUserId(): Promise<string> {
  const user = await getLocalUser();
  return user.id;
}

export function parseJsonSafe<T = Record<string, unknown>>(
  raw: string | null | undefined
): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function normalizeTmdbPoster(
  posterUrl: string | null | undefined,
  size: "w300" | "w500" | "w780" = "w500"
): string | null {
  if (!posterUrl) return null;
  if (posterUrl.startsWith("http") || posterUrl.startsWith("data:") || posterUrl.startsWith("/")) {
    // Las rutas de TMDB siempre empiezan con "/" seguido de hash .jpg/.png
    if (posterUrl.startsWith("/") && /\.(jpg|jpeg|png|webp)$/i.test(posterUrl) && !posterUrl.startsWith("/icon")) {
      return `https://image.tmdb.org/t/p/${size}${posterUrl}`;
    }
    return posterUrl;
  }
  return `https://image.tmdb.org/t/p/${size}/${posterUrl}`;
}

export function parseReleaseYear(val: Date | string | null | undefined): number | null {
  if (!val) return null;
  if (val instanceof Date) {
    const y = val.getFullYear();
    return Number.isFinite(y) && y > 1800 ? y : null;
  }
  const m = String(val).match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
  return m ? parseInt(m[1], 10) : null;
}

const CLASSIC_COLUMN_ALIASES: Record<string, string[]> = {
  arte: ["arte", "arteEstetica"],
  personajes: ["personajes", "conexionPersonajes"],
};

export function extractClassicCategoryScores(
  ratingRow: Record<string, unknown>,
  categories: { id: string; label: string; max: number }[]
): CategoryScoreEntry[] {
  const customMap = parseJsonSafe<Record<string, number>>(
    typeof ratingRow.customScoresJson === "string" ? ratingRow.customScoresJson : null
  );

  return categories.map((cat) => {
    const keysToTry = CLASSIC_COLUMN_ALIASES[cat.id] || [cat.id];
    let val = 0;

    if (customMap) {
      for (const k of keysToTry) {
        if (typeof customMap[k] === "number") {
          val = customMap[k];
          break;
        }
      }
    }

    if (val === 0) {
      for (const k of keysToTry) {
        const raw = ratingRow[k];
        if (typeof raw === "number") {
          val = raw;
          break;
        }
      }
    }

    return {
      id: cat.id,
      label: cat.label,
      score: Math.max(0, Math.round(val)),
      max: cat.max,
    };
  });
}

/**
 * Revalida todas las vistas derivadas de valoraciones (Inicio, Rankings, Analítica,
 * Wrapped, Arena, Curaduría, Mapa) para mantener la app 100% sincronizada.
 */
export function revalidateRatingViews(extraPaths: string[] = []) {
  const corePaths = [
    "/",
    "/tops",
    "/analytics",
    "/wrapped",
    "/arena",
    "/collections",
    "/tierlist",
    "/topster",
    "/diary",
    "/watchlist",
    "/goals",
    "/map",
  ];
  for (const p of [...corePaths, ...extraPaths]) {
    revalidatePath(p);
  }
}
