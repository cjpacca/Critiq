"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  CLASSIC_MEDIA_DEFAULTS,
  CLASSIC_MEDIA_ORDER,
  type ClassicMediaConfigDTO,
  type ClassicMediaKey,
} from "@/lib/classicMediaDefaults";
import { parseCategoriesJson, slugifyModuleName } from "@/lib/customModules";
import type { Category } from "@/lib/categories";

function mergeConfig(
  key: ClassicMediaKey,
  row: any | null,
  ratedCount?: number
): ClassicMediaConfigDTO {
  const def = CLASSIC_MEDIA_DEFAULTS[key];
  if (!row) {
    return {
      ...def,
      isCustomized: false,
      ratedCount,
    };
  }
  const parsedCats = parseCategoriesJson(row.categoriesJson);
  const categories = parsedCats.length >= 2 ? parsedCats : def.categories;
  const maxScore = categories.reduce((acc, c) => acc + c.max, 0);

  return {
    mediaKey: key,
    routeSlug: def.routeSlug,
    name: row.name || def.name,
    description: row.description ?? def.description,
    icon: row.icon || def.icon,
    colorHex: row.colorHex || def.colorHex,
    maxScore,
    categories,
    showInSidebar: row.showInSidebar ?? true,
    isCustomized: true,
    ratedCount,
  };
}

export async function getAllClassicMediaConfigs(): Promise<ClassicMediaConfigDTO[]> {
  const [rows, tvCount, movieCount, gameCount, trackCount, bookCount] = await Promise.all([
    prisma.classicMediaConfig.findMany(),
    prisma.seriesRating.count(),
    prisma.movieRating.count(),
    prisma.gameRating.count(),
    prisma.musicRating.count(),
    prisma.bookRating.count(),
  ]);

  const byKey = new Map(rows.map((r) => [r.mediaKey, r]));
  const counts: Record<ClassicMediaKey, number> = {
    tv: tvCount,
    movie: movieCount,
    game: gameCount,
    track: trackCount,
    book: bookCount,
  };

  return CLASSIC_MEDIA_ORDER.map((key) => mergeConfig(key, byKey.get(key) || null, counts[key]));
}

export async function getClassicMediaConfig(mediaKey: ClassicMediaKey): Promise<ClassicMediaConfigDTO> {
  const row = await prisma.classicMediaConfig.findUnique({ where: { mediaKey } });
  return mergeConfig(mediaKey, row);
}

export async function saveClassicMediaConfig(input: {
  mediaKey: ClassicMediaKey;
  name: string;
  description?: string;
  icon: string;
  colorHex: string;
  categories: Category[];
  showInSidebar?: boolean;
}) {
  const def = CLASSIC_MEDIA_DEFAULTS[input.mediaKey];
  if (!def) throw new Error("Medio clásico inválido.");

  const name = input.name.trim();
  if (!name) throw new Error("El nombre es obligatorio.");
  if (!input.categories || input.categories.length < 2) {
    throw new Error("Define al menos 2 categorías de valoración.");
  }

  // Preservar los IDs originales si el criterio corresponde a uno existente para mantener 100% compatibilidad con notas previas
  const usedIds = new Set<string>();
  const sanitizedCategories: Category[] = input.categories.map((c, idx) => {
    let baseId = c.id?.trim() ? c.id.trim() : slugifyModuleName(c.label) || `cat_${idx + 1}`;
    if (usedIds.has(baseId)) {
      baseId = `${baseId}_${idx + 1}`;
    }
    usedIds.add(baseId);
    return {
      id: baseId,
      label: c.label.trim() || `Criterio ${idx + 1}`,
      max: Math.max(10, Math.round(Number(c.max) || 100)),
    };
  });

  const maxScore = sanitizedCategories.reduce((acc, c) => acc + c.max, 0);

  const saved = await prisma.classicMediaConfig.upsert({
    where: { mediaKey: input.mediaKey },
    update: {
      name,
      description: input.description?.trim() || null,
      icon: input.icon || def.icon,
      colorHex: input.colorHex || def.colorHex,
      maxScore,
      categoriesJson: JSON.stringify(sanitizedCategories),
      showInSidebar: input.showInSidebar ?? true,
    },
    create: {
      mediaKey: input.mediaKey,
      name,
      description: input.description?.trim() || null,
      icon: input.icon || def.icon,
      colorHex: input.colorHex || def.colorHex,
      maxScore,
      categoriesJson: JSON.stringify(sanitizedCategories),
      showInSidebar: input.showInSidebar ?? true,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/studio");
  revalidatePath(`/${def.routeSlug}`);
  revalidatePath("/tops");
  revalidatePath("/analytics");
  revalidatePath("/search");

  return mergeConfig(input.mediaKey, saved);
}

export async function resetClassicMediaConfig(mediaKey: ClassicMediaKey) {
  const def = CLASSIC_MEDIA_DEFAULTS[mediaKey];
  if (!def) throw new Error("Medio clásico inválido.");

  await prisma.classicMediaConfig.deleteMany({ where: { mediaKey } });

  revalidatePath("/", "layout");
  revalidatePath("/studio");
  revalidatePath(`/${def.routeSlug}`);
  revalidatePath("/tops");
  revalidatePath("/analytics");
  revalidatePath("/search");

  return mergeConfig(mediaKey, null);
}
