import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCustomModuleBySlug } from "@/app/actions/customModules";
import { getCustomProviderDetails } from "@/app/actions/customSearch";
import { CustomRatingForm } from "@/components/studio/CustomRatingForm";
import { ModuleIcon } from "@/components/ModuleIcon";
import { InteractiveExperienceMap } from "@/components/studio/InteractiveExperienceMap";
import { getWorkConsumptionBundle } from "@/app/actions/dailyConsumption";
import { getWatchlistItemForWork } from "@/app/actions/watchlist";
import { getCollectionsSummaryForWork } from "@/app/actions/collections";
import { getWorkChampionTrophies } from "@/app/actions/arena";
import { QuickConsumeBar, DiaryAndRewatchSection } from "@/components/daily/WorkDailyCompanion";

export const revalidate = 0;

export default async function CustomRatePage({
  params,
}: {
  params: Promise<{ slug: string; externalId: string }>;
}) {
  const { slug, externalId } = await params;
  const mod = await getCustomModuleBySlug(slug);
  if (!mod) notFound();

  const decodedId = decodeURIComponent(externalId);
  const itemData = await getCustomProviderDetails(mod.provider, decodedId, mod.id);

  // Cargar valoración existente si la hay
  const user = await prisma.user.findFirst();
  let initialRating: {
    scores: Record<string, number>;
    status?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    replayCount?: number | null;
    review?: string | null;
  } | null = null;
  let existingTotalScore: number | null = null;
  let existingRatingDate: string | null = null;

  if (user) {
    const dbItem = await prisma.customMediaItem.findUnique({
      where: { moduleId_externalId: { moduleId: mod.id, externalId: itemData.externalId } },
    });
    if (dbItem) {
      const rating = await prisma.customMediaRating.findUnique({
        where: { userId_itemId: { userId: user.id, itemId: dbItem.id } },
      });
      if (rating) {
        let parsedScores: Record<string, number> = {};
        try {
          parsedScores = JSON.parse(rating.scoresJson);
        } catch {}
        existingTotalScore = rating.totalScore;
        existingRatingDate = (rating.endDate || rating.createdAt).toISOString();
        initialRating = {
          scores: parsedScores,
          status: rating.status,
          startDate: rating.startDate ? rating.startDate.toISOString().slice(0, 10) : null,
          endDate: rating.endDate ? rating.endDate.toISOString().slice(0, 10) : null,
          replayCount: rating.replayCount,
          review: rating.review,
        };
      }
    }
  }

  const [consumptionBundle, watchlistItem, workCollections, championTrophies] = await Promise.all([
    getWorkConsumptionBundle(`custom:${mod.slug}`, itemData.externalId),
    getWatchlistItemForWork(`custom:${mod.slug}`, itemData.externalId),
    getCollectionsSummaryForWork(`custom:${mod.slug}`, itemData.externalId),
    getWorkChampionTrophies(`custom:${mod.slug}`, itemData.externalId),
  ]);
  const suggestedTotal =
    itemData.raw_metadata?.episodes ??
    itemData.raw_metadata?.chapters ??
    itemData.raw_metadata?.trackCount ??
    null;

  const parsedYear = itemData.releaseDate?.match(/\b(19\d{2}|20\d{2})\b/)?.[1];
  const workMeta = {
    mediaType: `custom:${mod.slug}`,
    externalId: itemData.externalId,
    title: itemData.title,
    subtitle: itemData.subtitle || null,
    posterUrl: itemData.posterUrl || null,
    mediaLabel: mod.name,
    colorHex: mod.colorHex,
    rateUrl: `/media/${mod.slug}/rate/${encodeURIComponent(itemData.externalId)}`,
    maxScore: mod.maxScore,
    releaseYear: parsedYear ? parseInt(parsedYear, 10) : null,
    suggestedTotal: typeof suggestedTotal === "number" ? suggestedTotal : null,
  };

  return (
    <div className="animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row gap-8 mt-4">
        {/* Ficha lateral de la obra */}
        <div className="w-full md:w-1/3 xl:w-1/4">
          <div
            className="glass-card p-4 sticky top-8 border"
            style={{
              borderColor: `${mod.colorHex}45`,
              background: `linear-gradient(165deg, ${mod.colorHex}1c 0%, rgba(10,14,28,0.9) 45%)`,
            }}
          >
            {itemData.posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={itemData.posterUrl}
                alt={itemData.title}
                className={`w-full rounded-xl shadow-2xl mb-6 object-cover border border-white/10 ${
                  mod.provider === "podcasts" ? "aspect-square" : "aspect-[2/3]"
                }`}
              />
            ) : (
              <div
                className="w-full aspect-[2/3] rounded-xl mb-6 flex flex-col items-center justify-center gap-3 border border-white/10"
                style={{ background: `linear-gradient(145deg, ${mod.colorHex}28, #080c18)` }}
              >
                <ModuleIcon name={mod.icon} size={48} style={{ color: mod.colorHex }} />
                <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                  {mod.name}
                </span>
              </div>
            )}

            <h1 className="text-3xl font-bold text-white mb-2 leading-tight">{itemData.title}</h1>
            <p className="text-sm mb-4 font-semibold" style={{ color: mod.colorHex }}>
              {[itemData.releaseDate, itemData.subtitle, mod.name].filter(Boolean).join(" • ")}
            </p>

            {championTrophies.length > 0 && (
              <div className="mb-4 space-y-1.5">
                {championTrophies.map((t) => (
                  <div
                    key={t.id}
                    className="px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-2 shadow-[0_0_16px_rgba(251,191,36,0.18)]"
                  >
                    <span>🏆</span>
                    <span className="truncate">
                      Campeón: {t.name} (Top {t.size})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {itemData.tags && itemData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {itemData.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs font-semibold border"
                    style={{
                      backgroundColor: `${mod.colorHex}1a`,
                      borderColor: `${mod.colorHex}45`,
                      color: "#f1f5f9",
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {itemData.description && (
              <p className="text-slate-300 text-sm leading-relaxed opacity-85 mb-4">
                {itemData.description}
              </p>
            )}

            {typeof itemData.latitude === "number" && typeof itemData.longitude === "number" && (
              <div className="mt-4">
                <InteractiveExperienceMap
                  moduleSlug={mod.slug}
                  accentHex={mod.colorHex}
                  heightClass="h-[200px]"
                  compact
                  pins={[
                    {
                      id: itemData.externalId,
                      externalId: itemData.externalId,
                      title: itemData.title,
                      locationName: itemData.locationName,
                      posterUrl: itemData.posterUrl,
                      latitude: itemData.latitude,
                      longitude: itemData.longitude,
                      score: initialRating
                        ? Object.values(initialRating.scores).reduce((a, b) => a + b, 0)
                        : 0,
                      maxScore: mod.maxScore,
                    },
                  ]}
                />
              </div>
            )}
          </div>
        </div>

        {/* Formulario dinámico */}
        <div className="w-full md:w-2/3 xl:w-3/4">
          <header className="mb-6">
            <h2 className="text-4xl font-extrabold text-white mb-2">Valoración Personal</h2>
            <p className="text-slate-400 text-lg">
              Asigna una puntuación granular para calcular la nota final sobre {mod.maxScore}.
            </p>
          </header>

          <QuickConsumeBar
            work={workMeta}
            initialTracker={consumptionBundle.tracker}
            initialWatchlistItem={watchlistItem}
            initialCollections={workCollections}
          />

          <CustomRatingForm module={mod} itemData={itemData} initialRating={initialRating} />

          <DiaryAndRewatchSection
            work={workMeta}
            initialDiary={consumptionBundle.diaryEntries}
            initialRewatches={consumptionBundle.rewatchSnapshots}
            currentRatingScore={existingTotalScore}
            currentRatingDate={existingRatingDate}
            currentRatingScores={initialRating?.scores ?? null}
            initialProgressMarker={consumptionBundle.tracker?.progressLabel ?? null}
          />
        </div>
      </div>
    </div>
  );
}
