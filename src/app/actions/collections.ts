"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLocalUserId } from "@/lib/serverHelpers";
import { getAllRatedWorksMap } from "@/app/actions/curatorialLibrary";
import type { CollectionDTO, CollectionItemDTO } from "@/lib/curatorial";

export async function getCollectionsWithLiveStats(): Promise<CollectionDTO[]> {
  const userId = await getLocalUserId();
  const [collections, ratedMap] = await Promise.all([
    prisma.collection.findMany({
      where: { userId },
      include: { items: { orderBy: [{ sortOrder: "asc" }, { addedAt: "asc" }] } },
      orderBy: { updatedAt: "desc" },
    }),
    getAllRatedWorksMap(),
  ]);

  return collections.map((col) => {
    const hydratedItems: CollectionItemDTO[] = col.items.map((item) => {
      const uid = `${item.mediaType}::${item.externalId}`;
      const live = ratedMap.get(uid);
      return {
        id: item.id,
        collectionId: item.collectionId,
        mediaType: item.mediaType,
        externalId: item.externalId,
        title: item.title,
        subtitle: item.subtitle ?? live?.subtitle ?? null,
        posterUrl: item.posterUrl ?? live?.posterUrl ?? null,
        mediaLabel: item.mediaLabel,
        colorHex: item.colorHex,
        rateUrl: item.rateUrl,
        releaseYear: item.releaseYear ?? live?.releaseYear ?? null,
        sortOrder: item.sortOrder,
        note: item.note ?? null,
        addedAt: item.addedAt.toISOString(),
        score: live?.score ?? null,
        maxScore: live?.maxScore ?? (item.mediaType === "game" ? 1500 : 1000),
        normalizedScore: live?.normalizedScore ?? null,
        isRated: Boolean(live),
      };
    });

    const ratedItems = hydratedItems.filter((i) => i.isRated && i.normalizedScore !== null);
    const avgNormalizedScore =
      ratedItems.length > 0
        ? Math.round(
            ratedItems.reduce((sum, i) => sum + (i.normalizedScore || 0), 0) / ratedItems.length
          )
        : null;

    return {
      id: col.id,
      name: col.name,
      description: col.description ?? null,
      icon: col.icon,
      colorHex: col.colorHex,
      sortMode: (col.sortMode === "chronological" || col.sortMode === "score"
        ? col.sortMode
        : "manual") as CollectionDTO["sortMode"],
      createdAt: col.createdAt.toISOString(),
      items: hydratedItems,
      ratedCount: ratedItems.length,
      totalCount: hydratedItems.length,
      avgNormalizedScore,
    };
  });
}

export async function getCollectionsSummaryForWork(mediaType: string, externalId: string) {
  const userId = await getLocalUserId();
  const cols = await prisma.collection.findMany({
    where: { userId },
    include: {
      items: {
        where: { mediaType, externalId },
        select: { id: true },
      },
      _count: { select: { items: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return cols.map((c) => ({
    id: c.id,
    name: c.name,
    colorHex: c.colorHex,
    icon: c.icon,
    itemCount: c._count.items,
    containsWork: c.items.length > 0,
    membershipItemId: c.items[0]?.id || null,
  }));
}

export async function createCollection(input: {
  name: string;
  description?: string | null;
  icon?: string;
  colorHex?: string;
  sortMode?: "manual" | "chronological" | "score";
}): Promise<CollectionDTO> {
  const name = input.name.trim();
  if (!name) throw new Error("Escribe un nombre para la colección.");

  const userId = await getLocalUserId();
  const row = await prisma.collection.create({
    data: {
      userId,
      name,
      description: input.description?.trim() || null,
      icon: input.icon || "Sparkles",
      colorHex: input.colorHex || "#a855f7",
      sortMode: input.sortMode || "manual",
    },
  });

  revalidatePath("/collections");
  revalidatePath("/tierlist");
  revalidatePath("/topster");

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    icon: row.icon,
    colorHex: row.colorHex,
    sortMode: row.sortMode as CollectionDTO["sortMode"],
    createdAt: row.createdAt.toISOString(),
    items: [],
    ratedCount: 0,
    totalCount: 0,
    avgNormalizedScore: null,
  };
}

export async function updateCollection(
  id: string,
  patch: {
    name?: string;
    description?: string | null;
    icon?: string;
    colorHex?: string;
    sortMode?: "manual" | "chronological" | "score";
  }
) {
  const data: any = {};
  if (patch.name !== undefined && patch.name.trim()) data.name = patch.name.trim();
  if (patch.description !== undefined) data.description = patch.description?.trim() || null;
  if (patch.icon !== undefined) data.icon = patch.icon;
  if (patch.colorHex !== undefined) data.colorHex = patch.colorHex;
  if (patch.sortMode !== undefined) data.sortMode = patch.sortMode;

  await prisma.collection.update({ where: { id }, data });
  revalidatePath("/collections");
  revalidatePath("/tierlist");
  revalidatePath("/topster");
  return { success: true };
}

export async function deleteCollection(id: string) {
  await prisma.collection.delete({ where: { id } });
  revalidatePath("/collections");
  revalidatePath("/tierlist");
  revalidatePath("/topster");
  return { success: true };
}

export async function addWorkToCollection(
  collectionId: string,
  work: {
    mediaType: string;
    externalId: string;
    title: string;
    subtitle?: string | null;
    posterUrl?: string | null;
    mediaLabel: string;
    colorHex: string;
    rateUrl: string;
    releaseYear?: number | null;
    note?: string | null;
  }
) {
  const count = await prisma.collectionItem.count({ where: { collectionId } });
  const item = await prisma.collectionItem.upsert({
    where: {
      collectionId_mediaType_externalId: {
        collectionId,
        mediaType: work.mediaType,
        externalId: work.externalId,
      },
    },
    update: {
      title: work.title,
      subtitle: work.subtitle ?? null,
      posterUrl: work.posterUrl ?? null,
      mediaLabel: work.mediaLabel,
      colorHex: work.colorHex,
      rateUrl: work.rateUrl,
      releaseYear: work.releaseYear ?? null,
      ...(work.note !== undefined ? { note: work.note?.trim() || null } : {}),
    },
    create: {
      collectionId,
      mediaType: work.mediaType,
      externalId: work.externalId,
      title: work.title,
      subtitle: work.subtitle ?? null,
      posterUrl: work.posterUrl ?? null,
      mediaLabel: work.mediaLabel,
      colorHex: work.colorHex,
      rateUrl: work.rateUrl,
      releaseYear: work.releaseYear ?? null,
      sortOrder: count,
      note: work.note?.trim() || null,
    },
  });

  await prisma.collection.update({
    where: { id: collectionId },
    data: { updatedAt: new Date() },
  });

  revalidatePath("/collections");
  revalidatePath("/tierlist");
  revalidatePath("/topster");
  revalidatePath(work.rateUrl);
  return { id: item.id };
}

export async function removeCollectionItem(itemId: string) {
  const existing = await prisma.collectionItem.findUnique({ where: { id: itemId } });
  if (!existing) return { success: true };
  await prisma.collectionItem.delete({ where: { id: itemId } });
  revalidatePath("/collections");
  revalidatePath("/tierlist");
  revalidatePath("/topster");
  revalidatePath(existing.rateUrl);
  return { success: true };
}

export async function reorderCollectionItems(collectionId: string, orderedItemIds: string[]) {
  await Promise.all(
    orderedItemIds.map((id, idx) =>
      prisma.collectionItem.update({
        where: { id },
        data: { sortOrder: idx },
      })
    )
  );
  await prisma.collection.update({
    where: { id: collectionId },
    data: { sortMode: "manual", updatedAt: new Date() },
  });
  revalidatePath("/collections");
  return { success: true };
}
