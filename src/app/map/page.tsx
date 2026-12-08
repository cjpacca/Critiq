import { prisma } from "@/lib/prisma";
import { getCustomModules } from "@/app/actions/customModules";
import { GlobalMapClient } from "@/components/studio/GlobalMapClient";

export const revalidate = 0;

export default async function GlobalMapPage() {
  const allModules = await getCustomModules();
  const mapModules = allModules.filter((m) => m.visualType === "map" || m.provider === "osm_places");
  const moduleById = new Map(allModules.map((m) => [m.id, m]));

  const ratings = await prisma.customMediaRating.findMany({
    where: {
      item: {
        latitude: { not: null },
        longitude: { not: null },
      },
    },
    include: { item: true },
    orderBy: { totalScore: "desc" },
  });

  const pins = ratings
    .filter((r) => typeof r.item.latitude === "number" && typeof r.item.longitude === "number")
    .map((r) => {
      const mod = moduleById.get(r.item.moduleId);
      return {
        id: r.id,
        externalId: r.item.externalId,
        moduleSlug: mod?.slug || "viajes",
        moduleName: mod?.name || "Lugar",
        moduleColor: mod?.colorHex || "#0ea5e9",
        title: r.item.title,
        subtitle: r.item.subtitle,
        locationName: r.item.locationName,
        posterUrl: r.item.posterUrl,
        latitude: r.item.latitude as number,
        longitude: r.item.longitude as number,
        score: r.totalScore,
        maxScore: mod?.maxScore || 1000,
      };
    });

  return <GlobalMapClient mapModules={mapModules} pins={pins} />;
}
