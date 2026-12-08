import { getCuratorialLibrary } from "@/app/actions/curatorialLibrary";
import { getCollectionsWithLiveStats } from "@/app/actions/collections";
import { TierListClient } from "@/components/tierlist/TierListClient";

export const revalidate = 0;

export default async function TierListPage({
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
    <TierListClient
      works={works}
      collections={collections}
      initialCollectionId={sp.collection || null}
    />
  );
}
