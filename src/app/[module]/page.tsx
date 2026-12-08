import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sliders, Search } from "lucide-react";
import { getColorForScore } from "@/lib/colors";
import { routeSlugToClassicKey } from "@/lib/classicMediaDefaults";
import { getClassicMediaConfig } from "@/app/actions/classicMediaConfig";
import { ModuleIcon } from "@/components/ModuleIcon";

export const revalidate = 0;

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;

  const validModules = ["movies", "series", "games", "music", "books", "albums"];
  if (!validModules.includes(module)) {
    notFound();
  }

  const classicKey = routeSlugToClassicKey(module);
  const classicConfig = classicKey ? await getClassicMediaConfig(classicKey) : null;

  let items: any[] = [];
  const title = classicConfig ? classicConfig.name : "Mis Álbumes";
  const description = classicConfig?.description || null;
  const iconName = classicConfig ? classicConfig.icon : "Disc";
  const accentHex = classicConfig ? classicConfig.colorHex : "#f59e0b";
  const maxScore = classicConfig ? classicConfig.maxScore : 1000;
  const searchFilter = module === "movies" ? "movie" : module === "series" ? "tv" : module === "games" ? "game" : module === "music" ? "track" : module === "books" ? "book" : "album";

  if (module === "movies") {
    const ratings = await prisma.movieRating.findMany({ include: { movie: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.movie.tmdbId, title: r.movie.title, poster: r.movie.posterUrl ? `https://image.tmdb.org/t/p/w500${r.movie.posterUrl}` : null, score: r.totalScore, type: "movie" }));
  } else if (module === "series") {
    const ratings = await prisma.seriesRating.findMany({ include: { series: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.series.tmdbId, title: r.series.title, poster: r.series.posterUrl ? `https://image.tmdb.org/t/p/w500${r.series.posterUrl}` : null, score: r.totalScore, type: "tv" }));
  } else if (module === "games") {
    const ratings = await prisma.gameRating.findMany({ include: { game: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.game.externalId, title: r.game.title, poster: r.game.posterUrl, score: r.totalScore, type: "game" }));
  } else if (module === "music") {
    const ratings = await prisma.musicRating.findMany({ where: { music: { type: "track" } }, include: { music: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.music.externalId, title: r.music.title, subtitle: r.music.artist, poster: r.music.posterUrl, score: r.totalScore, type: "track" }));
  } else if (module === "albums") {
    const ratings = await prisma.musicRating.findMany({ where: { music: { type: "album" } }, include: { music: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.music.externalId, title: r.music.title, subtitle: r.music.artist, poster: r.music.posterUrl, score: r.totalScore, type: "album" }));
  } else if (module === "books") {
    const ratings = await prisma.bookRating.findMany({ include: { book: true }, orderBy: { totalScore: "desc" } });
    items = ratings.map((r) => ({ id: r.book.externalId, title: r.book.title, subtitle: r.book.author, poster: r.book.posterUrl, score: r.totalScore, type: "book" }));
  }

  return (
    <div className="animate-fade-in">
      <header
        className="mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 p-6 rounded-3xl border backdrop-blur-md"
        style={{
          borderColor: `${accentHex}45`,
          background: `linear-gradient(125deg, ${accentHex}22 0%, rgba(10,14,28,0.82) 60%)`,
        }}
      >
        <div className="flex items-center gap-5">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: `${accentHex}25`,
              borderColor: `${accentHex}60`,
              color: accentHex,
              boxShadow: `0 0 24px ${accentHex}30`,
            }}
          >
            <ModuleIcon name={iconName} size={32} />
          </div>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tight">{title}</h1>
            <p className="text-slate-300 mt-1">
              Tienes <span className="font-bold" style={{ color: accentHex }}>{items.length}</span>{" "}
              {module === "albums" ? "álbumes valorados" : "obras valoradas"} · Escala 0–{maxScore} pts
            </p>
            {module === "albums" && (
              <p className="text-xs text-slate-400 mt-0.5">
                Valora al menos la mitad de las canciones de un álbum para desbloquear su puntuación final.
              </p>
            )}
            {description && <p className="text-xs text-slate-400 mt-0.5">{description}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/search?filter=${searchFilter}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm text-white transition-all hover:brightness-110 shadow-lg"
            style={{ background: `linear-gradient(90deg, ${accentHex}, #6366f1)` }}
          >
            <Search size={16} />
            Buscar
          </Link>
          {classicKey && (
            <Link
              href={`/studio?edit=${classicKey}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-slate-200 hover:text-white text-xs font-bold transition-all"
              title="Personalizar nombre, color, ícono y categorías en Media Studio"
            >
              <Sliders size={14} style={{ color: accentHex }} />
              Personalizar
            </Link>
          )}
        </div>
      </header>

      {items.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-400 text-lg">Aún no has valorado nada en esta categoría.</p>
          <Link href={`/search?filter=${searchFilter}`} className="inline-block mt-4 text-cyan-400 hover:text-cyan-300 font-bold">
            Ir a buscar →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {items.map((item) => {
            const scoreColor = getColorForScore(item.score, maxScore);
            return (
              <Link key={item.id} href={`/rate/${item.type}/${item.id}`} className="group flex flex-col gap-2.5">
                <div
                  className={`relative ${item.type === "track" || item.type === "album" ? "aspect-square" : "aspect-[2/3]"} rounded-2xl overflow-hidden border shadow-lg bg-slate-900/70 transition-all duration-300 group-hover:-translate-y-1`}
                  style={{ borderColor: getColorForScore(item.score, maxScore, 0.35) }}
                >
                  {item.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.poster} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">Sin Imagen</div>
                  )}
                  <div
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-slate-950/90 backdrop-blur-md border font-black font-mono text-sm shadow-lg"
                    style={{ color: scoreColor, borderColor: getColorForScore(item.score, maxScore, 0.55) }}
                  >
                    {item.score}
                  </div>
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm line-clamp-1 group-hover:text-cyan-300 transition-colors">{item.title}</h3>
                  {item.subtitle && (
                    <p className="text-slate-400 text-xs line-clamp-1">{item.subtitle}</p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
