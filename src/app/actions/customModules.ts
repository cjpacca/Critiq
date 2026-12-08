"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { revalidateRatingViews } from "@/lib/serverHelpers";
import {
  BUILT_IN_MODULES,
  parseCategoriesJson,
  slugifyModuleName,
  type CustomModuleDTO,
  type CustomProviderId,
  type CustomSearchResultItem,
} from "@/lib/customModules";
import type { Category } from "@/lib/categories";

function mapModuleToDTO(m: any, ratedCount?: number): CustomModuleDTO {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name,
    description: m.description,
    icon: m.icon,
    colorHex: m.colorHex,
    maxScore: m.maxScore,
    provider: m.provider as CustomProviderId,
    categories: parseCategoriesJson(m.categoriesJson),
    visualType: m.visualType,
    isBuiltIn: m.isBuiltIn,
    showInSidebar: m.showInSidebar,
    sortOrder: m.sortOrder,
    ratedCount,
  };
}

/**
 * Siembra de forma idempotente los módulos nativos (Anime, Manga, Podcasts, Documentales, Stand-up)
 * sin sobreescribir los cambios que el usuario haya hecho desde Custom Media Studio.
 */
export async function ensureBuiltInModules() {
  const existing = await prisma.customMediaModule.findMany({
    select: { slug: true },
  });
  const existingSlugs = new Set(existing.map((e) => e.slug));

  for (const mod of BUILT_IN_MODULES) {
    if (!existingSlugs.has(mod.slug)) {
      await prisma.customMediaModule.create({
        data: {
          slug: mod.slug,
          name: mod.name,
          description: mod.description,
          icon: mod.icon,
          colorHex: mod.colorHex,
          maxScore: mod.maxScore,
          provider: mod.provider,
          categoriesJson: JSON.stringify(mod.categories),
          visualType: mod.visualType,
          isBuiltIn: true,
          showInSidebar: true,
          sortOrder: mod.sortOrder,
        },
      });
    }
  }
}

export async function getCustomModules(): Promise<CustomModuleDTO[]> {
  await ensureBuiltInModules();
  const modules = await prisma.customMediaModule.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      items: {
        select: {
          _count: { select: { ratings: true } },
        },
      },
    },
  });

  return modules.map((m) => {
    const ratedCount = m.items.reduce((acc, it) => acc + (it._count.ratings > 0 ? 1 : 0), 0);
    return mapModuleToDTO(m, ratedCount);
  });
}

export async function getCustomModuleBySlug(slug: string): Promise<CustomModuleDTO | null> {
  await ensureBuiltInModules();
  const m = await prisma.customMediaModule.findUnique({ where: { slug } });
  if (!m) return null;
  return mapModuleToDTO(m);
}

export async function saveCustomModule(input: {
  id?: string;
  name: string;
  description?: string;
  icon: string;
  colorHex: string;
  provider: CustomProviderId;
  categories: Category[];
  showInSidebar?: boolean;
}) {
  const name = input.name.trim();
  if (!name) throw new Error("El nombre del módulo es obligatorio.");
  if (!input.categories || input.categories.length < 2) {
    throw new Error("Define al menos 2 categorías de valoración.");
  }

  const sanitizedCategories = input.categories.map((c, idx) => ({
    id: slugifyModuleName(c.id || c.label || `cat-${idx + 1}`) || `cat-${idx + 1}`,
    label: c.label.trim() || `Categoría ${idx + 1}`,
    max: Math.max(10, Math.round(Number(c.max) || 100)),
  }));

  const maxScore = sanitizedCategories.reduce((acc, c) => acc + c.max, 0);
  const visualType = input.provider === "osm_places" ? "map" : "radar";

  if (input.id) {
    const updated = await prisma.customMediaModule.update({
      where: { id: input.id },
      data: {
        name,
        description: input.description?.trim() || null,
        icon: input.icon || "Sparkles",
        colorHex: input.colorHex || "#06b6d4",
        provider: input.provider || "manual",
        visualType,
        maxScore,
        categoriesJson: JSON.stringify(sanitizedCategories),
        showInSidebar: input.showInSidebar ?? true,
      },
    });
    revalidatePath("/", "layout");
    revalidatePath("/studio");
    revalidatePath("/search");
    revalidatePath(`/media/${updated.slug}`);
    return mapModuleToDTO(updated);
  }

  // Crear nuevo módulo
  let baseSlug = slugifyModuleName(name) || `modulo-${Date.now()}`;
  const reserved = new Set(["movies", "series", "games", "music", "books", "albums", "search", "tops", "analytics", "studio", "rate", "media"]);
  if (reserved.has(baseSlug)) baseSlug = `${baseSlug}-custom`;

  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.customMediaModule.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const created = await prisma.customMediaModule.create({
    data: {
      slug,
      name,
      description: input.description?.trim() || null,
      icon: input.icon || "Sparkles",
      colorHex: input.colorHex || "#06b6d4",
      provider: input.provider || "manual",
      maxScore,
      categoriesJson: JSON.stringify(sanitizedCategories),
      visualType,
      isBuiltIn: false,
      showInSidebar: input.showInSidebar ?? true,
      sortOrder: 200,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/studio");
  revalidatePath("/search");
  return mapModuleToDTO(created);
}

export async function deleteCustomModule(id: string) {
  const mod = await prisma.customMediaModule.findUnique({ where: { id } });
  if (!mod) throw new Error("Módulo no encontrado.");
  if (mod.isBuiltIn) {
    throw new Error("Los módulos nativos no se pueden eliminar (puedes ocultarlos del menú o editar sus categorías).");
  }
  await prisma.customMediaModule.delete({ where: { id } });
  revalidatePath("/", "layout");
  revalidatePath("/studio");
  revalidatePath("/search");
  return { success: true };
}

/**
 * Crea una ficha manual en cualquier módulo custom/nuevo (o en los clásicos de Música/Libros/Juegos)
 * y devuelve la ruta directa a su pantalla de valoración.
 */
export async function createManualEntry(input: {
  targetType: string; // slug de módulo custom O "track" | "book" | "game"
  title: string;
  subtitle?: string;
  posterUrl?: string;
  releaseDate?: string;
  description?: string;
  tags?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
}) {
  const title = input.title.trim();
  if (!title) throw new Error("El título es obligatorio.");

  const externalId = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanTags = (input.tags || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  // Soporte de creación manual también en medios clásicos (Música, Libros, Videojuegos)
  if (input.targetType === "track") {
    const rawMeta = {
      id: externalId,
      name: title,
      provider: "manual",
      artists: [{ name: input.subtitle?.trim() || "Artista desconocido" }],
      album: {
        name: cleanTags[0] || "Single / Manual",
        images: [{ url: input.posterUrl?.trim() || "" }],
        release_date: input.releaseDate?.trim() || undefined,
      },
    };
    await prisma.music.create({
      data: {
        externalId,
        type: "track",
        title,
        artist: input.subtitle?.trim() || "Artista desconocido",
        posterUrl: input.posterUrl?.trim() || "",
        releaseDate: input.releaseDate ? new Date(`${input.releaseDate.slice(0, 4)}-01-01`) : null,
        raw_metadata: JSON.stringify(rawMeta),
      },
    });
    return { redirectUrl: `/rate/track/${externalId}` };
  }

  if (input.targetType === "book") {
    await prisma.book.create({
      data: {
        externalId,
        title,
        author: input.subtitle?.trim() || "Autor desconocido",
        posterUrl: input.posterUrl?.trim() || "",
        raw_metadata: JSON.stringify({
          description: input.description?.trim() || "",
          subjects: cleanTags,
          provider: "manual",
        }),
      },
    });
    return { redirectUrl: `/rate/book/${externalId}` };
  }

  if (input.targetType === "game") {
    await prisma.game.create({
      data: {
        externalId,
        title,
        posterUrl: input.posterUrl?.trim() || "",
        raw_metadata: JSON.stringify({
          description: input.description?.trim() || "",
          enriched_developer: input.subtitle?.trim() || "",
          enriched_genre: cleanTags.join(", "),
          year: input.releaseDate?.trim() || "",
          provider: "manual",
        }),
      },
    });
    return { redirectUrl: `/rate/game/${externalId}` };
  }

  // Módulo del motor unificado (Anime, Manga, Podcasts, Docs, Stand-up o cualquier Custom)
  await ensureBuiltInModules();
  const mod = await prisma.customMediaModule.findUnique({ where: { slug: input.targetType } });
  if (!mod) throw new Error("Módulo destino no encontrado.");

  await prisma.customMediaItem.create({
    data: {
      moduleId: mod.id,
      externalId,
      title,
      subtitle: input.subtitle?.trim() || input.locationName?.trim() || null,
      posterUrl: input.posterUrl?.trim() || null,
      releaseDate: input.releaseDate?.trim() || null,
      description: input.description?.trim() || null,
      latitude: typeof input.latitude === "number" ? input.latitude : null,
      longitude: typeof input.longitude === "number" ? input.longitude : null,
      locationName: input.locationName?.trim() || null,
      raw_metadata: JSON.stringify({ tags: cleanTags, provider: "manual" }),
    },
  });

  revalidatePath(`/media/${mod.slug}`);
  return { redirectUrl: `/media/${mod.slug}/rate/${externalId}` };
}

export async function saveCustomRating(
  moduleSlug: string,
  itemData: CustomSearchResultItem,
  scores: Record<string, number>,
  meta: {
    status?: string;
    startDate?: string;
    endDate?: string;
    replayCount?: number;
    review?: string;
  }
) {
  let user = await prisma.user.findFirst();
  if (!user) {
    user = await prisma.user.create({
      data: { email: "usuario@critiq.com", username: "CritiqAdmin" },
    });
  }

  const mod = await prisma.customMediaModule.findUnique({ where: { slug: moduleSlug } });
  if (!mod) throw new Error("Módulo no encontrado.");

  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  const item = await prisma.customMediaItem.upsert({
    where: {
      moduleId_externalId: {
        moduleId: mod.id,
        externalId: itemData.externalId,
      },
    },
    update: {
      title: itemData.title,
      subtitle: itemData.subtitle || null,
      posterUrl: itemData.posterUrl || null,
      releaseDate: itemData.releaseDate || null,
      description: itemData.description || null,
      latitude: itemData.latitude ?? undefined,
      longitude: itemData.longitude ?? undefined,
      locationName: itemData.locationName ?? undefined,
      raw_metadata: itemData.raw_metadata ? JSON.stringify(itemData.raw_metadata) : undefined,
    },
    create: {
      moduleId: mod.id,
      externalId: itemData.externalId,
      title: itemData.title,
      subtitle: itemData.subtitle || null,
      posterUrl: itemData.posterUrl || null,
      releaseDate: itemData.releaseDate || null,
      description: itemData.description || null,
      latitude: itemData.latitude ?? null,
      longitude: itemData.longitude ?? null,
      locationName: itemData.locationName ?? null,
      raw_metadata: itemData.raw_metadata ? JSON.stringify(itemData.raw_metadata) : null,
    },
  });

  const payload = {
    scoresJson: JSON.stringify(scores),
    totalScore,
    status: meta.status || "Completado",
    startDate: meta.startDate ? new Date(meta.startDate) : null,
    endDate: meta.endDate ? new Date(meta.endDate) : null,
    replayCount: meta.replayCount ? Number(meta.replayCount) : 0,
    review: meta.review || null,
  };

  await prisma.customMediaRating.upsert({
    where: { userId_itemId: { userId: user.id, itemId: item.id } },
    update: payload,
    create: { userId: user.id, itemId: item.id, ...payload },
  });

  revalidateRatingViews([
    `/media/${moduleSlug}`,
    `/media/${moduleSlug}/rate/${itemData.externalId}`,
    "/studio",
  ]);
  return { success: true };
}

export async function deleteCustomRating(moduleSlug: string, externalId: string) {
  const user = await prisma.user.findFirst();
  if (!user) return { success: false };

  const mod = await prisma.customMediaModule.findUnique({ where: { slug: moduleSlug } });
  if (!mod) return { success: false };

  const item = await prisma.customMediaItem.findUnique({
    where: { moduleId_externalId: { moduleId: mod.id, externalId } },
  });
  if (!item) return { success: false };

  await prisma.customMediaRating.deleteMany({
    where: { userId: user.id, itemId: item.id },
  });

  revalidateRatingViews([
    `/media/${moduleSlug}`,
    `/media/${moduleSlug}/rate/${externalId}`,
    "/studio",
  ]);
  return { success: true };
}
