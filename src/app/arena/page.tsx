import { getArenaState, getArenaWorksWithCategories } from "@/app/actions/arena";
import { getCollectionsWithLiveStats } from "@/app/actions/collections";
import { ArenaClient } from "@/components/arena/ArenaClient";

export const revalidate = 0;

export default async function ArenaPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  const [works, arenaState, collections] = await Promise.all([
    getArenaWorksWithCategories(),
    getArenaState(),
    getCollectionsWithLiveStats(),
  ]);

  const initialTab =
    sp.tab === "bracket" || sp.tab === "compare" || sp.tab === "duel"
      ? sp.tab
      : "duel";

  return (
    <ArenaClient
      works={works}
      collections={collections}
      initialEloRatings={arenaState.eloRatings}
      initialDuelHistory={arenaState.duelHistory}
      initialTournaments={arenaState.tournaments}
      initialTab={initialTab}
    />
  );
}
