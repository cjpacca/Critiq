import { getCollectionsWithLiveStats } from "@/app/actions/collections";
import { getCuratorialLibrary } from "@/app/actions/curatorialLibrary";
import { CollectionsClient } from "@/components/collections/CollectionsClient";

export const revalidate = 0;

export default async function CollectionsPage() {
  const [collections, library] = await Promise.all([
    getCollectionsWithLiveStats(),
    getCuratorialLibrary(true),
  ]);

  return <CollectionsClient initialCollections={collections} library={library} />;
}
