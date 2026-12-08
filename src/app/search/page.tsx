import { SearchUI } from "@/components/SearchUI";
import { getCustomModules } from "@/app/actions/customModules";

export const revalidate = 0;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const [params, customModules] = await Promise.all([searchParams, getCustomModules()]);
  const initialQuery = typeof params?.q === "string" ? params.q : "";
  const rawFilter = typeof params?.filter === "string" ? params.filter : "multi";

  const classicFilters = new Set(["multi", "movie", "tv", "track", "book", "game", "album"]);
  const customSlugs = new Set(customModules.map((m) => `custom:${m.slug}`));
  const initialFilter =
    classicFilters.has(rawFilter) || customSlugs.has(rawFilter) ? rawFilter : "multi";

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="mb-8 mt-2 p-6 rounded-3xl border border-purple-500/25 bg-gradient-to-br from-purple-950/30 via-slate-950/75 to-cyan-950/25">
        <h1 className="text-4xl font-black mb-2 tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-cyan-200 to-white">
          Buscar Medios
        </h1>
        <p className="text-slate-300/90 text-lg">
          Encuentra películas, series, videojuegos, libros, música, anime, manga, podcasts, documentales, stand-up o crea cualquier ficha manual.
        </p>
      </header>

      <SearchUI
        initialQuery={initialQuery}
        initialFilter={initialFilter}
        customModules={customModules}
      />
    </div>
  );
}
