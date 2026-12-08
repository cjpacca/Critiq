import { getCuratorialLibrary } from "@/app/actions/curatorialLibrary";
import { getCollectionsWithLiveStats } from "@/app/actions/collections";
import { TopsterClient } from "@/components/topster/TopsterClient";

export const revalidate = 0;

export default async function TopsterPage({
  searchParams,
}: {
  searchParams: Promise<{ collection?: string }>;
}) {
  const sp = await searchParams;
  const [works, collections] = await Promise.all([
    getCuratorialLibrary(false),
    getCollectionsWithLiveStats(),
  ]);

  return (
    <TopsterClient
      works={works}
      collections={collections}
      initialCollectionId={sp.collection || null}
    />
  );
}
