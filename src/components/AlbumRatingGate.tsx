"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Disc,
  Loader2,
  Lock,
  Music2,
  Save,
  Trash2,
  Unlock,
} from "lucide-react";
import { saveAlbumAverageRating, saveAlbumTrackRating } from "@/app/actions/albums";
import { deleteRating } from "@/app/actions/ratings";
import { computeAlbumProgress, type AlbumProgressSummary } from "@/lib/albumProgress";
import { getColorForScore } from "@/lib/colors";

interface AlbumRatingGateProps {
  albumId: string;
  mediaData: any;
  initialRating: any;
  initialProgress: AlbumProgressSummary;
  customColorHex?: string;
}

export function AlbumRatingGate({
  albumId,
  mediaData,
  initialRating,
  initialProgress,
  customColorHex = "#f59e0b",
}: AlbumRatingGateProps) {
  const router = useRouter();

  const [trackgraphScores, setTrackgraphScores] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    for (const t of initialProgress.tracks) {
      if (t.source === "trackgraph" && t.score10 !== null) {
        map[t.trackNumber] = t.score10;
      }
    }
    return map;
  });

  const matchedMusicScores = useMemo(() => {
    const map: Record<number, number> = {};
    for (const t of initialProgress.tracks) {
      if (t.source === "music" && t.score10 !== null) {
        map[t.trackNumber] = t.score10;
      }
    }
    return map;
  }, [initialProgress.tracks]);

  const [draftScores, setDraftScores] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    for (const t of initialProgress.tracks) {
      map[t.trackNumber] = t.score10 !== null ? t.score10 : 7.0;
    }
    return map;
  });

  const [savingTrack, setSavingTrack] = useState<number | null>(null);
  const [savedTrack, setSavedTrack] = useState<number | null>(null);

  const [hasSavedAlbumRating, setHasSavedAlbumRating] = useState(Boolean(initialRating));
  const [review, setReview] = useState<string>(initialRating?.review || "");
  const [status, setStatus] = useState<string>(initialRating?.status || "Completado");
  const [endDate, setEndDate] = useState<string>(
    initialRating?.endDate ? new Date(initialRating.endDate).toISOString().split("T")[0] : ""
  );
  const [isSavingAlbum, setIsSavingAlbum] = useState(false);
  const [albumSavedToast, setAlbumSavedToast] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const rawTracks = useMemo(
    () =>
      initialProgress.tracks.map((t) => ({
        id: t.id,
        name: t.name,
        trackNumber: t.trackNumber,
        duration_ms: t.duration_ms,
      })),
    [initialProgress.tracks]
  );

  const progress = useMemo(
    () => computeAlbumProgress(rawTracks, trackgraphScores, matchedMusicScores),
    [rawTracks, trackgraphScores, matchedMusicScores]
  );

  const handleSaveTrack = async (trackNumber: number) => {
    const val = draftScores[trackNumber] ?? 7.0;
    setSavingTrack(trackNumber);
    try {
      const res = await saveAlbumTrackRating(albumId, trackNumber, val);
      setTrackgraphScores((prev) => ({ ...prev, [trackNumber]: val }));
      setSavedTrack(trackNumber);
      if (res.albumSynced) {
        setHasSavedAlbumRating(true);
      }
      router.refresh();
      setTimeout(() => setSavedTrack((cur) => (cur === trackNumber ? null : cur)), 1400);
    } catch (err) {
      console.error(err);
      alert("No se pudo guardar la puntuación de la canción.");
    } finally {
      setSavingTrack(null);
    }
  };

  const handleSaveAlbumMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAlbum(true);
    setConfirmDelete(false);
    try {
      await saveAlbumAverageRating(albumId, mediaData, {
        review,
        status,
        endDate,
      });
      setHasSavedAlbumRating(true);
      setAlbumSavedToast(true);
      router.refresh();
      setTimeout(() => setAlbumSavedToast(false), 3500);
    } catch (err: any) {
      console.error(err);
      alert(err?.message || "No se pudo guardar la valoración del álbum.");
    } finally {
      setIsSavingAlbum(false);
    }
  };

  const handleDeleteAlbumRating = async () => {
    setIsDeleting(true);
    try {
      await deleteRating("album", albumId, mediaData);
      setHasSavedAlbumRating(false);
      setConfirmDelete(false);
      setReview("");
      router.refresh();
    } catch (err) {
      console.error(err);
      alert("No se pudo eliminar la valoración del álbum.");
    } finally {
      setIsDeleting(false);
    }
  };

  const thresholdPct =
    progress.totalTracks > 0
      ? Math.min(100, Math.round((progress.minRequiredTracks / progress.totalTracks) * 100))
      : 50;

  const albumScore1000 = progress.suggestedScore1000;
  const albumScoreColor =
    albumScore1000 !== null ? getColorForScore(albumScore1000, 1000) : customColorHex;

  return (
    <div className="space-y-6">
      {/* Tarjeta principal de Nota del Álbum (promedio puro de canciones, sin categorías) */}
      <div
        className="glass-card p-6 border"
        style={{
          borderColor:
            progress.isUnlocked && albumScore1000 !== null
              ? `${albumScoreColor}66`
              : `${customColorHex}50`,
          background:
            progress.isUnlocked && albumScore1000 !== null
              ? `linear-gradient(135deg, ${albumScoreColor}1f 0%, rgba(10,14,28,0.9) 62%)`
              : `linear-gradient(135deg, ${customColorHex}18 0%, rgba(10,14,28,0.9) 62%)`,
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor:
                  progress.isUnlocked && albumScore1000 !== null
                    ? `${albumScoreColor}24`
                    : `${customColorHex}22`,
                borderColor:
                  progress.isUnlocked && albumScore1000 !== null
                    ? `${albumScoreColor}65`
                    : `${customColorHex}55`,
              }}
            >
              {progress.isUnlocked && albumScore1000 !== null ? (
                <Unlock size={22} style={{ color: albumScoreColor }} />
              ) : (
                <Lock size={22} style={{ color: customColorHex }} />
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-white font-black text-xl tracking-tight">
                  {progress.isUnlocked && albumScore1000 !== null
                    ? "Nota Final del Álbum"
                    : "Valora al menos la mitad de las canciones"}
                </h3>
                <span
                  className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    progress.isUnlocked && albumScore1000 !== null
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                  }`}
                >
                  {progress.ratedTracksCount} / {progress.totalTracks} canciones
                </span>
                {hasSavedAlbumRating && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                    ✓ En tus Álbumes
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed max-w-2xl">
                {progress.totalTracks === 0 ? (
                  "Este álbum no tiene pistas disponibles para promediar."
                ) : progress.isUnlocked && albumScore1000 !== null ? (
                  <>
                    Los álbumes se valoran únicamente con el{" "}
                    <strong className="text-white">promedio de sus canciones valoradas</strong>{" "}
                    (sin categorías). Con{" "}
                    <strong className="text-white">
                      {progress.ratedTracksCount} de {progress.totalTracks}
                    </strong>{" "}
                    pistas ya superas la mitad requerida ({progress.minRequiredTracks}) y la nota se
                    actualiza automáticamente cada vez que puntúas otra canción.
                  </>
                ) : (
                  <>
                    Un álbum no usa categorías: su nota es el{" "}
                    <strong className="text-white">promedio de sus canciones valoradas</strong>. No
                    necesitas valorar todas — basta con al menos la mitad (
                    <strong className="text-white">
                      {progress.minRequiredTracks} de {progress.totalTracks}
                    </strong>
                    ). Te faltan{" "}
                    <strong style={{ color: customColorHex }}>
                      {progress.remainingToUnlock}{" "}
                      {progress.remainingToUnlock === 1 ? "canción" : "canciones"}
                    </strong>{" "}
                    más.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Marcador numérico gigante */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="px-5 py-3 rounded-2xl bg-black/50 border border-white/10 text-center min-w-[140px]">
              <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                {progress.isUnlocked && albumScore1000 !== null ? "Promedio Álbum" : "Promedio Parcial"}
              </div>
              {albumScore1000 !== null ? (
                <>
                  <div
                    className="text-4xl font-black font-mono leading-none mt-1"
                    style={{ color: albumScoreColor }}
                  >
                    {albumScore1000}
                  </div>
                  <div className="text-[11px] text-slate-400 font-semibold mt-1">
                    / 1000 ({progress.averageScore10?.toFixed(2)} / 10)
                  </div>
                </>
              ) : (
                <div className="text-3xl font-black font-mono text-slate-600 mt-1">—</div>
              )}
            </div>

            <Link
              href={`/trackgraph/${albumId}`}
              className="px-4 py-3 rounded-xl bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/40 text-yellow-300 text-xs font-bold transition-colors flex flex-col items-center gap-1"
            >
              <Music2 size={18} />
              <span>Trackgraph</span>
            </Link>
          </div>
        </div>

        {/* Barra de progreso con marcador en el 50% */}
        {progress.totalTracks > 0 && (
          <div className="mt-5">
            <div className="relative h-2.5 w-full rounded-full bg-slate-900/90 border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress.percentRated}%`,
                  background: progress.isUnlocked
                    ? "linear-gradient(90deg, #10b981, #22c55e)"
                    : `linear-gradient(90deg, ${customColorHex}, #f97316)`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/85 shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                style={{ left: `${thresholdPct}%` }}
                title={`Mínimo requerido: ${progress.minRequiredTracks} canciones`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>0%</span>
              <span className="font-semibold text-slate-300">
                Mínimo para valorar el álbum: {progress.minRequiredTracks} pistas ({thresholdPct}%)
              </span>
              <span>100%</span>
            </div>
          </div>
        )}
      </div>

      {/* Tracklist interactivo para puntuar canciones directamente */}
      {progress.totalTracks > 0 && (
        <div className="glass-card p-6 border border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h4 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Disc size={18} style={{ color: customColorHex }} />
              Canciones del Álbum
              <span className="text-xs font-bold text-slate-400 ml-1">
                ({progress.ratedTracksCount}/{progress.totalTracks} valoradas)
              </span>
            </h4>
            <p className="text-xs text-slate-400">
              Las canciones que ya valoraste en <strong className="text-cyan-300">Música</strong> se
              detectan automáticamente.
            </p>
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2.5 custom-scrollbar">
            {progress.tracks.map((track) => {
              const val = draftScores[track.trackNumber] ?? 7.0;
              const isRated = track.score10 !== null;
              const isSaving = savingTrack === track.trackNumber;
              const isJustSaved = savedTrack === track.trackNumber;

              return (
                <div
                  key={`${track.trackNumber}-${track.id}`}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 transition-colors ${
                    isRated
                      ? "bg-emerald-500/[0.06] border-emerald-500/25"
                      : "bg-black/30 border-white/5"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-yellow-500 w-6 shrink-0">
                        {track.trackNumber}.
                      </span>
                      <span className="text-sm font-bold text-white truncate">{track.name}</span>
                      {track.source === "music" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-bold shrink-0">
                          Desde Música
                        </span>
                      )}
                      {track.source === "trackgraph" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold shrink-0">
                          Valorada
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 sm:w-[320px] shrink-0">
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.05"
                      value={val}
                      onChange={(e) =>
                        setDraftScores((prev) => ({
                          ...prev,
                          [track.trackNumber]: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 accent-yellow-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <div className="w-20 text-right font-mono leading-tight shrink-0">
                      <div
                        className="font-black text-sm"
                        style={{ color: getColorForScore(val, 10) }}
                      >
                        {Math.round(val * 100)}
                        <span className="text-[10px] text-slate-500">/1000</span>
                      </div>
                      <div className="text-[10px] text-slate-500">{val.toFixed(2)} / 10</div>
                    </div>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveTrack(track.trackNumber)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 shrink-0 ${
                        isJustSaved
                          ? "bg-emerald-500 text-black"
                          : "bg-yellow-500 hover:bg-yellow-400 text-black"
                      }`}
                    >
                      {isJustSaved ? <Check size={14} /> : isSaving ? "..." : "Guardar"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Reseña y guardado del álbum (solo cuando se alcanza el 50%) */}
      {progress.isUnlocked && albumScore1000 !== null && (
        <form
          onSubmit={handleSaveAlbumMeta}
          className="glass-card p-6 border border-white/10 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-lg font-extrabold text-white">Reseña y Registro del Álbum</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                La puntuación ({albumScore1000}/1000) proviene exclusivamente del promedio de tus{" "}
                {progress.ratedTracksCount} canciones valoradas.
              </p>
            </div>
            {albumSavedToast && (
              <span className="text-xs font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 rounded-full">
                ✓ Valoración del álbum guardada
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Estado
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-yellow-500"
              >
                <option value="Completado">Completado</option>
                <option value="En progreso">En progreso</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Abandonado">Abandonado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Fecha de escucha (opcional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-yellow-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Reseña personal (opcional)
            </label>
            <textarea
              rows={3}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Escribe tus impresiones generales sobre este álbum..."
              className="w-full bg-black/50 border border-white/10 rounded-xl p-3.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-yellow-500 resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={isSavingAlbum}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-yellow-500 to-orange-500 hover:brightness-110 text-black font-black text-sm flex items-center gap-2 transition-all shadow-lg cursor-pointer"
            >
              {isSavingAlbum ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {hasSavedAlbumRating
                ? `Actualizar álbum (${albumScore1000}/1000)`
                : `Guardar valoración del álbum (${albumScore1000}/1000)`}
            </button>

            {hasSavedAlbumRating && (
              <div>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Eliminar valoración del álbum
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-red-950/50 border border-red-500/40 px-3 py-2 rounded-xl">
                    <AlertTriangle size={14} className="text-red-400" />
                    <span className="text-xs text-red-200 font-semibold">¿Confirmar?</span>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleDeleteAlbumRating}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {isDeleting ? "..." : "Sí, borrar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1 rounded-lg bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
