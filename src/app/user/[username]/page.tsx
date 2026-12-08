import { notFound } from "next/navigation";
import { getActiveProfileUser, getUserStats, getUserFavorites } from "@/app/actions/users";
import { Star, Gamepad2, Tv, Film, BookOpen, Music, Disc, Sparkles } from "lucide-react";
import Link from "next/link";
import { getColorForScore } from "@/lib/colors";
import { ProfileHeaderEditor } from "@/components/ProfileHeaderEditor";

export const revalidate = 0;

export default async function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;

  const user = await getActiveProfileUser(username);
  if (!user) notFound();

  const [stats, favorites] = await Promise.all([
    getUserStats(user.id),
    getUserFavorites(user.id),
  ]);

  const displayName = user.name || user.username || "Usuario Local";
  const avatarUrl = user.avatarUrl || user.image || null;
  const level = Math.floor((stats?.totalRatings || 0) / 10) + 1;

  return (
    <div className="animate-fade-in max-w-5xl mx-auto">
      {/* Cabecera editable del Perfil (Nombre + Foto) */}
      <ProfileHeaderEditor
        initialUsername={displayName}
        initialAvatarUrl={avatarUrl}
        level={level}
        totalRatings={stats?.totalRatings || 0}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Columna Izquierda: Stats Globales */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-black/40 border border-white/10 rounded-3xl p-6">
            <h3 className="text-white font-bold text-lg mb-6 flex items-center gap-2">
              <Star className="text-yellow-500" size={20} />
              Estadísticas Vitales
            </h3>

            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Gamepad2 size={18} className="text-green-500" />
                  <span className="text-sm font-medium">Horas de Juego ({stats?.gameCount || 0})</span>
                </div>
                <span className="text-white font-bold">{stats?.gameStats._sum.playtimeHours?.toFixed(1) || 0}h</span>
              </div>

              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Tv size={18} className="text-blue-400" />
                  <span className="text-sm font-medium">Días de Maratón ({stats?.seriesCount || 0})</span>
                </div>
                <span className="text-white font-bold">{stats?.seriesStats._sum.bingeDays || 0} d</span>
              </div>

              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <BookOpen size={18} className="text-orange-400" />
                  <span className="text-sm font-medium">Páginas Leídas ({stats?.bookCount || 0})</span>
                </div>
                <span className="text-white font-bold">{stats?.bookStats._sum.totalPages || 0} p</span>
              </div>

              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Film size={18} className="text-purple-400" />
                  <span className="text-sm font-medium">Promedio Cine ({stats?.movieCount || 0})</span>
                </div>
                <span className="text-white font-bold">{stats?.movieStats._avg.totalScore?.toFixed(0) || 0} pts</span>
              </div>

              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Music size={18} className="text-yellow-400" />
                  <span className="text-sm font-medium">Canciones</span>
                </div>
                <span className="text-white font-bold">{stats?.trackCount || 0}</span>
              </div>

              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Disc size={18} className="text-amber-400" />
                  <span className="text-sm font-medium">Álbumes</span>
                </div>
                <span className="text-white font-bold">{stats?.albumCount || 0}</span>
              </div>

              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3 text-neutral-400">
                  <Sparkles size={18} className="text-fuchsia-400" />
                  <span className="text-sm font-medium">Medios Studio</span>
                </div>
                <span className="text-white font-bold">{stats?.customCount || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Top Favoritos (TODAS las tarjetas del mismo tamaño aspect-[2/3]) */}
        <div className="lg:col-span-2">
          <h2 className="text-2xl font-black text-white mb-6 flex items-center gap-2">
            Obras Sobresalientes (+85%)
          </h2>

          {favorites.length === 0 ? (
            <div className="bg-white/5 border border-white/10 rounded-3xl p-10 text-center">
              <p className="text-neutral-400 text-base">Aún no tienes obras valoradas por encima del 85%.</p>
              <Link href="/search" className="inline-block mt-3 text-cyan-400 hover:text-cyan-300 font-bold text-sm">
                Explorar y valorar →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {favorites.map((item, idx) => (
                <Link
                  key={`${item.href}-${idx}`}
                  href={item.href}
                  className="group block relative rounded-2xl overflow-hidden aspect-[2/3] w-full border border-white/10 shadow-lg bg-slate-900/80"
                >
                  {item.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.poster}
                      alt={item.title}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs font-bold">
                      Sin portada
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                  <div className="absolute bottom-0 left-0 p-4 w-full">
                    <div className="flex items-center justify-between mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-yellow-500/20 text-yellow-400 border border-yellow-500/50 text-[10px] font-black uppercase tracking-wider">
                        Top {idx + 1}
                      </span>
                      <span
                        className="font-black text-sm font-mono"
                        style={{ color: getColorForScore(item.score, item.maxScore) }}
                      >
                        {item.score}
                      </span>
                    </div>
                    <h3 className="text-white font-bold text-sm line-clamp-2 leading-tight">{item.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
