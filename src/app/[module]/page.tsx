import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Film, Tv, Gamepad2, Music, BookOpen, Disc } from "lucide-react";
import { getColorForScore } from "@/lib/colors";

export const revalidate = 0;

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  
  const validModules = ['movies', 'series', 'games', 'music', 'books', 'albums'];
  if (!validModules.includes(module)) {
    notFound();
  }

  let items: any[] = [];
  let title = "";
  let Icon = Film;
  let color = "text-white";
  let accentHex = "#a855f7";
  let maxScore = 1000;

  if (module === 'movies') {
    title = "Mis Películas";
    Icon = Film;
    color = "text-purple-400";
    accentHex = "#a855f7";
    const ratings = await prisma.movieRating.findMany({ include: { movie: true }, orderBy: { totalScore: 'desc' } });
    items = ratings.map(r => ({ id: r.movie.tmdbId, title: r.movie.title, poster: r.movie.posterUrl ? `https://image.tmdb.org/t/p/w500${r.movie.posterUrl}` : null, score: r.totalScore, type: 'movie' }));
  } else if (module === 'series') {
    title = "Mis Series";
    Icon = Tv;
    color = "text-blue-400";
    accentHex = "#3b82f6";
    const ratings = await prisma.seriesRating.findMany({ include: { series: true }, orderBy: { totalScore: 'desc' } });
    items = ratings.map(r => ({ id: r.series.tmdbId, title: r.series.title, poster: r.series.posterUrl ? `https://image.tmdb.org/t/p/w500${r.series.posterUrl}` : null, score: r.totalScore, type: 'tv' }));
  } else if (module === 'games') {
    title = "Mis Videojuegos";
    Icon = Gamepad2;
    color = "text-green-400";
    accentHex = "#22c55e";
    maxScore = 1500;
    const ratings = await prisma.gameRating.findMany({ include: { game: true }, orderBy: { totalScore: 'desc' } });
    items = ratings.map(r => ({ id: r.game.externalId, title: r.game.title, poster: r.game.posterUrl, score: r.totalScore, type: 'game' }));
  } else if (module === 'music') {
    title = "Mis Canciones";
    Icon = Music;
    color = "text-yellow-400";
    accentHex = "#eab308";
    const ratings = await prisma.musicRating.findMany({ include: { music: true }, orderBy: { totalScore: 'desc' } });
    items = ratings.map(r => ({ id: r.music.externalId, title: r.music.title, subtitle: r.music.artist, poster: r.music.posterUrl, score: r.totalScore, type: 'track' }));
  } else if (module === 'books') {
    title = "Mis Libros";
    Icon = BookOpen;
    color = "text-orange-400";
    accentHex = "#f97316";
    const ratings = await prisma.bookRating.findMany({ include: { book: true }, orderBy: { totalScore: 'desc' } });
    items = ratings.map(r => ({ id: r.book.externalId, title: r.book.title, subtitle: r.book.author, poster: r.book.posterUrl, score: r.totalScore, type: 'book' }));
  } else if (module === 'albums') {
    title = "Mis Álbumes";
    Icon = Disc;
    color = "text-amber-400";
    accentHex = "#f59e0b";
  }

  return (
    <div className="animate-fade-in">
      <header
        className="mb-10 flex items-center gap-5 p-6 rounded-3xl border backdrop-blur-md"
        style={{
          borderColor: `${accentHex}45`,
          background: `linear-gradient(125deg, ${accentHex}22 0%, rgba(10,14,28,0.82) 60%)`,
        }}
      >
        <div
          className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${color}`}
          style={{
            backgroundColor: `${accentHex}25`,
            borderColor: `${accentHex}60`,
            boxShadow: `0 0 24px ${accentHex}30`,
          }}
        >
          <Icon size={32} />
        </div>
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight">{title}</h1>
          {module !== 'albums' ? (
            <p className="text-slate-300 mt-1.5">
              Tienes <span className="font-bold" style={{ color: accentHex }}>{items.length}</span> obras valoradas en esta categoría.
            </p>
          ) : (
            <p className="text-slate-300 mt-1.5">Función de catálogo de álbumes en construcción.</p>
          )}
        </div>
      </header>

      {items.length === 0 && module !== 'albums' ? (
        <div className="glass-card p-12 text-center">
          <p className="text-slate-400 text-lg">Aún no has valorado nada en esta categoría.</p>
          <Link href="/search" className="inline-block mt-4 text-cyan-400 hover:text-cyan-300 font-bold">Ir a buscar →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
          {items.map((item) => {
            const scoreColor = getColorForScore(item.score, maxScore);
            return (
              <Link key={item.id} href={`/rate/${item.type}/${item.id}`} className="group flex flex-col gap-2.5">
                <div
                  className={`relative ${item.type === 'track' ? 'aspect-square' : 'aspect-[2/3]'} rounded-2xl overflow-hidden border shadow-lg bg-slate-900/70 transition-all duration-300 group-hover:-translate-y-1`}
                  style={{ borderColor: getColorForScore(item.score, maxScore, 0.35) }}
                >
                  {item.poster ? (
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
