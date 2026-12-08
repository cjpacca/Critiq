import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Film, Tv, Gamepad2, Music, BookOpen, Star, Search, Sparkles, Swords, Bookmark, Dna } from "lucide-react";
import { VitrinaDorada } from "@/components/VitrinaDorada";
import { GalaxiaChart } from "@/components/GalaxiaChart";
import { ActivityHeatmap } from "@/components/ActivityHeatmap";
import { CurrentlyConsumingWidget } from "@/components/daily/CurrentlyConsumingWidget";
import { getActiveTrackers } from "@/app/actions/dailyConsumption";

export const revalidate = 0; // Datos frescos siempre

export default async function Home() {
    const [
    seriesCount, moviesCount, musicCount, bookCount, gameCount,
    topMovies, topSeries, topMusic, topBooks, topGames,
    gameStats, bookStats, seriesStats, movieStats,
    mDates, sDates, gDates, bDates, muDates, epDates, trDates, diaryDates, activeTrackers
  ] = await Promise.all([
    prisma.seriesRating.count(),
    prisma.movieRating.count(),
    prisma.musicRating.count(),
    prisma.bookRating.count(),
    prisma.gameRating.count(),
    
    prisma.movieRating.findMany({ orderBy: { totalScore: 'desc' }, take: 3, include: { movie: true } }),
    prisma.seriesRating.findMany({ orderBy: { totalScore: 'desc' }, take: 3, include: { series: true } }),
    prisma.musicRating.findMany({ orderBy: { totalScore: 'desc' }, take: 3, include: { music: true } }),
    prisma.bookRating.findMany({ orderBy: { totalScore: 'desc' }, take: 3, include: { book: true } }),
    prisma.gameRating.findMany({ orderBy: { totalScore: 'desc' }, take: 3, include: { game: true } }),
    
    prisma.gameRating.aggregate({ _sum: { playtimeHours: true }, _avg: { totalScore: true } }),
    prisma.bookRating.aggregate({ _sum: { totalPages: true }, _avg: { totalScore: true } }),
    prisma.seriesRating.aggregate({ _sum: { bingeDays: true }, _avg: { totalScore: true } }),
    prisma.movieRating.aggregate({ _avg: { totalScore: true } }),
    prisma.movieRating.findMany({ select: { createdAt: true } }),
    prisma.seriesRating.findMany({ select: { createdAt: true } }),
    prisma.gameRating.findMany({ select: { createdAt: true } }),
    prisma.bookRating.findMany({ select: { createdAt: true } }),
    prisma.musicRating.findMany({ select: { createdAt: true } }),
    prisma.episodeRating.findMany({ select: { createdAt: true } }),
    prisma.albumTrackRating.findMany({ select: { createdAt: true } }),
    prisma.diaryEntry.findMany({ select: { entryDate: true } }),
    getActiveTrackers(),
  ]);


  const [allMovieRatings, allSeriesRatings, allGameRatings, allBookRatings, allMusicRatings] = await Promise.all([
    prisma.movieRating.findMany({ select: { movieId: true, totalScore: true, createdAt: true, movie: { select: { title: true, posterUrl: true } } } }),
    prisma.seriesRating.findMany({ select: { seriesId: true, totalScore: true, createdAt: true, series: { select: { title: true, posterUrl: true } } } }),
    prisma.gameRating.findMany({ select: { gameId: true, totalScore: true, createdAt: true, game: { select: { title: true, posterUrl: true } } } }),
    prisma.bookRating.findMany({ select: { bookId: true, totalScore: true, createdAt: true, book: { select: { title: true, posterUrl: true } } } }),
    prisma.musicRating.findMany({ select: { musicId: true, totalScore: true, createdAt: true, music: { select: { title: true, posterUrl: true } } } }),
  ]);

  const galaxyData = [
    ...allMovieRatings.map(r => ({ id: r.movieId, type: 'movies', title: r.movie.title, score: r.totalScore, date: r.createdAt.getTime(), poster: r.movie.posterUrl ? `https://image.tmdb.org/t/p/w300${r.movie.posterUrl}` : '' })),
    ...allSeriesRatings.map(r => ({ id: r.seriesId, type: 'series', title: r.series.title, score: r.totalScore, date: r.createdAt.getTime(), poster: r.series.posterUrl ? `https://image.tmdb.org/t/p/w300${r.series.posterUrl}` : '' })),
    ...allGameRatings.map(r => ({ id: r.gameId, type: 'games', title: r.game.title, score: r.totalScore, date: r.createdAt.getTime(), poster: r.game.posterUrl || "" })),
    ...allBookRatings.map(r => ({ id: r.bookId, type: 'books', title: r.book.title, score: r.totalScore, date: r.createdAt.getTime(), poster: r.book.posterUrl || "" })),
    ...allMusicRatings.map(r => ({ id: r.musicId, type: 'music', title: r.music.title, score: r.totalScore, date: r.createdAt.getTime(), poster: r.music.posterUrl || "" })),
  ];

  const allDates = [
    ...mDates,
    ...sDates,
    ...gDates,
    ...bDates,
    ...muDates,
    ...epDates,
    ...trDates,
    ...diaryDates.map((d) => ({ createdAt: d.entryDate })),
  ];
  const activityData = allDates.map(d => ({ date: d.createdAt.toISOString(), count: 1 }));


  // Colores distintivos por módulo
  const mediaColors = {
    series: { text: "text-blue-400", border: "border-blue-500", bg: "bg-blue-500/20" },
    movies: { text: "text-purple-400", border: "border-purple-500", bg: "bg-purple-500/20" },
    games: { text: "text-green-500", border: "border-green-600", bg: "bg-green-600/20" },
    music: { text: "text-yellow-400", border: "border-yellow-500", bg: "bg-yellow-500/20" },
    books: { text: "text-orange-400", border: "border-orange-500", bg: "bg-orange-500/20" },
  };

  const stats = [
    { label: "Series", href: "/series", value: seriesCount, icon: Tv, colors: mediaColors.series, cardGrad: "from-blue-500/15 via-slate-950/70 to-slate-950/60 border-blue-400/30 hover:border-blue-400/60" },
    { label: "Películas", href: "/movies", value: moviesCount, icon: Film, colors: mediaColors.movies, cardGrad: "from-purple-500/15 via-slate-950/70 to-slate-950/60 border-purple-400/30 hover:border-purple-400/60" },
    { label: "Música", href: "/music", value: musicCount, icon: Music, colors: mediaColors.music, cardGrad: "from-yellow-500/15 via-slate-950/70 to-slate-950/60 border-yellow-400/30 hover:border-yellow-400/60" },
    { label: "Videojuegos", href: "/games", value: gameCount, icon: Gamepad2, colors: mediaColors.games, cardGrad: "from-green-500/15 via-slate-950/70 to-slate-950/60 border-green-400/30 hover:border-green-400/60" },
    { label: "Libros", href: "/books", value: bookCount, icon: BookOpen, colors: mediaColors.books, cardGrad: "from-orange-500/15 via-slate-950/70 to-slate-950/60 border-orange-400/30 hover:border-orange-400/60" },
  ];

  return (
    <div className="space-y-12 animate-fade-in">
      
      {/* Hero Header */}
      <section className="relative rounded-3xl p-10 overflow-hidden group border border-purple-500/25 bg-gradient-to-br from-cyan-950/30 via-purple-950/25 to-slate-950/80 shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/15 via-cyan-500/5 to-blue-500/15 opacity-60 group-hover:opacity-100 transition-opacity duration-700" />
        <div className="relative z-10 space-y-5">
          <div>
            <h1 className="text-4xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-white to-purple-300 mb-3 tracking-tight">
              Tu Universo Digital
            </h1>
            <p className="text-base lg:text-lg text-slate-300/90 max-w-2xl leading-relaxed">
              Explora, valora y cataloga todas las experiencias de cultura y entretenimiento que consumes. El ecosistema definitivo creado 100% por ti.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:brightness-110 text-white text-xs font-black shadow-lg"
            >
              <Search size={14} /> Buscar & Valorar
            </Link>
            <Link
              href="/wrapped"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/40 text-pink-200 text-xs font-bold transition-colors"
            >
              <Sparkles size={14} /> Critiq Wrapped
            </Link>
            <Link
              href="/arena"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-bold transition-colors"
            >
              <Swords size={14} /> Arena & Torneos
            </Link>
            <Link
              href="/watchlist"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold transition-colors"
            >
              <Bookmark size={14} /> Watchlist & Oráculo
            </Link>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold transition-colors"
            >
              <Dna size={14} /> ADN Crítico
            </Link>
          </div>
        </div>
      </section>

      {/* Consumo Diario: Actualmente Consumiendo */}
      <CurrentlyConsumingWidget initialTrackers={activeTrackers} />

      
      {/* Panel de Estadísticas Globales (Fase 8) */}
      <section className="glass-card p-8 rounded-3xl border border-indigo-500/25 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-br from-cyan-500/15 to-purple-500/20 blur-3xl -z-10" />
        <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-cyan-200 mb-6 flex items-center gap-2.5">
          <Star className="text-yellow-400 shrink-0" /> Mi Vida en Estadísticas
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <div className="bg-gradient-to-br from-green-500/15 to-slate-950/75 p-5 rounded-2xl border border-green-400/30">
            <p className="text-green-300/90 text-xs font-bold uppercase mb-1 tracking-wider">Horas de Juego</p>
            <p className="text-3xl font-black text-green-400">{gameStats._sum.playtimeHours?.toFixed(1) || 0} <span className="text-lg text-green-300/60">h</span></p>
            <p className="text-xs text-slate-400 mt-2">Promedio: <span className="text-green-300 font-semibold">{gameStats._avg.totalScore?.toFixed(0) || 0}</span>/1500 pts</p>
          </div>
          <div className="bg-gradient-to-br from-orange-500/15 to-slate-950/75 p-5 rounded-2xl border border-orange-400/30">
            <p className="text-orange-300/90 text-xs font-bold uppercase mb-1 tracking-wider">Páginas Leídas</p>
            <p className="text-3xl font-black text-orange-400">{bookStats._sum.totalPages || 0}</p>
            <p className="text-xs text-slate-400 mt-2">Promedio: <span className="text-orange-300 font-semibold">{bookStats._avg.totalScore?.toFixed(0) || 0}</span>/1000 pts</p>
          </div>
          <div className="bg-gradient-to-br from-blue-500/15 to-slate-950/75 p-5 rounded-2xl border border-blue-400/30">
            <p className="text-blue-300/90 text-xs font-bold uppercase mb-1 tracking-wider">Días de Binge (Series)</p>
            <p className="text-3xl font-black text-blue-400">{seriesStats._sum.bingeDays || 0}</p>
            <p className="text-xs text-slate-400 mt-2">Promedio: <span className="text-blue-300 font-semibold">{seriesStats._avg.totalScore?.toFixed(0) || 0}</span>/1000 pts</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500/15 to-slate-950/75 p-5 rounded-2xl border border-purple-400/30">
            <p className="text-purple-300/90 text-xs font-bold uppercase mb-1 tracking-wider">Promedio Películas</p>
            <p className="text-3xl font-black text-purple-400">{movieStats._avg.totalScore?.toFixed(0) || 0}</p>
            <p className="text-xs text-slate-400 mt-2">Score Global (0-1000)</p>
          </div>
        </div>
      </section>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 lg:gap-6">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <Link key={i} href={stat.href} className={`bg-gradient-to-br ${stat.cardGrad} backdrop-blur-xl p-6 rounded-2xl hover:scale-105 hover:-translate-y-1 transition-all duration-300 border shadow-xl group block`}>
              <div className={`w-12 h-12 rounded-xl ${stat.colors.bg} border ${stat.colors.border}/40 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                <Icon className={stat.colors.text} size={24} />
              </div>
              <h3 className="text-3xl font-black text-white mb-1">{stat.value}</h3>
              <p className={`text-sm ${stat.colors.text} opacity-85 font-bold uppercase tracking-wider`}>{stat.label}</p>
            </Link>
          )
        })}
      </section>

      {/* Galaxia Bubble Chart */}
      <section className="mb-8 w-full">
        <GalaxiaChart data={galaxyData} />
      </section>

      {/* Heatmap Global */}
      <section className="mb-8 w-full">
        <ActivityHeatmap activityData={activityData} />
      </section>

            {/* Vitrina Dorada (Reemplaza los RankingColumns) */}
      <VitrinaDorada 
        categories={[
          {
            id: 'movies',
            type: 'movie',
            title: 'Top Películas',
            icon: Film,
            color: mediaColors.movies,
            items: topMovies.map(m => ({
              id: m.movie.tmdbId.toString(),
              title: m.movie.title,
              poster: `https://image.tmdb.org/t/p/w300${m.movie.posterUrl}`,
              backdrop: (m.movie.raw_metadata as any)?.backdrop_path ? `https://image.tmdb.org/t/p/w780${(m.movie.raw_metadata as any).backdrop_path}` : null,
              score: m.totalScore
            }))
          },
          {
            id: 'series',
            type: 'tv',
            title: 'Top Series',
            icon: Tv,
            color: mediaColors.series,
            items: topSeries.map(s => ({
              id: s.series.tmdbId.toString(),
              title: s.series.title,
              poster: `https://image.tmdb.org/t/p/w300${s.series.posterUrl}`,
              backdrop: (s.series.raw_metadata as any)?.backdrop_path ? `https://image.tmdb.org/t/p/w780${(s.series.raw_metadata as any).backdrop_path}` : null,
              score: s.totalScore
            }))
          },
          {
            id: 'games',
            type: 'game',
            title: 'Top Juegos',
            icon: Gamepad2,
            color: mediaColors.games,
            maxScore: 1500,
            imageClass: "w-20 h-28 aspect-[3/4] rounded-lg",
            items: topGames.map(g => ({
              id: g.game.externalId,
              title: g.game.title,
              poster: g.game.posterUrl || "",
              score: g.totalScore
            }))
          },
          {
            id: 'books',
            type: 'book',
            title: 'Top Libros',
            icon: BookOpen,
            color: mediaColors.books,
            imageClass: "w-20 h-28 aspect-[2/3] rounded-lg",
            items: topBooks.map(b => ({
              id: b.book.externalId,
              title: b.book.title,
              subtitle: b.book.author,
              poster: b.book.posterUrl || "",
              score: b.totalScore
            }))
          },
          {
            id: 'music',
            type: 'track',
            title: 'Top Canciones',
            icon: Music,
            color: mediaColors.music,
            imageClass: "w-24 h-24 rounded-full aspect-square",
            items: topMusic.map(m => ({
              id: m.music.externalId,
              title: m.music.title,
              subtitle: m.music.artist,
              poster: m.music.posterUrl || "",
              score: m.totalScore
            }))
          }
        ]} 
      />

    </div>
  );
}
