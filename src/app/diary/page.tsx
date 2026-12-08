import {
  getActiveTrackers,
  getAllDiaryEntries,
  getAllRewatchHighlights,
} from "@/app/actions/dailyConsumption";
import { GlobalDiaryClient } from "@/components/daily/GlobalDiaryClient";

export const revalidate = 0;

export default async function DiaryPage() {
  const [activeTrackers, diaryEntries, rewatchHighlights] = await Promise.all([
    getActiveTrackers(),
    getAllDiaryEntries(),
    getAllRewatchHighlights(),
  ]);

  return (
    <GlobalDiaryClient
      activeTrackers={activeTrackers}
      initialEntries={diaryEntries}
      rewatchHighlights={rewatchHighlights}
    />
  );
}
