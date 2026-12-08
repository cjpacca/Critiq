import Link from "next/link";
import { getMediaDetails } from "@/app/actions/tmdb";
import { getMusicTrackDetails, getAlbumTracks } from "@/app/actions/music";
import { getBookDetails } from "@/app/actions/books";
import { getGameDetails } from "@/app/actions/games";
import { getCommunityStatsDetailed, getUserRating } from "@/app/actions/ratings";
import { getAlbumProgress } from "@/app/actions/albums";
import { RatingForm } from "@/components/RatingForm";
import { AlbumRatingGate } from "@/components/AlbumRatingGate";
import { WikidataTags } from "@/components/WikidataTags";
import { CommunityStatsPanel } from "@/components/CommunityStatsPanel";
import { CastCrew } from "@/components/CastCrew";
import { getMediaTheme, type MediaType } from "@/lib/categories";
import { getClassicMediaConfig } from "@/app/actions/classicMediaConfig";
import type { ClassicMediaKey } from "@/lib/classicMediaDefaults";
import { getWorkConsumptionBundle } from "@/app/actions/dailyConsumption";
import { getWatchlistItemForWork } from "@/app/actions/watchlist";
import { getCollectionsSummaryForWork } from "@/app/actions/collections";
import { getWorkChampionTrophies } from "@/app/actions/arena";
import { QuickConsumeBar, DiaryAndRewatchSection } from "@/components/daily/WorkDailyCompanion";

export default async function RatePage({ params }: { params: Promise<{ type: string, id: string }> }) {
  const { type, id } = await params;
  
  let media;
  let posterUrl = "";
  let title = "";
  let year = "";
  let description = "";

  const tags: string[] = [];

  function parseRawMetadata(raw: any) {
    if (!raw) return {};
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return {};
      }
    }
    return raw;
  }

  if (type === 'track') {
    media = await getMusicTrackDetails(id);
    posterUrl = media.album?.images?.[0]?.url;
    title = media.name;
    year = media.album?.release_date?.substring(0, 4) || "";
    description = `Canción de ${media.artists?.map((a:any) => a.name).join(', ')}. Pertenece al álbum "${media.album?.name}".`;
    if (media.album?.name) tags.push(media.album.name);
    if (media.duration_ms) tags.push(`${Math.floor(media.duration_ms / 60000)}:${((media.duration_ms % 60000) / 1000).toFixed(0).padStart(2, '0')}`);
    if (media.bpm) tags.push(`${media.bpm} BPM`);
  } else if (type === 'album') {
    media = await getAlbumTracks(id);
    posterUrl = media.posterUrl || "";
    title = media.name;
    year = media.release_date ? media.release_date.substring(0, 4) : "";
    description = `Álbum de ${media.artists?.map((a:any) => a.name).join(', ')} con ${media.tracks?.length || 0} canciones.`;
    tags.push(`${media.tracks?.length || 0} Pistas`);
  } else if (type === 'book') {
    media = await getBookDetails(id);
    const rawMeta = parseRawMetadata(media?.raw_metadata);
    posterUrl = media.posterUrl || "";
    title = media.title;
    year = ""; 
    description = media.description ? media.description.replace(/(<([^>]+)>)/gi, "").substring(0, 500) + "..." : `Libro escrito por ${media.author}.`;
    if (media.author && media.author !== "Autor desconocido") tags.push(media.author);
    if (rawMeta.subjects?.length > 0) tags.push(rawMeta.subjects[0]);
  } else if (type === 'game') {
    media = await getGameDetails(id);
    const rawMeta = parseRawMetadata(media?.raw_metadata);
    posterUrl = media.posterUrl || "";
    title = media.title;
    year = media.year;
    description = media.description;
    if (rawMeta.enriched_developer) tags.push(`Desarrollador: ${rawMeta.enriched_developer}`);
    if (rawMeta.enriched_genre) tags.push(`Género: ${rawMeta.enriched_genre}`);
  } else {
    media = await getMediaDetails(id, type as 'movie' | 'tv');
    posterUrl = `https://image.tmdb.org/t/p/w780${media.poster_path}`;
    title = media.title || media.name;
    year = new Date(media.release_date || media.first_air_date).getFullYear().toString();
    description = media.overview;
    if (media.genres) tags.push(...media.genres.slice(0, 2).map((g: any) => g.name));
    if (media.runtime) tags.push(`${media.runtime} min`);
    if (media.number_of_seasons) tags.push(`${media.number_of_seasons} Temporadas`);
  }

  const isClassicKey = (['movie', 'tv', 'track', 'book', 'game'] as const).includes(type as any);
  const classicConfigKey: ClassicMediaKey | null = isClassicKey
    ? (type as ClassicMediaKey)
    : type === 'album'
    ? 'track'
    : null;

  const [communityStats, userRating, classicConfig, consumptionBundle, watchlistItem, workCollections, championTrophies, albumProgress] = await Promise.all([
    getCommunityStatsDetailed(type, id, media),
    getUserRating(type as any, id, media),
    classicConfigKey ? getClassicMediaConfig(classicConfigKey) : Promise.resolve(null),
    getWorkConsumptionBundle(type, id),
    getWatchlistItemForWork(type, id),
    getCollectionsSummaryForWork(type, id),
    getWorkChampionTrophies(type, id),
    type === 'album'
      ? getAlbumProgress(id, (media as any)?.tracks || [], (media as any)?.artists?.[0]?.name)
      : Promise.resolve(null),
  ]);

  const fallbackTheme = getMediaTheme((['movie', 'tv', 'track', 'book', 'game', 'album'].includes(type) ? type : 'movie') as MediaType);
  const colorHex = type === 'album' ? '#f59e0b' : (classicConfig?.colorHex || fallbackTheme.colorHex);
  const maxScoreDisplay = classicConfig?.maxScore ?? (type === 'game' ? 1500 : 1000);
  const mediaLabel =
    type === 'album'
      ? 'Álbum'
      : classicConfig?.name ||
        (type === 'movie' ? 'Película' : type === 'tv' ? 'Serie' : type === 'book' ? 'Libro' : type === 'game' ? 'Videojuego' : 'Canción');

  const suggestedTotal =
    type === 'tv'
      ? (media as any)?.number_of_episodes ?? null
      : type === 'movie'
      ? (media as any)?.runtime ?? null
      : type === 'book'
      ? (userRating as any)?.totalPages ?? parseRawMetadata((media as any)?.raw_metadata)?.number_of_pages_median ?? null
      : null;

  const parsedYearNum = year && /^\d{4}$/.test(year) ? parseInt(year, 10) : null;
  const workMeta = {
    mediaType: type,
    externalId: id,
    title,
    posterUrl,
    mediaLabel,
    colorHex,
    rateUrl: `/rate/${type}/${encodeURIComponent(id)}`,
    maxScore: maxScoreDisplay,
    releaseYear: parsedYearNum,
    suggestedTotal,
  };

  const currentRatingDate = (userRating as any)?.endDate
    ? new Date((userRating as any).endDate).toISOString()
    : (userRating as any)?.createdAt
    ? new Date((userRating as any).createdAt).toISOString()
    : null;

  return (
    <div className="animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row gap-8 mt-4">
        {/* Póster e Info de la obra */}
        <div className="w-full md:w-1/3 xl:w-1/4">
          <div
            className="glass-card p-4 sticky top-8 border"
            style={{
              borderColor: `${colorHex}45`,
              background: `linear-gradient(165deg, ${colorHex}18 0%, rgba(10,14,28,0.88) 45%)`,
            }}
          >
            <img 
              src={posterUrl} 
              alt={title}
              className={`w-full rounded-xl shadow-2xl mb-6 object-cover border border-white/10 ${type === 'track' || type === 'album' ? 'aspect-square' : type === 'book' ? 'aspect-[2/3]' : type === 'game' ? 'aspect-[3/4]' : ''}`}
            />
            <h1 className="text-3xl font-bold text-white mb-2 leading-tight">
              {title}
            </h1>
            <p className="text-sm mb-4 font-semibold" style={{ color: colorHex }}>
              {year} • {mediaLabel}
            </p>
            {championTrophies.length > 0 && (
              <div className="mb-4 space-y-1.5">
                {championTrophies.map((t) => (
                  <div
                    key={t.id}
                    className="px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-2 shadow-[0_0_16px_rgba(251,191,36,0.18)]"
                  >
                    <span>🏆</span>
                    <span className="truncate">
                      Campeón: {t.name} (Top {t.size})
                    </span>
                  </div>
                ))}
              </div>
            )}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full text-xs font-semibold border"
                    style={{
                      backgroundColor: `${colorHex}1a`,
                      borderColor: `${colorHex}45`,
                      color: '#f1f5f9',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            
            <WikidataTags title={title} type={type} />
            
            <p className="text-neutral-300 text-sm leading-relaxed opacity-80 mb-6 mt-4">
              {description}
            </p>
            
            {/* Panel de Estadísticas Globales de la Obra */}
            <CommunityStatsPanel stats={communityStats} type={type} />
            {(type === "movie" || type === "tv") && media.credits && <CastCrew credits={media.credits} creators={(media as any).created_by} />}
            
            {type === 'album' && (
              <Link 
                href={`/trackgraph/${id}`} 
                className="w-full bg-yellow-600/20 hover:bg-yellow-600/40 text-yellow-500 border border-yellow-500/50 py-3 rounded-xl flex items-center justify-center gap-2 transition-all font-bold mt-4"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                Trackgraph (Canciones)
              </Link>
            )}
          </div>
        </div>

        {/* Sistema de Valoración (1000 pts) */}
        <div className="w-full md:w-2/3 xl:w-3/4">
          <header className="mb-6">
            <h2 className="text-4xl font-extrabold text-white mb-2">Valoración Personal</h2>
            <p className="text-slate-400 text-lg">
              {type === 'album'
                ? 'La nota del álbum se calcula automáticamente como el promedio de las canciones valoradas (sin categorías; basta con valorar al menos la mitad).'
                : `Asigna una puntuación granular para calcular la nota final sobre ${maxScoreDisplay}.`}
            </p>
          </header>

          <QuickConsumeBar
            work={workMeta}
            initialTracker={consumptionBundle.tracker}
            initialWatchlistItem={watchlistItem}
            initialCollections={workCollections}
          />
          
          {type === 'tv' && (
            <Link 
              href={`/seasonchart/${id}`} 
              className="w-full bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border border-blue-500/50 py-3 rounded-xl flex items-center justify-center gap-2 transition-all font-bold mb-8"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
              Ver Episodios
            </Link>
          )}

          {type === 'album' && albumProgress ? (
            <AlbumRatingGate
              albumId={id}
              mediaData={media}
              initialRating={userRating}
              initialProgress={albumProgress}
              customColorHex={colorHex}
            />
          ) : (
            <RatingForm
              type={type as any}
              mediaId={id}
              mediaData={media}
              initialData={userRating}
              customCategories={classicConfig?.categories}
              customColorHex={classicConfig?.colorHex}
            />
          )}

          <DiaryAndRewatchSection
            work={workMeta}
            initialDiary={consumptionBundle.diaryEntries}
            initialRewatches={consumptionBundle.rewatchSnapshots}
            currentRatingScore={(userRating as any)?.totalScore ?? null}
            currentRatingDate={currentRatingDate}
            initialProgressMarker={consumptionBundle.tracker?.progressLabel ?? null}
          />
        </div>
      </div>
    </div>
  );
}
