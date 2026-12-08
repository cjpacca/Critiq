import { getCustomModules } from "@/app/actions/customModules";
import { getAllClassicMediaConfigs } from "@/app/actions/classicMediaConfig";
import { MediaStudioClient } from "@/components/studio/MediaStudioClient";

export const revalidate = 0;

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const [params, customModules, classicConfigs] = await Promise.all([
    searchParams,
    getCustomModules(),
    getAllClassicMediaConfigs(),
  ]);

  return (
    <MediaStudioClient
      initialModules={customModules}
      initialClassicConfigs={classicConfigs}
      initialEditKey={typeof params?.edit === "string" ? params.edit : undefined}
    />
  );
}
