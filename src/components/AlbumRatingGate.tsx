"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronUp, Disc, Lock, Music2, Sparkles, Unlock } from "lucide-react";
import { saveAlbumTrackRating } from "@/app/actions/albums";
import { computeAlbumProgress, type AlbumProgressSummary } from "@/lib/albumProgress";
import { getColorForScore } from "@/lib/colors";
import type { Category } from "@/lib/categories";
import { RatingForm } from "./RatingForm";

interface AlbumRatingGateProps {
  albumId: string;
  mediaData: any;
  initialRating: any;
  initialProgress: AlbumProgressSummary;
  customCategories?: Category[];
  customColorHex?: string;
}

export function AlbumRatingGate({
  albumId,
  mediaData,
  initialRating,
  initialProgress,
  customCategories,
  customColorHex = "#eab308",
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
  const [showTracks, setShowTracks] = useState(!initialProgress.isUnlocked);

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
      await saveAlbumTrackRating(albumId, trackNumber, val);
      setTrackgraphScores((prev) => ({ ...prev, [trackNumber]: val }));
      setSavedTrack(trackNumber);
      router.refresh();
      setTimeout(() => setSavedTrack((cur) => (cur === trackNumber ? null : cur)), 1400);
    } catch (err) {
      console.error(err);
      alert("No se pudo guardar la puntuación de la canción.");
    } finally {
      setSavingTrack(null);
    }
  };

  const thresholdPct =
    progress.totalTracks > 0
      ? Math.min(100, Math.round((progress.minRequiredTracks / progress.totalTracks) * 100))
      : 50;

  return (
    <div className="space-y-6">
      {/* Banner de progreso de pistas (Regla del 50%) */}
      <div
        className="glass-card p-5 border"
        style={{
          borderColor: progress.isUnlocked ? "rgba(34,197,94,0.45)" : `${customColorHex}55`,
          background: progress.isUnlocked
            ? "linear-gradient(135deg, rgba(16,185,129,0.14) 0%, rgba(10,14,28,0.88) 65%)"
            : `linear-gradient(135deg, ${customColorHex}18 0%, rgba(10,14,28,0.88) 65%)`,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: progress.isUnlocked
                  ? "rgba(34,197,94,0.2)"
                  : `${customColorHex}25`,
                borderColor: progress.isUnlocked
                  ? "rgba(34,197,94,0.5)"
                  : `${customColorHex}55`,
              }}
            >
              {progress.isUnlocked ? (
                <Unlock size={20} className="text-emerald-400" />
              ) : (
                <Lock size={20} style={{ color: customColorHex }} />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-white font-extrabold text-base">
                  {progress.isUnlocked
                    ? "Valoración del Álbum Desbloqueada"
                    : "Valora al menos la mitad de las canciones"}
                </h3>
                <span
                  className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    progress.isUnlocked
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                  }`}
                >
                  {progress.ratedTracksCount} / {progress.totalTracks} canciones
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {progress.totalTracks === 0 ? (
                  "Este álbum no tiene listado de pistas; puedes valorarlo directamente."
                ) : progress.isUnlocked ? (
                  <>
                    Has valorado <strong className="text-white">{progress.ratedTracksCount}</strong> de{" "}
                    <strong className="text-white">{progress.totalTracks}</strong> canciones (mínimo requerido:{" "}
                    <strong className="text-emerald-300">{progress.minRequiredTracks}</strong>, al menos la mitad). No necesitas valorar todas para puntuar el álbum.
                  </>
                ) : (
                  <>
                    No hace falta valorar todas las canciones del álbum: basta con al menos la mitad (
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

          <div className="flex items-center gap-2.5 shrink-0">
            {progress.suggestedScore1000 !== null && (
              <div className="px-3 py-1.5 rounded-xl bg-black/45 border border-white/10 text-right">
                <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Media pistas
                </div>
                <div
                  className="text-lg font-black font-mono leading-tight"
                  style={{ color: getColorForScore(progress.suggestedScore1000, 1000) }}
                >
                  {progress.suggestedScore1000}
                  <span className="text-[10px] text-slate-500 ml-0.5">/1000</span>
                </div>
              </div>
            )}
            <Link
              href={`/trackgraph/${albumId}`}
              className="px-3.5 py-2 rounded-xl bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/40 text-yellow-300 text-xs font-bold transition-colors flex items-center gap-1.5"
            >
              <Music2 size={14} />
              Trackgraph
            </Link>
          </div>
        </div>

        {/* Barra de progreso con marca de la mitad (50%) */}
        {progress.totalTracks > 0 && (
          <div className="mt-4">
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
              {/* Indicador de umbral mínimo (50%) */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                style={{ left: `${thresholdPct}%` }}
                title={`Mínimo para valorar el álbum: ${progress.minRequiredTracks} canciones`}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>0%</span>
              <span className="font-semibold text-slate-300">
                Mínimo: {progress.minRequiredTracks} pistas ({thresholdPct}%)
              </span>
              <span>100%</span>
            </div>
          </div>
        )}

        {/* Desplegable de valoración rápida de pistas */}
        {progress.totalTracks > 0 && (
          <div className="mt-4 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowTracks((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <Disc size={14} style={{ color: customColorHex }} />
                {showTracks
                  ? "Ocultar valoración rápida de canciones"
                  : `Valorar canciones rápido aquí (${progress.ratedTracksCount}/${progress.totalTracks})`}
              </span>
              {showTracks ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showTracks && (
              <div className="mt-3 max-h-[340px] overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                {progress.tracks.map((track) => {
                  const val = draftScores[track.trackNumber] ?? 7.0;
                  const isRated = track.score10 !== null;
                  const isSaving = savingTrack === track.trackNumber;
                  const isJustSaved = savedTrack === track.trackNumber;

                  return (
                    <div
                      key={`${track.trackNumber}-${track.id}`}
                      className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 ${
                        isRated
                          ? "bg-emerald-500/[0.06] border-emerald-500/25"
                          : "bg-black/30 border-white/5"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-yellow-500 w-5 shrink-0">
                            {track.trackNumber}.
                          </span>
                          <span className="text-sm font-bold text-white truncate">
                            {track.name}
                          </span>
                          {track.source === "music" && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-bold shrink-0">
                              Música
                            </span>
                          )}
                          {track.source === "trackgraph" && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold shrink-0">
                              Valorada
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:w-[270px] shrink-0">
                        <input
                          type="range"
                          min="0"
                          max="10"
                          step="0.1"
                          value={val}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [track.trackNumber]: parseFloat(e.target.value),
                            }))
                          }
                          className="flex-1 accent-yellow-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                        />
                        <span
                          className="w-11 text-center font-mono font-black text-sm"
                          style={{ color: getColorForScore(val, 10) }}
                        >
                          {val.toFixed(1)}
                        </span>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveTrack(track.trackNumber)}
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 shrink-0 ${
                            isJustSaved
                              ? "bg-emerald-500 text-black"
                              : "bg-yellow-500 hover:bg-yellow-400 text-black"
                          }`}
                          title="Guardar nota de esta pista"
                        >
                          {isJustSaved ? <Check size={14} /> : isSaving ? "..." : "Guardar"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Formulario completo del álbum (solo cuando se alcanza al menos la mitad de canciones) */}
      {progress.isUnlocked ? (
        <RatingForm
          type="album"
          mediaId={albumId}
          mediaData={mediaData}
          initialData={initialRating}
          customCategories={customCategories}
          customColorHex={customColorHex}
        />
      ) : (
        <div className="glass-card p-8 text-center border border-dashed border-white/15">
          <Sparkles className="mx-auto mb-3 text-yellow-400/80" size={28} />
          <h4 className="text-white font-bold text-lg">
            Formulario del álbum bloqueado por ahora
          </h4>
          <p className="text-slate-400 text-sm max-w-md mx-auto mt-1.5">
            Valora <strong className="text-white">{progress.remainingToUnlock}</strong>{" "}
            {progress.remainingToUnlock === 1 ? "canción más" : "canciones más"} arriba (o desde{" "}
            <Link href={`/trackgraph/${albumId}`} className="text-yellow-400 hover:underline font-semibold">
              Trackgraph
            </Link>
            ) para desbloquear la valoración granular del álbum sobre 1000 puntos.
          </p>
        </div>
      )}
    </div>
  );
}
