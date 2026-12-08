import { getBacklogPaceStats, getWatchlistItems } from "@/app/actions/watchlist";
import { WatchlistClient } from "@/components/watchlist/WatchlistClient";

export const revalidate = 0;

export default async function WatchlistPage() {
  const [items, paceStats] = await Promise.all([
    getWatchlistItems(),
    getBacklogPaceStats(),
  ]);

  return <WatchlistClient initialItems={items} paceStats={paceStats} />;
}
