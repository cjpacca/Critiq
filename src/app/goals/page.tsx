import { getGoalsAndBingos } from "@/app/actions/goals";
import { getCuratorialLibrary } from "@/app/actions/curatorialLibrary";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import { getCustomModules } from "@/app/actions/customModules";
import { GoalsClient } from "@/components/goals/GoalsClient";

export const revalidate = 0;

export default async function GoalsPage() {
  const [{ goals, bingos }, library, classicConfigs, customModules] = await Promise.all([
    getGoalsAndBingos(),
    getCuratorialLibrary(false),
    getAllClassicMediaConfigs(),
    getCustomModules(),
  ]);

  const mediaOptions = [
    { value: "all", label: "Todas las Medias", color: "#22c55e", icon: "Trophy" },
    ...classicConfigs.map((c) => ({
      value: c.mediaKey,
      label: c.name,
      color: c.colorHex,
      icon: c.icon,
    })),
    ...customModules.map((m) => ({
      value: `custom:${m.slug}`,
      label: m.name,
      color: m.colorHex,
      icon: m.icon,
    })),
  ];

  return (
    <GoalsClient
      initialGoals={goals}
      initialBingos={bingos}
      mediaOptions={mediaOptions}
      library={library}
    />
  );
}
