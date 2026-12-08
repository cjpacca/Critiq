import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCustomModuleBySlug } from "@/app/actions/customModules";
import { CustomModuleCatalogClient } from "@/components/studio/CustomModuleCatalogClient";

export const revalidate = 0;

export default async function CustomMediaCatalogPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mod = await getCustomModuleBySlug(slug);
  if (!mod) notFound();

  const ratings = await prisma.customMediaRating.findMany({
    where: { item: { moduleId: mod.id } },
    include: { item: true },
    orderBy: { totalScore: "desc" },
  });

  const items = ratings.map((r) => ({
    id: r.id,
    externalId: r.item.externalId,
    title: r.item.title,
    subtitle: r.item.subtitle,
    posterUrl: r.item.posterUrl,
    latitude: r.item.latitude,
    longitude: r.item.longitude,
    locationName: r.item.locationName,
    totalScore: r.totalScore,
  }));

  return <CustomModuleCatalogClient module={mod} items={items} />;
}
