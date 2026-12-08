"use client";
import { useState } from "react";
import { GameScatterPlot } from "@/components/GameScatterPlot";
import { Film, Tv, Gamepad2, BookOpen, Music, Disc, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getColorForScore } from "@/lib/colors";

export function TopsClient({ initialTab, movies, series, games, books, music, albums = [] }: any) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);

  const tabs = [
    { id: 'movies', label: 'Películas', icon: Film, color: 'text-purple-400', bg: 'bg-purple-500/20', border: 'border-purple-500', data: movies, type: 'movie', idField: 'tmdbId', imgObj: 'movie' },
    { id: 'series', label: 'Series', icon: Tv, color: 'text-blue-400', bg: 'bg-blue-500/20', border: 'border-blue-500', data: series, type: 'tv', idField: 'tmdbId', imgObj: 'series' },
    { id: 'games', label: 'Videojuegos', icon: Gamepad2, color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500', data: games, type: 'game', idField: 'externalId', imgObj: 'game' },
    { id: 'books', label: 'Libros', icon: BookOpen, color: 'text-orange-400', bg: 'bg-orange-500/20', border: 'border-orange-500', data: books, type: 'book', idField: 'externalId', imgObj: 'book' },
    { id: 'music', label: 'Música', icon: Music, color: 'text-yellow-400', bg: 'bg-yellow-500/20', border: 'border-yellow-500', data: music, type: 'track', idField: 'externalId', imgObj: 'music' },
    { id: 'albums', label: 'Álbumes', icon: Disc, color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500', data: albums, type: 'album', idField: 'externalId', imgObj: 'music' },
  ];

  const currentTab = tabs.find(t => t.id === activeTab) || tabs[0];
  const items = currentTab.data;

  const handleTabChange = (id: string) => {
    setActiveTab(id);
    router.replace(`/tops?tab=${id}`);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Cabecera */}
      <div className="rounded-3xl p-7 border border-amber-500/25 bg-gradient-to-br from-amber-950/25 via-slate-950/75 to-purple-950/25 flex flex-col gap-2">
        <h1 className="text-4xl font-black flex items-center gap-3 drop-shadow-lg text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-orange-300">
          <Trophy className="text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)] shrink-0" size={38} />
          Salón de la Fama
        </h1>
        <p className="text-slate-300/90 text-lg">Tu ranking definitivo e histórico en todas las categorías.</p>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 custom-scrollbar">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all whitespace-nowrap ${isActive ? `${tab.bg} ${tab.color} border ${tab.border} shadow-lg scale-105` : 'bg-white/5 text-neutral-400 hover:bg-white/10 border border-transparent'}`}
            >
              <Icon size={18} />
              {tab.label}
              <span className="ml-2 bg-black/30 px-2 py-0.5 rounded-full text-xs">{tab.data.length}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'games' && <GameScatterPlot games={games} />}

      {/* Lista de Ranking */}
      <div className="flex flex-col gap-4">
        {items.length === 0 ? (
          <div className="glass-card p-12 text-center text-neutral-500 font-bold border-dashed border-2 border-white/10">
            Aún no has valorado ninguna obra en esta categoría.
          </div>
        ) : (
          items.map((item: any, index: number) => {
            const mediaData = item[currentTab.imgObj];
            // Las rutas /rate/[type]/[id] esperan el ID externo de la API,
            // no el UUID interno que Prisma usa como clave primaria.
            const mediaId = mediaData[currentTab.idField];
            // Un álbum se valora como álbum, aunque aparezca en la pestaña de música.
            const ratingType = currentTab.id === 'music' && mediaData.type === 'album' ? 'album' : currentTab.type;
            const title = mediaData.title;
            const subtitle = mediaData.artist || mediaData.author || mediaData.director;
            const poster = mediaData.posterUrl ? (mediaData.posterUrl.startsWith('/') ? `https://image.tmdb.org/t/p/w300${mediaData.posterUrl}` : mediaData.posterUrl) : '';
            
            const maxScore = currentTab.type === 'game' ? 1500 : 1000;
            const scoreColor = getColorForScore(item.totalScore, maxScore);

            // Determinar estilo de la posición
            let rankStyle = "text-slate-300 bg-slate-900/80 border border-white/10";
            if (index === 0) rankStyle = "text-yellow-300 bg-yellow-500/20 border border-yellow-400/60 shadow-[0_0_15px_rgba(250,204,21,0.45)]";
            if (index === 1) rankStyle = "text-cyan-200 bg-cyan-500/20 border border-cyan-400/50 shadow-[0_0_14px_rgba(34,211,238,0.3)]";
            if (index === 2) rankStyle = "text-orange-300 bg-orange-500/20 border border-orange-400/50 shadow-[0_0_14px_rgba(249,115,22,0.3)]";

            return (
              <Link 
                href={`/rate/${ratingType}/${mediaId}`} 
                key={item.id}
                className="flex items-center gap-4 p-4 rounded-2xl border backdrop-blur-md hover:scale-[1.01] transition-all group"
                style={{
                  background: `linear-gradient(90deg, ${getColorForScore(item.totalScore, maxScore, 0.1)} 0%, rgba(10,14,26,0.78) 55%)`,
                  borderColor: getColorForScore(item.totalScore, maxScore, 0.28),
                }}
              >
                {/* Posición */}
                <div className={`w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-xl font-black text-xl transition-all ${rankStyle}`}>
                  {index + 1}
                </div>

                {/* Poster */}
                {poster && (
                  <img src={poster} alt={title} className={`w-16 shadow-lg object-cover rounded-md border border-white/15 ${currentTab.type === 'track' || currentTab.type === 'album' ? 'aspect-square' : currentTab.type === 'game' ? 'aspect-[3/4]' : 'aspect-[2/3]'}`} />
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-xl font-bold text-white truncate group-hover:text-cyan-200 transition-colors">{title}</h3>
                  {subtitle && <p className="text-sm text-slate-400 truncate">{subtitle}</p>}
                </div>

                {/* Puntaje (Coloreado dinámicamente con paleta Critiq) */}
                <div className="flex flex-col items-end justify-center pr-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-black drop-shadow-md tracking-tighter" style={{ color: scoreColor }}>{item.totalScore}</span>
                    <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">/ {maxScore}</span>
                  </div>
                </div>
              </Link>
            )
          })
        )}
      </div>
    </div>
  );
}
